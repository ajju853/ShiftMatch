"""Phase 4B regression tests: GAP-001..006 + GAP-007 jobs + GAP-024 seed metrics.

Har test original failure ko reproduce karke dikhata hai ki ab woh nahi hota.
"""
import hashlib
import hmac
import json
import os
import time as time_module
from datetime import datetime, timedelta, timezone

from sqlalchemy import select

from app.config import get_settings
from app.models import (AuditLog, Fee, FeeStatus, Invoice, InvoiceStatus, Match,
                        MatchStatus, Notification, Role, Shift, ShiftStatus,
                        User, WebhookEvent)
from app.timeutil import IST, today_ist
from tests.conftest import TestingSession, login, make_shift

settings = get_settings()
CANCEL = {"reason": "schedule_conflict"}


def make_admin(client, phone="+919800009997"):
    db = TestingSession()
    if not db.scalar(select(User).where(User.phone == phone)):
        db.add(User(phone=phone, role=Role.admin, name="Admin", is_seed=True))
        db.commit()
    db.close()
    return login(client, phone, "admin")


def make_worker(client, phone, name="Worker"):
    auth = login(client, phone, "worker")
    client.patch("/me", headers=auth["headers"],
                 json={"name": name, "city": "Pune", "area": "Baner"})
    return auth


def like(client, worker, shift_id):
    r = client.post(f"/shifts/{shift_id}/swipe", headers=worker["headers"],
                    json={"action": "like"})
    assert r.status_code == 200, r.text
    return r.json()["match_id"]


def accept(client, employer, match_id):
    r = client.post(f"/matches/{match_id}/accept", headers=employer["headers"])
    assert r.status_code == 200, r.text
    return r.json()


def notif_types(client, auth):
    return [n["type"] for n in
            client.get("/notifications", headers=auth["headers"]).json()]


def make_fee(client, employer, worker, **shift_kw):
    shift = make_shift(client, employer, date=str(today_ist()),
                       start_time="00:00:00", end_time="23:59:00", **shift_kw)
    match_id = like(client, worker, shift["id"])
    accept(client, employer, match_id)
    r = client.post(f"/matches/{match_id}/attendance",
                    headers=employer["headers"], json={"attended": True})
    assert r.status_code == 200, r.text
    return shift, match_id


def webhook(client, payload, event_id):
    raw = json.dumps(payload).encode()
    sig = hmac.new(settings.razorpay_webhook_secret.encode(), raw,
                   hashlib.sha256).hexdigest()
    return client.post("/payments/webhook/razorpay", content=raw, headers={
        "Content-Type": "application/json", "X-Razorpay-Signature": sig,
        "X-Razorpay-Event-Id": event_id})


def captured_payload(order_id, amount_paise, currency="INR", pay_id="pay_x"):
    return {"event": "payment.captured", "payload": {"payment": {"entity": {
        "id": pay_id, "order_id": order_id, "amount": amount_paise,
        "currency": currency, "status": "captured"}}}}


def initiate(client, employer, invoice_id):
    r = client.post(f"/employer/invoices/{invoice_id}/pay/initiate",
                    headers=employer["headers"], json={})
    assert r.status_code == 200, r.text
    return r.json()["provider_order_id"]


# ---------------------------------------------------------------- GAP-001
def test_gap001_today_ist_independent_of_server_tz(monkeypatch):
    """Server TZ=UTC (ya US) ho tab bhi 'today' IST calendar ka hoga."""
    if not hasattr(time_module, "tzset"):
        return
    old = os.environ.get("TZ")
    try:
        for tz in ("UTC", "America/New_York", "Asia/Kolkata"):
            monkeypatch.setenv("TZ", tz)
            time_module.tzset()
            assert today_ist() == datetime.now(IST).date()
    finally:
        if old is None:
            monkeypatch.delenv("TZ", raising=False)
        else:
            monkeypatch.setenv("TZ", old)
        time_module.tzset()


