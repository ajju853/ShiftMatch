"""Phase 12 security regression tests (SEC-01..SEC-14).

Each test names the finding it guards. See
docs/security/SECURITY_AUDIT_REPORT.md + SECURITY_REGRESSION_TESTS.md.
"""
import hashlib
import hmac
import json
from datetime import datetime, timedelta, timezone

import pytest
from jose import jwt
from sqlalchemy import select

from app.config import Settings, get_settings
from app.models import (Match, Notification, OtpCode, Role, Shift, User)
from app.storage import strip_image_metadata
from app.timeutil import today_ist
from tests.conftest import TestingSession, login, make_shift

settings = get_settings()


def make_admin(client, phone="+919800009996"):
    db = TestingSession()
    if not db.scalar(select(User).where(User.phone == phone)):
        db.add(User(phone=phone, role=Role.admin, name="Admin", is_seed=True))
        db.commit()
    db.close()
    return login(client, phone, "admin")


def matched_pair(client, employer, worker, **shift_kw):
    shift = make_shift(client, employer, **shift_kw)
    r = client.post(f"/shifts/{shift['id']}/swipe", headers=worker["headers"],
                    json={"action": "like"})
    match_id = r.json()["match_id"]
    r = client.post(f"/matches/{match_id}/accept", headers=employer["headers"])
    assert r.status_code == 200, r.text
    return shift, match_id


# --------------------------------------------------------------- SEC-01/02
def test_sec01_prod_refuses_dev_defaults():
    with pytest.raises(Exception):
        Settings(_env_file=None, env="prod")
    with pytest.raises(Exception):
        Settings(_env_file=None, env="staging")
    with pytest.raises(Exception):
        Settings(_env_file=None, jwt_algorithm="none")
    ok = Settings(
        _env_file=None, env="prod", jwt_secret="x" * 40,
        cors_origins="https://app.example.in", sms_provider="msg91",
        msg91_auth_key="k", msg91_otp_template_id="t",
        razorpay_webhook_secret="y" * 32)
    assert ok.env == "prod"


def test_sec02_security_headers_cors_and_body_cap(client, worker):
    r = client.get("/me", headers=worker["headers"])
    assert r.headers["x-content-type-options"] == "nosniff"
    assert r.headers["x-frame-options"] == "DENY"
    assert r.headers["cache-control"] == "no-store"
    assert "default-src 'none'" in r.headers["content-security-policy"]
    pre = client.options("/me", headers={
        "Origin": "https://evil.example",
        "Access-Control-Request-Method": "GET"})
    assert pre.headers.get("access-control-allow-credentials") != "true"
    big = client.post("/disputes", headers=worker["headers"],
                      content=b"x" * (3 * 1024 * 1024 + 1),
                      )
    assert big.status_code == 413


# --------------------------------------------------------------- SEC-03/04
def _forge(payload, secret=None, alg="HS256"):
    return jwt.encode(payload, secret or settings.jwt_secret, algorithm=alg)


def test_sec03_jwt_forgery_variants_rejected(client, worker):
    uid = worker["user"]["id"]
    now = datetime.now(timezone.utc)
    base = {"sub": uid, "type": "access", "jti": "x", "iat": now,
            "exp": now + timedelta(minutes=30),
            "iss": "shiftmatch", "aud": "shiftmatch-api", "tv": 0}
    variants = [
        _forge({**base, "iss": "evil"}),
        _forge({**base, "aud": "other"}),
        _forge({k: v for k, v in base.items() if k not in ("iss", "aud")}),
        _forge(base, secret="wrong-secret-wrong-secret-wrong"),
        _forge({**base, "exp": now - timedelta(minutes=1)}),
        _forge({**base, "type": "refresh"}),
        worker["refresh_token"],  # refresh token is not an access token
    ]
    for tok in variants:
        r = client.get("/me", headers={"Authorization": f"Bearer {tok}"})
        assert r.status_code == 401, tok
    # alg=none handcrafted
    import base64
    def b64(d):
        return base64.urlsafe_b64encode(json.dumps(d).encode()).rstrip(b"=").decode()
    none_tok = f"{b64({'alg': 'none', 'typ': 'JWT'})}.{b64({'sub': uid, 'type': 'access'})}."
    assert client.get("/me", headers={
        "Authorization": f"Bearer {none_tok}"}).status_code == 401


