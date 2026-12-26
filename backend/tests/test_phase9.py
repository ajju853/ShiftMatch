"""Phase 9: third-party integrations (sandbox/mock adapters) + P1 APIs.

No real network: MSG91/Razorpay/FCM/S3 adapters are tested with mocked
httpx transports. Contract checks assert exact field sets + error envelope.
"""
import hashlib
import hmac
import json
from datetime import timedelta
from types import SimpleNamespace

import httpx
import pytest
from sqlalchemy import select

from app.config import get_settings
from app.errors import ALL_CODES
from app.geo import centroid_for_area, coarse_coord, distance_to_area_km, haversine_km
from app.models import DeviceToken, Match, MatchStatus, Role, User
from app.payments import RazorpayAdapter, RazorpaySandboxAdapter, get_payment_provider
from app.push import FCMAdapter, FCMStubAdapter, get_push_provider
from app.sms import DevSmsAdapter, Msg91Adapter, get_sms_provider
from app.storage import S3StorageAdapter, get_storage, strip_image_metadata
from app.timeutil import today_ist
from tests.conftest import TestingSession, login, make_shift
from tests.test_contracts import check, check_error, make_admin

REPORT = {"id": "str", "reporter_id": "str", "reported_user_id": "str",
          "match_id": "str?", "shift_id": "str?", "reason": "str",
          "description": "str", "status": "str", "resolution": "str?",
          "created_at": "str"}
BLOCK = {"blocker_id": "str", "blocked_user_id": "str", "created_at": "str"}
DEVICE = {"id": "str", "platform": "str", "token_last4": "str",
          "failure_count": "int", "last_seen_at": "str", "created_at": "str"}
CONFIG = {"key": "str", "value": "int", "default_value": "int",
          "source": "str", "updated_at": "str?"}
FRAUD = {"user_id": "str", "role": "str", "phone_masked": "str",
         "risk_score": "int", "signals": "list", "cancellation_count": "int",
         "late_cancellation_count": "int", "report_count": "int",
         "device_count": "int", "shared_device_user_count": "int"}


def swipe(client, worker, shift_id, action="like"):
    r = client.post(f"/shifts/{shift_id}/swipe", headers=worker["headers"],
                    json={"action": action})
    assert r.status_code == 200, r.text
    return r.json()


def mock_client(handler):
    return httpx.Client(transport=httpx.MockTransport(handler))


# --------------------------------------------------------------- SMS
def test_sms_dev_adapter_logs_and_sends_nothing():
    assert DevSmsAdapter().send_otp("+919876500002", "123456") is False
    assert get_sms_provider().name == "dev"  # no key in test env


def test_sms_msg91_adapter_shape_mocked_http():
    seen = {}

    def handler(request):
        seen["url"] = str(request.url)
        seen["authkey"] = request.headers.get("authkey")
        return httpx.Response(200, json={"type": "success"})

    adapter = Msg91Adapter("test-auth-key", "dlt-template-1",
                           client=mock_client(handler))
    assert adapter.send_otp("+919876500002", "123456") is True
    assert "control.msg91.com/api/v5/otp" in seen["url"]
    assert "template_id=dlt-template-1" in seen["url"]
    assert "mobile=919876500002" in seen["url"]
    assert "otp=123456" in seen["url"]
    assert seen["authkey"] == "test-auth-key"


def test_sms_msg91_failure_and_unconfigured():
    adapter = Msg91Adapter("k", "t", client=mock_client(
        lambda req: httpx.Response(500, json={})))
    assert adapter.send_otp("+919876500002", "123456") is False
    assert Msg91Adapter("", "").send_otp("+919876500002", "123456") is False


def test_sms_selection_by_env():
    s = SimpleNamespace(sms_provider="msg91", msg91_auth_key="k",
                        msg91_api_key="", msg91_otp_template_id="t",
                        msg91_template_id="", msg91_sender_id="")
    assert isinstance(get_sms_provider(s), Msg91Adapter)
    s.sms_provider = "dev"
    assert isinstance(get_sms_provider(s), DevSmsAdapter)
    s.sms_provider = "auto"
    assert isinstance(get_sms_provider(s), Msg91Adapter)  # key present