def test_gap001_expiry_at_exact_ist_shift_start(client, employer, worker):
    """10:00 IST shift ka pending match 04:30 UTC par expire hoga, 10:00 UTC
    par nahi (purana bug: 5h30m late expiry)."""
    from app.services import expire_stale_matches

    shift = make_shift(client, employer, date=str(today_ist()),
                       start_time="10:00:00", end_time="23:59:00")
    match_id = like(client, worker, shift["id"])
    db = TestingSession()
    # 04:29 UTC = 09:59 IST: shift start nahi hui, expire nahi hona chahiye
    before = datetime.combine(today_ist(), datetime.min.time(),
                              tzinfo=timezone.utc).replace(hour=4, minute=29)
    assert expire_stale_matches(db, now=before) == 0
    assert db.get(Match, match_id).status == MatchStatus.pending_employer
    # 04:31 UTC = 10:01 IST: start ho chuki, expire
    after = before.replace(minute=31)
    assert expire_stale_matches(db, now=after) == 1
    assert db.get(Match, match_id).status == MatchStatus.expired
    db.close()


def test_gap001_feed_uses_ist_date(client, employer, worker):
    today_shift = make_shift(client, employer, title="Aaj ki shift",
                             date=str(today_ist()),
                             start_time="00:00:00", end_time="23:59:00")
    feed = client.get("/shifts", headers=worker["headers"]).json()
    assert today_shift["id"] in [s["id"] for s in feed]
    assert feed[0]["timezone"] == "Asia/Kolkata"
    # Kal (IST) ki date par shift create nahi hogi, server TZ kuch bhi ho
    r = client.post("/shifts", headers=employer["headers"], json={
        "title": "Past shift", "category": "cafe",
        "date": str(today_ist() - timedelta(days=1)),
        "start_time": "10:00:00", "end_time": "18:00:00", "city": "Pune",
        "area": "Baner", "pay_inr": 1000})
    assert r.status_code == 400
    assert r.json()["error"]["code"] == "SHIFT_IN_PAST"


def test_gap001_reconfirm_and_attendance_ist_dates(client, employer, worker):
    shift = make_shift(client, employer, date=str(today_ist() + timedelta(days=1)))
    match_id = like(client, worker, shift["id"])
    accept(client, employer, match_id)
    # Kal ki shift: reconfirm window khula hai (IST), attendance abhi nahi
    assert client.post(f"/matches/{match_id}/reconfirm",
                       headers=worker["headers"]).status_code == 200
    r = client.post(f"/matches/{match_id}/attendance",
                    headers=employer["headers"], json={"attended": True})
    assert r.status_code == 400


# ---------------------------------------------------------------- GAP-002
def test_gap002_pay_cannot_decrease_after_application(client, employer, worker):
    shift = make_shift(client, employer, pay_inr=1500)
    # Application se pehle pay ghat sakta hai
    r = client.patch(f"/shifts/{shift['id']}", headers=employer["headers"],
                     json={"pay_inr": 1400})
    assert r.status_code == 200 and r.json()["pay_inr"] == 1400
    like(client, worker, shift["id"])
    r = client.patch(f"/shifts/{shift['id']}", headers=employer["headers"],
                     json={"pay_inr": 1200})
    assert r.status_code == 409
    assert r.json()["error"]["code"] == "PAY_DECREASE_NOT_ALLOWED"
    # Pay badh sakta hai + worker ko notification
    r = client.patch(f"/shifts/{shift['id']}", headers=employer["headers"],
                     json={"pay_inr": 1800})
    assert r.status_code == 200 and r.json()["pay_inr"] == 1800
    assert "shift_updated" in notif_types(client, worker)


def test_gap002_slots_cannot_go_below_filled(client, employer, worker):
    worker2 = make_worker(client, "+919876500013", "Amit")
    shift = make_shift(client, employer, slots=2)
    accept(client, employer, like(client, worker, shift["id"]))
    accept(client, employer, like(client, worker2, shift["id"]))
    r = client.patch(f"/shifts/{shift['id']}", headers=employer["headers"],
                     json={"slots": 1})
    assert r.status_code == 409
    assert r.json()["error"]["code"] == "SLOTS_BELOW_FILLED"
    # Boundary: slots == filled chalega
    r = client.patch(f"/shifts/{shift['id']}", headers=employer["headers"],
                     json={"slots": 2})
    assert r.status_code == 200


def test_gap002_schedule_locked_after_confirmation(client, employer, worker):
    shift = make_shift(client, employer,
                       date=str(today_ist() + timedelta(days=2)))
    match_id = like(client, worker, shift["id"])
    accept(client, employer, match_id)
    # Matched (confirmed nahi): date badal sakti hai, worker notified
    new_date = str(today_ist() + timedelta(days=3))
    r = client.patch(f"/shifts/{shift['id']}", headers=employer["headers"],
                     json={"date": new_date})
    assert r.status_code == 200 and r.json()["date"] == new_date
    assert "shift_updated" in notif_types(client, worker)
    # Reconfirm ke baad date/time/area locked
    client.post(f"/matches/{match_id}/reconfirm", headers=worker["headers"])
    for payload in ({"date": str(today_ist() + timedelta(days=4))},
                    {"start_time": "11:00:00"}, {"area": "Hinjewadi"}):
        r = client.patch(f"/shifts/{shift['id']}", headers=employer["headers"],
                         json=payload)
        assert r.status_code == 409, payload
        assert r.json()["error"]["code"] == "SHIFT_SCHEDULE_LOCKED"


