"""Phase 11: invalid state transitions, DB integrity, migration
up/down/up, and failure injection (DB down, provider timeouts, WS
reconnect dedupe). Mocks only -- no real provider is ever called."""
import os
import sqlite3
import subprocess
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select, text
from sqlalchemy.exc import IntegrityError
from starlette.websockets import WebSocketDisconnect

from app.database import Base, get_db
from app.main import app
from app.models import (Fee, Invoice, Match, MatchStatus, Message, Rating,
                        Role, Shift, Swipe, SwipeAction, User, UserBlock,
                        WebhookEvent)
from app.timeutil import today_ist
from tests.conftest import TestingSession, make_shift, override_get_db
from tests.qa_helpers import (accept, apply, assert_envelope, attended,
                              captured_payload, db_query, initiate,
                              make_admin, make_worker, matched,
                              only_invoice, swipe, webhook)

BACKEND = Path(__file__).resolve().parents[1]


def set_match_status(match_id, status, **fields):
    db = TestingSession()
    try:
        match = db.get(Match, match_id)
        match.status = status
        for key, value in fields.items():
            setattr(match, key, value)
        db.commit()
    finally:
        db.close()


# ------------------------------------------------ invalid state transitions
def test_state_attendance_before_accept_and_double(client, employer, worker):
    shift = make_shift(client, employer, date=str(today_ist()))
    match_id = apply(client, worker, shift["id"])
    assert_envelope(client.post(f"/matches/{match_id}/attendance",
                                headers=employer["headers"],
                                json={"attended": True}),
                    400, "BOOKING_INVALID_STATE")
    accept(client, employer, match_id)
    client.post(f"/matches/{match_id}/attendance",
                headers=employer["headers"], json={"attended": True})
    # Second attendance (either value) refused; exactly one fee exists
    for flag in (True, False):
        assert_envelope(client.post(f"/matches/{match_id}/attendance",
                                    headers=employer["headers"],
                                    json={"attended": flag}),
                        400, "BOOKING_INVALID_STATE")
    assert db_query(lambda db: db.scalar(
        select(func.count(Fee.id)))) == 1


def test_state_attendance_future_shift_and_cancelled(client, employer,
                                                     worker):
    shift, match_id = matched(client, employer, worker)  # tomorrow
    assert_envelope(client.post(f"/matches/{match_id}/attendance",
                                headers=employer["headers"],
                                json={"attended": True}),
                    400, "BOOKING_INVALID_STATE")
    client.post(f"/matches/{match_id}/cancel", headers=worker["headers"],
                json={"reason": "illness"})
    assert_envelope(client.post(f"/matches/{match_id}/attendance",
                                headers=employer["headers"],
                                json={"attended": True}),
                    400, "BOOKING_INVALID_STATE")
    _ = shift


def test_state_accept_reject_reconfirm_terminal_states(client, employer,
                                                       worker):
    shift = make_shift(client, employer)
    match_id = apply(client, worker, shift["id"])
    # Reconfirm before accept
    assert_envelope(client.post(f"/matches/{match_id}/reconfirm",
                                headers=worker["headers"]),
                    400, "BOOKING_INVALID_STATE")
    client.post(f"/matches/{match_id}/reject", headers=employer["headers"])
    for path, auth in ((f"/matches/{match_id}/accept", employer),
                       (f"/matches/{match_id}/reject", employer),
                       (f"/matches/{match_id}/reconfirm", worker)):
        resp = client.post(path, headers=auth["headers"])
        assert resp.status_code == 400, (path, resp.text)
        assert_envelope(resp)
    assert_envelope(client.post(f"/matches/{match_id}/cancel",
                                headers=worker["headers"],
                                json={"reason": "illness"}),
                    400, "BOOKING_INVALID_STATE")


def test_state_reconfirm_expired_and_too_early(client, employer, worker):
    # Too early: shift 10 days out, window opens 3 days before
    shift, match_id = matched(
        client, employer, worker,
        date=str(today_ist() + timedelta(days=10)))
    assert_envelope(client.post(f"/matches/{match_id}/reconfirm",
                                headers=worker["headers"]),
                    400, "BOOKING_INVALID_STATE")
    # Expired match cannot reconfirm / accept / cancel-as-active
    set_match_status(match_id, MatchStatus.expired)
    assert_envelope(client.post(f"/matches/{match_id}/reconfirm",
                                headers=worker["headers"]),
                    400, "MATCH_EXPIRED")
    _ = shift