# --------------------------------------------------------------- Razorpay
def test_razorpay_sandbox_order_and_webhook_shape():
    adapter = RazorpaySandboxAdapter(key_id="rzp_test_x", webhook_secret="whsec")
    order = adapter.create_order(235, "invoice_abc")
    assert order["amount"] == 23500 and order["currency"] == "INR"
    assert order["id"].startswith("order_sandbox_") and order["sandbox"] is True
    assert order["key_id"] == "rzp_test_x"
    body = b'{"event":"payment.captured"}'
    sig = hmac.new(b"whsec", body, hashlib.sha256).hexdigest()
    assert adapter.verify_webhook_signature(body, sig) is True
    assert adapter.verify_webhook_signature(body, "bad") is False
    assert adapter.verify_webhook_signature(body, "") is False
    refund = adapter.refund("pay_1", 235)
    assert refund["amount"] == 23500 and refund["status"] == "processed"
    assert get_payment_provider().name == "razorpay_sandbox"


def test_razorpay_real_adapter_shape_mocked_http():
    seen = []

    def handler(request):
        seen.append((request.method, str(request.url),
                     json.loads(request.content),
                     request.headers.get("authorization", "")))
        if request.url.path.endswith("/orders"):
            return httpx.Response(200, json={
                "id": "order_real123", "entity": "order", "amount": 23500,
                "currency": "INR", "status": "created"})
        return httpx.Response(200, json={
            "id": "rfnd_1", "entity": "refund", "amount": 23500,
            "status": "processed"})

    adapter = RazorpayAdapter("rzp_test_key", "secret", "whsec",
                              client=mock_client(handler))
    order = adapter.create_order(235, "invoice_abc")
    assert order["id"] == "order_real123" and order["sandbox"] is False
    assert seen[0][1] == "https://api.razorpay.com/v1/orders"
    assert seen[0][2] == {"amount": 23500, "currency": "INR",
                          "receipt": "invoice_abc", "payment_capture": 1}
    assert seen[0][3].startswith("Basic ")
    refund = adapter.refund("pay_9", 235)
    assert refund["id"] == "rfnd_1"
    assert seen[1][1].endswith("/payments/pay_9/refund")
    assert seen[1][2] == {"amount": 23500}
    with pytest.raises(ValueError):
        adapter.refund(None, 100)


# --------------------------------------------------------------- Push
def test_fcm_adapter_shape_mocked_http():
    seen = {}

    def handler(request):
        seen["url"] = str(request.url)
        seen["auth"] = request.headers.get("authorization")
        seen["payload"] = json.loads(request.content)
        return httpx.Response(200, json={"success": 1, "failure": 0})

    adapter = FCMAdapter("server-key", project_id="proj",
                         client=mock_client(handler))
    assert adapter.send_to_token("tok123", "Hi", "Body", {"match_id": "m1"}) is True
    assert seen["url"] == "https://fcm.googleapis.com/fcm/send"
    assert seen["auth"] == "key=server-key"
    assert seen["payload"]["to"] == "tok123"
    assert seen["payload"]["notification"] == {"title": "Hi", "body": "Body"}
    assert seen["payload"]["data"] == {"match_id": "m1"}


def test_fcm_failure_recorded_not_fatal(client, employer, worker, monkeypatch):
    # Register device, then make provider fail: notification still created,
    # push_status=failed, device failure_count increments.
    r = client.post("/me/devices", headers=worker["headers"],
                    json={"token": "device-token-aaaa", "platform": "android"})
    assert r.status_code == 201, r.text
    check(r.json(), DEVICE)
    assert r.json()["token_last4"] == "aaaa"
    assert "device-token-aaaa" not in r.text  # full token never returned

    class FailingPush:
        name = "fcm"

        def send_to_token(self, *a):
            return False

        def send(self, *a):
            return False

    monkeypatch.setattr("app.notify.get_push_provider", lambda: FailingPush())
    shift = make_shift(client, employer)
    swipe(client, worker, shift["id"])
    match_id = client.get(f"/shifts/{shift['id']}/candidates",
                          headers=employer["headers"]).json()[0]["match_id"]
    r = client.post(f"/matches/{match_id}/accept", headers=employer["headers"])
    assert r.status_code == 200, r.text
    notifs = client.get("/notifications", headers=worker["headers"]).json()
    accepted = [n for n in notifs if n["type"] == "match_accepted"]
    assert accepted and accepted[0]["push_status"] == "failed"
    assert accepted[0]["push_error"]
    devices = client.get("/me/devices", headers=worker["headers"]).json()
    assert devices[0]["failure_count"] == 1
    # delete device
    r = client.request("DELETE", "/me/devices", headers=worker["headers"],
                       json={"token": "device-token-aaaa"})
    assert r.status_code == 200
    assert client.get("/me/devices", headers=worker["headers"]).json() == []