def test_gap002_patch_revalidates_and_immutable_states(client, employer, worker):
    shift = make_shift(client, employer)
    # Past date / end<=start patch blocked
    r = client.patch(f"/shifts/{shift['id']}", headers=employer["headers"],
                     json={"date": str(today_ist() - timedelta(days=1))})
    assert r.status_code == 400
    assert r.json()["error"]["code"] == "SHIFT_IN_PAST"
    r = client.patch(f"/shifts/{shift['id']}", headers=employer["headers"],
                     json={"end_time": "09:00:00"})
    assert r.status_code == 400
    # Cancelled shift immutable
    client.post(f"/shifts/{shift['id']}/cancel", headers=employer["headers"],
                json=CANCEL)
    r = client.patch(f"/shifts/{shift['id']}", headers=employer["headers"],
                     json={"pay_inr": 2000})
    assert r.status_code == 409
    assert r.json()["error"]["code"] == "SHIFT_NOT_EDITABLE"
    # Hidden shift immutable
    admin = make_admin(client)
    shift2 = make_shift(client, employer, title="Hidden wali")
    client.post(f"/admin/shifts/{shift2['id']}/moderate",
                headers=admin["headers"], json={"action": "hide"})
    r = client.patch(f"/shifts/{shift2['id']}", headers=employer["headers"],
                     json={"title": "Naya title"})
    assert r.status_code == 409


def test_gap002_slots_increase_promotes_standby(client, employer, worker):
    worker2 = make_worker(client, "+919876500014", "Amit")
    shift = make_shift(client, employer, slots=1)
    accept(client, employer, like(client, worker, shift["id"]))
    out = accept(client, employer, like(client, worker2, shift["id"]))
    assert out["status"] == "standby"
    r = client.patch(f"/shifts/{shift['id']}", headers=employer["headers"],
                     json={"slots": 2})
    assert r.status_code == 200
    mine = client.get("/matches/mine", headers=worker2["headers"]).json()
    assert mine[0]["status"] == "matched"


# ---------------------------------------------------------------- GAP-003
def test_gap003_accept_rejects_cancelled_hidden_past_suspended(
        client, employer, worker):
    cases = []
    for i, mutate in enumerate([
            lambda sh, w: setattr(sh, "status", ShiftStatus.cancelled),
            lambda sh, w: setattr(sh, "status", ShiftStatus.hidden),
            lambda sh, w: setattr(sh, "date", today_ist() - timedelta(days=1)),
            lambda sh, w: setattr(w, "is_suspended", True)]):
        w = make_worker(client, f"+91987650002{i}", f"W{i}")
        shift = make_shift(client, employer, title=f"Case {i}")
        match_id = like(client, w, shift["id"])
        db = TestingSession()
        mutate(db.get(Shift, shift["id"]), db.get(User, w["user"]["id"]))
        db.commit()
        db.close()
        cases.append(match_id)
    for match_id in cases:
        r = client.post(f"/matches/{match_id}/accept",
                        headers=employer["headers"])
        assert r.status_code == 409, r.text
        assert r.json()["error"]["code"] in (
            "SHIFT_NOT_OPEN", "SHIFT_IN_PAST", "WORKER_UNAVAILABLE")