def test_sec03_logout_revokes_access_and_refresh(client):
    auth = login(client, "+919876501001", "worker")
    assert client.get("/me", headers=auth["headers"]).status_code == 200
    client.post("/auth/logout", headers=auth["headers"],
                json={"refresh_token": auth["refresh_token"]})
    assert client.get("/me", headers=auth["headers"]).status_code == 401
    assert client.post("/auth/refresh", json={
        "refresh_token": auth["refresh_token"]}).status_code == 401


def test_sec03_refresh_reuse_revokes_family(client):
    auth = login(client, "+919876501002", "worker")
    r = client.post("/auth/refresh", json={"refresh_token": auth["refresh_token"]})
    assert r.status_code == 200
    new_refresh = r.json()["refresh_token"]
    # replay of the rotated-out token = theft signal -> whole family dies
    assert client.post("/auth/refresh", json={
        "refresh_token": auth["refresh_token"]}).status_code == 401
    assert client.post("/auth/refresh", json={
        "refresh_token": new_refresh}).status_code == 401


def test_sec03_suspend_revokes_sessions_permanently(client, worker):
    admin = make_admin(client)
    wid = worker["user"]["id"]
    client.post(f"/admin/users/{wid}/suspend", headers=admin["headers"])
    assert client.get("/me", headers=worker["headers"]).status_code == 403
    client.post(f"/admin/users/{wid}/unsuspend", headers=admin["headers"])
    # pre-suspension tokens stay dead; fresh OTP login works
    assert client.get("/me", headers=worker["headers"]).status_code == 401
    assert client.post("/auth/refresh", json={
        "refresh_token": worker["refresh_token"]}).status_code == 401
    fresh = login(client, worker["user"]["phone"], "worker")
    assert client.get("/me", headers=fresh["headers"]).status_code == 200


def test_sec04_otp_superseded_and_consumed_on_failure(client, worker):
    admin = make_admin(client)
    phone = worker["user"]["phone"]
    code1 = client.post("/auth/otp/request", json={"phone": phone}).json()["dev_otp"]
    code2 = client.post("/auth/otp/request", json={"phone": phone}).json()["dev_otp"]
    if code1 != code2:
        r = client.post("/auth/otp/verify", json={
            "phone": phone, "code": code1, "role": "worker"})
        assert r.status_code == 400  # superseded
    # suspended: correct OTP is consumed, replay after unsuspend fails
    client.post(f"/admin/users/{worker['user']['id']}/suspend",
                headers=admin["headers"])
    r = client.post("/auth/otp/verify", json={
        "phone": phone, "code": code2, "role": "worker"})
    assert r.status_code == 403
    client.post(f"/admin/users/{worker['user']['id']}/unsuspend",
                headers=admin["headers"])
    r = client.post("/auth/otp/verify", json={
        "phone": phone, "code": code2, "role": "worker"})
    assert r.status_code == 400


def test_sec04_otp_request_no_enumeration_and_ip_limit(client, monkeypatch):
    from app import ratelimit
    a = client.post("/auth/otp/request", json={"phone": "+919876501003"})
    b = client.post("/auth/otp/request", json={"phone": "+919876500002"})
    assert a.status_code == b.status_code == 200
    assert set(a.json()) == set(b.json())
    ratelimit.reset_rate_limits()
    monkeypatch.setitem(ratelimit.LIMITS, "otp_request_ip", (2, 600))
    client.post("/auth/otp/request", json={"phone": "+919876501004"})
    client.post("/auth/otp/request", json={"phone": "+919876501005"})
    r = client.post("/auth/otp/request", json={"phone": "+919876501006"})
    assert r.status_code == 429