def test_push_stub_and_no_device_status(client, employer, worker):
    assert isinstance(get_push_provider(), FCMStubAdapter)
    shift = make_shift(client, employer)
    swipe(client, worker, shift["id"])
    notifs = client.get("/notifications", headers=employer["headers"]).json()
    assert notifs and notifs[0]["push_status"] == "no_device"
    # with device + stub -> sent
    client.post("/me/devices", headers=employer["headers"],
                json={"token": "employer-token-zzzz", "platform": "ios"})
    worker2 = login(client, "+919876500777", "worker")
    swipe(client, worker2, shift["id"])
    notifs = client.get("/notifications", headers=employer["headers"]).json()
    assert notifs[0]["push_status"] == "sent"


def test_device_registration_authz_and_validation(client, worker):
    check_error(client.post("/me/devices", json={"token": "x" * 20}),
                401, "AUTHENTICATION_REQUIRED")
    check_error(client.post("/me/devices", headers=worker["headers"],
                            json={"token": "short"}), 422, "VALIDATION_ERROR")
    check_error(client.post("/me/devices", headers=worker["headers"],
                            json={"token": "x" * 20, "platform": "windows"}),
                422, "VALIDATION_ERROR")
    # idempotent re-register
    for _ in range(2):
        r = client.post("/me/devices", headers=worker["headers"],
                        json={"token": "same-token-1234", "platform": "web"})
        assert r.status_code == 201
    assert len(client.get("/me/devices", headers=worker["headers"]).json()) == 1


# --------------------------------------------------------------- Storage
def _jpeg_with_exif():
    app1 = b"\xff\xe1" + (16).to_bytes(2, "big") + b"Exif\x00\x00" + b"GPSDATA!"
    sos = b"\xff\xda" + b"\x00\x08\x01\x01\x00\x00\x3f\x00" + b"\x11\x22\xff\xd9"
    return b"\xff\xd8" + app1 + sos


def _png_with_text():
    def chunk(ctype, data):
        crc = b"\x00\x00\x00\x00"
        return len(data).to_bytes(4, "big") + ctype + data + crc
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", b"\x00" * 13)
            + chunk(b"tEXt", b"GPS\x00secret-location")
            + chunk(b"eXIf", b"exifdata") + chunk(b"IEND", b""))


def test_exif_strip_jpeg_png_webp():
    out = strip_image_metadata("image/jpeg", _jpeg_with_exif())
    assert b"Exif" not in out and b"GPSDATA" not in out
    assert out.startswith(b"\xff\xd8") and b"\xff\xda" in out
    out = strip_image_metadata("image/png", _png_with_text())
    assert b"secret-location" not in out and b"exifdata" not in out
    assert b"IHDR" in out and b"IEND" in out
    # webp with EXIF chunk
    def wchunk(ctype, data):
        return ctype + len(data).to_bytes(4, "little") + data + (b"\x00" if len(data) % 2 else b"")
    body = wchunk(b"VP8 ", b"\x00" * 10) + wchunk(b"EXIF", b"gpsdata!")
    webp = b"RIFF" + (4 + len(body)).to_bytes(4, "little") + b"WEBP" + body
    out = strip_image_metadata("image/webp", webp)
    assert b"gpsdata" not in out and b"VP8 " in out
    with pytest.raises(ValueError):
        strip_image_metadata("image/png", b"not a png at all......")


def test_photo_upload_strips_metadata_and_rejects_spoof(client, worker, tmp_path, monkeypatch):
    monkeypatch.setattr("app.routers.users.get_storage",
                        lambda: __import__("app.storage", fromlist=["x"])
                        .LocalStorageAdapter(str(tmp_path)))
    r = client.post("/me/photo", headers=worker["headers"],
                    files={"file": ("a.jpg", _jpeg_with_exif(), "image/jpeg")})
    assert r.status_code == 200, r.text
    saved = list(tmp_path.iterdir())
    assert len(saved) == 1 and b"GPSDATA" not in saved[0].read_bytes()
    # spoofed content type
    check_error(client.post("/me/photo", headers=worker["headers"],
                            files={"file": ("a.png", b"plain text here....", "image/png")}),
                400, "VALIDATION_ERROR")