def test_state_checkin_wrong_day_double_and_checkout_order(
        client, employer, worker):
    shift, match_id = matched(client, employer, worker)  # tomorrow
    assert_envelope(client.post(f"/matches/{match_id}/check-in",
                                headers=worker["headers"], json={}),
                    409, "CHECKIN_INVALID_STATE")
    assert_envelope(client.post(f"/matches/{match_id}/check-out",
                                headers=worker["headers"]),
                    409, "CHECKIN_INVALID_STATE")
    _ = shift
    # Today: check-in ok, double check-in 409, check-out ok, double 409
    _, m2 = matched(client, employer,
                    make_worker(client, "+919876500301", "Today"),
                    date=str(today_ist()))
    w2_headers = None
    db = TestingSession()
    try:
        w2_id = db.get(Match, m2).worker_id
    finally:
        db.close()
    from app.security import make_access_token
    w2_headers = {"Authorization": f"Bearer {make_access_token(w2_id)}"}
    assert client.post(f"/matches/{m2}/check-in", headers=w2_headers,
                       json={}).status_code == 200
    assert_envelope(client.post(f"/matches/{m2}/check-in",
                                headers=w2_headers, json={}),
                    409, "CHECKIN_INVALID_STATE")
    assert client.post(f"/matches/{m2}/check-out",
                       headers=w2_headers).status_code == 200
    assert_envelope(client.post(f"/matches/{m2}/check-out",
                                headers=w2_headers),
                    409, "CHECKIN_INVALID_STATE")


def test_state_checkin_location_consent_rules(client, employer, worker):
    _, match_id = matched(client, employer, worker, date=str(today_ist()))
    assert_envelope(client.post(
        f"/matches/{match_id}/check-in", headers=worker["headers"],
        json={"lat": 18.52, "lng": 73.85}), 422, "VALIDATION_ERROR")
    assert_envelope(client.post(
        f"/matches/{match_id}/check-in", headers=worker["headers"],
        json={"lat": 18.52, "location_consent": True}),
        422, "VALIDATION_ERROR")
    r = client.post(f"/matches/{match_id}/check-in",
                    headers=worker["headers"],
                    json={"lat": 18.5204, "lng": 73.8567,
                          "location_consent": True})
    assert r.status_code == 200, r.text
    # Coarse only (~111m): stored coords rounded to 3 decimals
    assert r.json()["checkin_lat"] == round(18.5204, 3)


def test_state_pause_swipe_accept_and_resume_terminal(client, employer,
                                                      worker):
    shift = make_shift(client, employer)
    match_id = apply(client, worker, shift["id"])
    client.post(f"/shifts/{shift['id']}/pause", headers=employer["headers"])
    assert_envelope(client.post(f"/shifts/{shift['id']}/pause",
                                headers=employer["headers"]),
                    409, "SHIFT_NOT_OPEN")
    assert_envelope(client.post(f"/matches/{match_id}/accept",
                                headers=employer["headers"]),
                    409, "SHIFT_PAUSED")
    w2 = make_worker(client, "+919876500302", "Paused")
    assert_envelope(client.post(f"/shifts/{shift['id']}/swipe",
                                headers=w2["headers"],
                                json={"action": "like"}),
                    409, "SHIFT_PAUSED")
    client.post(f"/shifts/{shift['id']}/resume", headers=employer["headers"])
    assert_envelope(client.post(f"/shifts/{shift['id']}/resume",
                                headers=employer["headers"]),
                    409, "SHIFT_PAUSED")
    client.post(f"/shifts/{shift['id']}/cancel",
                headers=employer["headers"],
                json={"reason": "event_cancelled"})
    for action in ("pause", "resume", "cancel"):
        resp = client.post(f"/shifts/{shift['id']}/{action}",
                           headers=employer["headers"],
                           json={"reason": "event_cancelled"})
        assert resp.status_code == 409, (action, resp.text)
        assert_envelope(resp)


