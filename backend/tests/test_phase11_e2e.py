"""Phase 11 E2E journeys: worker + employer + admin, full lifecycle and
cancel / dispute / block / standby paths, asserting DB-visible state via
the API after every critical transition. Local TestClient + SQLite only;
sandbox payments, no real credentials."""
from datetime import timedelta

from sqlalchemy import func, select

from app.models import (AuditLog, Fee, FeeStatus, Invoice, InvoiceStatus,
                        Match, MatchStatus, Message, Notification, Payment)
from app.timeutil import today_ist
from tests.conftest import login, make_shift
from tests.qa_helpers import (accept, apply, assert_envelope, attended,
                              captured_payload, db_query, initiate,
                              make_admin, make_employer, make_worker,
                              matched, only_invoice, swipe, webhook)


def test_e2e_full_lifecycle_worker_employer_admin(client, employer, worker):
    admin = make_admin(client)
    # Availability + profile round-trip
    r = client.put("/me/availability", headers=worker["headers"], json={
        "windows": [{"weekday": 5, "start_time": "09:00:00",
                     "end_time": "18:00:00"}]})
    assert r.status_code == 200 and len(r.json()) == 1, r.text

    shift = make_shift(client, employer, date=str(today_ist()), slots=1)
    feed = client.get("/shifts", headers=worker["headers"])
    assert feed.status_code == 200
    mine = [s for s in feed.json() if s["id"] == shift["id"]]
    assert mine and mine[0]["score"] is not None
    assert mine[0]["lat"] is None  # exact venue hidden pre-match

    match_id = apply(client, worker, shift["id"])
    cands = client.get(f"/shifts/{shift['id']}/candidates",
                       headers=employer["headers"]).json()
    assert len(cands) == 1 and "phone" not in str(cands[0]["worker"])

    out = accept(client, employer, match_id)
    assert out["counterpart_phone"] == worker["user"]["phone"]

    # Chat both ways, unread + read receipts
    r = client.post(f"/matches/{match_id}/messages",
                    headers=employer["headers"],
                    json={"body": "Kal 9 baje", "client_msg_id": "e2e-1"})
    assert r.status_code == 201, r.text
    unread = client.get(f"/matches/{match_id}/messages/unread-count",
                        headers=worker["headers"]).json()
    assert unread["unread_count"] == 1
    r = client.post(f"/matches/{match_id}/messages/read",
                    headers=worker["headers"])
    assert r.json()["marked_read"] == 1
    r = client.post(f"/matches/{match_id}/messages",
                    headers=worker["headers"],
                    json={"body": "Pakka aaunga", "client_msg_id": "e2e-2"})
    assert r.status_code == 201

    # Reconfirm -> check-in/out -> attendance -> fee -> ratings
    r = client.post(f"/matches/{match_id}/reconfirm", headers=worker["headers"])
    assert r.json()["status"] == "confirmed"
    r = client.post(f"/matches/{match_id}/check-in",
                    headers=worker["headers"], json={})
    assert r.status_code == 200 and r.json()["checked_in_at"], r.text
    r = client.post(f"/matches/{match_id}/check-out", headers=worker["headers"])
    assert r.status_code == 200 and r.json()["checked_out_at"], r.text
    r = client.post(f"/matches/{match_id}/attendance",
                    headers=employer["headers"], json={"attended": True})
    assert r.json()["status"] == "attended"
    fees = client.get("/employer/fees", headers=employer["headers"]).json()
    assert fees["total_owed_inr"] == 199 and len(fees["fees"]) == 1
    for auth, stars in ((worker, 5), (employer, 4)):
        r = client.post(f"/matches/{match_id}/rating",
                        headers=auth["headers"], json={"stars": stars})
        assert r.status_code == 201, r.text

    # Invoice -> idempotent initiate -> webhook paid -> fee paid in DB
    inv = only_invoice(client, employer)
    assert inv["status"] == "unpaid" and inv["amount_inr"] == 199
    order = initiate(client, employer, inv["id"], key="e2e-pay-1")
    again = initiate(client, employer, inv["id"], key="e2e-pay-1")
    assert again["provider_order_id"] == order["provider_order_id"]
    payload = captured_payload(order["provider_order_id"],
                               order["amount_paise"])
    r = webhook(client, payload, "evt-e2e-1")
    assert r.json() == {"status": "processed", "event_id": "evt-e2e-1",
                        "invoice_status": "paid"}, r.text
    assert db_query(lambda db: db.scalar(select(Fee)).status) == FeeStatus.paid
    assert db_query(lambda db: db.scalar(
        select(func.count(Payment.id)))) == 1

    # Refund: employer request -> admin approve -> admin process
    r = client.post(f"/employer/invoices/{inv['id']}/refund/request",
                    headers=employer["headers"], json={"reason": "duplicate"})
    assert r.json()["status"] == "refund_requested"
    r = client.post(f"/admin/invoices/{inv['id']}/refund/approve",
                    headers=admin["headers"])
    assert r.json()["status"] == "refund_approved"
    r = client.post(f"/admin/invoices/{inv['id']}/refund/process",
                    headers=admin["headers"])
    assert r.json()["status"] == "refunded", r.text
    assert db_query(lambda db: db.scalar(select(Fee)).status) == FeeStatus.owed
    actions = db_query(lambda db: [a.action for a in
                                   db.scalars(select(AuditLog)).all()])
    assert "invoice.refund_approve" in actions
    assert "invoice.refund_process" in actions

    # Notifications reached both parties; admin metrics see the world
    for auth in (worker, employer):
        notes = client.get("/notifications", headers=auth["headers"]).json()
        assert notes, auth["user"]["role"]
    metrics = client.get("/admin/metrics", headers=admin["headers"]).json()
    assert metrics["attended"] == 1


