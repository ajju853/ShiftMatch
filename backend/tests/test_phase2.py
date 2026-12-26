"""Phase 2 tests: admin, notifications, payments sandbox, chat receipts,
availability/conflict/expiry, photo upload, account deletion, seed, concurrency."""
import hashlib
import hmac
import json
import threading
from datetime import date, datetime, time, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.config import get_settings
from app.main import app
from app.models import Match, MatchStatus, Role, Shift, User
from app.timeutil import today_ist
from tests.conftest import TestingSession, login, make_shift

settings = get_settings()


def make_admin(client, phone="+919800009999"):
    db = TestingSession()
    if not db.scalar(select(User).where(User.phone == phone)):
        db.add(User(phone=phone, role=Role.admin, name="Admin", is_seed=True))
        db.commit()
    db.close()
    return login(client, phone, "admin")


def swipe_accept(client, employer, worker, shift):
    r = client.post(f"/shifts/{shift['id']}/swipe", headers=worker["headers"],
                    json={"action": "like"})
    assert r.status_code == 200, r.text
    match_id = r.json()["match_id"]
    r = client.post(f"/matches/{match_id}/accept", headers=employer["headers"])
    assert r.status_code == 200, r.text
    return match_id, r.json()


def make_fee(client, employer, worker):
    """Aaj ki shift par attended -> Rs199 fee ledger entry."""
    shift = make_shift(client, employer, date=str(today_ist()))
    match_id, _ = swipe_accept(client, employer, worker, shift)
    r = client.post(f"/matches/{match_id}/attendance", headers=employer["headers"],
                    json={"attended": True})
    assert r.status_code == 200, r.text
    return shift, match_id


# ------------------------------------------------------------------ admin
def test_admin_metrics_and_authorization(client, employer, worker):
    admin = make_admin(client)
    shift = make_shift(client, employer)
    client.post(f"/shifts/{shift['id']}/swipe", headers=worker["headers"],
                json={"action": "like"})
    r = client.get("/admin/metrics", headers=admin["headers"])
    assert r.status_code == 200, r.text
    m = r.json()
    assert m["total_users"] == 2 and m["workers"] == 1 and m["employers"] == 1  # seed admin excluded (GAP-024)
    assert m["published_shifts"] == 1 and m["applications"] == 1
    assert m["active_workers"] == 1 and m["active_employers"] == 1
    for key in ("match_conversion", "booking_conversion", "cancellation_rate",
                "completion_rate", "fee_revenue_total_inr", "fee_revenue_pending_inr"):
        assert key in m
    # Worker/employer admin APIs nahi chala sakte
    assert client.get("/admin/metrics", headers=worker["headers"]).status_code == 403
    assert client.get("/admin/users", headers=employer["headers"]).status_code == 403
    assert client.get("/admin/audit-logs", headers=worker["headers"]).status_code == 403
    assert client.get("/admin/metrics").status_code == 401


def test_admin_users_filter_search_verify_suspend(client, employer, worker):
    admin = make_admin(client)
    r = client.get("/admin/users?role=worker", headers=admin["headers"])
    assert [u["phone"] for u in r.json()] == [worker["user"]["phone"]]
    r = client.get("/admin/users?search=Pune Events", headers=admin["headers"])
    assert len(r.json()) == 1 and r.json()[0]["business_name"] == "Pune Events Co"

    emp_id = employer["user"]["id"]
    r = client.post(f"/admin/employers/{emp_id}/verify", headers=admin["headers"])
    assert r.status_code == 200 and r.json()["is_verified"] is True
    # Worker verify nahi hota
    r = client.post(f"/admin/employers/{worker['user']['id']}/verify",
                    headers=admin["headers"])
    assert r.status_code == 400

    # Suspend -> existing token, refresh aur naya OTP login, teeno blocked
    wid = worker["user"]["id"]
    r = client.post(f"/admin/users/{wid}/suspend", headers=admin["headers"])
    assert r.status_code == 200 and r.json()["is_suspended"] is True
    assert client.get("/me", headers=worker["headers"]).status_code == 403
    assert client.post("/auth/refresh",
                       json={"refresh_token": worker["refresh_token"]}).status_code == 403
    otp = client.post("/auth/otp/request",
                      json={"phone": worker["user"]["phone"]}).json()["dev_otp"]
    r = client.post("/auth/otp/verify", json={
        "phone": worker["user"]["phone"], "code": otp, "role": "worker"})
    assert r.status_code == 403
    # Unsuspend -> purana token wapas NAHI chalega (Phase 12 SEC-03:
    # suspension revokes all sessions permanently); fresh login chalega.
    client.post(f"/admin/users/{wid}/unsuspend", headers=admin["headers"])
    assert client.get("/me", headers=worker["headers"]).status_code == 401
    fresh = login(client, worker["user"]["phone"], "worker")
    assert client.get("/me", headers=fresh["headers"]).status_code == 200
    # Audit log me teeno actions hain
    actions = [a["action"] for a in
               client.get("/admin/audit-logs", headers=admin["headers"]).json()]
    assert "employer.verify" in actions and "user.suspend" in actions
    assert "user.unsuspend" in actions