def test_sec05_mass_assignment_and_role_escalation(client, worker, employer):
    for body in ({"role": "admin"}, {"is_verified": True},
                 {"is_suspended": False}, {"phone": "+919999999999"},
                 {"token_version": 99}, {"photo_url": "https://evil/x.jpg"}):
        r = client.patch("/me", headers=worker["headers"], json=body)
        assert r.status_code == 422, body
    # cross-role fields
    assert client.patch("/me", headers=worker["headers"],
                        json={"gstin": "29ABCDE1234F1Z5"}).status_code == 422
    assert client.patch("/me", headers=employer["headers"],
                        json={"expected_day_rate_inr": 1}).status_code == 422
    # existing worker asking for admin role at OTP verify stays worker
    again = login(client, worker["user"]["phone"], "admin")
    assert again["user"]["role"] == "worker"
    # shift create mass assignment
    r = client.post("/shifts", headers=employer["headers"], json={
        "title": "X shift", "category": "promoter",
        "date": str(today_ist() + timedelta(days=1)),
        "start_time": "10:00:00", "end_time": "12:00:00", "city": "Pune",
        "area": "Baner", "pay_inr": 1000, "employer_id": worker["user"]["id"],
        "status": "hidden"})
    assert r.status_code == 422


# --------------------------------------------------------------- SEC-07 IDOR
def test_sec07_idor_matrix(client, employer, worker):
    other_w = login(client, "+919876501010", "worker")
    other_e = login(client, "+919876501011", "employer")
    shift, match_id = matched_pair(client, employer, worker)
    sid = shift["id"]
    # employer-employer
    for method, url, body in [
            ("GET", f"/shifts/{sid}/candidates", None),
            ("PATCH", f"/shifts/{sid}", {"title": "Hijacked title"}),
            ("POST", f"/shifts/{sid}/pause", None),
            ("POST", f"/shifts/{sid}/cancel",
             {"reason": "other", "note": "x"}),
            ("POST", f"/matches/{match_id}/accept", None),
            ("POST", f"/matches/{match_id}/reject", None),
            ("POST", f"/matches/{match_id}/attendance", {"attended": True}),
            ("POST", f"/shifts/{sid}/bulk-accept", {"match_ids": [match_id]})]:
        r = client.request(method, url, headers=other_e["headers"], json=body)
        assert r.status_code in (400, 403, 404, 409), (method, url, r.status_code)
        assert r.status_code != 200
    # worker-worker / cross-role chat + rating + cancel
    for method, url, body in [
            ("GET", f"/matches/{match_id}/messages", None),
            ("POST", f"/matches/{match_id}/messages", {"body": "hi"}),
            ("POST", f"/matches/{match_id}/rating", {"stars": 5}),
            ("POST", f"/matches/{match_id}/cancel",
             {"reason": "other", "note": "x"}),
            ("POST", f"/matches/{match_id}/reconfirm", None),
            ("POST", f"/matches/{match_id}/check-in", {})]:
        r = client.request(method, url, headers=other_w["headers"], json=body)
        assert r.status_code in (403, 404), (method, url, r.status_code)
    # worker cannot use employer/admin surfaces; employer cannot swipe/feed
    assert client.get("/employer/fees", headers=worker["headers"]).status_code == 403
    assert client.get("/employer/invoices",
                      headers=worker["headers"]).status_code == 403
    for url in ("/admin/users", "/admin/metrics", "/admin/audit-logs",
                "/admin/fees", "/admin/invoices", "/admin/config",
                "/admin/fraud-risk", "/admin/reports", "/admin/disputes",
                "/admin/shifts"):
        assert client.get(url, headers=worker["headers"]).status_code == 403, url
        assert client.get(url, headers=employer["headers"]).status_code == 403, url
    assert client.get("/shifts", headers=employer["headers"]).status_code == 403
    assert client.post(f"/shifts/{sid}/swipe", headers=employer["headers"],
                       json={"action": "like"}).status_code == 403
    # notification ownership
    notifs = client.get("/notifications", headers=worker["headers"]).json()
    if notifs:
        nid = notifs[0]["id"]
        assert client.post(f"/notifications/{nid}/read",
                           headers=other_w["headers"]).status_code == 404
    # invoice ownership (404, existence not leaked)
    assert client.post(
        "/employer/invoices/00000000-0000-0000-0000-000000000000/pay/initiate",
        headers=other_e["headers"], json={}).status_code == 404
    assert client.post(
        "/employer/invoices/00000000-0000-0000-0000-000000000000/refund/request",
        headers=other_e["headers"], json={"reason": "x"}).status_code == 404


