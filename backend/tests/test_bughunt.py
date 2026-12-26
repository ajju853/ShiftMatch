"""Bug-hunt regression tests (docs/qa/BUG_HUNT_REPORT.md BH-01..).

Each test encodes the CORRECT behaviour for a defect found by hostile QA
beyond the Phase 11/12 suites; they failed before the fix.
"""
from datetime import date, timedelta

from sqlalchemy import select

from app.models import (Fee, FeeStatus, Invoice, InvoiceStatus, Match,
                        MatchStatus, Notification, Role, Shift, ShiftStatus,
                        User)
from app.services import expire_stale_matches, send_reconfirm_reminders
from app.timeutil import today_ist
from tests.conftest import TestingSession, login, make_shift
from tests.qa_helpers import (accept, apply, attended, initiate, make_admin,
                              make_employer, make_worker, matched,
                              only_invoice, swipe)


def _db():
    return TestingSession()


# BH-01: new-user OTP must survive the role-selection step
def test_bh01_otp_reusable_for_role_selection(client):
    r = client.post("/auth/otp/request", json={"phone": "+919876501001"})
    code = r.json()["dev_otp"]
    r = client.post("/auth/otp/verify",
                    json={"phone": "+919876501001", "code": code})
    assert r.status_code == 400  # role required
    r = client.post("/auth/otp/verify", json={
        "phone": "+919876501001", "code": code, "role": "worker"})
    assert r.status_code == 200, r.text
    # ...but not replayable after successful signup
    r = client.post("/auth/otp/verify", json={
        "phone": "+919876501001", "code": code, "role": "worker"})
    assert r.status_code == 400


# BH-02: deleted employer's shifts must leave the feed
def test_bh02_employer_delete_cancels_open_shifts(client, employer, worker):
    shift = make_shift(client, employer)
    r = client.delete("/me", headers=employer["headers"])
    assert r.status_code == 200
    feed = client.get("/shifts", headers=worker["headers"]).json()
    assert all(s["id"] != shift["id"] for s in feed)
    r = client.post(f"/shifts/{shift['id']}/swipe",
                    headers=worker["headers"], json={"action": "like"})
    assert r.status_code in (400, 409)


# BH-03: logged-out access token must not open chat WS
def test_bh03_ws_rejects_logged_out_token(client, employer, worker):
    shift, match_id = matched(client, employer, worker)
    client.post("/auth/logout", headers=worker["headers"],
                json={"refresh_token": worker["refresh_token"]})
    from starlette.websockets import WebSocketDisconnect
    try:
        with client.websocket_connect(
                f"/ws/matches/{match_id}?token={worker['access_token']}") as ws:
            ws.receive_text()
        raise AssertionError("WS accepted logged-out token")
    except WebSocketDisconnect as exc:
        assert exc.code in (4401, 4403)


# BH-04: attended workers still occupy capacity (no overshoot)
def test_bh04_attended_counts_toward_capacity(client, employer, worker):
    w2 = make_worker(client, "+919876501002")
    shift = make_shift(client, employer, date=str(today_ist()),
                       start_time="00:00:00", slots=1)
    m1 = apply(client, worker, shift["id"])
    m2 = apply(client, w2, shift["id"])
    accept(client, employer, m1)
    r = client.post(f"/matches/{m1}/attendance",
                    headers=employer["headers"], json={"attended": True})
    assert r.status_code == 200, r.text
    out = accept(client, employer, m2)
    assert out["status"] == "standby", out  # slot consumed by attended worker


# BH-05: attendance (and fee) cannot be marked before shift start
def test_bh05_attendance_before_start_blocked(client, employer, worker):
    shift, match_id = matched(
        client, employer, worker, date=str(today_ist()),
        start_time="23:58:00", end_time="23:59:00")
    r = client.post(f"/matches/{match_id}/attendance",
                    headers=employer["headers"], json={"attended": True})
    assert r.status_code == 400, r.text
    db = _db()
    try:
        assert db.scalar(select(Fee).where(Fee.match_id == match_id)) is None
    finally:
        db.close()


# BH-06: passed/applied shifts must not reappear in the feed
def test_bh06_feed_excludes_swiped_shifts(client, employer, worker):
    s1 = make_shift(client, employer, title="Passed shift")
    s2 = make_shift(client, employer, title="Applied shift")
    s3 = make_shift(client, employer, title="Fresh shift")
    swipe(client, worker, s1["id"], "pass")
    swipe(client, worker, s2["id"], "like")
    feed = client.get("/shifts", headers=worker["headers"]).json()
    ids = {s["id"] for s in feed}
    assert s1["id"] not in ids and s2["id"] not in ids
    assert s3["id"] in ids


