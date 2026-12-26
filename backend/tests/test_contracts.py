"""Phase 4 API contract tests: EVERY endpoint's actual response is validated
for exact field set (no unexpected/internal fields), types, nullability,
enums, secret leakage, error shape+code, status codes and pagination headers.

Field specs below are the documented contract (docs/API_CONTRACT.md), written
independently of the Pydantic DTOs so a DTO change that breaks clients fails.
Spec shorthand: "str", "int", "float" (int ok), "bool", "list", "dict";
suffix "?" = nullable.
"""
import hashlib
import hmac
import json
from datetime import date, timedelta

import pytest
from sqlalchemy import select

from app.config import get_settings
from app.errors import ALL_CODES
from app.models import Match, MatchStatus, Role, User
from app.timeutil import today_ist
from tests.conftest import TestingSession, login, make_shift

settings = get_settings()

USER = {"id": "str", "phone": "str", "role": "str", "name": "str?", "city": "str?",
        "area": "str?", "photo_url": "str?", "skills": "list", "languages": "list",
        "expected_day_rate_inr": "int?", "business_name": "str?",
        "business_type": "str?", "gstin": "str?", "is_suspended": "bool",
        "is_verified": "bool",
        "rating_avg": "float?", "rating_count": "int", "show_up_rate": "float?",
        "shifts_completed": "int", "cancellation_count": "int",
        "late_cancellation_count": "int"}
ADMIN_USER = {**USER, "is_seed": "bool", "created_at": "str?"}
WORKER_PUBLIC = {"id": "str", "name": "str?", "photo_url": "str?", "skills": "list",
                 "languages": "list", "area": "str?", "rating_avg": "float?",
                 "rating_count": "int", "show_up_rate": "float?",
                 "shifts_completed": "int"}
SHIFT = {"id": "str", "employer_id": "str", "employer_business_name": "str?",
         "employer_name": "str?", "employer_photo_url": "str?",
         "employer_is_verified": "bool", "title": "str", "category": "str",
         "description": "str?", "date": "str", "start_time": "str",
         "end_time": "str", "city": "str", "area": "str", "lat": "float?",
         "lng": "float?", "pay_inr": "int", "slots": "int", "slots_filled": "int",
         "required_skills": "list", "language": "str?", "status": "str",
         "timezone": "str", "cancellation_reason": "str?",
         "late_cancellation": "bool", "score": "float?",
         "score_breakdown": "list",
         "distance_km": "float?", "created_at": "str"}
MATCH = {"id": "str", "shift_id": "str", "worker_id": "str", "employer_id": "str",
         "status": "str", "score": "float", "super_like": "bool",
         "standby_position": "int?", "shift": "dict?", "counterpart_name": "str?",
         "counterpart_photo_url": "str?", "counterpart_business_name": "str?",
         "counterpart_phone": "str?", "cancellation_reason": "str?",
         "cancelled_by_id": "str?", "late_cancellation": "bool",
         "attendance_contest_deadline": "str?", "checked_in_at": "str?",
         "checked_out_at": "str?", "checkin_lat": "float?",
         "checkin_lng": "float?", "unread_count": "int", "created_at": "str"}
CANDIDATE = {"match_id": "str", "worker": "dict", "worker_name": "str?",
             "worker_photo_url": "str?", "status": "str", "score": "float",
             "super_like": "bool", "standby_position": "int?"}
MESSAGE = {"id": "str", "match_id": "str", "sender_id": "str", "body": "str",
           "client_msg_id": "str?", "read_at": "str?", "created_at": "str"}
NOTIFICATION = {"id": "str", "type": "str", "title": "str", "body": "str",
                "data": "dict", "push_status": "str", "push_error": "str?",
                "read_at": "str?", "created_at": "str"}
INVOICE = {"id": "str", "employer_id": "str", "amount_inr": "int",
           "currency": "str", "status": "str",
           "provider": "str", "provider_order_id": "str?", "fee_ids": "list",
           "paid_at": "str?", "created_at": "str", "gstin": "str?",
           "taxable_amount_inr": "int", "gst_rate_percent": "int",
           "gst_amount_inr": "int", "total_amount_inr": "int",
           "gst_note": "str?"}
DISPUTE = {"id": "str", "reporter_id": "str", "type": "str", "fee_id": "str?",
           "match_id": "str?", "shift_id": "str?",
           "subject": "str", "description": "str", "status": "str",
           "resolution": "str?", "resolved_by": "str?", "resolved_at": "str?",
           "created_at": "str"}
MATCH_STATUSES = {"pending_employer", "matched", "confirmed", "standby", "attended",
                  "no_show", "cancelled", "rejected", "withdrawn", "expired"}
