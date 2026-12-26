"""Phase 11 concurrency / race tests.

These run against a real file-backed SQLite database (WAL + busy_timeout,
one connection per request) instead of conftest's in-memory StaticPool,
because StaticPool shares ONE connection and would mask genuine races.
Each parallel caller gets its own TestClient + barrier start.

SQLite limits (documented, not hidden): single writer at a time; WAL +
busy_timeout serialises writers, so throughput numbers here do NOT predict
Postgres. What must hold on both: capacity, uniqueness, idempotency, and
no 500s from races. Multi-process safety relies on unique constraints +
SELECT ... FOR UPDATE (Postgres) in accept/bulk-accept; the in-process
booking lock only covers a single worker process.
"""
import hashlib
import hmac
import json
import threading
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from datetime import date, time, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event, func, select
from sqlalchemy.orm import sessionmaker

from app.config import get_settings
from app.database import Base, get_db
from app.main import app
from app.models import (Dispute, Fee, Invoice, Match, MatchStatus, Message,
                        Payment, Rating, Role, Shift, ShiftCategory,
                        Swipe, User, UserBlock, WebhookEvent)
from app.security import make_access_token
from app.timeutil import today_ist
from tests.conftest import override_get_db

settings = get_settings()


@contextmanager
def file_db(tmp_path):
    engine = create_engine(
        f"sqlite:///{tmp_path}/qa-concurrency.db",
        connect_args={"check_same_thread": False, "timeout": 30})

    @event.listens_for(engine, "connect")
    def _pragmas(conn, _rec):
        cur = conn.cursor()
        cur.execute("PRAGMA journal_mode=WAL")
        cur.execute("PRAGMA busy_timeout=30000")
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    Base.metadata.create_all(bind=engine)
    Session = sessionmaker(bind=engine, autoflush=False,
                           expire_on_commit=False)

    def override():
        db = Session()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override
    try:
        yield Session
    finally:
        app.dependency_overrides[get_db] = override_get_db
        engine.dispose()


def seed_user(Session, phone, role, name="QA"):
    db = Session()
    try:
        user = User(phone=phone, role=role, name=name, city="Pune",
                    area="Baner", skills=["promoter"],
                    languages=["hindi"])
        db.add(user)
        db.commit()
        uid = user.id
    finally:
        db.close()
    return {"id": uid, "phone": phone,
            "headers": {"Authorization": f"Bearer {make_access_token(uid)}"}}


def seed_shift(Session, employer_id, slots=1, on=None):
    db = Session()
    try:
        shift = Shift(employer_id=employer_id, title="Concurrency shift",
                      category=ShiftCategory.promoter,
                      date=on or (today_ist() + timedelta(days=1)),
                      start_time=time(10, 0), end_time=time(23, 59),
                      city="Pune", area="Baner", pay_inr=1500, slots=slots,
                      required_skills=["promoter"], language="hindi")
        db.add(shift)
        db.commit()
        return shift.id
    finally:
        db.close()


def seed_match(Session, shift_id, worker_id, employer_id,
               status=MatchStatus.pending_employer):
    db = Session()
    try:
        match = Match(shift_id=shift_id, worker_id=worker_id,
                      employer_id=employer_id, status=status, score=50)
        db.add(match)
        db.commit()
        return match.id
    finally:
        db.close()


def parallel(fns):
    """Run callables simultaneously (barrier), each with its own client."""
    barrier = threading.Barrier(len(fns))

    def run(fn):
        client = TestClient(app, raise_server_exceptions=False)
        barrier.wait(timeout=30)
        return fn(client)

    with ThreadPoolExecutor(max_workers=len(fns)) as pool:
        return list(pool.map(run, fns))


def count(Session, model, *where):
    db = Session()
    try:
        stmt = select(func.count(model.id))
        for clause in where:
            stmt = stmt.where(clause)
        return db.scalar(stmt) or 0
    finally:
        db.close()


def statuses(responses):
    return sorted(r.status_code for r in responses)


# --------------------------------------------------------------- swipes
def test_concurrency_100_workers_same_shift(tmp_path):
    with file_db(tmp_path) as Session:
        employer = seed_user(Session, "+919700000001", Role.employer)
        shift_id = seed_shift(Session, employer["id"], slots=5)
        workers = [seed_user(Session, f"+919700001{i:03d}", Role.worker)
                   for i in range(100)]
        responses = parallel([
            (lambda w: lambda c: c.post(
                f"/shifts/{shift_id}/swipe", headers=w["headers"],
                json={"action": "like"}))(w) for w in workers])
        assert statuses(responses) == [200] * 100, \
            [r.text for r in responses if r.status_code != 200][:3]
        match_ids = {r.json()["match_id"] for r in responses}
        assert len(match_ids) == 100
        assert count(Session, Match) == 100
        assert count(Session, Swipe) == 100
        assert count(Session, Match,
                     Match.status == MatchStatus.pending_employer) == 100