def test_admin_moderate_shift_and_idor(client, employer, worker):
    admin = make_admin(client)
    other_employer = login(client, "+919876500099", "employer")
    shift = make_shift(client, employer)
    # IDOR: dusra employer non-admin route se shift badal/moderate nahi kar sakta
    assert client.patch(f"/shifts/{shift['id']}", headers=other_employer["headers"],
                        json={"title": "Hijacked title"}).status_code == 403
    assert client.post(f"/shifts/{shift['id']}/cancel",
                       headers=other_employer["headers"], json={"reason": "schedule_conflict"}).status_code == 403
    assert client.post(f"/admin/shifts/{shift['id']}/moderate",
                       headers=other_employer["headers"],
                       json={"action": "hide"}).status_code == 403
    # Admin hide -> feed aur public get se gayab
    r = client.post(f"/admin/shifts/{shift['id']}/moderate", headers=admin["headers"],
                    json={"action": "hide", "reason": "spam"})
    assert r.status_code == 200 and r.json()["status"] == "hidden"
    # G2: shift detail needs auth; hidden shift is 404 to non-owner/non-admin
    assert client.get(f"/shifts/{shift['id']}").status_code == 401
    assert client.get(f"/shifts/{shift['id']}",
                      headers=worker["headers"]).status_code == 404
    feed = client.get("/shifts", headers=worker["headers"]).json()
    assert all(s["id"] != shift["id"] for s in feed)
    # Admin list me hidden dikhta hai, unhide + cancel bhi chalta hai
    hidden = client.get("/admin/shifts?status=hidden", headers=admin["headers"]).json()
    assert [s["id"] for s in hidden] == [shift["id"]]
    client.post(f"/admin/shifts/{shift['id']}/moderate", headers=admin["headers"],
                json={"action": "unhide"})
    r = client.post(f"/admin/shifts/{shift['id']}/moderate", headers=admin["headers"],
                    json={"action": "cancel", "cancellation_reason": "policy_violation"})
    assert r.json()["status"] == "cancelled"
    actions = [a["action"] for a in
               client.get("/admin/audit-logs", headers=admin["headers"]).json()]
    assert "shift.hide" in actions and "shift.cancel" in actions


def test_disputes_flow(client, employer, worker):
    admin = make_admin(client)
    shift = make_shift(client, employer)
    match_id, _ = swipe_accept(client, employer, worker, shift)
    r = client.post("/disputes", headers=worker["headers"], json={
        "match_id": match_id, "subject": "Pay kam mila", "description": "800 ki jagah 600"})
    assert r.status_code == 201, r.text
    dispute_id = r.json()["id"]
    # Dusre user ko meri dispute nahi dikhti; admin ko dikhti hai
    assert client.get("/disputes/mine", headers=employer["headers"]).json() == []
    assert len(client.get("/disputes/mine", headers=worker["headers"]).json()) == 1
    assert client.get("/admin/disputes", headers=worker["headers"]).status_code == 403
    open_ = client.get("/admin/disputes?status=open", headers=admin["headers"]).json()
    assert [d["id"] for d in open_] == [dispute_id]
    r = client.post(f"/admin/disputes/{dispute_id}/resolve", headers=admin["headers"],
                    json={"resolution": "Employer ko pura pay dene ko kaha"})
    assert r.status_code == 200 and r.json()["status"] == "resolved"
    # Dobara resolve nahi hota; reporter ko notification gaya
    assert client.post(f"/admin/disputes/{dispute_id}/resolve", headers=admin["headers"],
                       json={"resolution": "again"}).status_code == 400
    types = [n["type"] for n in client.get("/notifications", headers=worker["headers"]).json()]
    assert "dispute_resolved" in types