SHIFT_STATUSES = {"open", "paused", "cancelled", "hidden"}
CATEGORIES = {"promoter", "usher", "event_hospitality", "cafe", "warehouse",
              "retail", "other"}
SECRET_KEYS = {"password", "password_hash", "code_hash", "jti_hash", "otp",
               "otp_code", "secret", "jwt_secret", "refresh_token_hash"}


def check(obj, spec, path="$"):
    assert isinstance(obj, dict), f"{path}: expected object, got {type(obj)}"
    assert set(obj) == set(spec), (
        f"{path}: field mismatch extra={set(obj) - set(spec)} "
        f"missing={set(spec) - set(obj)}")
    for field, kind in spec.items():
        value, nullable = obj[field], kind.endswith("?")
        base = kind.rstrip("?")
        if value is None:
            assert nullable, f"{path}.{field}: unexpected null"
            continue
        ok = {"str": isinstance(value, str),
              "int": isinstance(value, int) and not isinstance(value, bool),
              "float": isinstance(value, (int, float)) and not isinstance(value, bool),
              "bool": isinstance(value, bool),
              "list": isinstance(value, list),
              "dict": isinstance(value, dict)}[base]
        assert ok, f"{path}.{field}: expected {kind}, got {type(value).__name__} {value!r}"


def check_list(body, spec, path="$"):
    assert isinstance(body, list), f"{path}: expected list"
    for i, item in enumerate(body):
        check(item, spec, f"{path}[{i}]")
    return body


def no_secrets(obj, path="$", allow_phone=False, allow_dev_otp=False):
    if isinstance(obj, dict):
        for k, v in obj.items():
            assert k not in SECRET_KEYS, f"{path}.{k}: secret field leaked"
            if k == "phone" and not allow_phone:
                raise AssertionError(f"{path}.phone: phone leaked")
            if k == "dev_otp" and not allow_dev_otp:
                raise AssertionError(f"{path}.dev_otp: OTP leaked")
            no_secrets(v, f"{path}.{k}", allow_phone, allow_dev_otp)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            no_secrets(v, f"{path}[{i}]", allow_phone, allow_dev_otp)


def check_error(resp, status, code):
    assert resp.status_code == status, resp.text
    body = resp.json()
    assert set(body) == {"error", "detail"}, body  # detail kept for old frontend
    assert set(body["error"]) <= {"code", "message", "details"}
    assert body["error"]["code"] == code, body
    assert body["error"]["code"] in ALL_CODES
    assert isinstance(body["error"]["message"], str) and body["error"]["message"]
    assert body["detail"] == body["error"]["message"]
    no_secrets(body)


def make_admin(client, phone="+919800009998"):
    db = TestingSession()
    if not db.scalar(select(User).where(User.phone == phone)):
        db.add(User(phone=phone, role=Role.admin, name="Admin", is_seed=True))
        db.commit()
    db.close()
    return login(client, phone, "admin")


def swipe(client, worker, shift_id, action="like"):
    r = client.post(f"/shifts/{shift_id}/swipe", headers=worker["headers"],
                    json={"action": action})
    assert r.status_code == 200, r.text
    return r


# --------------------------------------------------------------------- G1
def test_g1_no_phone_before_match_revealed_after_accept(client, employer, worker):
    shift = make_shift(client, employer)
    swipe(client, worker, shift["id"])
    r = client.get(f"/shifts/{shift['id']}/candidates", headers=employer["headers"])
    assert r.status_code == 200 and r.headers["x-total-count"] == "1"
    cand = check_list(r.json(), CANDIDATE)[0]
    check(cand["worker"], WORKER_PUBLIC, "$.worker")
    no_secrets(r.json())  # no phone anywhere pre-match
    assert "expected_day_rate_inr" not in cand["worker"]
    assert cand["status"] in MATCH_STATUSES
    # Worker side: pending match must not reveal employer phone either
    mine = check_list(client.get("/matches/mine", headers=worker["headers"]).json(), MATCH)
    assert mine[0]["counterpart_phone"] is None
    check(mine[0]["shift"], SHIFT, "$.shift")
    no_secrets(mine)
    # Accept -> both sides see counterpart phone in match detail only
    r = client.post(f"/matches/{cand['match_id']}/accept", headers=employer["headers"])
    accepted = r.json()
    check(accepted, MATCH)
    assert accepted["counterpart_phone"] == worker["user"]["phone"]
    mine = client.get("/matches/mine", headers=worker["headers"]).json()
    assert mine[0]["counterpart_phone"] == employer["user"]["phone"]
    # Candidate list still never carries phone, even after match
    no_secrets(client.get(f"/shifts/{shift['id']}/candidates",
                          headers=employer["headers"]).json())