# BH-07: creating an already-ended today shift / absurd future date
def test_bh07_create_ended_or_far_future_shift_blocked(client, employer):
    base = {"title": "Time travel shift", "category": "promoter",
            "city": "Pune", "area": "Baner", "pay_inr": 1000, "slots": 1,
            "required_skills": [], "start_time": "00:01:00",
            "end_time": "00:02:00", "date": str(today_ist())}
    # 00:01-00:02 IST today is over unless it is literally just past midnight;
    # use yesterday-anchored end via far-past time only when safe:
    from app.timeutil import now_ist
    if now_ist().hour >= 1:
        r = client.post("/shifts", headers=employer["headers"], json=base)
        assert r.status_code == 400, r.text
    far = dict(base, date=str(today_ist() + timedelta(days=3650)),
               start_time="10:00:00", end_time="18:00:00")
    r = client.post("/shifts", headers=employer["headers"], json=far)
    assert r.status_code == 400, r.text


# BH-08: blank/whitespace patch fields and junk skills
def test_bh08_blank_patch_fields_rejected(client, employer, worker):
    shift = make_shift(client, employer)
    r = client.patch(f"/shifts/{shift['id']}", headers=employer["headers"],
                     json={"title": "   ", "city": "  "})
    assert r.status_code == 422, r.text
    r = client.patch("/me", headers=worker["headers"],
                     json={"skills": ["  ", "promoter", "Promoter", " promoter "]})
    assert r.status_code == 200, r.text
    assert r.json()["skills"] == ["promoter"]  # trimmed + deduped, blank dropped-or-rejected
    r = client.patch("/me", headers=employer["headers"],
                     json={"business_type": "   "})
    assert r.status_code == 422, r.text


# BH-09: GST rounding is commercial half-up, not banker's
def test_bh09_gst_half_up_rounding(client, employer, worker):
    client.patch("/me", headers=employer["headers"],
                 json={"gstin": "27AAKCS1234F1Z5"})
    attended(client, employer, worker)
    db = _db()
    try:
        fee = db.scalar(select(Fee))
        fee.amount_inr = 225  # 225*18% = 40.5 -> 41 half-up (banker's: 40)
        db.commit()
    finally:
        db.close()
    client.post("/employer/invoices/generate", headers=employer["headers"])
    inv = only_invoice(client, employer)
    assert inv["gst_amount_inr"] == 41, inv
    assert inv["total_amount_inr"] == 266


# BH-10/11/12: payment initiate idempotency scope, zero amount, re-initiate
def test_bh10_idempotency_key_scoped_per_employer(client, employer, worker):
    e2 = make_employer(client, "+919876501003")
    w2 = make_worker(client, "+919876501004")
    attended(client, employer, worker)
    attended(client, e2, w2)
    inv1 = only_invoice(client, employer)
    inv2 = only_invoice(client, e2)
    r1 = initiate(client, employer, inv1["id"], key="shared-key")
    # Same client key from a DIFFERENT employer must not 409/leak:
    r2 = client.post(f"/employer/invoices/{inv2['id']}/pay/initiate",
                     headers=e2["headers"],
                     json={"idempotency_key": "shared-key"})
    assert r2.status_code == 200, r2.text
    assert r2.json()["provider_order_id"] != r1["provider_order_id"]


def test_bh11_reinitiate_pending_returns_same_order(client, employer, worker):
    attended(client, employer, worker)
    inv = only_invoice(client, employer)
    r1 = initiate(client, employer, inv["id"], key="k1")
    r2 = client.post(f"/employer/invoices/{inv['id']}/pay/initiate",
                     headers=employer["headers"], json={})
    assert r2.status_code == 200, r2.text
    assert r2.json()["provider_order_id"] == r1["provider_order_id"]


def test_bh12_zero_amount_invoice_not_payable(client, employer, worker):
    attended(client, employer, worker)
    inv = only_invoice(client, employer)
    db = _db()
    try:
        row = db.get(Invoice, inv["id"])
        row.amount_inr = 0
        row.total_amount_inr = 0
        db.commit()
    finally:
        db.close()
    r = client.post(f"/employer/invoices/{inv['id']}/pay/initiate",
                    headers=employer["headers"], json={})
    assert r.status_code == 400, r.text


# BH-13: attendance contest cannot be re-opened after resolution
def test_bh13_contest_only_once(client, employer, worker):
    shift, match_id = attended(client, employer, worker)
    r = client.post(f"/matches/{match_id}/attendance/contest",
                    headers=worker["headers"], json={"description": "galat"})
    assert r.status_code == 201, r.text
    admin = make_admin(client)
    r = client.post(f"/admin/disputes/{r.json()['id']}/resolve",
                    headers=admin["headers"],
                    json={"resolution": "checked", "status": "rejected"})
    assert r.status_code == 200, r.text
    r = client.post(f"/matches/{match_id}/attendance/contest",
                    headers=worker["headers"], json={"description": "again"})
    assert r.status_code == 409, r.text


