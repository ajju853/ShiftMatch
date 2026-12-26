"""Phase 11 QA shared helpers (not a test module)."""
import hashlib
import hmac
import json
from datetime import datetime, timedelta, timezone

from jose import jwt
from sqlalchemy import select

from app.config import get_settings
from app.errors import ALL_CODES
from app.models import Role, User
from app.timeutil import today_ist
from tests.conftest import TestingSession, login, make_shift

settings = get_settings()


def assert_envelope(resp, status=None, code=None):
    if status is not None:
        assert resp.status_code == status, resp.text
    body = resp.json()
    assert set(body) == {"error", "detail"}, body
    assert set(body["error"]) <= {"code", "message", "details"}, body
    assert body["error"]["code"] in ALL_CODES, body
    if code is not None:
        assert body["error"]["code"] == code, body
    assert isinstance(body["error"]["message"], str) and body["error"]["message"]
    assert body["detail"] == body["error"]["message"]
    # No stack traces / internals leak in any error body.
    text = resp.text.lower()
    for leak in ("traceback", "sqlalchemy", "sqlite3", "file \""):
        assert leak not in text, resp.text
    return body


def make_admin(client, phone="+919800009997"):
    db = TestingSession()
    try:
        if not db.scalar(select(User).where(User.phone == phone)):
            db.add(User(phone=phone, role=Role.admin, name="QA Admin", is_seed=True))
            db.commit()
    finally:
        db.close()
    return login(client, phone, "admin")


def make_worker(client, phone, name="Worker", city="Pune", area="Baner"):
    auth = login(client, phone, "worker")
    r = client.patch("/me", headers=auth["headers"], json={
        "name": name, "city": city, "area": area,
        "skills": ["promoter", "english"],
        "languages": ["hindi", "marathi", "english"],
        "expected_day_rate_inr": 1200})
    assert r.status_code == 200, r.text
    return auth


def make_employer(client, phone, name="Employer"):
    auth = login(client, phone, "employer")
    r = client.patch("/me", headers=auth["headers"], json={
        "name": name, "business_name": f"{name} Events",
        "business_type": "agency", "city": "Pune", "area": "Baner"})
    assert r.status_code == 200, r.text
    return auth


def swipe(client, worker, shift_id, action="like"):
    r = client.post(f"/shifts/{shift_id}/swipe",
                    headers=worker["headers"], json={"action": action})
    assert r.status_code == 200, r.text
    return r.json()


def apply(client, worker, shift_id):
    out = swipe(client, worker, shift_id)
    assert out["match_status"] == "pending_employer", out
    return out["match_id"]


def accept(client, employer, match_id):
    r = client.post(f"/matches/{match_id}/accept", headers=employer["headers"])
    assert r.status_code == 200, r.text
    return r.json()


def matched(client, employer, worker, shift=None, **shift_kw):
    shift = shift or make_shift(client, employer, **shift_kw)
    match_id = apply(client, worker, shift["id"])
    out = accept(client, employer, match_id)
    assert out["status"] == "matched", out
    return shift, match_id


def attended(client, employer, worker, attended_flag=True):
    """Today shift -> matched -> attendance marked. Returns (shift, match_id)."""
    shift, match_id = matched(client, employer, worker,
                              date=str(today_ist()), start_time="00:00:00")
    r = client.post(f"/matches/{match_id}/attendance",
                    headers=employer["headers"],
                    json={"attended": attended_flag})
    assert r.status_code == 200, r.text
    return shift, match_id


def only_invoice(client, employer):
    r = client.get("/employer/invoices", headers=employer["headers"])
    assert r.status_code == 200, r.text
    assert len(r.json()) == 1, r.text
    return r.json()[0]


def initiate(client, employer, invoice_id, key="qa-key-1"):
    r = client.post(f"/employer/invoices/{invoice_id}/pay/initiate",
                    headers=employer["headers"],
                    json={"idempotency_key": key})
    assert r.status_code == 200, r.text
    return r.json()


def webhook(client, payload, event_id, secret=None):
    raw = json.dumps(payload).encode()
    sig = hmac.new((secret or settings.razorpay_webhook_secret).encode(),
                   raw, hashlib.sha256).hexdigest()
    return client.post("/payments/webhook/razorpay", content=raw, headers={
        "X-Razorpay-Signature": sig, "X-Razorpay-Event-Id": event_id,
        "Content-Type": "application/json"})


def captured_payload(order_id, amount_paise, pay_id="pay_qa_1"):
    return {"event": "payment.captured", "payload": {"payment": {"entity": {
        "id": pay_id, "order_id": order_id, "amount": amount_paise,
        "currency": "INR", "status": "captured"}}}}


def expired_access_token(user_id):
    now = datetime.now(timezone.utc) - timedelta(hours=2)
    return jwt.encode(
        {"sub": user_id, "type": "access", "jti": "qa-expired",
         "iat": now, "exp": now + timedelta(minutes=30)},
        settings.jwt_secret, algorithm=settings.jwt_algorithm)


def db_query(fn):
    db = TestingSession()
    try:
        return fn(db)
    finally:
        db.close()