def test_g1_standby_and_rejected_do_not_reveal_phone(client, employer, worker):
    shift = make_shift(client, employer, slots=1)
    other = login(client, "+919876500777", "worker")
    m1 = swipe(client, worker, shift["id"]).json()["match_id"]
    m2 = swipe(client, other, shift["id"]).json()["match_id"]
    client.post(f"/matches/{m1}/accept", headers=employer["headers"])
    r = client.post(f"/matches/{m2}/accept", headers=employer["headers"])
    assert r.json()["status"] == "standby"
    assert r.json()["counterpart_phone"] is None
    r = client.post(f"/matches/{m2}/reject", headers=employer["headers"])
    assert r.json()["counterpart_phone"] is None


# ------------------------------------------------------------------ G2/G8/G9
def test_g2_shift_detail_auth_and_visibility(client, employer, worker):
    admin = make_admin(client)
    shift = make_shift(client, employer)
    check_error(client.get(f"/shifts/{shift['id']}"), 401, "AUTHENTICATION_REQUIRED")
    r = client.get(f"/shifts/{shift['id']}", headers=worker["headers"])
    check(r.json(), SHIFT)
    assert r.json()["status"] in SHIFT_STATUSES
    assert r.json()["category"] in CATEGORIES
    no_secrets(r.json())
    check_error(client.get("/shifts/does-not-exist", headers=worker["headers"]),
                404, "RESOURCE_NOT_FOUND")
    # Cancelled: 404 to worker, visible to owner + admin
    client.post(f"/shifts/{shift['id']}/cancel", headers=employer["headers"], json={"reason": "schedule_conflict"})
    check_error(client.get(f"/shifts/{shift['id']}", headers=worker["headers"]),
                404, "RESOURCE_NOT_FOUND")
    assert client.get(f"/shifts/{shift['id']}",
                      headers=employer["headers"]).json()["status"] == "cancelled"
    assert client.get(f"/shifts/{shift['id']}",
                      headers=admin["headers"]).status_code == 200
    # Hidden: same rule
    shift2 = make_shift(client, employer)
    client.post(f"/admin/shifts/{shift2['id']}/moderate", headers=admin["headers"],
                json={"action": "hide", "reason": "spam"})
    check_error(client.get(f"/shifts/{shift2['id']}", headers=worker["headers"]),
                404, "RESOURCE_NOT_FOUND")
    assert client.get(f"/shifts/{shift2['id']}",
                      headers=employer["headers"]).status_code == 200


def test_g8_role_scoped_profile_patch(client, employer, worker):
    check_error(client.patch("/me", headers=worker["headers"],
                             json={"business_name": "Nope"}),
                422, "VALIDATION_ERROR")
    check_error(client.patch("/me", headers=worker["headers"],
                             json={"business_type": "agency"}),
                422, "VALIDATION_ERROR")
    check_error(client.patch("/me", headers=employer["headers"],
                             json={"skills": ["promoter"]}),
                422, "VALIDATION_ERROR")
    check_error(client.patch("/me", headers=employer["headers"],
                             json={"expected_day_rate_inr": 999}),
                422, "VALIDATION_ERROR")
    check_error(client.patch("/me", headers=employer["headers"],
                             json={"languages": ["hindi"]}),
                422, "VALIDATION_ERROR")
    # photo_url cannot be set via PATCH for either role
    for auth in (worker, employer):
        check_error(client.patch("/me", headers=auth["headers"],
                                 json={"photo_url": "https://evil.example/x.jpg"}),
                    422, "VALIDATION_ERROR")
    # Legit role fields still work, response is own full profile (phone allowed)
    r = client.patch("/me", headers=worker["headers"], json={"area": "Hinjewadi"})
    check(r.json(), USER)
    no_secrets(r.json(), allow_phone=True)


def test_g9_unknown_fields_rejected_everywhere(client, employer, worker):
    shift = make_shift(client, employer)
    cases = [
        client.post("/auth/otp/request", json={"phone": "+919876500321", "x": 1}),
        client.post("/auth/otp/verify", json={"phone": "+919876500321",
                                              "code": "123456", "x": 1}),
        client.post("/auth/refresh", json={"refresh_token": "x", "x": 1}),
        client.patch("/me", headers=worker["headers"], json={"role": "admin"}),
        client.post("/shifts", headers=employer["headers"], json={
            "title": "Test shift", "category": "cafe",
            "date": str(today_ist() + timedelta(days=1)),
            "start_time": "10:00:00", "end_time": "18:00:00", "city": "Pune",
            "area": "Baner", "pay_inr": 1000, "employer_id": "spoof"}),
        client.patch(f"/shifts/{shift['id']}", headers=employer["headers"],
                     json={"status": "open"}),
        client.post(f"/shifts/{shift['id']}/swipe", headers=worker["headers"],
                    json={"action": "like", "score": 100}),
        client.put("/me/availability", headers=worker["headers"], json={
            "windows": [{"weekday": 1, "start_time": "09:00:00",
                         "end_time": "18:00:00", "x": 1}]}),
        client.patch("/notifications/preferences", headers=worker["headers"],
                     json={"sms_enabled": True}),
        client.post("/disputes", headers=worker["headers"],
                    json={"subject": "Help me", "reporter_id": "spoof"}),
    ]
    for resp in cases:
        check_error(resp, 422, "VALIDATION_ERROR")