def test_gap003_promotion_skips_conflicted_standby(client, employer, worker):
    w2 = make_worker(client, "+919876500031", "Conflicted")
    w3 = make_worker(client, "+919876500032", "Next")
    shift = make_shift(client, employer, slots=1)
    m1 = like(client, worker, shift["id"])
    m2 = like(client, w2, shift["id"])
    m3 = like(client, w3, shift["id"])
    accept(client, employer, m1)
    assert accept(client, employer, m2)["standby_position"] == 1
    assert accept(client, employer, m3)["standby_position"] == 2
    # w2 ab overlapping doosri shift par matched ho gaya
    other_emp = login(client, "+919876500099", "employer")
    client.patch("/me", headers=other_emp["headers"],
                 json={"name": "Other", "city": "Pune", "area": "Baner"})
    shift_b = make_shift(client, other_emp, title="Overlap wali")
    accept(client, other_emp, like(client, w2, shift_b["id"]))
    # Slot khaali: w2 skip (notified, standby me raha), w3 promote
    client.post(f"/matches/{m1}/cancel", headers=worker["headers"], json=CANCEL)
    db = TestingSession()
    assert db.get(Match, m2).status == MatchStatus.standby
    assert db.get(Match, m2).standby_position == 1
    assert db.get(Match, m3).status == MatchStatus.matched
    assert db.get(Match, m3).standby_position is None
    db.close()
    assert "standby_skipped" in notif_types(client, w2)
    assert "standby_promoted" in notif_types(client, w3)


def test_gap003_standby_positions_dense_after_reject_cancel_pass(
        client, employer, worker):
    workers = [make_worker(client, f"+91987650004{i}", f"S{i}") for i in range(4)]
    shift = make_shift(client, employer, slots=1)
    accept(client, employer, like(client, worker, shift["id"]))
    standby_ids = []
    for w in workers:
        out = accept(client, employer, like(client, w, shift["id"]))
        standby_ids.append(out["id"])
    # Beech wala reject -> positions dense 1,2,3
    client.post(f"/matches/{standby_ids[1]}/reject", headers=employer["headers"])
    db = TestingSession()
    positions = [db.get(Match, mid).standby_position
                 for mid in (standby_ids[0], standby_ids[2], standby_ids[3])]
    assert positions == [1, 2, 3]
    db.close()
    # Pehla standby cancel -> 1,2
    client.post(f"/matches/{standby_ids[0]}/cancel",
                headers=workers[0]["headers"], json=CANCEL)
    # Doosra pass (withdraw) -> sirf ek bacha position 1 par
    client.post(f"/shifts/{shift['id']}/swipe", headers=workers[2]["headers"],
                json={"action": "pass"})
    db = TestingSession()
    assert db.get(Match, standby_ids[2]).status == MatchStatus.withdrawn
    assert db.get(Match, standby_ids[3]).standby_position == 1
    db.close()


def test_gap003_relike_after_cancel_reopens(client, employer, worker):
    shift = make_shift(client, employer)
    match_id = like(client, worker, shift["id"])
    client.post(f"/matches/{match_id}/cancel", headers=worker["headers"],
                json=CANCEL)
    r = client.post(f"/shifts/{shift['id']}/swipe", headers=worker["headers"],
                    json={"action": "like"})
    assert r.json()["match_status"] == "pending_employer"
    assert r.json()["match_id"] == match_id


# ---------------------------------------------------------------- GAP-004
def test_gap004_webhook_amount_mismatch_quarantined(client, employer, worker):
    admin = make_admin(client)
    make_fee(client, employer, worker)
    invoice = client.get("/employer/invoices", headers=employer["headers"]).json()[0]
    order_id = initiate(client, employer, invoice["id"])
    # Galat amount (Rs 1 kam) -> quarantine, invoice paid NAHI, admin alert
    r = webhook(client, captured_payload(order_id, 19800), "evt-mismatch-1")
    assert r.status_code == 200
    assert r.json()["status"] == "quarantined_amount_mismatch"
    assert r.json()["invoice_status"] == "pending"
    fees = client.get("/employer/fees", headers=employer["headers"]).json()
    assert fees["total_owed_inr"] == 199 and fees["total_paid_inr"] == 0
    assert "payment_quarantined" in notif_types(client, admin)
    db = TestingSession()
    event = db.scalar(select(WebhookEvent).where(
        WebhookEvent.event_id == "evt-mismatch-1"))
    assert event.processing_status == "quarantined"
    db.close()
    # Sahi amount ka naya event -> paid
    r = webhook(client, captured_payload(order_id, 19900), "evt-good-1")
    assert r.json()["invoice_status"] == "paid"


def test_gap004_webhook_currency_mismatch_quarantined(client, employer, worker):
    make_fee(client, employer, worker)
    invoice = client.get("/employer/invoices", headers=employer["headers"]).json()[0]
    order_id = initiate(client, employer, invoice["id"])
    r = webhook(client, captured_payload(order_id, 19900, currency="USD"),
                "evt-currency-1")
    assert r.json()["status"] == "quarantined_amount_mismatch"
    inv = client.get("/employer/invoices", headers=employer["headers"]).json()[0]
    assert inv["status"] == "pending" and inv["currency"] == "INR"