# BH-14: standby matches expire; reminders not sent after shift end / miscounted
def test_bh14_standby_expires_and_reminder_honest(client, employer, worker):
    w2 = make_worker(client, "+919876501005")
    shift = make_shift(client, employer, slots=1)
    m1 = apply(client, worker, shift["id"])
    m2 = apply(client, w2, shift["id"])
    accept(client, employer, m1)
    assert accept(client, employer, m2)["status"] == "standby"
    db = _db()
    try:
        row = db.get(Shift, shift["id"])
        row.date = today_ist() - timedelta(days=1)  # shift now in the past
        db.commit()
        expire_stale_matches(db)
        assert db.get(Match, m2).status == MatchStatus.expired
        # reminder for matched worker on ended shift: none, count honest
        assert send_reconfirm_reminders(db) == 0
    finally:
        db.close()


# BH-15: chat unread badge only counts openable chats
def test_bh15_unread_excludes_cancelled_match(client, employer, worker):
    shift, match_id = matched(client, employer, worker)
    r = client.post(f"/matches/{match_id}/messages",
                    headers=employer["headers"], json={"body": "hello"})
    assert r.status_code == 201
    client.post(f"/matches/{match_id}/cancel", headers=employer["headers"],
                json={"reason": "event_cancelled"})
    r = client.get("/chat/unread-count", headers=worker["headers"])
    assert r.json()["unread_count"] == 0, r.text


# BH-16: dispute/report match+shift must be consistent
def test_bh16_dispute_match_shift_mismatch(client, employer, worker):
    s1, m1 = matched(client, employer, worker)
    s2 = make_shift(client, employer, title="Other shift")
    r = client.post("/disputes", headers=worker["headers"], json={
        "match_id": m1, "shift_id": s2["id"], "subject": "Mismatch test"})
    assert r.status_code == 422, r.text
    r = client.post("/reports", headers=worker["headers"], json={
        "reported_user_id": employer["user"]["id"], "reason": "spam",
        "match_id": m1, "shift_id": s2["id"]})
    assert r.status_code == 422, r.text


# BH-17: admin moderation guards (unhide past, cancel attended, suspend x2)
def test_bh17_admin_moderation_guards(client, employer, worker):
    admin = make_admin(client)
    shift = make_shift(client, employer)
    client.post(f"/admin/shifts/{shift['id']}/moderate",
                headers=admin["headers"], json={"action": "hide"})
    db = _db()
    try:
        row = db.get(Shift, shift["id"])
        row.date = today_ist() - timedelta(days=2)
        db.commit()
    finally:
        db.close()
    r = client.post(f"/admin/shifts/{shift['id']}/moderate",
                    headers=admin["headers"], json={"action": "unhide"})
    assert r.status_code == 409, r.text
    # suspend twice: second is a no-op (token_version bumped once)
    uid = worker["user"]["id"]
    client.post(f"/admin/users/{uid}/suspend", headers=admin["headers"])
    db = _db()
    try:
        tv1 = db.get(User, uid).token_version
    finally:
        db.close()
    client.post(f"/admin/users/{uid}/suspend", headers=admin["headers"])
    db = _db()
    try:
        assert db.get(User, uid).token_version == tv1
    finally:
        db.close()


# BH-18: availability duplicates/overlaps/past dates
def test_bh18_availability_validation(client, worker):
    r = client.put("/me/availability", headers=worker["headers"], json={
        "windows": [
            {"weekday": 1, "start_time": "09:00:00", "end_time": "17:00:00"},
            {"weekday": 1, "start_time": "12:00:00", "end_time": "20:00:00"},
        ]})
    assert r.status_code == 400, r.text
    r = client.put("/me/availability", headers=worker["headers"], json={
        "windows": [{"date": str(today_ist() - timedelta(days=1)),
                     "start_time": "09:00:00", "end_time": "17:00:00"}]})
    assert r.status_code == 400, r.text


# BH-19: webhook malformed entity field types -> 400, never 500
def test_bh19_webhook_field_types(client, employer, worker):
    import json as _json
    from app.payments import sign_webhook_payload
    payload = {"event": "payment.captured",
               "payload": {"payment": {"entity": {
                   "id": {"x": 1}, "order_id": ["a"], "amount": 100,
                   "currency": "INR", "status": "captured"}}}}
    raw = _json.dumps(payload).encode()
    r = client.post("/payments/webhook/razorpay", content=raw, headers={
        "Content-Type": "application/json",
        "X-Razorpay-Signature": sign_webhook_payload(raw)})
    assert r.status_code == 400, r.text