def test_s3_adapter_shape_mocked_http():
    seen = {}

    def handler(request):
        seen["method"] = request.method
        seen["url"] = str(request.url)
        seen["auth"] = request.headers.get("authorization", "")
        seen["body"] = request.content
        return httpx.Response(200)

    adapter = S3StorageAdapter(
        bucket="shiftmatch-photos", region="ap-south-1",
        access_key_id="AKIDEXAMPLE", secret_access_key="secret",
        client=mock_client(handler))
    url = adapter.save("user1", "image/png", b"\x89PNGdata")
    assert seen["method"] == "PUT"
    assert seen["url"].startswith(
        "https://shiftmatch-photos.s3.ap-south-1.amazonaws.com/photos/user1_")
    assert seen["auth"].startswith("AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE/")
    assert "SignedHeaders=" in seen["auth"] and "Signature=" in seen["auth"]
    assert url == seen["url"]
    with pytest.raises(RuntimeError):
        S3StorageAdapter(bucket="").save("u", "image/png", b"x")
    assert get_storage().name == "local"


# --------------------------------------------------------------- Geo
def test_geo_haversine_and_centroids():
    baner = centroid_for_area("Baner")
    hinjewadi = centroid_for_area("hinjewadi phase 2")
    assert baner and hinjewadi
    d = haversine_km(*baner, *hinjewadi)
    assert 4 < d < 8  # Baner-Hinjewadi ~5-6 km
    assert haversine_km(*baner, *baner) == 0
    assert centroid_for_area("Nowhereville") is None
    assert distance_to_area_km(None, None, "Baner") is None
    assert distance_to_area_km(baner[0], baner[1], "Baner") == 0.0
    assert coarse_coord(18.5590123) == 18.559


def test_feed_distance_km_and_exact_venue_privacy(client, employer, worker):
    shift = make_shift(client, employer, area="Baner", lat=18.5590, lng=73.7868)
    # owner sees exact coords
    assert shift["lat"] == 18.5590
    # worker feed: distance to area centroid, exact coords hidden
    r = client.get("/shifts?lat=18.5912&lng=73.7389", headers=worker["headers"])
    assert r.status_code == 200, r.text
    item = r.json()[0]
    assert item["lat"] is None and item["lng"] is None
    assert item["distance_km"] is not None and 4 < item["distance_km"] < 8
    # no location -> distance null
    item = client.get("/shifts", headers=worker["headers"]).json()[0]
    assert item["distance_km"] is None
    # half location -> 422 envelope
    check_error(client.get("/shifts?lat=18.5", headers=worker["headers"]),
                422, "VALIDATION_ERROR")
    # get_shift as worker: exact hidden; after accept, MatchOut reveals
    got = client.get(f"/shifts/{shift['id']}", headers=worker["headers"]).json()
    assert got["lat"] is None
    match_id = swipe(client, worker, shift["id"])["match_id"]
    client.post(f"/matches/{match_id}/accept", headers=employer["headers"])
    mine = client.get("/matches/mine", headers=worker["headers"]).json()
    assert mine[0]["shift"]["lat"] == 18.5590


# --------------------------------------------------------------- Report/block
def test_report_flow_and_admin_queue(client, employer, worker):
    admin = make_admin(client)
    r = client.post("/reports", headers=worker["headers"], json={
        "reported_user_id": employer["user"]["id"], "reason": "harassment",
        "description": "bad behaviour"})
    assert r.status_code == 201, r.text
    check(r.json(), REPORT)
    report_id = r.json()["id"]
    # duplicate open report same reason -> 409
    check_error(client.post("/reports", headers=worker["headers"], json={
        "reported_user_id": employer["user"]["id"], "reason": "harassment"}),
        409, "REPORT_ALREADY_OPEN")
    # self report / unknown user / unauth
    check_error(client.post("/reports", headers=worker["headers"], json={
        "reported_user_id": worker["user"]["id"], "reason": "spam"}),
        422, "VALIDATION_ERROR")
    check_error(client.post("/reports", headers=worker["headers"], json={
        "reported_user_id": "nope", "reason": "spam"}), 404, "RESOURCE_NOT_FOUND")
    check_error(client.post("/reports", json={
        "reported_user_id": employer["user"]["id"], "reason": "spam"}),
        401, "AUTHENTICATION_REQUIRED")
    mine = client.get("/reports/mine", headers=worker["headers"]).json()
    assert len(mine) == 1 and mine[0]["id"] == report_id
    # admin queue + resolve; non-admin denied
    check_error(client.get("/admin/reports", headers=worker["headers"]),
                403, "PERMISSION_DENIED")
    rows = client.get("/admin/reports?status=open", headers=admin["headers"]).json()
    assert len(rows) == 1
    r = client.post(f"/admin/reports/{report_id}/resolve",
                    headers=admin["headers"],
                    json={"status": "actioned", "resolution": "warned"})
    assert r.status_code == 200 and r.json()["status"] == "actioned"
    check(r.json(), REPORT)