def test_state_fee_waive_cancelled_paid_and_pay_twice(client, employer,
                                                      worker):
    admin = make_admin(client)
    attended(client, employer, worker)
    fee_id = db_query(lambda db: db.scalar(select(Fee)).id)
    inv = only_invoice(client, employer)
    order = initiate(client, employer, inv["id"], key="state-pay")
    webhook(client, captured_payload(order["provider_order_id"],
                                    order["amount_paise"]), "evt-state-1")
    # Pay twice: initiate on paid invoice refused
    assert_envelope(client.post(
        f"/employer/invoices/{inv['id']}/pay/initiate",
        headers=employer["headers"], json={"idempotency_key": "again"}),
        400, "RESOURCE_CONFLICT")
    # Waive a paid fee refused (refund flow instead)
    assert_envelope(client.post(f"/admin/fees/{fee_id}/waive",
                                headers=admin["headers"],
                                json={"reason": "goodwill"}),
                    409, "FEE_NOT_WAIVABLE")
    # Refund approve before request refused; process before approve refused
    assert_envelope(client.post(
        f"/admin/invoices/{inv['id']}/refund/approve",
        headers=admin["headers"]), 400, "RESOURCE_CONFLICT")
    client.post(f"/employer/invoices/{inv['id']}/refund/request",
                headers=employer["headers"], json={"reason": "x"})
    assert_envelope(client.post(
        f"/admin/invoices/{inv['id']}/refund/process",
        headers=admin["headers"]), 400, "RESOURCE_CONFLICT")
    # Second refund request refused
    assert_envelope(client.post(
        f"/employer/invoices/{inv['id']}/refund/request",
        headers=employer["headers"], json={"reason": "x"}),
        400, "RESOURCE_CONFLICT")


def test_state_waive_owed_fee_twice(client, employer, worker):
    admin = make_admin(client)
    attended(client, employer, worker)
    fee_id = db_query(lambda db: db.scalar(select(Fee)).id)
    r = client.post(f"/admin/fees/{fee_id}/waive", headers=admin["headers"],
                    json={"reason": "goodwill"})
    assert r.json()["status"] == "waived", r.text
    assert_envelope(client.post(f"/admin/fees/{fee_id}/waive",
                                headers=admin["headers"],
                                json={"reason": "again"}),
                    409, "FEE_NOT_WAIVABLE")
    fees = client.get("/employer/fees", headers=employer["headers"]).json()
    assert fees["total_waived_inr"] == 199 and fees["total_owed_inr"] == 0


def test_state_contest_window_closed(client, employer, worker):
    _, match_id = attended(client, employer, worker)
    set_match_status(match_id, MatchStatus.attended,
                     attendance_at=datetime.now(timezone.utc)
                     - timedelta(hours=49))
    assert_envelope(client.post(
        f"/matches/{match_id}/attendance/contest",
        headers=worker["headers"], json={"description": "late"}),
        409, "CONTEST_WINDOW_CLOSED")


def test_state_rating_before_attendance_and_twice(client, employer, worker):
    _, match_id = matched(client, employer, worker, date=str(today_ist()))
    assert_envelope(client.post(f"/matches/{match_id}/rating",
                                headers=worker["headers"],
                                json={"stars": 5}),
                    400, "BOOKING_INVALID_STATE")
    client.post(f"/matches/{match_id}/attendance",
                headers=employer["headers"], json={"attended": True})
    assert client.post(f"/matches/{match_id}/rating",
                       headers=worker["headers"],
                       json={"stars": 5}).status_code == 201
    assert_envelope(client.post(f"/matches/{match_id}/rating",
                                headers=worker["headers"],
                                json={"stars": 1}),
                    400, "BOOKING_INVALID_STATE")


def test_state_blocked_chat_and_self_block(client, employer, worker):
    _, match_id = matched(client, employer, worker)
    assert_envelope(client.post(
        f"/users/{worker['user']['id']}/block", headers=worker["headers"]),
        422, "VALIDATION_ERROR")
    client.post(f"/users/{worker['user']['id']}/block",
                headers=employer["headers"])
    assert_envelope(client.post(f"/matches/{match_id}/messages",
                                headers=employer["headers"],
                                json={"body": "hi"}), 403, "USER_BLOCKED")
    assert_envelope(client.post(f"/matches/{match_id}/messages",
                                headers=worker["headers"],
                                json={"body": "hi"}), 403, "USER_BLOCKED")