# ------------------------------------------------------------------ errors
def test_error_codes_and_shape(client, employer, worker):
    shift = make_shift(client, employer)
    check_error(client.get("/me"), 401, "AUTHENTICATION_REQUIRED")
    check_error(client.get("/me", headers={"Authorization": "Bearer junk"}),
                401, "AUTHENTICATION_REQUIRED")
    check_error(client.post("/shifts", headers=worker["headers"], json={}),
                403, "PERMISSION_DENIED")
    check_error(client.get("/no-such-route", headers=worker["headers"]),
                404, "RESOURCE_NOT_FOUND")
    check_error(client.delete("/shifts", headers=employer["headers"]),
                405, "VALIDATION_ERROR")
    check_error(client.post("/auth/otp/request", json={"phone": "123"}),
                422, "VALIDATION_ERROR")
    check_error(client.post("/shifts", headers=employer["headers"], json={
        "title": "Past shift", "category": "cafe",
        "date": str(today_ist() - timedelta(days=1)), "start_time": "10:00:00",
        "end_time": "18:00:00", "city": "Pune", "area": "Baner", "pay_inr": 1000}),
        400, "SHIFT_IN_PAST")  # GAP-001/002 specific code
    # Booking invalid state: reconfirm a pending match
    match_id = swipe(client, worker, shift["id"]).json()["match_id"]
    check_error(client.post(f"/matches/{match_id}/reconfirm",
                            headers=worker["headers"]),
                400, "BOOKING_INVALID_STATE")
    # Expired match accept -> MATCH_EXPIRED
    db = TestingSession()
    m = db.get(Match, match_id)
    m.status = MatchStatus.expired
    db.commit(); db.close()
    check_error(client.post(f"/matches/{match_id}/accept",
                            headers=employer["headers"]),
                400, "MATCH_EXPIRED")
    # Webhook bad signature -> PAYMENT_VERIFICATION_FAILED
    check_error(client.post("/payments/webhook/razorpay", content=b"{}",
                            headers={"X-Razorpay-Signature": "bad"}),
                400, "PAYMENT_VERIFICATION_FAILED")
    # Idempotency conflict covered in payment contract test (RESOURCE_CONFLICT);
    # availability conflict:
    today_shift = make_shift(client, employer, date=str(today_ist()))
    m1 = swipe(client, worker, today_shift["id"]).json()["match_id"]
    client.post(f"/matches/{m1}/accept", headers=employer["headers"])
    overlap = make_shift(client, employer, date=str(today_ist()),
                         start_time="12:00:00", end_time="20:00:00")
    m2 = swipe(client, worker, overlap["id"]).json()["match_id"]
    check_error(client.post(f"/matches/{m2}/accept", headers=employer["headers"]),
                409, "AVAILABILITY_CONFLICT")


# ------------------------------------------------------- endpoint contracts
def test_contract_health_auth_profile(client):
    r = client.get("/health")
    assert r.status_code == 200
    check(r.json(), {"status": "str", "env": "str"})
    r = client.post("/auth/otp/request", json={"phone": "+919876500400"})
    assert r.status_code == 200
    check(r.json(), {"message": "str", "dev_otp": "str?"})  # dev only
    code = r.json()["dev_otp"]
    r = client.post("/auth/otp/verify", json={"phone": "+919876500400",
                                              "code": code, "role": "worker"})
    assert r.status_code == 200
    body = r.json()
    check(body, {"access_token": "str", "refresh_token": "str",
                 "token_type": "str", "is_new_user": "bool", "user": "dict"})
    check(body["user"], USER, "$.user")
    assert body["user"]["role"] in {"worker", "employer", "admin"}
    no_secrets(body, allow_phone=True)
    headers = {"Authorization": f"Bearer {body['access_token']}"}
    check(client.get("/me", headers=headers).json(), USER)
    r = client.post("/auth/refresh", json={"refresh_token": body["refresh_token"]})
    assert r.status_code == 200
    check(r.json(), {"access_token": "str", "refresh_token": "str",
                     "token_type": "str", "is_new_user": "bool", "user": "dict"})
    r = client.post("/auth/logout",
                    json={"refresh_token": r.json()["refresh_token"]})
    check(r.json(), {"message": "str"})
    # availability GET/PUT
    check_list(client.get("/me/availability", headers=headers).json(),
               {"weekday": "int?", "date": "str?", "start_time": "str",
                "end_time": "str"})
    r = client.put("/me/availability", headers=headers, json={"windows": [
        {"weekday": 5, "start_time": "09:00:00", "end_time": "18:00:00"}]})
    assert r.status_code == 200 and len(r.json()) == 1
    # photo upload + bad type
    png = b"\x89PNG\r\n\x1a\n" + b"\x00\x00\x00\x0dIHDR" + b"0" * 17 + b"\x00\x00\x00\x00IEND\xaeB\x60\x82"
    r = client.post("/me/photo", headers=headers,
                    files={"file": ("a.png", png, "image/png")})
    assert r.status_code == 200
    check(r.json(), USER)
    check_error(client.post("/me/photo", headers=headers,
                            files={"file": ("a.txt", b"hi", "text/plain")}),
                400, "VALIDATION_ERROR")
    # account deletion (last: kills the account)
    r = client.delete("/me", headers=headers)
    assert r.status_code == 200
    check(r.json(), {"message": "str"})