def test_gap004_terminal_state_guard_failed_after_paid_and_captured_after_refund(
        client, employer, worker):
    admin = make_admin(client)
    make_fee(client, employer, worker)
    invoice = client.get("/employer/invoices", headers=employer["headers"]).json()[0]
    order_id = initiate(client, employer, invoice["id"])
    webhook(client, captured_payload(order_id, 19900), "evt-pay-1")
    # Late failed event paid invoice ko nahi gira sakta
    failed = {"event": "payment.failed", "payload": {"payment": {"entity": {
        "id": "pay_late", "order_id": order_id, "amount": 19900,
        "currency": "INR", "status": "failed"}}}}
    r = webhook(client, failed, "evt-late-failed")
    assert r.json()["status"] == "ignored_terminal_state"
    assert r.json()["invoice_status"] == "paid"
    # Refund ke baad captured bhi ignored
    client.post(f"/employer/invoices/{invoice['id']}/refund/request",
                headers=employer["headers"], json={"reason": "galti"})
    client.post(f"/admin/invoices/{invoice['id']}/refund/approve",
                headers=admin["headers"])
    client.post(f"/admin/invoices/{invoice['id']}/refund/process",
                headers=admin["headers"])
    r = webhook(client, captured_payload(order_id, 19900, pay_id="pay_again"),
                "evt-after-refund")
    assert r.json()["status"] == "ignored_terminal_state"
    assert r.json()["invoice_status"] == "refunded"


def test_gap004_invoice_amount_frozen_new_fees_new_invoice(
        client, employer, worker):
    make_fee(client, employer, worker)
    invoice = client.get("/employer/invoices", headers=employer["headers"]).json()[0]
    initiate(client, employer, invoice["id"])  # amount freeze: Rs 199 pending
    make_fee(client, employer, worker, title="Doosri shift")
    invoices = client.get("/employer/invoices", headers=employer["headers"]).json()
    by_status = {inv["status"]: inv for inv in invoices}
    assert by_status["pending"]["amount_inr"] == 199
    assert len(by_status["pending"]["fee_ids"]) == 1
    assert by_status["unpaid"]["amount_inr"] == 199
    assert len(by_status["unpaid"]["fee_ids"]) == 1


def test_gap004_get_invoices_never_mutates(client, employer, worker):
    shift, match_id = make_fee(client, employer, worker)
    # Loose fee seedho DB me (legacy): GET use group nahi karega
    db = TestingSession()
    loose = Fee(match_id=match_id + "x", shift_id=shift["id"],
                employer_id=employer["user"]["id"],
                worker_id=worker["user"]["id"], amount_inr=199,
                status=FeeStatus.owed)
    # match_id unique hai; asli doosra match banao
    other = User(phone="+919876500061", role=Role.worker, name="Loose")
    db.add(other)
    db.flush()
    m2 = Match(shift_id=shift["id"], worker_id=other.id,
               employer_id=employer["user"]["id"], status=MatchStatus.attended)
    db.add(m2)
    db.flush()
    loose.match_id = m2.id
    db.add(loose)
    db.commit()
    loose_id = loose.id
    db.close()
    invoices = client.get("/employer/invoices", headers=employer["headers"]).json()
    assert all(loose_id not in inv["fee_ids"] for inv in invoices)
    # Explicit generate group karta hai
    invoices = client.post("/employer/invoices/generate",
                           headers=employer["headers"]).json()
    assert any(loose_id in inv["fee_ids"] for inv in invoices)


def test_gap004_failed_then_captured_same_order_pays(client, employer, worker):
    make_fee(client, employer, worker)
    invoice = client.get("/employer/invoices", headers=employer["headers"]).json()[0]
    order_id = initiate(client, employer, invoice["id"])
    failed = {"event": "payment.failed", "payload": {"payment": {"entity": {
        "id": "pay_f", "order_id": order_id, "amount": 19900,
        "currency": "INR", "status": "failed"}}}}
    assert webhook(client, failed, "evt-f1").json()["invoice_status"] == "failed"
    # Out-of-order captured (paisa asal me aaya) -> paid
    r = webhook(client, captured_payload(order_id, 19900), "evt-c1")
    assert r.json()["invoice_status"] == "paid"