def test_e2e_cancel_paths_and_standby_promotion(client, employer, worker):
    w2 = make_worker(client, "+919876500101", "Second")
    shift = make_shift(client, employer, slots=1,
                       date=str(today_ist() + timedelta(days=1)))
    m1 = apply(client, worker, shift["id"])
    m2 = apply(client, w2, shift["id"])
    assert accept(client, employer, m1)["status"] == "matched"
    out = accept(client, employer, m2)
    assert out["status"] == "standby" and out["standby_position"] == 1

    # Worker cancels matched booking -> standby promoted, both notified
    r = client.post(f"/matches/{m1}/cancel", headers=worker["headers"],
                    json={"reason": "schedule_conflict"})
    assert r.json()["status"] == "cancelled", r.text
    promoted = db_query(lambda db: db.get(Match, m2).status)
    assert promoted == MatchStatus.matched
    types = db_query(lambda db: [n.type for n in db.scalars(
        select(Notification).where(
            Notification.user_id == w2["user"]["id"])).all()])
    assert "standby_promoted" in types

    # Employer cancels whole shift -> active match cancelled + notified
    r = client.post(f"/shifts/{shift['id']}/cancel",
                    headers=employer["headers"],
                    json={"reason": "event_cancelled"})
    assert r.json()["status"] == "cancelled", r.text
    assert db_query(lambda db: db.get(Match, m2).status) == \
        MatchStatus.cancelled
    # Cancelled shift invisible to worker, visible to owner
    assert_envelope(client.get(f"/shifts/{shift['id']}",
                               headers=worker["headers"]), 404,
                    "RESOURCE_NOT_FOUND")
    assert client.get(f"/shifts/{shift['id']}",
                      headers=employer["headers"]).status_code == 200
    # Re-applying to a cancelled shift is refused, not resurrected
    assert_envelope(client.post(f"/shifts/{shift['id']}/swipe",
                                headers=worker["headers"],
                                json={"action": "like"}),
                    400, "SHIFT_NOT_OPEN")