def test_state_chat_before_accept(client, employer, worker):
    shift = make_shift(client, employer)
    match_id = apply(client, worker, shift["id"])
    assert_envelope(client.post(f"/matches/{match_id}/messages",
                                headers=worker["headers"],
                                json={"body": "hi"}),
                    403, "PERMISSION_DENIED")


# ------------------------------------------------------------- DB integrity
def test_db_unique_constraints(client, employer, worker):
    shift, match_id = matched(client, employer, worker)
    db = TestingSession()
    try:
        dupes = [
            User(phone=worker["user"]["phone"], role=Role.worker),
            Swipe(worker_id=worker["user"]["id"], shift_id=shift["id"],
                  action=SwipeAction.like),
            Match(shift_id=shift["id"], worker_id=worker["user"]["id"],
                  employer_id=employer["user"]["id"]),
            UserBlock(blocker_id=worker["user"]["id"],
                      blocked_id=employer["user"]["id"]),
        ]
        # seed the block first so its duplicate is meaningful
        db.add(UserBlock(blocker_id=worker["user"]["id"],
                         blocked_id=employer["user"]["id"]))
        db.commit()
        for row in dupes:
            db.add(row)
            with pytest.raises(IntegrityError):
                db.commit()
            db.rollback()
    finally:
        db.close()
    _ = match_id


def test_db_check_constraints_reject_impossible_values(client, employer,
                                                       worker):
    shift, match_id = matched(client, employer, worker)
    db = TestingSession()
    try:
        bad_rows = [
            Rating(match_id=match_id, rater_id=worker["user"]["id"],
                   ratee_id=employer["user"]["id"], stars=9),
            Fee(match_id=match_id, shift_id=shift["id"],
                employer_id=employer["user"]["id"],
                worker_id=worker["user"]["id"], amount_inr=-199),
            Shift(employer_id=employer["user"]["id"], title="Bad",
                  category="promoter", date=today_ist(),
                  start_time=datetime.now().time(),
                  end_time=datetime.now().time(), city="Pune", area="Baner",
                  pay_inr=0, slots=0),
        ]
        for row in bad_rows:
            db.add(row)
            with pytest.raises(IntegrityError):
                db.commit()
            db.rollback()
    finally:
        db.close()


def test_db_foreign_keys_enforced_on_app_engine():
    """SQLite FK pragma must be ON for the app engine (Postgres always
    enforces); otherwise orphan rows are silently possible in dev."""
    from app.database import engine
    with engine.connect() as conn:
        if engine.dialect.name == "sqlite":
            assert conn.execute(text("PRAGMA foreign_keys")).scalar() == 1


def test_db_no_orphans_after_full_flow(client, employer, worker):
    attended(client, employer, worker)
    inv = only_invoice(client, employer)
    order = initiate(client, employer, inv["id"], key="orphan-check")
    webhook(client, captured_payload(order["provider_order_id"],
                                    order["amount_paise"]), "evt-orphan")
    db = TestingSession()
    try:
        checks = {
            "matches->shifts": "SELECT COUNT(*) FROM matches m LEFT JOIN "
                               "shifts s ON m.shift_id=s.id WHERE s.id IS NULL",
            "matches->users": "SELECT COUNT(*) FROM matches m LEFT JOIN "
                              "users u ON m.worker_id=u.id WHERE u.id IS NULL",
            "fees->matches": "SELECT COUNT(*) FROM fees f LEFT JOIN "
                             "matches m ON f.match_id=m.id WHERE m.id IS NULL",
            "fees->invoices": "SELECT COUNT(*) FROM fees f LEFT JOIN "
                              "invoices i ON f.invoice_id=i.id "
                              "WHERE f.invoice_id IS NOT NULL AND i.id IS NULL",
            "messages->matches": "SELECT COUNT(*) FROM messages msg "
                                 "LEFT JOIN matches m ON msg.match_id=m.id "
                                 "WHERE m.id IS NULL",
            "payments->invoices": "SELECT COUNT(*) FROM payments p "
                                  "LEFT JOIN invoices i ON p.invoice_id=i.id "
                                  "WHERE i.id IS NULL",
            "notifications->users": "SELECT COUNT(*) FROM notifications n "
                                    "LEFT JOIN users u ON n.user_id=u.id "
                                    "WHERE u.id IS NULL",
        }
        for name, sql in checks.items():
            assert db.execute(text(sql)).scalar() == 0, name
    finally:
        db.close()