# ---------------------------------------------------------------- GAP-005
def test_gap005_cancel_requires_reason(client, employer, worker):
    shift = make_shift(client, employer)
    match_id = like(client, worker, shift["id"])
    assert client.post(f"/matches/{match_id}/cancel",
                       headers=worker["headers"]).status_code == 422
    r = client.post(f"/matches/{match_id}/cancel", headers=worker["headers"],
                    json={"reason": "other"})
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "CANCELLATION_REASON_REQUIRED"
    assert client.post(f"/shifts/{shift['id']}/cancel",
                       headers=employer["headers"]).status_code == 422
    # Sahi reason chalega
    r = client.post(f"/matches/{match_id}/cancel", headers=worker["headers"],
                    json={"reason": "illness", "note": "bukhaar hai"})
    assert r.status_code == 200
    assert r.json()["cancellation_reason"] == "illness"


def test_gap005_counterpart_always_notified_even_prefs_off(
        client, employer, worker):
    # Employer ne match_updates band kiya hai, phir bhi cancel notification milegi
    client.patch("/notifications/preferences", headers=employer["headers"],
                 json={"match_updates": False})
    shift = make_shift(client, employer)
    match_id = like(client, worker, shift["id"])
    accept(client, employer, match_id)
    client.post(f"/matches/{match_id}/cancel", headers=worker["headers"],
                json=CANCEL)
    assert "match_cancelled" in notif_types(client, employer)
    # Employer cancel -> worker notified
    shift2 = make_shift(client, employer, title="Doosri")
    m2 = like(client, worker, shift2["id"])
    accept(client, employer, m2)
    client.post(f"/matches/{m2}/cancel", headers=employer["headers"], json=CANCEL)
    assert "match_cancelled" in notif_types(client, worker)


def test_gap005_shift_and_admin_cancel_notify_everyone(client, employer, worker):
    w2 = make_worker(client, "+919876500051", "StandbyWala")
    shift = make_shift(client, employer, slots=1)
    accept(client, employer, like(client, worker, shift["id"]))
    accept(client, employer, like(client, w2, shift["id"]))  # standby
    client.post(f"/shifts/{shift['id']}/cancel", headers=employer["headers"],
                json={"reason": "event_cancelled"})
    assert "shift_cancelled" in notif_types(client, worker)
    assert "shift_cancelled" in notif_types(client, w2)
    # Admin cancel: employer + worker dono, reason zaroori
    admin = make_admin(client)
    shift2 = make_shift(client, employer, title="Admin cancel wali")
    like(client, worker, shift2["id"])
    r = client.post(f"/admin/shifts/{shift2['id']}/moderate",
                    headers=admin["headers"], json={"action": "cancel"})
    assert r.status_code == 422
    r = client.post(f"/admin/shifts/{shift2['id']}/moderate",
                    headers=admin["headers"],
                    json={"action": "cancel",
                          "cancellation_reason": "policy_violation"})
    assert r.status_code == 200
    assert "shift_cancelled" in notif_types(client, employer)
    assert notif_types(client, worker).count("shift_cancelled") >= 2


def test_gap005_late_cancellation_recorded_on_reliability(
        client, employer, worker, monkeypatch):
    import app.services as services
    monkeypatch.setattr(services.settings, "late_cancel_hours", 24 * 30)
    shift = make_shift(client, employer,
                       date=str(today_ist() + timedelta(days=1)))
    match_id = like(client, worker, shift["id"])
    accept(client, employer, match_id)
    client.post(f"/matches/{match_id}/reconfirm", headers=worker["headers"])
    r = client.post(f"/matches/{match_id}/cancel", headers=worker["headers"],
                    json=CANCEL)
    assert r.json()["late_cancellation"] is True
    me = client.get("/me", headers=worker["headers"]).json()
    assert me["cancellation_count"] == 1
    assert me["late_cancellation_count"] == 1
    # Pending cancel late nahi, counter nahi badhta
    shift2 = make_shift(client, employer, title="Pending wali")
    m2 = like(client, worker, shift2["id"])
    r = client.post(f"/matches/{m2}/cancel", headers=worker["headers"],
                    json=CANCEL)
    assert r.json()["late_cancellation"] is False
    me = client.get("/me", headers=worker["headers"]).json()
    assert me["cancellation_count"] == 1