# ------------------------------------------------------------ notifications
def test_notifications_flow_and_prefs(client, employer, worker):
    shift = make_shift(client, employer)
    client.post(f"/shifts/{shift['id']}/swipe", headers=worker["headers"],
                json={"action": "like"})
    notifs = client.get("/notifications", headers=employer["headers"]).json()
    assert [n["type"] for n in notifs] == ["new_candidate"]
    assert client.get("/notifications/unread-count",
                      headers=employer["headers"]).json() == {"unread_count": 1}
    # IDOR: worker employer ki notification read nahi kar sakta
    assert client.post(f"/notifications/{notifs[0]['id']}/read",
                       headers=worker["headers"]).status_code == 404
    r = client.post(f"/notifications/{notifs[0]['id']}/read", headers=employer["headers"])
    assert r.json()["read_at"] is not None
    assert client.get("/notifications/unread-count",
                      headers=employer["headers"]).json() == {"unread_count": 0}

    match_id = client.get("/matches/mine", headers=worker["headers"]).json()[0]["id"]
    client.post(f"/matches/{match_id}/accept", headers=employer["headers"])
    types = [n["type"] for n in client.get("/notifications", headers=worker["headers"]).json()]
    assert types == ["match_accepted"]
    # Preference off -> agli notification nahi banti
    client.patch("/notifications/preferences", headers=worker["headers"],
                 json={"match_updates": False})
    assert client.get("/notifications/preferences",
                      headers=worker["headers"]).json()["match_updates"] is False
    shift2 = make_shift(client, employer, title="Dusri shift promoter")
    client.post(f"/shifts/{shift2['id']}/swipe", headers=worker["headers"],
                json={"action": "like"})
    m2 = [m for m in client.get("/matches/mine", headers=worker["headers"]).json()
          if m["shift_id"] == shift2["id"]][0]
    client.post(f"/matches/{m2['id']}/accept", headers=employer["headers"])
    types = [n["type"] for n in client.get("/notifications", headers=worker["headers"]).json()]
    assert types == ["match_accepted"]  # dusri suppressed
    # read-all
    client.post("/notifications/read-all", headers=worker["headers"])
    assert client.get("/notifications/unread-count",
                      headers=worker["headers"]).json() == {"unread_count": 0}


def test_attendance_and_fee_notifications(client, employer, worker):
    make_fee(client, employer, worker)
    emp_types = [n["type"] for n in client.get("/notifications", headers=employer["headers"]).json()]
    worker_types = [n["type"] for n in client.get("/notifications", headers=worker["headers"]).json()]
    assert "fee_created" in emp_types
    assert "attendance_marked" in worker_types


def test_standby_promotion_notification(client, employer, worker):
    worker2 = login(client, "+919876500003", "worker")
    shift = make_shift(client, employer, slots=1)
    match1, _ = swipe_accept(client, employer, worker, shift)
    match2, out2 = swipe_accept(client, employer, worker2, shift)
    assert out2["status"] == "standby"
    client.post(f"/matches/{match1}/cancel", headers=worker["headers"], json={"reason": "schedule_conflict"})
    types = [n["type"] for n in client.get("/notifications", headers=worker2["headers"]).json()]
    assert "standby_promoted" in types


# ---------------------------------------------------------------- payments
def _webhook(client, payload: dict, event_id: str, secret: str | None = None):
    raw = json.dumps(payload).encode()
    sig = hmac.new((secret or settings.razorpay_webhook_secret).encode(),
                   raw, hashlib.sha256).hexdigest()
    return client.post("/payments/webhook/razorpay", content=raw, headers={
        "Content-Type": "application/json",
        "X-Razorpay-Signature": sig, "X-Razorpay-Event-Id": event_id})