def test_block_excludes_chat_swipe_feed_accept(client, employer, worker):
    shift = make_shift(client, employer)
    match_id = swipe(client, worker, shift["id"])["match_id"]
    client.post(f"/matches/{match_id}/accept", headers=employer["headers"])
    r = client.post(f"/matches/{match_id}/messages", headers=worker["headers"],
                    json={"body": "hello"})
    assert r.status_code == 201
    # worker blocks employer -> chat closed both ways
    r = client.post(f"/users/{employer['user']['id']}/block",
                    headers=worker["headers"])
    assert r.status_code == 200, r.text
    check(r.json(), BLOCK)
    check_error(client.post(f"/matches/{match_id}/messages",
                            headers=worker["headers"], json={"body": "hi"}),
                403, "USER_BLOCKED")
    check_error(client.post(f"/matches/{match_id}/messages",
                            headers=employer["headers"], json={"body": "hi"}),
                403, "USER_BLOCKED")
    check_error(client.get(f"/matches/{match_id}/messages",
                           headers=worker["headers"]), 403, "USER_BLOCKED")
    # feed excludes blocked employer; swipe blocked
    shift2 = make_shift(client, employer, title="Another shift here")
    feed = client.get("/shifts", headers=worker["headers"]).json()
    assert all(s["id"] != shift2["id"] for s in feed)
    check_error(client.post(f"/shifts/{shift2['id']}/swipe",
                            headers=worker["headers"], json={"action": "like"}),
                403, "USER_BLOCKED")
    # blocks list + unblock restores chat
    blocks = client.get("/me/blocks", headers=worker["headers"]).json()
    assert len(blocks) == 1
    check(blocks[0], BLOCK)
    r = client.request("DELETE", f"/users/{employer['user']['id']}/block",
                       headers=worker["headers"])
    assert r.status_code == 200
    r = client.post(f"/matches/{match_id}/messages", headers=worker["headers"],
                    json={"body": "back"})
    assert r.status_code == 201
    # self-block / admin-block guards
    check_error(client.post(f"/users/{worker['user']['id']}/block",
                            headers=worker["headers"]), 422, "VALIDATION_ERROR")


def test_block_prevents_accept_and_candidates(client, employer, worker):
    shift = make_shift(client, employer)
    match_id = swipe(client, worker, shift["id"])["match_id"]
    client.post(f"/users/{worker['user']['id']}/block", headers=employer["headers"])
    cands = client.get(f"/shifts/{shift['id']}/candidates",
                       headers=employer["headers"]).json()
    assert cands == []
    check_error(client.post(f"/matches/{match_id}/accept",
                            headers=employer["headers"]), 403, "USER_BLOCKED")


# --------------------------------------------------------------- Pause/resume
def test_shift_pause_resume(client, employer, worker):
    shift = make_shift(client, employer)
    match_id = swipe(client, worker, shift["id"])["match_id"]
    # worker cannot pause
    check_error(client.post(f"/shifts/{shift['id']}/pause",
                            headers=worker["headers"]), 403, "PERMISSION_DENIED")
    r = client.post(f"/shifts/{shift['id']}/pause", headers=employer["headers"])
    assert r.status_code == 200 and r.json()["status"] == "paused"
    # feed excludes, swipe + accept blocked with SHIFT_PAUSED
    assert client.get("/shifts", headers=worker["headers"]).json() == []
    worker2 = login(client, "+919876500778", "worker")
    check_error(client.post(f"/shifts/{shift['id']}/swipe",
                            headers=worker2["headers"], json={"action": "like"}),
                409, "SHIFT_PAUSED")
    check_error(client.post(f"/matches/{match_id}/accept",
                            headers=employer["headers"]), 409, "SHIFT_PAUSED")
    # double pause / resume flow
    check_error(client.post(f"/shifts/{shift['id']}/pause",
                            headers=employer["headers"]), 409, "SHIFT_NOT_OPEN")
    r = client.post(f"/shifts/{shift['id']}/resume", headers=employer["headers"])
    assert r.status_code == 200 and r.json()["status"] == "open"
    check_error(client.post(f"/shifts/{shift['id']}/resume",
                            headers=employer["headers"]), 409, "SHIFT_PAUSED")
    # accept works again; worker notified of pause+resume
    r = client.post(f"/matches/{match_id}/accept", headers=employer["headers"])
    assert r.status_code == 200
    types = [n["type"] for n in
             client.get("/notifications", headers=worker["headers"]).json()]
    assert "shift_paused" in types and "shift_resumed" in types