def test_e2e_dispute_contest_hold_and_admin_resolution(client, employer,
                                                       worker):
    admin = make_admin(client)
    _, match_id = attended(client, employer, worker, attended_flag=True)
    r = client.post(f"/matches/{match_id}/attendance/contest",
                    headers=worker["headers"],
                    json={"description": "Main aaya tha"})
    assert r.status_code == 201, r.text
    dispute = r.json()
    assert dispute["type"] == "attendance_contest"
    fees = client.get("/employer/fees", headers=employer["headers"]).json()
    assert fees["total_held_inr"] == 199 and fees["total_owed_inr"] == 0
    # Second open contest on same match refused
    assert_envelope(client.post(
        f"/matches/{match_id}/attendance/contest",
        headers=worker["headers"], json={"description": "again"}),
        409, "BOOKING_INVALID_STATE")

    # Admin waives fee via dispute resolution; audit + notifications
    r = client.post(f"/admin/disputes/{dispute['id']}/resolve",
                    headers=admin["headers"],
                    json={"resolution": "Worker sahi tha",
                          "status": "resolved", "fee_action": "waive_fee",
                          "corrected_attendance": False})
    assert r.status_code == 200, r.text
    assert db_query(lambda db: db.scalar(select(Fee)).status) == \
        FeeStatus.waived
    assert db_query(lambda db: db.get(Match, match_id).status) == \
        MatchStatus.no_show
    # Resolving a closed dispute refused
    assert_envelope(client.post(
        f"/admin/disputes/{dispute['id']}/resolve",
        headers=admin["headers"],
        json={"resolution": "again", "status": "resolved"}), 400)


def test_e2e_no_show_contest_corrected_to_attended_creates_fee(
        client, employer, worker):
    admin = make_admin(client)
    _, match_id = attended(client, employer, worker, attended_flag=False)
    assert client.get("/employer/fees",
                      headers=employer["headers"]).json()["fees"] == []
    dispute = client.post(f"/matches/{match_id}/attendance/contest",
                          headers=worker["headers"],
                          json={"description": "Present tha"}).json()
    r = client.post(f"/admin/disputes/{dispute['id']}/resolve",
                    headers=admin["headers"],
                    json={"resolution": "Attendance corrected",
                          "status": "resolved",
                          "corrected_attendance": True})
    assert r.status_code == 200, r.text
    assert db_query(lambda db: db.get(Match, match_id).status) == \
        MatchStatus.attended
    fees = client.get("/employer/fees", headers=employer["headers"]).json()
    assert fees["total_owed_inr"] == 199 and len(fees["fees"]) == 1


def test_e2e_block_report_and_admin_moderation(client, employer, worker):
    admin = make_admin(client)
    shift, match_id = matched(client, employer, worker)
    # Report -> duplicate open report refused -> admin resolves
    r = client.post("/reports", headers=worker["headers"], json={
        "reported_user_id": employer["user"]["id"], "reason": "spam",
        "match_id": match_id, "description": "spam messages"})
    assert r.status_code == 201, r.text
    report = r.json()
    assert_envelope(client.post("/reports", headers=worker["headers"], json={
        "reported_user_id": employer["user"]["id"], "reason": "spam"}),
        409, "REPORT_ALREADY_OPEN")
    r = client.post(f"/admin/reports/{report['id']}/resolve",
                    headers=admin["headers"],
                    json={"status": "actioned", "resolution": "warned"})
    assert r.json()["status"] == "actioned", r.text

    # Block: chat + new swipe + accept all cut; feed hides employer
    r = client.post(f"/users/{employer['user']['id']}/block",
                    headers=worker["headers"])
    assert r.status_code == 200, r.text
    assert_envelope(client.post(f"/matches/{match_id}/messages",
                                headers=worker["headers"],
                                json={"body": "hello"}), 403, "USER_BLOCKED")
    assert_envelope(client.get(f"/matches/{match_id}/messages",
                               headers=employer["headers"]),
                    403, "USER_BLOCKED")
    shift2 = make_shift(client, employer, title="Another shift here")
    assert_envelope(client.post(f"/shifts/{shift2['id']}/swipe",
                                headers=worker["headers"],
                                json={"action": "like"}), 403, "USER_BLOCKED")
    feed = client.get("/shifts", headers=worker["headers"]).json()
    assert all(s["employer_id"] != employer["user"]["id"] for s in feed)
    # Unblock restores chat
    client.delete(f"/users/{employer['user']['id']}/block",
                  headers=worker["headers"])
    r = client.post(f"/matches/{match_id}/messages",
                    headers=worker["headers"], json={"body": "hello again"})
    assert r.status_code == 201, r.text
    assert db_query(lambda db: db.scalar(
        select(func.count(Message.id)))) == 1
    _ = shift