def test_concurrency_same_worker_duplicate_swipe(tmp_path):
    with file_db(tmp_path) as Session:
        employer = seed_user(Session, "+919700000002", Role.employer)
        worker = seed_user(Session, "+919700000003", Role.worker)
        shift_id = seed_shift(Session, employer["id"])
        responses = parallel([
            lambda c: c.post(f"/shifts/{shift_id}/swipe",
                             headers=worker["headers"],
                             json={"action": "like"}) for _ in range(10)])
        assert statuses(responses) == [200] * 10, \
            [r.text for r in responses if r.status_code != 200]
        assert len({r.json()["match_id"] for r in responses}) == 1
        assert count(Session, Match) == 1
        assert count(Session, Swipe) == 1


# --------------------------------------------------------------- accepts
def test_concurrency_parallel_accepts_never_exceed_capacity(tmp_path):
    with file_db(tmp_path) as Session:
        employer = seed_user(Session, "+919700000004", Role.employer)
        shift_id = seed_shift(Session, employer["id"], slots=3)
        match_ids = []
        for i in range(20):
            w = seed_user(Session, f"+919700002{i:03d}", Role.worker)
            match_ids.append(seed_match(Session, shift_id, w["id"],
                                        employer["id"]))
        responses = parallel([
            (lambda mid: lambda c: c.post(
                f"/matches/{mid}/accept",
                headers=employer["headers"]))(mid) for mid in match_ids])
        assert statuses(responses) == [200] * 20, \
            [r.text for r in responses if r.status_code != 200][:3]
        assert count(Session, Match,
                     Match.status == MatchStatus.matched) == 3
        assert count(Session, Match,
                     Match.status == MatchStatus.standby) == 17
        db = Session()
        try:
            positions = sorted(m.standby_position for m in db.scalars(
                select(Match).where(
                    Match.status == MatchStatus.standby)).all())
        finally:
            db.close()
        assert positions == list(range(1, 18))


def test_concurrency_bulk_accept_race_capacity(tmp_path):
    with file_db(tmp_path) as Session:
        employer = seed_user(Session, "+919700000005", Role.employer)
        shift_id = seed_shift(Session, employer["id"], slots=2)
        match_ids = []
        for i in range(4):
            w = seed_user(Session, f"+919700003{i:03d}", Role.worker)
            match_ids.append(seed_match(Session, shift_id, w["id"],
                                        employer["id"]))
        responses = parallel([
            lambda c: c.post(f"/shifts/{shift_id}/bulk-accept",
                             headers=employer["headers"],
                             json={"match_ids": match_ids[:2]}),
            lambda c: c.post(f"/shifts/{shift_id}/bulk-accept",
                             headers=employer["headers"],
                             json={"match_ids": match_ids[2:]}),
        ])
        assert statuses(responses) == [200, 409], \
            [r.text for r in responses]
        loser = [r for r in responses if r.status_code == 409][0]
        assert loser.json()["error"]["code"] == "SHIFT_CAPACITY_FULL"
        assert count(Session, Match,
                     Match.status == MatchStatus.matched) == 2


def test_concurrency_bulk_vs_single_accept_race(tmp_path):
    with file_db(tmp_path) as Session:
        employer = seed_user(Session, "+919700000006", Role.employer)
        shift_id = seed_shift(Session, employer["id"], slots=1)
        match_ids = []
        for i in range(2):
            w = seed_user(Session, f"+919700004{i:03d}", Role.worker)
            match_ids.append(seed_match(Session, shift_id, w["id"],
                                        employer["id"]))
        responses = parallel([
            lambda c: c.post(f"/shifts/{shift_id}/bulk-accept",
                             headers=employer["headers"],
                             json={"match_ids": [match_ids[0]]}),
            lambda c: c.post(f"/matches/{match_ids[1]}/accept",
                             headers=employer["headers"]),
        ])
        assert all(r.status_code in (200, 409) for r in responses), \
            [r.text for r in responses]
        assert count(Session, Match,
                     Match.status == MatchStatus.matched) == 1