# --------------------------------------------------------------- Check-in/out
def test_check_in_out_flow(client, employer, worker):
    shift = make_shift(client, employer, date=str(today_ist()),
                       start_time="00:00:00")
    match_id = swipe(client, worker, shift["id"])["match_id"]
    # pending match cannot check in
    check_error(client.post(f"/matches/{match_id}/check-in",
                            headers=worker["headers"], json={}),
                409, "CHECKIN_INVALID_STATE")
    client.post(f"/matches/{match_id}/accept", headers=employer["headers"])
    # employer cannot check in for worker
    check_error(client.post(f"/matches/{match_id}/check-in",
                            headers=employer["headers"], json={}),
                403, "PERMISSION_DENIED")
    # location without consent -> 422; half location -> 422
    check_error(client.post(f"/matches/{match_id}/check-in",
                            headers=worker["headers"],
                            json={"lat": 18.5590123, "lng": 73.7868123}),
                422, "VALIDATION_ERROR")
    check_error(client.post(f"/matches/{match_id}/check-in",
                            headers=worker["headers"],
                            json={"lat": 18.5, "location_consent": True}),
                422, "VALIDATION_ERROR")
    r = client.post(f"/matches/{match_id}/check-in", headers=worker["headers"],
                    json={"lat": 18.5590123, "lng": 73.7868123,
                          "location_consent": True})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["checked_in_at"] and body["checked_out_at"] is None
    assert body["checkin_lat"] == 18.559 and body["checkin_lng"] == 73.787  # coarse
    # employer sees check-in
    mine = client.get("/matches/mine", headers=employer["headers"]).json()
    assert mine[0]["checked_in_at"] == body["checked_in_at"]
    # double check-in blocked; checkout works once
    check_error(client.post(f"/matches/{match_id}/check-in",
                            headers=worker["headers"], json={}),
                409, "CHECKIN_INVALID_STATE")
    r = client.post(f"/matches/{match_id}/check-out", headers=worker["headers"])
    assert r.status_code == 200 and r.json()["checked_out_at"]
    check_error(client.post(f"/matches/{match_id}/check-out",
                            headers=worker["headers"]), 409, "CHECKIN_INVALID_STATE")
    types = [n["type"] for n in
             client.get("/notifications", headers=employer["headers"]).json()]
    assert "worker_checked_in" in types and "worker_checked_out" in types


def test_check_in_wrong_day_and_no_location(client, employer, worker):
    shift = make_shift(client, employer)  # tomorrow
    match_id = swipe(client, worker, shift["id"])["match_id"]
    client.post(f"/matches/{match_id}/accept", headers=employer["headers"])
    check_error(client.post(f"/matches/{match_id}/check-in",
                            headers=worker["headers"], json={}),
                409, "CHECKIN_INVALID_STATE")
    check_error(client.post(f"/matches/{match_id}/check-out",
                            headers=worker["headers"]), 409, "CHECKIN_INVALID_STATE")


# --------------------------------------------------------------- GST
def _attended_invoice(client, employer, worker):
    shift = make_shift(client, employer, date=str(today_ist()),
                       start_time="00:00:00")
    match_id = swipe(client, worker, shift["id"])["match_id"]
    client.post(f"/matches/{match_id}/accept", headers=employer["headers"])
    client.post(f"/matches/{match_id}/attendance", headers=employer["headers"],
                json={"attended": True})
    invoices = client.get("/employer/invoices", headers=employer["headers"]).json()
    assert len(invoices) == 1
    return invoices[0]