def test_payments_sandbox_flow(client, employer, worker):
    admin = make_admin(client)
    make_fee(client, employer, worker)
    make_fee(client, employer, worker)
    invoices = client.get("/employer/invoices", headers=employer["headers"]).json()
    assert len(invoices) == 1  # dono fees ek invoice me group
    invoice = invoices[0]
    assert invoice["amount_inr"] == 398 and len(invoice["fee_ids"]) == 2
    assert invoice["status"] == "unpaid"
    # Dusra employer invoice nahi dekh/pay kar sakta
    other = login(client, "+919876500098", "employer")
    assert client.get("/employer/invoices", headers=other["headers"]).json() == []
    assert client.post(f"/employer/invoices/{invoice['id']}/pay/initiate",
                       headers=other["headers"], json={}).status_code == 404
    # Initiate + idempotency: same key = same order
    r1 = client.post(f"/employer/invoices/{invoice['id']}/pay/initiate",
                     headers=employer["headers"], json={"idempotency_key": "key-1"})
    assert r1.status_code == 200, r1.text
    order_id = r1.json()["provider_order_id"]
    assert order_id.startswith("order_sandbox_") and r1.json()["sandbox"] is True
    r2 = client.post(f"/employer/invoices/{invoice['id']}/pay/initiate",
                     headers=employer["headers"], json={"idempotency_key": "key-1"})
    assert r2.json()["provider_order_id"] == order_id
    # Galat signature reject
    payload = {"event": "payment.captured", "payload": {"payment": {"entity": {
        "id": "pay_sandbox_1", "order_id": order_id, "amount": 39800, "currency": "INR",
        "status": "captured"}}}}
    assert _webhook(client, payload, "evt-1", secret="wrong").status_code == 400
    # Sahi webhook -> paid, fees paid
    r = _webhook(client, payload, "evt-1")
    assert r.status_code == 200 and r.json()["invoice_status"] == "paid"
    fees = client.get("/employer/fees", headers=employer["headers"]).json()
    assert fees["total_paid_inr"] == 398 and fees["total_owed_inr"] == 0
    # Duplicate webhook ignored
    r = _webhook(client, payload, "evt-1")
    assert r.json()["status"] == "duplicate_ignored"
    # Paid invoice dobara pay nahi
    assert client.post(f"/employer/invoices/{invoice['id']}/pay/initiate",
                       headers=employer["headers"], json={}).status_code == 400
    # Refund state machine: request -> approve -> process -> refunded, fees owed wapas
    r = client.post(f"/employer/invoices/{invoice['id']}/refund/request",
                    headers=employer["headers"], json={"reason": "galti se pay hua"})
    assert r.json()["status"] == "refund_requested"
    assert client.post(f"/admin/invoices/{invoice['id']}/refund/approve",
                       headers=worker["headers"]).status_code == 403
    r = client.post(f"/admin/invoices/{invoice['id']}/refund/approve",
                    headers=admin["headers"])
    assert r.json()["status"] == "refund_approved"
    r = client.post(f"/admin/invoices/{invoice['id']}/refund/process",
                    headers=admin["headers"])
    assert r.json()["status"] == "refunded"
    fees = client.get("/employer/fees", headers=employer["headers"]).json()
    assert fees["total_owed_inr"] == 398


def test_payment_failed_then_retry(client, employer, worker):
    make_fee(client, employer, worker)
    invoice = client.get("/employer/invoices", headers=employer["headers"]).json()[0]
    order_id = client.post(f"/employer/invoices/{invoice['id']}/pay/initiate",
                           headers=employer["headers"], json={}).json()["provider_order_id"]
    payload = {"event": "payment.failed", "payload": {"payment": {"entity": {
        "id": "pay_sandbox_2", "order_id": order_id, "amount": 19900, "currency": "INR", "status": "failed"}}}}
    r = _webhook(client, payload, "evt-fail-1")
    assert r.json()["invoice_status"] == "failed"
    # Failed invoice par dobara initiate chalega
    r = client.post(f"/employer/invoices/{invoice['id']}/pay/initiate",
                    headers=employer["headers"], json={})
    assert r.status_code == 200 and r.json()["status"] == "pending"


# ------------------------------------------------------------- known gaps
def test_counterpart_name_photo(client, employer, worker):
    # G8: photo_url is not patchable; set it via the upload endpoint only
    png = b"\x89PNG\r\n\x1a\n" + b"\x00\x00\x00\x0dIHDR" + b"0" * 17 + b"\x00\x00\x00\x00IEND\xaeB\x60\x82"
    worker_photo = client.post(
        "/me/photo", headers=worker["headers"],
        files={"file": ("sneha.png", png, "image/png")}).json()["photo_url"]
    employer_photo = client.post(
        "/me/photo", headers=employer["headers"],
        files={"file": ("rahul.png", png, "image/png")}).json()["photo_url"]
    shift = make_shift(client, employer)
    client.post(f"/shifts/{shift['id']}/swipe", headers=worker["headers"],
                json={"action": "like"})
    candidates = client.get(f"/shifts/{shift['id']}/candidates",
                            headers=employer["headers"]).json()
    assert candidates[0]["worker_name"] == "Sneha"
    assert candidates[0]["worker_photo_url"] == worker_photo
    mine = client.get("/matches/mine", headers=worker["headers"]).json()
    assert mine[0]["counterpart_name"] == "Rahul"
    assert mine[0]["counterpart_photo_url"] == employer_photo
    assert mine[0]["counterpart_business_name"] == "Pune Events Co"
    emp_mine = client.get("/matches/mine", headers=employer["headers"]).json()
    assert emp_mine[0]["counterpart_name"] == "Sneha"