def test_e2e_admin_suspend_verify_moderate_and_config(client, employer,
                                                      worker):
    admin = make_admin(client)
    r = client.post(f"/admin/employers/{employer['user']['id']}/verify",
                    headers=admin["headers"])
    assert r.json()["is_verified"] is True
    shift = make_shift(client, employer)
    r = client.post(f"/admin/shifts/{shift['id']}/moderate",
                    headers=admin["headers"], json={"action": "hide"})
    assert r.json()["status"] == "hidden", r.text
    assert client.get("/shifts", headers=worker["headers"]).json() == []
    client.post(f"/admin/shifts/{shift['id']}/moderate",
                headers=admin["headers"], json={"action": "unhide"})
    # Suspended worker token dies immediately; unsuspend restores login
    client.post(f"/admin/users/{worker['user']['id']}/suspend",
                headers=admin["headers"])
    assert_envelope(client.get("/me", headers=worker["headers"]),
                    403, "PERMISSION_DENIED")
    client.post(f"/admin/users/{worker['user']['id']}/unsuspend",
                headers=admin["headers"])
    # Phase 12 SEC-03: pre-suspension token stays revoked after unsuspend
    assert client.get("/me", headers=worker["headers"]).status_code == 401
    worker = login(client, worker["user"]["phone"], "worker")
    # Config: fee change applies to next attendance; out-of-range refused
    r = client.put("/admin/config/fee_per_filled_shift_inr",
                   headers=admin["headers"], json={"value": 249})
    assert r.json()["value"] == 249, r.text
    assert_envelope(client.put("/admin/config/fee_per_filled_shift_inr",
                               headers=admin["headers"],
                               json={"value": 10000}),
                    422, "VALIDATION_ERROR")
    assert_envelope(client.put("/admin/config/nope",
                               headers=admin["headers"],
                               json={"value": 1}), 422, "VALIDATION_ERROR")
    attended(client, employer, worker)
    fees = client.get("/employer/fees", headers=employer["headers"]).json()
    assert fees["total_owed_inr"] == 249


def test_e2e_bulk_accept_and_pause_resume(client, employer, worker):
    w2 = make_worker(client, "+919876500102", "Bulk Two")
    w3 = make_worker(client, "+919876500103", "Bulk Three")
    shift = make_shift(client, employer, slots=2)
    ids = [apply(client, w, shift["id"]) for w in (worker, w2, w3)]
    # Over-capacity bulk: atomic refusal, nobody accepted
    assert_envelope(client.post(f"/shifts/{shift['id']}/bulk-accept",
                                headers=employer["headers"],
                                json={"match_ids": ids}),
                    409, "SHIFT_CAPACITY_FULL")
    assert db_query(lambda db: db.scalar(select(func.count(Match.id)).where(
        Match.status == MatchStatus.matched))) == 0
    r = client.post(f"/shifts/{shift['id']}/bulk-accept",
                    headers=employer["headers"],
                    json={"match_ids": ids[:2]})
    assert r.json()["accepted_count"] == 2, r.text
    # Pause blocks swipe + accept of the third; resume restores swipe path
    client.post(f"/shifts/{shift['id']}/pause", headers=employer["headers"])
    assert_envelope(client.post(f"/matches/{ids[2]}/accept",
                                headers=employer["headers"]),
                    409, "SHIFT_PAUSED")
    w4 = make_worker(client, "+919876500104", "Bulk Four")
    assert_envelope(client.post(f"/shifts/{shift['id']}/swipe",
                                headers=w4["headers"],
                                json={"action": "like"}), 409, "SHIFT_PAUSED")
    r = client.post(f"/shifts/{shift['id']}/resume",
                    headers=employer["headers"])
    assert r.json()["status"] == "open"
    out = accept(client, employer, ids[2])
    assert out["status"] == "standby"  # capacity still full