def test_gst_invoice_breakup_and_payment_total(client, employer, worker):
    # invalid GSTIN rejected; worker cannot set GSTIN
    check_error(client.patch("/me", headers=employer["headers"],
                             json={"gstin": "NOTAGSTIN12345"}),
                422, "VALIDATION_ERROR")
    check_error(client.patch("/me", headers=worker["headers"],
                             json={"gstin": "27AAAPL1234C1Z5"}),
                422, "VALIDATION_ERROR")
    r = client.patch("/me", headers=employer["headers"],
                     json={"gstin": "27aaapl1234c1z5"})
    assert r.status_code == 200 and r.json()["gstin"] == "27AAAPL1234C1Z5"

    invoice = _attended_invoice(client, employer, worker)
    fee = get_settings().fee_per_filled_shift_inr
    assert invoice["amount_inr"] == fee
    assert invoice["taxable_amount_inr"] == fee
    assert invoice["gstin"] == "27AAAPL1234C1Z5"
    assert invoice["gst_rate_percent"] == 18
    assert invoice["gst_amount_inr"] == round(fee * 0.18)
    assert invoice["total_amount_inr"] == fee + round(fee * 0.18)
    assert invoice["gst_note"] and "CA review" in invoice["gst_note"]

    r = client.post(f"/employer/invoices/{invoice['id']}/pay/initiate",
                    headers=employer["headers"], json={})
    assert r.status_code == 200, r.text
    pay = r.json()
    assert pay["amount_inr"] == invoice["total_amount_inr"]
    assert pay["amount_paise"] == invoice["total_amount_inr"] * 100
    assert pay["taxable_amount_inr"] == fee
    assert pay["gst_amount_inr"] == invoice["gst_amount_inr"]
    assert pay["sandbox"] is True

    # webhook with GST-inclusive amount pays; fee-only amount quarantines
    from app.payments import sign_webhook_payload
    payload = {"event": "payment.captured", "id": "evt_gst_1",
               "payload": {"payment": {"entity": {
                   "id": "pay_gst", "order_id": pay["provider_order_id"],
                   "amount": fee * 100, "currency": "INR",
                   "status": "captured"}}}}
    raw = json.dumps(payload).encode()
    r = client.post("/payments/webhook/razorpay", content=raw, headers={
        "X-Razorpay-Signature": sign_webhook_payload(raw)})
    assert r.json()["status"] == "quarantined_amount_mismatch"
    payload["id"] = "evt_gst_2"
    payload["payload"]["payment"]["entity"]["amount"] = \
        invoice["total_amount_inr"] * 100
    raw = json.dumps(payload).encode()
    r = client.post("/payments/webhook/razorpay", content=raw, headers={
        "X-Razorpay-Signature": sign_webhook_payload(raw)})
    assert r.json()["status"] == "processed"
    assert r.json()["invoice_status"] == "paid"


def test_invoice_without_gstin_no_gst(client, employer, worker):
    invoice = _attended_invoice(client, employer, worker)
    assert invoice["gstin"] is None
    assert invoice["gst_rate_percent"] == 0
    assert invoice["gst_amount_inr"] == 0
    assert invoice["total_amount_inr"] == invoice["amount_inr"]
    assert invoice["gst_note"] is None


# --------------------------------------------------------------- Bulk accept
def test_bulk_accept_atomic_capacity(client, employer, worker):
    shift = make_shift(client, employer, slots=2)
    workers = [worker] + [login(client, f"+91987650080{i}", "worker")
                          for i in range(3)]
    match_ids = [swipe(client, w, shift["id"])["match_id"] for w in workers]
    # 3 selected, 2 slots -> 409, nothing accepted
    r = client.post(f"/shifts/{shift['id']}/bulk-accept",
                    headers=employer["headers"],
                    json={"match_ids": match_ids[:3]})
    check_error(r, 409, "SHIFT_CAPACITY_FULL")
    assert r.json()["error"]["details"]["requested"] == 3
    cands = client.get(f"/shifts/{shift['id']}/candidates",
                       headers=employer["headers"]).json()
    assert all(c["status"] == "pending_employer" for c in cands)
    # duplicates + unknown match + worker role denied
    check_error(client.post(f"/shifts/{shift['id']}/bulk-accept",
                            headers=employer["headers"],
                            json={"match_ids": [match_ids[0], match_ids[0]]}),
                422, "VALIDATION_ERROR")
    check_error(client.post(f"/shifts/{shift['id']}/bulk-accept",
                            headers=employer["headers"],
                            json={"match_ids": ["missing-id"]}),
                404, "RESOURCE_NOT_FOUND")
    check_error(client.post(f"/shifts/{shift['id']}/bulk-accept",
                            headers=worker["headers"],
                            json={"match_ids": match_ids[:1]}),
                403, "PERMISSION_DENIED")
    # happy path: exactly capacity
    r = client.post(f"/shifts/{shift['id']}/bulk-accept",
                    headers=employer["headers"],
                    json={"match_ids": match_ids[:2]})
    assert r.status_code == 200, r.text
    body = r.json()
    assert set(body) == {"shift_id", "accepted_count", "accepted"}
    assert body["accepted_count"] == 2
    assert all(m["status"] == "matched" for m in body["accepted"])
    # full now: one more -> capacity error, still pending
    check_error(client.post(f"/shifts/{shift['id']}/bulk-accept",
                            headers=employer["headers"],
                            json={"match_ids": [match_ids[2]]}),
                409, "SHIFT_CAPACITY_FULL")