def test_contract_shifts_and_matches_lifecycle(client, employer, worker):
    r = client.post("/shifts", headers=employer["headers"], json={
        "title": "Today promoter", "category": "promoter",
        "date": str(today_ist()), "start_time": "10:00:00",
        "end_time": "23:59:00", "city": "Pune", "area": "Baner",
        "pay_inr": 1500, "slots": 1, "required_skills": ["promoter"],
        "language": "hindi"})
    assert r.status_code == 201
    shift = r.json()
    check(shift, SHIFT)
    no_secrets(shift)
    # feed + mine + pagination headers
    r = client.get("/shifts?limit=1&offset=0", headers=worker["headers"])
    assert r.headers["x-total-count"] == "1"
    feed = check_list(r.json(), SHIFT)
    assert feed[0]["score"] is not None and 0 <= feed[0]["score"] <= 100
    r = client.get("/shifts/mine?limit=10&offset=0", headers=employer["headers"])
    assert r.headers["x-total-count"] == "1"
    check_list(r.json(), SHIFT)
    r = client.patch(f"/shifts/{shift['id']}", headers=employer["headers"],
                     json={"pay_inr": 1600})
    check(r.json(), SHIFT)
    assert r.json()["pay_inr"] == 1600
    # swipe -> accept -> reconfirm -> attendance -> rating
    r = swipe(client, worker, shift["id"], "super_like")
    check(r.json(), {"shift_id": "str", "action": "str", "match_id": "str?",
                     "match_status": "str?"})
    assert r.json()["action"] == "super_like"
    match_id = r.json()["match_id"]
    r = client.post(f"/matches/{match_id}/accept", headers=employer["headers"])
    check(r.json(), MATCH)
    r = client.post(f"/matches/{match_id}/reconfirm", headers=worker["headers"])
    check(r.json(), MATCH)
    assert r.json()["status"] == "confirmed"
    r = client.post(f"/matches/{match_id}/attendance",
                    headers=employer["headers"], json={"attended": True})
    check(r.json(), MATCH)
    assert r.json()["status"] == "attended"
    r = client.post(f"/matches/{match_id}/rating", headers=worker["headers"],
                    json={"stars": 5, "comment": "Great"})
    assert r.status_code == 201
    check(r.json(), {"id": "str", "match_id": "str", "rater_id": "str",
                     "ratee_id": "str", "stars": "int", "comment": "str?",
                     "created_at": "str"})
    check_error(client.post(f"/matches/{match_id}/rating",
                            headers=worker["headers"], json={"stars": 5}),
                400, "BOOKING_INVALID_STATE")
    # reject + cancel paths on fresh matches
    shift2 = make_shift(client, employer)
    m2 = swipe(client, worker, shift2["id"]).json()["match_id"]
    r = client.post(f"/matches/{m2}/reject", headers=employer["headers"])
    check(r.json(), MATCH)
    assert r.json()["status"] == "rejected"
    shift3 = make_shift(client, employer)
    m3 = swipe(client, worker, shift3["id"]).json()["match_id"]
    r = client.post(f"/matches/{m3}/cancel", headers=worker["headers"], json={"reason": "schedule_conflict"})
    check(r.json(), MATCH)
    assert r.json()["status"] == "cancelled"
    # shift cancel
    r = client.post(f"/shifts/{shift3['id']}/cancel", headers=employer["headers"], json={"reason": "schedule_conflict"})
    check(r.json(), SHIFT)
    assert r.json()["status"] == "cancelled"
    # matches/mine pagination
    r = client.get("/matches/mine?limit=2&offset=0", headers=worker["headers"])
    assert int(r.headers["x-total-count"]) == 3 and len(r.json()) == 2
    check_list(r.json(), MATCH)