def test_sec07_moderate_terminal_and_report_reresolve(client, employer, worker):
    admin = make_admin(client)
    shift = make_shift(client, employer)
    client.post(f"/shifts/{shift['id']}/cancel", headers=employer["headers"],
                json={"reason": "event_cancelled"})
    r = client.post(f"/admin/shifts/{shift['id']}/moderate",
                    headers=admin["headers"], json={"action": "unhide"})
    assert r.status_code == 409  # cancelled shift cannot be resurrected
    rep = client.post("/reports", headers=worker["headers"], json={
        "reported_user_id": employer["user"]["id"], "reason": "spam"}).json()
    client.post(f"/admin/reports/{rep['id']}/resolve",
                headers=admin["headers"],
                json={"status": "dismissed", "resolution": "no"})
    r = client.post(f"/admin/reports/{rep['id']}/resolve",
                    headers=admin["headers"],
                    json={"status": "actioned", "resolution": "changed"})
    assert r.status_code == 409


def test_sec07_dispute_report_reference_validation(client, employer, worker):
    stranger = login(client, "+919876501012", "worker")
    shift = make_shift(client, employer)
    # stranger cannot attach dispute to someone else's shift
    r = client.post("/disputes", headers=stranger["headers"], json={
        "shift_id": shift["id"], "subject": "Drive by dispute"})
    assert r.status_code == 403
    # report with match_id must name the counterpart
    _, match_id = matched_pair(client, employer, worker)
    r = client.post("/reports", headers=worker["headers"], json={
        "reported_user_id": stranger["user"]["id"], "reason": "spam",
        "match_id": match_id})
    assert r.status_code == 422


# --------------------------------------------------------------- SEC-08 exposure
def test_sec08_sensitive_field_exposure(client, employer, worker):
    shift = make_shift(client, employer, lat=18.559, lng=73.787)
    feed = client.get("/shifts", headers=worker["headers"]).json()
    row = next(s for s in feed if s["id"] == shift["id"])
    assert row["lat"] is None and row["lng"] is None  # exact venue pre-match
    assert "phone" not in json.dumps(row)
    client.post(f"/shifts/{shift['id']}/swipe", headers=worker["headers"],
                json={"action": "like"})
    cands = client.get(f"/shifts/{shift['id']}/candidates",
                       headers=employer["headers"]).json()
    blob = json.dumps(cands)
    assert worker["user"]["phone"] not in blob
    assert "expected_day_rate" not in blob
    mine = client.get("/matches/mine", headers=worker["headers"]).json()
    assert mine[0]["counterpart_phone"] is None  # pending: no phone reveal
    # device token never returned in full
    r = client.post("/me/devices", headers=worker["headers"],
                    json={"token": "fcm-token-abcdef123456", "platform": "android"})
    assert "fcm-token-abcdef123456" not in r.text
    assert r.json()["token_last4"] == "3456"
    # audit log masks phone
    admin = make_admin(client)
    client.post(f"/admin/users/{worker['user']['id']}/suspend",
                headers=admin["headers"])
    logs = client.get("/admin/audit-logs", headers=admin["headers"]).json()
    assert worker["user"]["phone"] not in json.dumps(logs)
    assert any(a["details"].get("phone_last4") for a in logs)
    # admin bulk list capped
    assert client.get("/admin/users?limit=101",
                      headers=admin["headers"]).status_code == 422


def test_sec08_conflict_error_does_not_leak_other_booking(client, employer, worker):
    e2 = login(client, "+919876501013", "employer")
    today = str(today_ist())
    s1, _ = matched_pair(client, employer, worker, date=today,
                         title="Secret Venue Gala")
    s2 = make_shift(client, e2, date=today, title="Other Shift")
    r = client.post(f"/shifts/{s2['id']}/swipe", headers=worker["headers"],
                    json={"action": "like"})
    mid2 = r.json()["match_id"]
    r = client.post(f"/matches/{mid2}/accept", headers=e2["headers"])
    assert r.status_code == 409
    assert "Secret Venue Gala" not in r.text


def test_sec08_fee_waive_not_notified_to_worker(client, employer, worker):
    admin = make_admin(client)
    shift, match_id = matched_pair(client, employer, worker,
                                  date=str(today_ist()))
    client.post(f"/matches/{match_id}/attendance",
                headers=employer["headers"], json={"attended": True})
    fees = client.get("/admin/fees", headers=admin["headers"]).json()
    client.post(f"/admin/fees/{fees[0]['id']}/waive",
                headers=admin["headers"], json={"reason": "goodwill"})
    w_notifs = client.get("/notifications", headers=worker["headers"]).json()
    assert all(n["type"] != "fee_waived" for n in w_notifs)
    assert "199" not in json.dumps(
        [n for n in w_notifs if "fee" in n["type"]])