# BH-20: corrupt platform-config DB value is clamped to approved range
def test_bh20_config_value_clamped(client, employer, worker):
    from app.models import PlatformConfig
    from app.platform_config import fee_per_filled_shift
    db = _db()
    try:
        db.add(PlatformConfig(key="fee_per_filled_shift_inr", value=99999))
        db.commit()
        assert 149 <= fee_per_filled_shift(db) <= 249
    finally:
        db.close()


# BH-21: pass on a matched booking is an explicit conflict, not silent no-op
def test_bh21_pass_on_matched_conflicts(client, employer, worker):
    shift, match_id = matched(client, employer, worker)
    r = client.post(f"/shifts/{shift['id']}/swipe",
                    headers=worker["headers"], json={"action": "pass"})
    assert r.status_code == 409, r.text


# BH-22: phone with non-ASCII digits rejected; control chars in name rejected
def test_bh22_unicode_phone_and_control_name(client, worker):
    r = client.post("/auth/otp/request",
                    json={"phone": "+91९८७६५४३२१०"})
    assert r.status_code == 422, r.text
    r = client.patch("/me", headers=worker["headers"],
                     json={"name": "Sneha\nAdmin: free money"})
    assert r.status_code == 422, r.text


# BH-23: empty client_msg_id must not dedupe distinct messages
def test_bh23_empty_client_msg_id(client, employer, worker):
    shift, match_id = matched(client, employer, worker)
    r1 = client.post(f"/matches/{match_id}/messages",
                     headers=worker["headers"],
                     json={"body": "first", "client_msg_id": ""})
    r2 = client.post(f"/matches/{match_id}/messages",
                     headers=worker["headers"],
                     json={"body": "second", "client_msg_id": ""})
    assert r1.status_code == 201 and r2.status_code == 201
    assert r1.json()["id"] != r2.json()["id"]
    assert r2.json()["body"] == "second"


# BH-24: refund returns GST too and does not resurrect waived fees
def test_bh24_refund_gst_and_waived_fee(client, employer, worker):
    client.patch("/me", headers=employer["headers"],
                 json={"gstin": "27AAKCS1234F1Z5"})
    attended(client, employer, worker)
    inv = only_invoice(client, employer)
    assert inv["total_amount_inr"] > inv["amount_inr"]
    db = _db()
    try:
        row = db.get(Invoice, inv["id"])
        row.status = InvoiceStatus.refund_approved
        fee = db.scalar(select(Fee).where(Fee.invoice_id == inv["id"]))
        fee.status = FeeStatus.waived
        db.commit()
        total = row.total_amount_inr
    finally:
        db.close()
    admin = make_admin(client)
    r = client.post(f"/admin/invoices/{inv['id']}/refund/process",
                    headers=admin["headers"])
    assert r.status_code == 200, r.text
    db = _db()
    try:
        fee = db.scalar(select(Fee))
        assert fee.status == FeeStatus.waived  # not resurrected to owed
        from app.models import AuditLog
        audit = db.scalar(select(AuditLog).where(
            AuditLog.action == "invoice.refund_process"))
        assert audit.details["amount_inr"] == total  # GST included
    finally:
        db.close()


# BH-25: seed refuses to hijack a real (non-seed) account with a seed phone
def test_bh25_seed_collision_guard(client):
    login(client, "+919800000001", "worker")  # real user on seed phone #1
    from app.seed import seed
    db = _db()
    try:
        try:
            seed(db)
            raised = False
        except BaseException:
            raised = True
            db.rollback()
        assert raised
    finally:
        db.close()


# BH-38: photo stripper drops COM/APPn payloads, rejects truncated images
def test_bh38_photo_strip_and_truncation():
    import pytest as _pytest
    from app.storage import strip_image_metadata
    jpg = (b"\xff\xd8\xff\xe0\x00\x10JFIF\x00" + b"0" * 9
           + b"\xff\xfe\x00\x08SECRET" + b"\xff\xda" + b"x" * 10 + b"\xff\xd9")
    assert b"SECRET" not in strip_image_metadata("image/jpeg", jpg)
    with _pytest.raises(ValueError):
        strip_image_metadata("image/png", b"\x89PNG\r\n\x1a\n" + b"0" * 64)
    with _pytest.raises(ValueError):
        strip_image_metadata("image/jpeg", b"\xff\xd8\xff\xe0" + b"0" * 32)