def test_availability_crud(client, worker, employer):
    assert client.get("/me/availability", headers=worker["headers"]).json() == []
    r = client.put("/me/availability", headers=worker["headers"], json={"windows": [
        {"weekday": 5, "start_time": "09:00:00", "end_time": "18:00:00"},
        {"date": str(today_ist() + timedelta(days=2)),
         "start_time": "10:00:00", "end_time": "14:00:00"},
    ]})
    assert r.status_code == 200 and len(r.json()) == 2
    assert len(client.get("/me/availability", headers=worker["headers"]).json()) == 2
    # Replace semantics + validation
    r = client.put("/me/availability", headers=worker["headers"], json={"windows": [
        {"weekday": 0, "start_time": "09:00:00", "end_time": "12:00:00"}]})
    assert len(r.json()) == 1
    assert client.put("/me/availability", headers=worker["headers"], json={"windows": [
        {"weekday": 1, "start_time": "18:00:00", "end_time": "09:00:00"}]}).status_code == 400
    assert client.put("/me/availability", headers=worker["headers"], json={"windows": [
        {"start_time": "09:00:00", "end_time": "12:00:00"}]}).status_code == 400
    assert client.get("/me/availability", headers=employer["headers"]).status_code == 403


def test_conflict_detection_blocks_accept(client, employer, worker):
    other_employer = login(client, "+919876500097", "employer")
    day = str(today_ist() + timedelta(days=1))
    shift1 = make_shift(client, employer, date=day,
                        start_time="10:00:00", end_time="18:00:00")
    swipe_accept(client, employer, worker, shift1)
    # Overlapping dusri shift: accept BLOCK 409
    shift2 = make_shift(client, other_employer, date=day, title="Overlap shift",
                        start_time="12:00:00", end_time="20:00:00")
    r = client.post(f"/shifts/{shift2['id']}/swipe", headers=worker["headers"],
                    json={"action": "like"})
    r = client.post(f"/matches/{r.json()['match_id']}/accept",
                    headers=other_employer["headers"])
    assert r.status_code == 409 and "overlapping" in r.json()["detail"]
    # Non-overlapping same day chalega
    shift3 = make_shift(client, other_employer, date=day, title="Evening shift",
                        start_time="18:00:00", end_time="22:00:00")
    _, out = swipe_accept(client, other_employer, worker, shift3)
    assert out["status"] == "matched"


def test_expire_stale_matches_and_reminders(client, employer, worker):
    from app.services import expire_stale_matches, send_reconfirm_reminders
    # Purana pending match
    shift = make_shift(client, employer, date=str(today_ist() + timedelta(days=5)))
    r = client.post(f"/shifts/{shift['id']}/swipe", headers=worker["headers"],
                    json={"action": "like"})
    match_id = r.json()["match_id"]
    db = TestingSession()
    match = db.get(Match, match_id)
    match.created_at = datetime.now(timezone.utc) - timedelta(hours=100)
    db.commit()
    assert expire_stale_matches(db) == 1
    assert db.get(Match, match_id).status == MatchStatus.expired
    # Shift start ho chuki pending match bhi expire
    past_shift = Shift(employer_id=employer["user"]["id"], title="Past shift",
                       category="promoter", date=today_ist() - timedelta(days=1),
                       start_time=time(10, 0), end_time=time(18, 0), city="Pune",
                       area="Baner", pay_inr=1000, slots=1)
    db.add(past_shift)
    db.flush()
    past_match = Match(shift_id=past_shift.id, worker_id=worker["user"]["id"],
                       employer_id=employer["user"]["id"],
                       status=MatchStatus.pending_employer)
    db.add(past_match)
    db.commit()
    assert expire_stale_matches(db) == 1
    db.close()
    # Reconfirm reminder: matched + kal ki shift, dedupe ke saath
    shift2 = make_shift(client, employer, title="Kal wali shift",
                        date=str(today_ist() + timedelta(days=1)))
    swipe_accept(client, employer, worker, shift2)
    db = TestingSession()
    assert send_reconfirm_reminders(db) == 1
    assert send_reconfirm_reminders(db) == 0  # dobara spam nahi
    db.close()
    types = [n["type"] for n in client.get("/notifications", headers=worker["headers"]).json()]
    assert "reconfirm_reminder" in types