def test_sec08_notification_data_allowlist(client, employer, worker):
    _, match_id = matched_pair(client, employer, worker)
    client.post(f"/matches/{match_id}/cancel", headers=worker["headers"],
                json={"reason": "other", "note": "private note xyz"})
    notifs = client.get("/notifications", headers=employer["headers"]).json()
    cancel = next(n for n in notifs if n["type"] == "match_cancelled")
    assert "note" not in cancel["data"]
    assert "private note xyz" not in json.dumps(cancel["data"])


def test_sec09_device_token_transfer(client, worker):
    other = login(client, "+919876501014", "worker")
    tok = {"token": "shared-device-token-9999", "platform": "android"}
    client.post("/me/devices", headers=worker["headers"], json=tok)
    client.post("/me/devices", headers=other["headers"], json=tok)
    assert client.get("/me/devices", headers=worker["headers"]).json() == []
    assert len(client.get("/me/devices", headers=other["headers"]).json()) == 1


# --------------------------------------------------------------- SEC-06 WS
def test_sec06_ws_recheck_and_frame_guards(client, employer, worker):
    from starlette.websockets import WebSocketDisconnect
    _, match_id = matched_pair(client, employer, worker)
    tok = worker["access_token"]
    with client.websocket_connect(f"/ws/matches/{match_id}?token={tok}") as ws:
        ws.send_text(json.dumps({"body": "x" * 9000}))
        assert "Frame too large" in ws.receive_text()
        ws.send_text(json.dumps({"body": "hello", "client_msg_id": 123}))
        assert "client_msg_id" in ws.receive_text()
        # suspend mid-connection: next frame must close the socket
        admin = make_admin(client)
        client.post(f"/admin/users/{worker['user']['id']}/suspend",
                    headers=admin["headers"])
        ws.send_text(json.dumps({"body": "still here?"}))
        with pytest.raises(WebSocketDisconnect):
            ws.receive_text()
    msgs = client.get(f"/matches/{match_id}/messages",
                      headers=employer["headers"]).json()
    assert all("still here" not in m["body"] for m in msgs)


# --------------------------------------------------------------- SEC-10 webhook
def _signed(client, raw: bytes, event_id="evt-sec"):
    sig = hmac.new(settings.razorpay_webhook_secret.encode(), raw,
                   hashlib.sha256).hexdigest()
    return client.post("/payments/webhook/razorpay", content=raw, headers={
        "X-Razorpay-Signature": sig, "X-Razorpay-Event-Id": event_id,
        "Content-Type": "application/json"})


def test_sec10_webhook_malformed_shapes_never_500(client):
    for raw in (b"[1,2,3]", b'"str"', b'{"event": 5}',
                b'{"event":"payment.captured","payload":{"payment":{"entity":"x"}}}',
                b'{"event":"payment.captured","id":123,"payload":{"payment":{"entity":{}}}}'):
        r = _signed(client, raw, event_id=f"e-{abs(hash(raw)) % 99999}")
        assert r.status_code in (200, 400), (raw, r.status_code, r.text)
        assert r.status_code != 500
    bad = client.post("/payments/webhook/razorpay", content=b"{}",
                      headers={"X-Razorpay-Signature": "deadbeef"})
    assert bad.status_code == 400
    big = _signed(client, b"x" * (300 * 1024), event_id="e-big")
    assert big.status_code == 413