def test_contract_chat_notifications_disputes_fees(client, employer, worker):
    shift = make_shift(client, employer, date=str(today_ist()))
    match_id = swipe(client, worker, shift["id"]).json()["match_id"]
    # chat gated before accept
    check_error(client.get(f"/matches/{match_id}/messages",
                           headers=worker["headers"]),
                403, "PERMISSION_DENIED")
    client.post(f"/matches/{match_id}/accept", headers=employer["headers"])
    r = client.post(f"/matches/{match_id}/messages", headers=employer["headers"],
                    json={"body": "Namaste", "client_msg_id": "c1"})
    assert r.status_code == 201
    check(r.json(), MESSAGE)
    no_secrets(r.json())
    r = client.get(f"/matches/{match_id}/messages?limit=10&offset=0",
                   headers=worker["headers"])
    assert r.headers["x-total-count"] == "1"
    check_list(r.json(), MESSAGE)
    check(client.get(f"/matches/{match_id}/messages/unread-count",
                     headers=worker["headers"]).json(),
          {"match_id": "str", "unread_count": "int"})
    check(client.get("/chat/unread-count", headers=worker["headers"]).json(),
          {"unread_count": "int"})
    r = client.post(f"/matches/{match_id}/messages/read",
                    headers=worker["headers"])
    check(r.json(), {"marked_read": "int"})
    assert r.json()["marked_read"] == 1
    # websocket message shape
    with client.websocket_connect(
            f"/ws/matches/{match_id}?token={worker['access_token']}") as ws:
        ws.send_json({"body": "Ji aa jaungi", "client_msg_id": "ws1"})
        msg = ws.receive_json()
        check(msg, MESSAGE)
    # notifications
    r = client.get("/notifications?limit=2&offset=0", headers=worker["headers"])
    assert int(r.headers["x-total-count"]) >= 1
    notifs = check_list(r.json(), NOTIFICATION)
    no_secrets(notifs)
    check(client.get("/notifications/unread-count",
                     headers=worker["headers"]).json(), {"unread_count": "int"})
    prefs = {"push_enabled": "bool", "new_candidate": "bool",
             "match_updates": "bool", "reminders": "bool", "fee_alerts": "bool",
             "dispute_alerts": "bool"}
    check(client.get("/notifications/preferences",
                     headers=worker["headers"]).json(), prefs)
    r = client.patch("/notifications/preferences", headers=worker["headers"],
                     json={"reminders": False})
    check(r.json(), prefs)
    assert r.json()["reminders"] is False
    r = client.post(f"/notifications/{notifs[0]['id']}/read",
                    headers=worker["headers"])
    check(r.json(), NOTIFICATION)
    check(client.post("/notifications/read-all",
                      headers=worker["headers"]).json(), {"marked_read": "int"})
    # disputes
    r = client.post("/disputes", headers=worker["headers"], json={
        "match_id": match_id, "subject": "Pay issue", "description": "Late"})
    assert r.status_code == 201
    check(r.json(), DISPUTE)
    assert r.json()["status"] == "open"
    r = client.get("/disputes/mine?limit=10&offset=0", headers=worker["headers"])
    assert r.headers["x-total-count"] == "1"
    check_list(r.json(), DISPUTE)
    # fees (attendance first)
    client.post(f"/matches/{match_id}/attendance", headers=employer["headers"],
                json={"attended": True})
    r = client.get("/employer/fees", headers=employer["headers"])
    check(r.json(), {"total_owed_inr": "int", "total_paid_inr": "int",
                     "total_held_inr": "int", "total_waived_inr": "int",
                     "fees": "list"})
    check_list(r.json()["fees"], {"id": "str", "match_id": "str",
                                  "shift_id": "str", "worker_id": "str",
                                  "amount_inr": "int", "status": "str",
                                  "created_at": "str"})
    assert r.json()["fees"][0]["status"] in {"owed", "held", "paid", "waived"}


def _webhook(client, payload, event_id):
    raw = json.dumps(payload).encode()
    sig = hmac.new(settings.razorpay_webhook_secret.encode(), raw,
                   hashlib.sha256).hexdigest()
    return client.post("/payments/webhook/razorpay", content=raw, headers={
        "X-Razorpay-Signature": sig, "X-Razorpay-Event-Id": event_id,
        "Content-Type": "application/json"})