# ---------------------------------------------------------------- GAP-006
def test_gap006_contest_holds_fee_until_admin_waives(client, employer, worker):
    admin = make_admin(client)
    _, match_id = make_fee(client, employer, worker)
    r = client.post(f"/matches/{match_id}/attendance/contest",
                    headers=worker["headers"],
                    json={"description": "Main gaya tha, galat mark hua"})
    assert r.status_code == 201, r.text
    dispute = r.json()
    assert dispute["type"] == "attendance_contest" and dispute["fee_id"]
    fees = client.get("/employer/fees", headers=employer["headers"]).json()
    assert fees["total_held_inr"] == 199 and fees["total_owed_inr"] == 0
    # Held fee invoice me nahi / collectible nahi
    invoices = client.get("/employer/invoices", headers=employer["headers"]).json()
    assert all(dispute["fee_id"] not in inv["fee_ids"] for inv in invoices)
    assert "attendance_contested" in notif_types(client, employer)
    # Duplicate contest blocked
    assert client.post(f"/matches/{match_id}/attendance/contest",
                       headers=worker["headers"], json={}).status_code == 409
    # Admin waive karke resolve
    r = client.post(f"/admin/disputes/{dispute['id']}/resolve",
                    headers=admin["headers"],
                    json={"resolution": "Worker sahi tha", "status": "resolved",
                          "fee_action": "waive_fee"})
    assert r.status_code == 200
    fees = client.get("/employer/fees", headers=employer["headers"]).json()
    assert fees["total_waived_inr"] == 199 and fees["total_held_inr"] == 0
    assert "fee_waived" in notif_types(client, employer)


def test_gap006_contest_rejected_releases_fee(client, employer, worker):
    admin = make_admin(client)
    _, match_id = make_fee(client, employer, worker)
    dispute = client.post(f"/matches/{match_id}/attendance/contest",
                          headers=worker["headers"], json={}).json()
    client.post(f"/admin/disputes/{dispute['id']}/resolve",
                headers=admin["headers"],
                json={"resolution": "Attendance sahi thi", "status": "rejected"})
    fees = client.get("/employer/fees", headers=employer["headers"]).json()
    assert fees["total_owed_inr"] == 199 and fees["total_held_inr"] == 0
    invoices = client.get("/employer/invoices", headers=employer["headers"]).json()
    assert any(inv["amount_inr"] == 199 and inv["status"] == "unpaid"
               for inv in invoices)


def test_gap006_no_show_contest_corrected_to_attended(client, employer, worker):
    admin = make_admin(client)
    shift = make_shift(client, employer, date=str(today_ist()),
                       start_time="00:00:00", end_time="23:59:00")
    match_id = like(client, worker, shift["id"])
    accept(client, employer, match_id)
    client.post(f"/matches/{match_id}/attendance", headers=employer["headers"],
                json={"attended": False})
    dispute = client.post(f"/matches/{match_id}/attendance/contest",
                          headers=worker["headers"],
                          json={"description": "Main present tha"}).json()
    assert dispute["fee_id"] is None  # no-show par fee bani hi nahi thi
    client.post(f"/admin/disputes/{dispute['id']}/resolve",
                headers=admin["headers"],
                json={"resolution": "Worker present tha", "status": "resolved",
                      "corrected_attendance": True})
    db = TestingSession()
    assert db.get(Match, match_id).status == MatchStatus.attended
    db.close()
    fees = client.get("/employer/fees", headers=employer["headers"]).json()
    assert fees["total_owed_inr"] == 199


def test_gap006_contest_window_closed(client, employer, worker):
    _, match_id = make_fee(client, employer, worker)
    db = TestingSession()
    match = db.get(Match, match_id)
    match.attendance_at = datetime.now(timezone.utc) - timedelta(hours=49)
    db.commit()
    db.close()
    r = client.post(f"/matches/{match_id}/attendance/contest",
                    headers=worker["headers"], json={})
    assert r.status_code == 409
    assert r.json()["error"]["code"] == "CONTEST_WINDOW_CLOSED"


def test_gap006_admin_waive_fee_endpoint_audited(client, employer, worker):
    admin = make_admin(client)
    make_fee(client, employer, worker)
    fee_id = client.get("/employer/fees",
                        headers=employer["headers"]).json()["fees"][0]["id"]
    # Non-admin nahi kar sakta
    assert client.post(f"/admin/fees/{fee_id}/waive",
                       headers=employer["headers"],
                       json={"reason": "please"}).status_code == 403
    r = client.post(f"/admin/fees/{fee_id}/waive", headers=admin["headers"],
                    json={"reason": "Pehli shift goodwill"})
    assert r.status_code == 200 and r.json()["status"] == "waived"
    db = TestingSession()
    audit = db.scalar(select(AuditLog).where(AuditLog.action == "fee.waive"))
    assert audit is not None and audit.details["reason"] == "Pehli shift goodwill"
    db.close()
    fees = client.get("/employer/fees", headers=employer["headers"]).json()
    assert fees["total_waived_inr"] == 199 and fees["total_owed_inr"] == 0
    # Dobara waive blocked
    assert client.post(f"/admin/fees/{fee_id}/waive", headers=admin["headers"],
                       json={"reason": "again"}).status_code == 409