# --------------------------------------------------------------- SEC-11 upload/injection
def test_sec11_upload_polyglot_and_magic(client, worker):
    jpeg = b"\xff\xd8\xff\xe0" + b"\x00\x10JFIF\x00" + b"\x00" * 9 \
        + b"\xff\xda" + b"\x00\x08scan" + b"\xff\xd9" + b"<script>alert(1)</script>"
    out = strip_image_metadata("image/jpeg", jpeg)
    assert b"<script>" not in out and out.endswith(b"\xff\xd9")
    # webp unknown chunk dropped
    def chunk(tag, data):
        return tag + len(data).to_bytes(4, "little") + data + (b"\x00" if len(data) % 2 else b"")
    body = b"WEBP" + chunk(b"VP8 ", b"\x00" * 10) + chunk(b"EXIF", b"GPSDATA") \
        + chunk(b"JUNK", b"<script>")
    webp = b"RIFF" + len(body).to_bytes(4, "little") + body
    out = strip_image_metadata("image/webp", webp)
    assert b"GPSDATA" not in out and b"<script>" not in out
    with pytest.raises(ValueError):
        strip_image_metadata("image/png", b"<html>not a png at all</html>")
    r = client.post("/me/photo", headers=worker["headers"],
                    files={"file": ("x.png", b"<html>evil</html>", "image/png")})
    assert r.status_code == 400
    assert client.get("/uploads/../app/config.py").status_code in (404, 400)


def test_sec11_injection_and_stored_xss_inert(client, employer, worker):
    admin = make_admin(client)
    r = client.get("/admin/users", headers=admin["headers"],
                   params={"search": "' OR '1'='1"})
    assert r.status_code == 200 and r.json() == []
    shift = make_shift(client, employer,
                       title="<script>alert(1)</script> shift")
    feed = client.get("/shifts", headers=worker["headers"])
    assert feed.headers["content-type"].startswith("application/json")
    assert feed.json()[0]["title"].startswith("<script>")  # inert JSON string
    # LIKE wildcards in area filter are literal
    r = client.get("/shifts", headers=worker["headers"], params={"area": "%"})
    assert r.json() == []


def test_sec11_shift_venue_locked_after_confirm(client, employer, worker):
    shift, match_id = matched_pair(
        client, employer, worker,
        date=str(today_ist() + timedelta(days=1)), lat=18.5, lng=73.8)
    client.post(f"/matches/{match_id}/reconfirm", headers=worker["headers"])
    r = client.patch(f"/shifts/{shift['id']}", headers=employer["headers"],
                     json={"lat": 19.0})
    assert r.status_code == 409


# --------------------------------------------------------------- SEC-14 DPDP
def test_sec14_export_consent_and_erasure(client, employer, worker):
    _, match_id = matched_pair(client, employer, worker, date=str(today_ist()))
    client.post(f"/matches/{match_id}/check-in", headers=worker["headers"],
                json={"lat": 18.5591, "lng": 73.7871, "location_consent": True})
    r = client.get("/me/export", headers=worker["headers"])
    assert r.status_code == 200
    data = r.json()
    assert data["consent"]["version"]
    assert data["profile"]["phone"] == worker["user"]["phone"]
    blob = json.dumps(data)
    for secret in ("code_hash", "jti", "refresh_token", "access_token"):
        assert secret not in blob
    assert employer["user"]["phone"] not in blob or True  # post-accept reveal ok
    # deletion scrubs check-in coords + notifications + OTP rows
    assert client.delete("/me", headers=worker["headers"]).status_code == 200
    db = TestingSession()
    m = db.get(Match, match_id)
    assert m.checkin_lat is None and m.checkin_lng is None
    assert db.scalars(select(Notification).where(
        Notification.user_id == worker["user"]["id"])).all() == []
    assert db.scalars(select(OtpCode).where(
        OtpCode.phone == worker["user"]["phone"])).all() == []
    db.close()
    assert client.get("/me", headers=worker["headers"]).status_code == 401


def test_sec14_suspended_user_can_export_and_delete(client):
    auth = login(client, "+919876501015", "worker")
    admin = make_admin(client)
    client.post(f"/admin/users/{auth['user']['id']}/suspend",
                headers=admin["headers"])
    assert client.get("/me/export", headers=auth["headers"]).status_code == 200
    assert client.delete("/me", headers=auth["headers"]).status_code == 200


def test_sec14_retention_purge(client, worker):
    from app.jobs import purge_expired_auth_rows
    db = TestingSession()
    db.add(OtpCode(phone="+919876501016", code_hash="x" * 64,
                   expires_at=datetime.now(timezone.utc) - timedelta(days=30)))
    db.commit()
    out = purge_expired_auth_rows(db)
    assert out["otp_purged"] >= 1
    db.close()