def test_concurrency_cancel_vs_accept_race(tmp_path):
    """Cancel of the matched worker (promotes standby) racing accept of a
    third pending worker must never overshoot slots=1 or 500."""
    with file_db(tmp_path) as Session:
        employer = seed_user(Session, "+919700000007", Role.employer)
        shift_id = seed_shift(Session, employer["id"], slots=1)
        wa = seed_user(Session, "+919700005001", Role.worker)
        wb = seed_user(Session, "+919700005002", Role.worker)
        wc = seed_user(Session, "+919700005003", Role.worker)
        ma = seed_match(Session, shift_id, wa["id"], employer["id"],
                        MatchStatus.matched)
        seed_match(Session, shift_id, wb["id"], employer["id"],
                   MatchStatus.standby)
        mc = seed_match(Session, shift_id, wc["id"], employer["id"])
        responses = parallel([
            lambda c: c.post(f"/matches/{ma}/cancel",
                             headers=wa["headers"],
                             json={"reason": "schedule_conflict"}),
            lambda c: c.post(f"/matches/{mc}/accept",
                             headers=employer["headers"]),
        ])
        assert all(r.status_code < 500 for r in responses), \
            [r.text for r in responses]
        active = count(Session, Match, Match.status.in_(
            [MatchStatus.matched, MatchStatus.confirmed]))
        assert active == 1


def test_concurrency_simultaneous_cancel_same_match(tmp_path):
    with file_db(tmp_path) as Session:
        employer = seed_user(Session, "+919700000008", Role.employer)
        worker = seed_user(Session, "+919700000009", Role.worker)
        shift_id = seed_shift(Session, employer["id"])
        mid = seed_match(Session, shift_id, worker["id"], employer["id"],
                         MatchStatus.matched)
        responses = parallel([
            lambda c: c.post(f"/matches/{mid}/cancel",
                             headers=worker["headers"],
                             json={"reason": "illness"}),
            lambda c: c.post(f"/matches/{mid}/cancel",
                             headers=employer["headers"],
                             json={"reason": "event_cancelled"}),
        ])
        assert statuses(responses) == [200, 400], [r.text for r in responses]
        db = Session()
        try:
            assert db.get(Match, mid).status == MatchStatus.cancelled
        finally:
            db.close()


# --------------------------------------------------- chat / webhook dedupe
def test_concurrency_chat_duplicate_client_msg_id(tmp_path):
    with file_db(tmp_path) as Session:
        employer = seed_user(Session, "+919700000010", Role.employer)
        worker = seed_user(Session, "+919700000011", Role.worker)
        shift_id = seed_shift(Session, employer["id"])
        mid = seed_match(Session, shift_id, worker["id"], employer["id"],
                         MatchStatus.matched)
        responses = parallel([
            lambda c: c.post(f"/matches/{mid}/messages",
                             headers=worker["headers"],
                             json={"body": "hello",
                                   "client_msg_id": "dup-1"})
            for _ in range(10)])
        assert statuses(responses) == [201] * 10, \
            [r.text for r in responses if r.status_code != 201]
        assert len({r.json()["id"] for r in responses}) == 1
        assert count(Session, Message) == 1


def _paid_invoice_setup(Session, employer, worker):
    shift_id = seed_shift(Session, employer["id"], on=today_ist())
    mid = seed_match(Session, shift_id, worker["id"], employer["id"],
                     MatchStatus.matched)
    client = TestClient(app, raise_server_exceptions=False)
    r = client.post(f"/matches/{mid}/attendance",
                    headers=employer["headers"], json={"attended": True})
    assert r.status_code == 200, r.text
    inv = client.get("/employer/invoices",
                     headers=employer["headers"]).json()[0]
    order = client.post(
        f"/employer/invoices/{inv['id']}/pay/initiate",
        headers=employer["headers"],
        json={"idempotency_key": "conc-pay"}).json()
    return inv, order


def test_concurrency_duplicate_webhook_parallel(tmp_path):
    with file_db(tmp_path) as Session:
        employer = seed_user(Session, "+919700000012", Role.employer)
        worker = seed_user(Session, "+919700000013", Role.worker)
        inv, order = _paid_invoice_setup(Session, employer, worker)
        payload = {"event": "payment.captured",
                   "payload": {"payment": {"entity": {
                       "id": "pay_conc", "order_id": order["provider_order_id"],
                       "amount": order["amount_paise"], "currency": "INR",
                       "status": "captured"}}}}
        raw = json.dumps(payload).encode()
        sig = hmac.new(settings.razorpay_webhook_secret.encode(), raw,
                       hashlib.sha256).hexdigest()
        headers = {"X-Razorpay-Signature": sig,
                   "X-Razorpay-Event-Id": "evt-conc-1",
                   "Content-Type": "application/json"}
        responses = parallel([
            lambda c: c.post("/payments/webhook/razorpay", content=raw,
                             headers=headers) for _ in range(10)])
        assert statuses(responses) == [200] * 10, \
            [r.text for r in responses if r.status_code != 200]
        outcomes = [r.json()["status"] for r in responses]
        assert outcomes.count("processed") == 1, outcomes
        assert outcomes.count("duplicate_ignored") == 9, outcomes
        assert count(Session, WebhookEvent) == 1
        db = Session()
        try:
            assert db.get(Invoice, inv["id"]).status.value == "paid"
            assert db.scalar(select(Fee)).status.value == "paid"
        finally:
            db.close()