# -------------------------------------------------------------------- chat
def test_chat_read_receipts_unread_dedupe(client, employer, worker):
    shift = make_shift(client, employer)
    match_id, _ = swipe_accept(client, employer, worker, shift)
    r1 = client.post(f"/matches/{match_id}/messages", headers=employer["headers"],
                     json={"body": "hello", "client_msg_id": "abc-1"})
    assert r1.status_code == 201
    # Duplicate client_msg_id -> wahi message, dusra nahi banta
    r2 = client.post(f"/matches/{match_id}/messages", headers=employer["headers"],
                     json={"body": "hello", "client_msg_id": "abc-1"})
    assert r2.json()["id"] == r1.json()["id"]
    msgs = client.get(f"/matches/{match_id}/messages", headers=worker["headers"]).json()
    assert len(msgs) == 1 and msgs[0]["read_at"] is None
    assert client.get(f"/matches/{match_id}/messages/unread-count",
                      headers=worker["headers"]).json()["unread_count"] == 1
    assert client.get("/chat/unread-count",
                      headers=worker["headers"]).json()["unread_count"] == 1
    mine = client.get("/matches/mine", headers=worker["headers"]).json()
    assert mine[0]["unread_count"] == 1
    r = client.post(f"/matches/{match_id}/messages/read", headers=worker["headers"])
    assert r.json() == {"marked_read": 1}
    msgs = client.get(f"/matches/{match_id}/messages", headers=employer["headers"]).json()
    assert msgs[0]["read_at"] is not None
    assert client.get("/chat/unread-count",
                      headers=worker["headers"]).json()["unread_count"] == 0


def test_ws_unauthorized_rejected(client, employer, worker):
    shift = make_shift(client, employer)
    match_id, _ = swipe_accept(client, employer, worker, shift)
    outsider = login(client, "+919876500096", "worker")
    with pytest.raises(Exception):
        with client.websocket_connect(f"/ws/matches/{match_id}?token=garbage"):
            pass
    with pytest.raises(Exception):
        with client.websocket_connect(
                f"/ws/matches/{match_id}?token={outsider['access_token']}"):
            pass
    # Sahi user connect karke message bhej sakta hai, dedupe bhi kaam karta hai
    with client.websocket_connect(
            f"/ws/matches/{match_id}?token={worker['access_token']}") as ws:
        ws.send_json({"body": "ws hello", "client_msg_id": "ws-1"})
        data = ws.receive_json()
        assert data["body"] == "ws hello" and data["client_msg_id"] == "ws-1"


# ------------------------------------------------------- photo + deletion
def test_photo_upload_validation(client, worker, tmp_path, monkeypatch):
    import app.storage as storage
    monkeypatch.setattr(storage.settings, "upload_dir", str(tmp_path))
    png = b"\x89PNG\r\n\x1a\n" + b"\x00\x00\x00\x0dIHDR" + b"0" * 17 + b"\x00\x00\x00\x00IEND\xaeB\x60\x82" + b"0" * 30
    r = client.post("/me/photo", headers=worker["headers"],
                    files={"file": ("me.png", png, "image/png")})
    assert r.status_code == 200, r.text
    assert r.json()["photo_url"].startswith("/uploads/")
    r = client.post("/me/photo", headers=worker["headers"],
                    files={"file": ("me.txt", b"hello", "text/plain")})
    assert r.status_code == 400
    big = b"\x89PNG" + b"0" * (2 * 1024 * 1024 + 1)
    r = client.post("/me/photo", headers=worker["headers"],
                    files={"file": ("big.png", big, "image/png")})
    assert r.status_code == 413