def test_contract_payments_and_admin(client, employer, worker):
    admin = make_admin(client)
    shift = make_shift(client, employer, date=str(today_ist()))
    match_id = swipe(client, worker, shift["id"]).json()["match_id"]
    client.post(f"/matches/{match_id}/accept", headers=employer["headers"])
    client.post(f"/matches/{match_id}/attendance", headers=employer["headers"],
                json={"attended": True})
    dispute = client.post("/disputes", headers=worker["headers"], json={
        "match_id": match_id, "subject": "Fee question"}).json()
    # invoices + initiate (idempotent) + conflict on key reuse elsewhere
    r = client.get("/employer/invoices", headers=employer["headers"])
    invoices = check_list(r.json(), INVOICE)
    assert len(invoices) == 1 and invoices[0]["status"] == "unpaid"
    inv = invoices[0]
    r = client.post(f"/employer/invoices/{inv['id']}/pay/initiate",
                    headers=employer["headers"], json={"idempotency_key": "k1"})
    assert r.status_code == 200
    check(r.json(), {"invoice_id": "str", "provider": "str",
                     "provider_order_id": "str", "amount_inr": "int",
                     "amount_paise": "int", "currency": "str", "status": "str",
                     "sandbox": "bool", "key_id": "str",
                     "taxable_amount_inr": "int", "gst_amount_inr": "int"})
    order_id = r.json()["provider_order_id"]
    assert r.json()["amount_paise"] == r.json()["amount_inr"] * 100
    r2 = client.post(f"/employer/invoices/{inv['id']}/pay/initiate",
                     headers=employer["headers"], json={"idempotency_key": "k1"})
    assert r2.json()["provider_order_id"] == order_id
    # webhook captured -> paid; duplicate ignored
    payload = {"event": "payment.captured", "payload": {"payment": {"entity": {
        "id": "pay_1", "order_id": order_id, "amount": inv["amount_inr"] * 100, "currency": "INR",
        "status": "captured"}}}}
    r = _webhook(client, payload, "evt-contract-1")
    assert r.status_code == 200
    check(r.json(), {"status": "str", "event_id": "str",
                     "invoice_status": "str?"})
    assert r.json()["invoice_status"] == "paid"
    r = _webhook(client, payload, "evt-contract-1")
    assert r.json()["status"] == "duplicate_ignored"
    # refund flow: request -> admin approve -> admin process
    r = client.post(f"/employer/invoices/{inv['id']}/refund/request",
                    headers=employer["headers"], json={"reason": "duplicate"})
    check(r.json(), INVOICE)
    assert r.json()["status"] == "refund_requested"
    r = client.post(f"/admin/invoices/{inv['id']}/refund/approve",
                    headers=admin["headers"])
    check(r.json(), INVOICE)
    r = client.post(f"/admin/invoices/{inv['id']}/refund/process",
                    headers=admin["headers"])
    check(r.json(), INVOICE)
    assert r.json()["status"] == "refunded"
    # admin endpoints
    r = client.get("/admin/metrics", headers=admin["headers"])
    check(r.json(), {k: ("float" if "rate" in k or "conversion" in k else "int")
                     for k in r.json()})
    assert len(r.json()) == 20
    r = client.get("/admin/users?limit=2&offset=0", headers=admin["headers"])
    assert int(r.headers["x-total-count"]) == 3 and len(r.json()) == 2
    check_list(r.json(), ADMIN_USER)
    no_secrets(r.json(), allow_phone=True)  # admin may see phone
    r = client.get("/admin/shifts?limit=10&offset=0", headers=admin["headers"])
    assert r.headers["x-total-count"] == "1"
    check_list(r.json(), SHIFT)
    r = client.post(f"/admin/employers/{employer['user']['id']}/verify",
                    headers=admin["headers"])
    check(r.json(), ADMIN_USER)
    assert r.json()["is_verified"] is True
    r = client.post(f"/admin/users/{worker['user']['id']}/suspend",
                    headers=admin["headers"])
    check(r.json(), ADMIN_USER)
    assert r.json()["is_suspended"] is True
    r = client.post(f"/admin/users/{worker['user']['id']}/unsuspend",
                    headers=admin["headers"])
    check(r.json(), ADMIN_USER)
    r = client.post(f"/admin/shifts/{shift['id']}/moderate",
                    headers=admin["headers"], json={"action": "hide"})
    check(r.json(), SHIFT)
    client.post(f"/admin/shifts/{shift['id']}/moderate", headers=admin["headers"],
                json={"action": "unhide"})
    r = client.get("/admin/disputes?limit=10&offset=0", headers=admin["headers"])
    assert r.headers["x-total-count"] == "1"
    check_list(r.json(), DISPUTE)
    r = client.post(f"/admin/disputes/{dispute['id']}/resolve",
                    headers=admin["headers"],
                    json={"resolution": "Explained", "status": "resolved"})
    check(r.json(), DISPUTE)
    assert r.json()["status"] == "resolved"
    r = client.get("/admin/audit-logs?limit=5&offset=0", headers=admin["headers"])
    assert int(r.headers["x-total-count"]) >= 1
    check_list(r.json(), {"id": "str", "admin_id": "str", "action": "str",
                          "target_type": "str", "target_id": "str",
                          "details": "dict", "created_at": "str"})
    r = client.get("/admin/invoices?limit=10&offset=0", headers=admin["headers"])
    assert r.headers["x-total-count"] == "1"
    check_list(r.json(), INVOICE)
    # non-admin denied with code (fresh login: suspension above revoked
    # the worker's old session permanently, Phase 12 SEC-03)
    worker = login(client, worker["user"]["phone"], "worker")
    check_error(client.get("/admin/users", headers=worker["headers"]),
                403, "PERMISSION_DENIED")