def test_e2e_account_deletion_cancels_and_revokes(client, employer, worker):
    shift, match_id = matched(client, employer, worker)
    r = client.delete("/me", headers=worker["headers"])
    assert r.status_code == 200, r.text
    assert db_query(lambda db: db.get(Match, match_id).status) == \
        MatchStatus.cancelled
    assert_envelope(client.get("/me", headers=worker["headers"]),
                    401, "AUTHENTICATION_REQUIRED")
    assert_envelope(client.post("/auth/refresh", json={
        "refresh_token": worker["refresh_token"]}),
        401, "AUTHENTICATION_REQUIRED")
    notes = client.get("/notifications", headers=employer["headers"]).json()
    assert any(n["type"] == "match_cancelled" for n in notes)
    _ = shift
    # Deleted phone can re-register as a fresh account (phone anonymised)
    fresh = login(client, worker["user"]["phone"], "worker")
    assert fresh["user"]["id"] != worker["user"]["id"]


def test_e2e_refresh_rotation_and_logout(client, worker):
    r = client.post("/auth/refresh",
                    json={"refresh_token": worker["refresh_token"]})
    assert r.status_code == 200, r.text
    new_refresh = r.json()["refresh_token"]
    # Old refresh token replay refused (rotation)
    assert_envelope(client.post("/auth/refresh", json={
        "refresh_token": worker["refresh_token"]}),
        401, "AUTHENTICATION_REQUIRED")
    r = client.post("/auth/logout", json={"refresh_token": new_refresh})
    assert r.status_code == 200
    assert_envelope(client.post("/auth/refresh",
                                json={"refresh_token": new_refresh}),
                    401, "AUTHENTICATION_REQUIRED")
    # Access token is not a refresh token and vice versa
    assert_envelope(client.post("/auth/refresh", json={
        "refresh_token": worker["access_token"]}),
        401, "AUTHENTICATION_REQUIRED")
    assert_envelope(client.get("/me", headers={
        "Authorization": f"Bearer {new_refresh}"}),
        401, "AUTHENTICATION_REQUIRED")


def test_e2e_invoice_state_after_failed_then_retry_webhook(client, employer,
                                                           worker):
    attended(client, employer, worker)
    inv = only_invoice(client, employer)
    order = initiate(client, employer, inv["id"], key="retry-1")
    failed = {"event": "payment.failed", "payload": {"payment": {"entity": {
        "id": "pay_fail", "order_id": order["provider_order_id"],
        "amount": order["amount_paise"], "currency": "INR",
        "status": "failed"}}}}
    r = webhook(client, failed, "evt-fail-qa")
    assert r.json()["invoice_status"] == "failed", r.text
    # Late captured for the SAME (failed) order still reconciles money
    r = webhook(client, captured_payload(order["provider_order_id"],
                                        order["amount_paise"], "pay_late"),
                "evt-late-capture")
    assert r.json()["invoice_status"] == "paid", r.text
    assert db_query(lambda db: db.scalar(select(Invoice)).status) == \
        InvoiceStatus.paid
    # Failed-after-paid terminal guard
    r = webhook(client, failed, "evt-fail-after-paid")
    assert r.json()["status"] == "ignored_terminal_state", r.text
    assert db_query(lambda db: db.scalar(select(Fee)).status) == FeeStatus.paid