def test_account_deletion(client, employer, worker):
    shift = make_shift(client, employer)
    match_id, _ = swipe_accept(client, employer, worker, shift)
    client.put("/me/availability", headers=worker["headers"], json={"windows": [
        {"weekday": 1, "start_time": "09:00:00", "end_time": "18:00:00"}]})
    r = client.delete("/me", headers=worker["headers"])
    assert r.status_code == 200
    # Tokens mar gaye
    assert client.get("/me", headers=worker["headers"]).status_code == 401
    assert client.post("/auth/refresh",
                       json={"refresh_token": worker["refresh_token"]}).status_code == 401
    # PII anonymize + future match cancel
    db = TestingSession()
    user = db.get(User, worker["user"]["id"])
    assert user.name is None and user.photo_url is None and user.deleted_at is not None
    assert user.phone != worker["user"]["phone"]
    assert db.get(Match, match_id).status == MatchStatus.cancelled
    db.close()


def test_admin_cannot_self_register(client):
    otp = client.post("/auth/otp/request", json={"phone": "+919876500095"}).json()["dev_otp"]
    r = client.post("/auth/otp/verify", json={
        "phone": "+919876500095", "code": otp, "role": "admin"})
    assert r.status_code == 403


# -------------------------------------------------------------------- seed
def test_seed_idempotent_and_counts(client):
    from app.seed import seed
    db = TestingSession()
    counts1 = seed(db)
    counts2 = seed(db)
    db.close()
    assert counts1 == counts2  # idempotent
    assert counts1["workers"] >= 30 and counts1["employers"] >= 10
    assert counts1["shifts"] >= 50 and counts1["matches"] > 0
    assert counts1["messages"] > 0 and counts1["ratings"] > 0 and counts1["fees"] > 0
    # Admin metrics default me seed EXCLUDED (GAP-024); include_seed se dikhta hai
    admin = login(client, counts1["admin_phone"], "admin")
    m = client.get("/admin/metrics", headers=admin["headers"]).json()
    assert m["workers"] == 0 and m["fee_revenue_total_inr"] == 0
    m = client.get("/admin/metrics?include_seed=true", headers=admin["headers"]).json()
    assert m["workers"] >= 30 and m["fee_revenue_total_inr"] > 0
    assert 0 <= m["match_conversion"] <= 1


def test_seed_refuses_prod(monkeypatch):
    import app.seed as seed_module
    monkeypatch.setattr(seed_module.settings, "env", "prod")
    db = TestingSession()
    with pytest.raises(SystemExit):
        seed_module.seed(db)
    db.close()


# ------------------------------------------------------------- concurrency
def test_parallel_accepts_cannot_exceed_slots(client, tmp_path):
    """5 parallel accepts, slots=2 -> exactly 2 matched, 3 standby.

    File-based SQLite (har request ka apna connection) use hota hai kyunki
    conftest ka StaticPool ek hi connection share karta hai, jisme sessions
    ke transactions aapas me takrate hain — woh harness ki seema hai, app ki
    nahi. App side guard: process lock + Postgres par shift row
    SELECT ... FOR UPDATE + lock ke andar dobara count (matches.accept).
    """
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker

    from app.database import Base, get_db

    engine = create_engine(f"sqlite:///{tmp_path}/conc.db",
                           connect_args={"check_same_thread": False, "timeout": 30})
    Base.metadata.create_all(bind=engine)
    FileSession = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

    def override():
        db = FileSession()
        try:
            yield db
        finally:
            db.close()

    previous = app.dependency_overrides.get(get_db)
    app.dependency_overrides[get_db] = override
    try:
        c = TestClient(app)
        employer = login(c, "+919876500001", "employer")
        shift = make_shift(c, employer, slots=2)
        match_ids = []
        for i in range(5):
            w = login(c, f"+91987650100{i}", "worker")
            r = c.post(f"/shifts/{shift['id']}/swipe", headers=w["headers"],
                       json={"action": "like"})
            match_ids.append(r.json()["match_id"])
        results = []

        def accept(match_id):
            cc = TestClient(app)
            r = cc.post(f"/matches/{match_id}/accept", headers=employer["headers"])
            results.append((r.status_code, r.json().get("status")))

        threads = [threading.Thread(target=accept, args=(mid,)) for mid in match_ids]
        for t in threads:
            t.start()
        for t in threads:
            t.join(timeout=30)
    finally:
        if previous is not None:
            app.dependency_overrides[get_db] = previous
        engine.dispose()
    assert all(code == 200 for code, _ in results), results
    statuses = [s for _, s in results]
    assert statuses.count("matched") == 2, statuses
    assert statuses.count("standby") == 3, statuses