# ---------------------------------------------------------------- rate limit
def test_rate_limits_swipe_chat_photo(client, employer, worker, monkeypatch):
    from app import ratelimit
    ratelimit.reset_rate_limits()
    monkeypatch.setitem(ratelimit.LIMITS, "swipe", (2, 60))
    monkeypatch.setitem(ratelimit.LIMITS, "chat_send", (1, 60))
    monkeypatch.setitem(ratelimit.LIMITS, "photo_upload", (1, 3600))
    shift = make_shift(client, employer)
    swipe(client, worker, shift["id"])
    swipe(client, worker, shift["id"], "pass")
    check_error(client.post(f"/shifts/{shift['id']}/swipe",
                            headers=worker["headers"], json={"action": "like"}),
                429, "RATE_LIMIT_EXCEEDED")
    ratelimit.reset_rate_limits()
    match_id = swipe(client, worker, shift["id"]).json()["match_id"]
    client.post(f"/matches/{match_id}/accept", headers=employer["headers"])
    assert client.post(f"/matches/{match_id}/messages",
                       headers=worker["headers"],
                       json={"body": "hi"}).status_code == 201
    check_error(client.post(f"/matches/{match_id}/messages",
                            headers=worker["headers"], json={"body": "spam"}),
                429, "RATE_LIMIT_EXCEEDED")
    png = b"\x89PNG\r\n\x1a\n" + b"\x00\x00\x00\x0dIHDR" + b"0" * 17 + b"\x00\x00\x00\x00IEND\xaeB\x60\x82"
    assert client.post("/me/photo", headers=worker["headers"],
                       files={"file": ("a.png", png, "image/png")}).status_code == 200
    check_error(client.post("/me/photo", headers=worker["headers"],
                            files={"file": ("a.png", png, "image/png")}),
                429, "RATE_LIMIT_EXCEEDED")
    ratelimit.reset_rate_limits()


def test_pagination_limit_offset_candidates_notifications(client, employer, worker):
    shift = make_shift(client, employer)
    swipe(client, worker, shift["id"])
    other = login(client, "+919876500888", "worker")
    swipe(client, other, shift["id"])
    r = client.get(f"/shifts/{shift['id']}/candidates?limit=1&offset=1",
                   headers=employer["headers"])
    assert r.headers["x-total-count"] == "2" and len(r.json()) == 1
    check_list(r.json(), CANDIDATE)
    check_error(client.get(f"/shifts/{shift['id']}/candidates?limit=0",
                           headers=employer["headers"]),
                422, "VALIDATION_ERROR")
    r = client.get("/notifications?limit=1&offset=0", headers=employer["headers"])
    assert int(r.headers["x-total-count"]) >= 2 and len(r.json()) == 1


def test_error_code_catalog_coverage(client):
    """Every catalog code is reachable via mapping; SHIFT_CAPACITY_FULL is
    reserved (accept goes to standby instead of hard-failing today)."""
    from app.errors import code_for
    assert code_for(422, "bad") == "VALIDATION_ERROR"
    assert code_for(401, "no token") == "AUTHENTICATION_REQUIRED"
    assert code_for(403, "no") == "PERMISSION_DENIED"
    assert code_for(404, "gone") == "RESOURCE_NOT_FOUND"
    assert code_for(409, "Idempotency key already used") == "RESOURCE_CONFLICT"
    assert code_for(429, "slow down") == "RATE_LIMIT_EXCEEDED"
    assert code_for(500, "boom") == "INTERNAL_SERVER_ERROR"
    # OTP rate limit carries the code end-to-end
    for _ in range(3):
        assert client.post("/auth/otp/request",
                           json={"phone": "+919876500999"}).status_code == 200
    check_error(client.post("/auth/otp/request", json={"phone": "+919876500999"}),
                429, "RATE_LIMIT_EXCEEDED")