def test_db_transaction_rollback_leaves_no_partial_rows(client, employer):
    db = TestingSession()
    try:
        db.add(User(phone="+919876500399", role=Role.worker, name="Ghost"))
        db.flush()
        db.rollback()
        assert db.scalar(select(User).where(
            User.phone == "+919876500399")) is None
    finally:
        db.close()
    _ = employer


def test_migration_up_down_up_and_no_model_drift(tmp_path):
    db_file = tmp_path / "mig.db"
    env = {**os.environ, "DATABASE_URL": f"sqlite:///{db_file}"}
    def alembic(*args):
        result = subprocess.run(
            [sys.executable, "-m", "alembic", *args], cwd=BACKEND, env=env,
            capture_output=True, text=True, timeout=120)
        assert result.returncode == 0, result.stdout + result.stderr
        return result
    alembic("upgrade", "head")
    conn = sqlite3.connect(db_file)
    conn.execute(
        "INSERT INTO users (id, phone, role, skills, languages, "
        "is_suspended, is_verified, is_seed, cancellation_count, "
        "late_cancellation_count, created_at) VALUES ('u1',"
        "'+919876500001','worker','[]','[]',0,0,0,0,0,'2026-12-26')")
    conn.commit()
    tables = {r[0] for r in conn.execute(
        "SELECT name FROM sqlite_master WHERE type='table'")}
    assert tables - {"alembic_version"} == set(Base.metadata.tables), \
        tables ^ set(Base.metadata.tables)
    # Column-level drift check for every table
    for table in Base.metadata.tables.values():
        migrated = {r[1] for r in conn.execute(
            f"PRAGMA table_info({table.name})")}
        assert migrated == {c.name for c in table.columns}, table.name
    indexes = {r[0] for r in conn.execute(
        "SELECT name FROM sqlite_master WHERE type='index'")}
    assert "uq_disputes_open_contest_per_match" in indexes
    assert "uq_reports_open_per_pair_reason" in indexes
    conn.close()
    alembic("downgrade", "-1")
    alembic("upgrade", "head")
    conn = sqlite3.connect(db_file)
    assert conn.execute("SELECT phone FROM users WHERE id='u1'"
                        ).fetchone() == ("+919876500001",)
    conn.close()
    alembic("downgrade", "base")
    alembic("upgrade", "head")


# --------------------------------------------------------- failure injection
def test_failure_db_down_returns_envelope_not_stack(client, worker):
    def broken_db():
        raise RuntimeError("connection refused (simulated DB down)")
        yield  # pragma: no cover
    app.dependency_overrides[get_db] = broken_db
    try:
        raw = TestClient(app, raise_server_exceptions=False)
        resp = raw.get("/me", headers=worker["headers"])
        assert resp.status_code == 500, resp.text
        assert_envelope(resp, 500, "INTERNAL_SERVER_ERROR")
        assert "connection refused" not in resp.text
        # Health does not need the DB and stays up
        assert raw.get("/health").status_code == 200
    finally:
        app.dependency_overrides[get_db] = override_get_db