def test_gap006_paid_fee_cannot_be_waived(client, employer, worker):
    admin = make_admin(client)
    make_fee(client, employer, worker)
    invoice = client.get("/employer/invoices", headers=employer["headers"]).json()[0]
    order_id = initiate(client, employer, invoice["id"])
    webhook(client, captured_payload(order_id, 19900), "evt-paid-waive")
    fee_id = client.get("/employer/fees",
                        headers=employer["headers"]).json()["fees"][0]["id"]
    r = client.post(f"/admin/fees/{fee_id}/waive", headers=admin["headers"],
                    json={"reason": "refund chahiye"})
    assert r.status_code == 409
    assert r.json()["error"]["code"] == "FEE_NOT_WAIVABLE"


# ---------------------------------------------------------------- GAP-007
def test_gap007_jobs_run_and_idempotent(client, employer, worker, capsys,
                                        monkeypatch):
    from app import jobs

    shift = make_shift(client, employer, date=str(today_ist() + timedelta(days=5)))
    match_id = like(client, worker, shift["id"])
    db = TestingSession()
    match = db.get(Match, match_id)
    match.created_at = datetime.now(timezone.utc) - timedelta(hours=100)
    db.commit()
    # Reconfirm reminder wala matched match (kal ki shift)
    shift2 = make_shift(client, employer, title="Kal wali",
                        date=str(today_ist() + timedelta(days=1)))
    accept(client, employer, like(client, worker, shift2["id"]))
    result = jobs.run_jobs(db)
    assert result["expired_matches"] == 1 and result["reconfirm_reminders"] == 1
    # Dobara run: kuch nahi (idempotent, missed-run catch-up safe)
    again = jobs.run_jobs(db)
    assert again["expired_matches"] == 0 and again["reconfirm_reminders"] == 0
    db.close()
    # CLI entrypoint: python -m app.jobs (SessionLocal test DB par)
    monkeypatch.setattr(jobs, "SessionLocal", TestingSession)
    assert jobs.main([]) == 0
    assert "expired_matches=0" in capsys.readouterr().out


# ---------------------------------------------------------------- GAP-024
def test_gap024_metrics_exclude_seed_by_default(client, employer, worker):
    admin = make_admin(client)
    shift = make_shift(client, employer)
    like(client, worker, shift["id"])
    # Seed user + seed shift + unka match/fee
    db = TestingSession()
    seed_emp = User(phone="+919800001111", role=Role.employer, is_seed=True)
    seed_worker = User(phone="+919800001112", role=Role.worker, is_seed=True)
    db.add_all([seed_emp, seed_worker])
    db.flush()
    seed_shift = Shift(employer_id=seed_emp.id, title="Seed shift",
                       category="promoter",
                       date=today_ist() + timedelta(days=1),
                       start_time=datetime.min.time().replace(hour=10),
                       end_time=datetime.min.time().replace(hour=18),
                       city="Pune", area="Baner", pay_inr=1000, slots=1,
                       seed_key="seed-test-1")
    db.add(seed_shift)
    db.flush()
    seed_match = Match(shift_id=seed_shift.id, worker_id=seed_worker.id,
                       employer_id=seed_emp.id, status=MatchStatus.attended)
    db.add(seed_match)
    db.flush()
    db.add(Fee(match_id=seed_match.id, shift_id=seed_shift.id,
               employer_id=seed_emp.id, worker_id=seed_worker.id,
               amount_inr=199, status=FeeStatus.owed))
    db.commit()
    db.close()
    m = client.get("/admin/metrics", headers=admin["headers"]).json()
    assert m["workers"] == 1 and m["employers"] == 1
    assert m["total_shifts"] == 1 and m["fee_revenue_total_inr"] == 0
    m_all = client.get("/admin/metrics?include_seed=true",
                       headers=admin["headers"]).json()
    assert m_all["workers"] == 2 and m_all["total_shifts"] == 2
    assert m_all["fee_revenue_total_inr"] == 199