# --------------------------------------------------------------- Platform config
def test_platform_config_fee_and_contest(client, employer, worker):
    admin = make_admin(client)
    check_error(client.get("/admin/config", headers=worker["headers"]),
                403, "PERMISSION_DENIED")
    rows = client.get("/admin/config", headers=admin["headers"]).json()
    assert {r["key"] for r in rows} == {
        "fee_per_filled_shift_inr", "attendance_contest_hours"}
    for row in rows:
        check(row, CONFIG)
        assert row["source"] == "default"
    # validation: unknown key, out of approved fee range
    check_error(client.put("/admin/config/unknown_key", headers=admin["headers"],
                           json={"value": 1}), 422, "VALIDATION_ERROR")
    check_error(client.put("/admin/config/fee_per_filled_shift_inr",
                           headers=admin["headers"], json={"value": 100}),
                422, "VALIDATION_ERROR")
    check_error(client.put("/admin/config/fee_per_filled_shift_inr",
                           headers=admin["headers"], json={"value": 300}),
                422, "VALIDATION_ERROR")
    r = client.put("/admin/config/fee_per_filled_shift_inr",
                   headers=admin["headers"], json={"value": 249})
    assert r.status_code == 200, r.text
    check(r.json(), CONFIG)
    assert r.json()["value"] == 249 and r.json()["source"] == "database"
    r = client.put("/admin/config/attendance_contest_hours",
                   headers=admin["headers"], json={"value": 72})
    assert r.json()["value"] == 72
    # fee logic reads config
    invoice = _attended_invoice(client, employer, worker)
    assert invoice["amount_inr"] == 249
    # contest deadline uses 72h
    mine = client.get("/matches/mine", headers=worker["headers"]).json()
    deadline = mine[0]["attendance_contest_deadline"]
    assert deadline is not None
    from datetime import datetime, timezone
    delta = datetime.fromisoformat(deadline) - datetime.now(timezone.utc)
    assert timedelta(hours=71) < delta <= timedelta(hours=72)
    # audit logged
    logs = client.get("/admin/audit-logs", headers=admin["headers"]).json()
    assert any(l["action"] == "platform_config.update" for l in logs)


# --------------------------------------------------------------- Fraud queue
def test_fraud_risk_queue_rules(client, employer, worker):
    admin = make_admin(client)
    check_error(client.get("/admin/fraud-risk", headers=worker["headers"]),
                403, "PERMISSION_DENIED")
    assert client.get("/admin/fraud-risk", headers=admin["headers"]).json() == []
    # shared device: same token on two accounts
    for auth in (worker, employer):
        client.post("/me/devices", headers=auth["headers"],
                    json={"token": "shared-device-token-1", "platform": "android"})
    # multiple reports against employer
    worker2 = login(client, "+919876500901", "worker")
    for auth, reason in ((worker, "fraud"), (worker2, "spam")):
        r = client.post("/reports", headers=auth["headers"], json={
            "reported_user_id": employer["user"]["id"], "reason": reason})
        assert r.status_code == 201, r.text
    # high cancellation counters (direct DB fixture)
    db = TestingSession()
    w = db.get(User, worker["user"]["id"])
    w.cancellation_count = 4
    w.late_cancellation_count = 3
    db.commit(); db.close()

    rows = client.get("/admin/fraud-risk", headers=admin["headers"]).json()
    assert rows, "expected fraud signals"
    for row in rows:
        check(row, FRAUD)
        assert "*" in row["phone_masked"]
    by_id = {r["user_id"]: r for r in rows}
    emp = by_id[employer["user"]["id"]]
    codes = {s["code"] for s in emp["signals"]}
    assert "shared_device" in codes and "multiple_reports" in codes
    assert emp["shared_device_user_count"] == 2
    assert emp["report_count"] == 2
    wrk = by_id[worker["user"]["id"]]
    assert "high_cancellation" in {s["code"] for s in wrk["signals"]}
    assert rows[0]["risk_score"] >= rows[-1]["risk_score"]


def test_new_error_codes_registered():
    for code in ("USER_BLOCKED", "SHIFT_PAUSED", "CHECKIN_INVALID_STATE",
                 "REPORT_ALREADY_OPEN"):
        assert code in ALL_CODES