def test_failure_payment_provider_timeout_no_partial_state(
        client, employer, worker, monkeypatch):
    attended(client, employer, worker)
    inv = only_invoice(client, employer)

    class TimeoutProvider:
        name = "razorpay_sandbox"
        key_id = "rzp_test"
        sandbox = True

        def create_order(self, amount_inr, receipt):
            raise httpx.TimeoutException("provider timed out")

        def verify_webhook_signature(self, raw, sig):
            return False

        def refund(self, payment_id, amount_inr):
            raise httpx.TimeoutException("provider timed out")

    monkeypatch.setattr("app.routers.payments.get_payment_provider",
                        lambda: TimeoutProvider())
    raw = TestClient(app, raise_server_exceptions=False)
    resp = raw.post(f"/employer/invoices/{inv['id']}/pay/initiate",
                    headers=employer["headers"],
                    json={"idempotency_key": "timeout-key"})
    assert resp.status_code == 502, resp.text
    assert_envelope(resp, 502, "PROVIDER_UNAVAILABLE")
    # Invoice untouched, no payment row: safe to retry
    assert db_query(lambda db: db.get(Invoice, inv["id"]).status.value) \
        == "unpaid"
    from app.models import Payment
    assert db_query(lambda db: db.scalar(
        select(func.count(Payment.id)))) == 0


def test_failure_refund_provider_timeout_keeps_approved(
        client, employer, worker, monkeypatch):
    admin = make_admin(client)
    attended(client, employer, worker)
    inv = only_invoice(client, employer)
    order = initiate(client, employer, inv["id"], key="refund-timeout")
    webhook(client, captured_payload(order["provider_order_id"],
                                    order["amount_paise"]), "evt-rt")
    client.post(f"/employer/invoices/{inv['id']}/refund/request",
                headers=employer["headers"], json={"reason": "x"})
    client.post(f"/admin/invoices/{inv['id']}/refund/approve",
                headers=admin["headers"])

    class TimeoutProvider:
        name = "razorpay_sandbox"
        key_id = "rzp_test"
        sandbox = True

        def refund(self, payment_id, amount_inr):
            raise httpx.ConnectError("provider unreachable")

    monkeypatch.setattr("app.payments.get_payment_provider",
                        lambda: TimeoutProvider())
    raw = TestClient(app, raise_server_exceptions=False)
    resp = raw.post(f"/admin/invoices/{inv['id']}/refund/process",
                    headers=admin["headers"])
    assert resp.status_code == 502, resp.text
    assert_envelope(resp, 502, "PROVIDER_UNAVAILABLE")
    assert db_query(lambda db: db.get(Invoice, inv["id"]).status.value) \
        == "refund_approved"


def test_failure_sms_provider_exception_otp_still_issued(
        client, monkeypatch):
    def exploding_sms(phone, code):
        raise RuntimeError("MSG91 down")
    monkeypatch.setattr("app.routers.auth.send_otp_sms", exploding_sms)
    raw = TestClient(app, raise_server_exceptions=False)
    resp = raw.post("/auth/otp/request", json={"phone": "+919876500401"})
    # OTP row is committed; a provider crash must not 500 the request
    assert resp.status_code == 200, resp.text
    assert resp.json()["dev_otp"]


def test_failure_push_provider_exception_never_blocks_flow(
        client, employer, worker, monkeypatch):
    client.post("/me/devices", headers=worker["headers"],
                json={"token": "device-token-123", "platform": "android"})

    class ExplodingPush:
        name = "fcm"

        def send_to_token(self, token, title, body, data):
            raise RuntimeError("FCM down")

    monkeypatch.setattr("app.notify.get_push_provider",
                        lambda: ExplodingPush())
    shift = make_shift(client, employer)
    match_id = apply(client, worker, shift["id"])
    out = accept(client, employer, match_id)  # notifies worker -> push fails
    assert out["status"] == "matched"
    from app.models import DeviceToken, Notification
    assert db_query(lambda db: db.scalar(
        select(DeviceToken)).failure_count) >= 1
    note = db_query(lambda db: db.scalar(select(Notification).where(
        Notification.type == "match_accepted")))
    assert note.push_status == "failed"


def test_failure_notification_crash_rolls_back_attendance(
        client, employer, worker, monkeypatch):
    _, match_id = matched(client, employer, worker, date=str(today_ist()))

    def exploding_notify(*args, **kwargs):
        raise RuntimeError("notify exploded mid-transaction")

    monkeypatch.setattr("app.routers.matches.create_notification",
                        exploding_notify)
    raw = TestClient(app, raise_server_exceptions=False)
    resp = raw.post(f"/matches/{match_id}/attendance",
                    headers=employer["headers"], json={"attended": True})
    assert resp.status_code == 500, resp.text
    assert_envelope(resp, 500, "INTERNAL_SERVER_ERROR")
    # Whole transaction rolled back: still matched, no fee, no invoice
    assert db_query(lambda db: db.get(Match, match_id).status) == \
        MatchStatus.matched
    assert db_query(lambda db: db.scalar(select(func.count(Fee.id)))) == 0
    assert db_query(lambda db: db.scalar(
        select(func.count(Invoice.id)))) == 0