def test_concurrency_payment_initiate_same_idempotency_key(tmp_path):
    with file_db(tmp_path) as Session:
        employer = seed_user(Session, "+919700000014", Role.employer)
        worker = seed_user(Session, "+919700000015", Role.worker)
        shift_id = seed_shift(Session, employer["id"], on=today_ist())
        mid = seed_match(Session, shift_id, worker["id"], employer["id"],
                         MatchStatus.matched)
        client = TestClient(app, raise_server_exceptions=False)
        client.post(f"/matches/{mid}/attendance",
                    headers=employer["headers"], json={"attended": True})
        inv = client.get("/employer/invoices",
                         headers=employer["headers"]).json()[0]
        responses = parallel([
            lambda c: c.post(
                f"/employer/invoices/{inv['id']}/pay/initiate",
                headers=employer["headers"],
                json={"idempotency_key": "same-key"}) for _ in range(10)])
        assert statuses(responses) == [200] * 10, \
            [r.text for r in responses if r.status_code != 200]
        assert len({r.json()["provider_order_id"]
                    for r in responses}) == 1
        assert count(Session, Payment) == 1


# ------------------------------------------- attendance / contest / rating
def test_concurrency_double_attendance_one_fee(tmp_path):
    with file_db(tmp_path) as Session:
        employer = seed_user(Session, "+919700000016", Role.employer)
        worker = seed_user(Session, "+919700000017", Role.worker)
        shift_id = seed_shift(Session, employer["id"], on=today_ist())
        mid = seed_match(Session, shift_id, worker["id"], employer["id"],
                         MatchStatus.confirmed)
        responses = parallel([
            lambda c: c.post(f"/matches/{mid}/attendance",
                             headers=employer["headers"],
                             json={"attended": True}) for _ in range(5)])
        assert statuses(responses) == [200, 400, 400, 400, 400], \
            [r.text for r in responses]
        assert count(Session, Fee) == 1


def test_concurrency_double_contest_one_dispute(tmp_path):
    with file_db(tmp_path) as Session:
        employer = seed_user(Session, "+919700000018", Role.employer)
        worker = seed_user(Session, "+919700000019", Role.worker)
        shift_id = seed_shift(Session, employer["id"], on=today_ist())
        mid = seed_match(Session, shift_id, worker["id"], employer["id"],
                         MatchStatus.matched)
        client = TestClient(app, raise_server_exceptions=False)
        client.post(f"/matches/{mid}/attendance",
                    headers=employer["headers"], json={"attended": True})
        responses = parallel([
            lambda c: c.post(f"/matches/{mid}/attendance/contest",
                             headers=worker["headers"],
                             json={"description": "contest"})
            for _ in range(5)])
        assert statuses(responses) == [201, 409, 409, 409, 409], \
            [r.text for r in responses]
        assert count(Session, Dispute) == 1


def test_concurrency_double_rating_and_block(tmp_path):
    with file_db(tmp_path) as Session:
        employer = seed_user(Session, "+919700000020", Role.employer)
        worker = seed_user(Session, "+919700000021", Role.worker)
        shift_id = seed_shift(Session, employer["id"], on=today_ist())
        mid = seed_match(Session, shift_id, worker["id"], employer["id"],
                         MatchStatus.attended)
        responses = parallel([
            lambda c: c.post(f"/matches/{mid}/rating",
                             headers=worker["headers"],
                             json={"stars": 5}) for _ in range(5)])
        assert statuses(responses) == [201, 400, 400, 400, 400], \
            [r.text for r in responses]
        assert count(Session, Rating) == 1

        responses = parallel([
            lambda c: c.post(f"/users/{employer['id']}/block",
                             headers=worker["headers"]) for _ in range(5)])
        assert statuses(responses) == [200] * 5, \
            [r.text for r in responses if r.status_code != 200]
        assert count(Session, UserBlock) == 1


def test_concurrency_double_checkin(tmp_path):
    with file_db(tmp_path) as Session:
        employer = seed_user(Session, "+919700000022", Role.employer)
        worker = seed_user(Session, "+919700000023", Role.worker)
        shift_id = seed_shift(Session, employer["id"], on=today_ist())
        mid = seed_match(Session, shift_id, worker["id"], employer["id"],
                         MatchStatus.confirmed)
        responses = parallel([
            lambda c: c.post(f"/matches/{mid}/check-in",
                             headers=worker["headers"], json={})
            for _ in range(5)])
        assert statuses(responses) == [200, 409, 409, 409, 409], \
            [r.text for r in responses]