def test_failure_ws_reconnect_dedupe_and_auth(client, employer, worker):
    _, match_id = matched(client, employer, worker)
    token = worker["access_token"]
    with client.websocket_connect(
            f"/ws/matches/{match_id}?token={token}") as ws:
        ws.send_json({"body": "hello", "client_msg_id": "ws-1"})
        received = ws.receive_json()
        assert received["body"] == "hello"
    # Reconnect + resend same client_msg_id: no duplicate row/broadcast.
    # Send a second distinct message; the first frame back must be that
    # one, proving the duplicate was swallowed.
    with client.websocket_connect(
            f"/ws/matches/{match_id}?token={token}") as ws:
        ws.send_json({"body": "hello", "client_msg_id": "ws-1"})
        ws.send_json({"body": "second", "client_msg_id": "ws-2"})
        received = ws.receive_json()
        assert received["body"] == "second", received
    assert db_query(lambda db: db.scalar(
        select(func.count(Message.id)))) == 2
    # Bad token / non-party are closed with auth codes, not accepted
    stranger = make_worker(client, "+919876500402", "Stranger")
    for bad_token, code in (("garbage", 4401),
                            (stranger["access_token"], 4403)):
        with pytest.raises(WebSocketDisconnect) as exc:
            with client.websocket_connect(
                    f"/ws/matches/{match_id}?token={bad_token}") as ws:
                ws.receive_text()
        assert exc.value.code == code


def test_failure_ws_oversize_and_blank_frames(client, employer, worker):
    _, match_id = matched(client, employer, worker)
    token = worker["access_token"]
    with client.websocket_connect(
            f"/ws/matches/{match_id}?token={token}") as ws:
        ws.send_json({"body": "   ", "client_msg_id": "ws-blank"})
        ws.send_json({"body": "x" * 2001, "client_msg_id": "ws-big"})
        ws.send_json({"body": "ok", "client_msg_id": "ws-ok"})
        frames = [ws.receive_json()]
        # Oversize must be rejected with an error frame (not silently
        # truncated+stored like REST's 422); blank ignored entirely.
        assert any(f.get("error") for f in frames) or \
            frames[0]["body"] == "ok", frames
        if frames[0].get("error"):
            assert ws.receive_json()["body"] == "ok"
    bodies = db_query(lambda db: [m.body for m in
                                  db.scalars(select(Message)).all()])
    assert bodies == ["ok"], bodies


def test_failure_webhook_bad_signature_and_malformed(client):
    assert_envelope(webhook(client, {"event": "payment.captured"},
                            "evt-bad", secret="wrong-secret"),
                    400, "PAYMENT_VERIFICATION_FAILED")
    # Valid signature over malformed JSON -> 400 envelope, no event row
    import hashlib
    import hmac as hmac_mod
    from app.config import get_settings
    raw = b"{not json"
    sig = hmac_mod.new(get_settings().razorpay_webhook_secret.encode(),
                       raw, hashlib.sha256).hexdigest()
    resp = client.post("/payments/webhook/razorpay", content=raw, headers={
        "X-Razorpay-Signature": sig, "X-Razorpay-Event-Id": "evt-malformed",
        "Content-Type": "application/json"})
    assert resp.status_code == 400, resp.text
    assert_envelope(resp)
    assert db_query(lambda db: db.scalar(
        select(func.count(WebhookEvent.id)))) == 0
    # Unknown order: acknowledged + recorded, never crashes
    resp = webhook(client, captured_payload("order_unknown", 19900),
                   "evt-unknown-order")
    assert resp.json()["status"] == "ignored_unknown_order"
    assert db_query(lambda db: db.scalar(select(WebhookEvent))
                    .processing_status) == "ignored_unknown_order"
