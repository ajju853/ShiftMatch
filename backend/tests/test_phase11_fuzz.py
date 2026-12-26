"""Phase 11 API fuzzing matrix.

Per endpoint group: missing / extra / null / wrong-type / empty / huge /
unicode / invalid-enum / boundary / malformed-JSON / wrong-method /
pagination-abuse / expired-token / wrong-role / ownership (IDOR).
Every error must use the standard envelope {error:{code,message},detail}
with a catalogued code and no internals leaked (assert_envelope).
"""
from datetime import timedelta

import pytest

from app.timeutil import today_ist
from tests.conftest import make_shift
from tests.qa_helpers import (apply, assert_envelope, attended,
                              expired_access_token, make_admin,
                              make_employer, make_worker, matched)

VALID_SHIFT = {
    "title": "Fuzz shift", "category": "promoter",
    "date": None,  # filled per-test (tomorrow IST)
    "start_time": "10:00:00", "end_time": "18:00:00",
    "city": "Pune", "area": "Baner", "pay_inr": 1500, "slots": 1,
    "required_skills": ["promoter"], "language": "hindi",
}


def shift_payload(**over):
    payload = dict(VALID_SHIFT)
    payload["date"] = str(today_ist() + timedelta(days=1))
    payload.update(over)
    return payload


# ------------------------------------------------------------ auth group
@pytest.mark.parametrize("body", [
    {}, {"phone": None}, {"phone": 123}, {"phone": ""},
    {"phone": "+911234567890"}, {"phone": "+91987654321"},
    {"phone": "+9198765432100"}, {"phone": "abcdefghij"},
    {"phone": "+91 98765 43210", "extra": 1},
    {"phone": "+919876543210", "role": "admin"},
    {"phone": "९८७६५४३२१०"},  # Devanagari digits are not a phone
    {"phone": "+91\n9876543210"}, {"phone": ["+919876543210"]},
])
def test_fuzz_otp_request(client, body):
    assert_envelope(client.post("/auth/otp/request", json=body),
                    422, "VALIDATION_ERROR")


@pytest.mark.parametrize("body", [
    {}, {"phone": "+919876500777"},
    {"phone": "+919876500777", "code": "12345"},
    {"phone": "+919876500777", "code": "1234567"},
    {"phone": "+919876500777", "code": 123456},
    {"phone": "+919876500777", "code": "abcdef"},
    {"phone": "+919876500777", "code": "123456", "role": "superadmin"},
    {"phone": "+919876500777", "code": "123456", "role": None, "x": 1},
])
def test_fuzz_otp_verify(client, body):
    resp = client.post("/auth/otp/verify", json=body)
    assert resp.status_code in (400, 403, 422), resp.text
    assert_envelope(resp)


def test_fuzz_admin_self_registration_blocked(client):
    r = client.post("/auth/otp/request", json={"phone": "+919876500778"})
    code = r.json()["dev_otp"]
    assert_envelope(client.post("/auth/otp/verify", json={
        "phone": "+919876500778", "code": code, "role": "admin"}),
        403, "PERMISSION_DENIED")


# ----------------------------------------------------------- shift group
@pytest.mark.parametrize("over", [
    {"title": None}, {"title": "ab"}, {"title": "x" * 161},
    {"title": 42}, {"category": "astronaut"}, {"category": None},
    {"date": "not-a-date"}, {"date": "2026-13-40"}, {"date": 20261227},
    {"start_time": "25:00:00"},
    {"city": "P"}, {"city": None}, {"area": ""},
    {"pay_inr": 99}, {"pay_inr": 100001}, {"pay_inr": -5},
    {"pay_inr": "1500"}, {"pay_inr": 1500.5}, {"pay_inr": 1500.0}, {"pay_inr": True},
    {"slots": 0}, {"slots": 501}, {"slots": -1}, {"slots": 1.5},
    {"lat": 91}, {"lat": -91}, {"lng": 181}, {"lat": "18.5"},
    {"required_skills": "promoter"}, {"required_skills": [1, 2]},
    {"required_skills": ["x" * 5000]},
    {"required_skills": ["promoter"] * 500},
    {"description": "x" * 100000},
    {"language": "x" * 41},
    {"unknown_field": 1}, {"employer_id": "spoofed"},
    {"status": "hidden"}, {"id": "spoofed-id"},
])
def test_fuzz_shift_create(client, employer, over):
    assert_envelope(client.post("/shifts", headers=employer["headers"],
                                json=shift_payload(**over)),
                    422, "VALIDATION_ERROR")


@pytest.mark.parametrize("missing", ["title", "category", "date",
                                     "start_time", "end_time", "city",
                                     "area", "pay_inr"])
def test_fuzz_shift_create_missing_fields(client, employer, missing):
    payload = shift_payload()
    del payload[missing]
    assert_envelope(client.post("/shifts", headers=employer["headers"],
                                json=payload), 422, "VALIDATION_ERROR")


@pytest.mark.parametrize("over,ok", [
    ({"pay_inr": 100}, True), ({"pay_inr": 100000}, True),
    ({"slots": 500}, True), ({"title": "abc"}, True),
    ({"title": "x" * 160}, True),
    ({"title": "मेला प्रमोटर 🎪 shift"}, True),  # unicode round-trips
    ({"lat": 18.52, "lng": 73.85}, True),
])
def test_fuzz_shift_create_boundaries_ok(client, employer, over, ok):
    r = client.post("/shifts", headers=employer["headers"],
                    json=shift_payload(**over))
    assert (r.status_code == 201) is ok, r.text


def test_fuzz_shift_end_before_start(client, employer):
    assert_envelope(client.post(
        "/shifts", headers=employer["headers"],
        json=shift_payload(start_time="10:00:00", end_time="09:00:00")),
        400, "VALIDATION_ERROR")


def test_fuzz_shift_past_and_same_day_ended(client, employer):
    assert_envelope(client.post(
        "/shifts", headers=employer["headers"],
        json=shift_payload(date=str(today_ist() - timedelta(days=1)))),
        400, "SHIFT_IN_PAST")


@pytest.mark.parametrize("body", [
    {"pay_inr": None}, {"title": None}, {"slots": 0}, {"pay_inr": 50},
    {"category": "nope"}, {"employer_id": "x"}, {"status": "open"},
    {"date": "garbage"}, {"required_skills": ["x" * 5000]},
    {"description": "x" * 100000},
])
def test_fuzz_shift_patch(client, employer, body):
    shift = make_shift(client, employer)
    resp = client.patch(f"/shifts/{shift['id']}",
                        headers=employer["headers"], json=body)
    assert resp.status_code in (400, 409, 422), resp.text
    assert_envelope(resp)


# ---------------------------------------------------------- profile group
@pytest.mark.parametrize("body", [
    {"name": "x" * 121}, {"city": "x" * 81}, {"role": "admin"},
    {"phone": "+919999999999"}, {"photo_url": "http://evil.example/x.png"},
    {"is_suspended": False}, {"is_verified": True}, {"id": "spoof"},
    {"expected_day_rate_inr": -1}, {"expected_day_rate_inr": 100001},
    {"skills": "promoter"}, {"skills": [1]},
    {"skills": ["x" * 5000]}, {"skills": ["promoter"] * 500},
    {"languages": ["hindi"] * 500},
    {"gstin": "not-a-gstin"}, {"business_name": "x" * 161},
])
def test_fuzz_profile_patch_worker(client, worker, body):
    assert_envelope(client.patch("/me", headers=worker["headers"],
                                 json=body), 422, "VALIDATION_ERROR")


def test_fuzz_profile_cross_role_fields(client, employer, worker):
    # Worker fields on employer + business fields on worker: 422, not ignored
    assert_envelope(client.patch("/me", headers=employer["headers"],
                                 json={"skills": ["promoter"]}),
                    422, "VALIDATION_ERROR")
    assert_envelope(client.patch("/me", headers=worker["headers"],
                                 json={"business_name": "Fake Co"}),
                    422, "VALIDATION_ERROR")


@pytest.mark.parametrize("body", [
    {"windows": [{"weekday": 7, "start_time": "09:00:00",
                  "end_time": "10:00:00"}]},
    {"windows": [{"weekday": -1, "start_time": "09:00:00",
                  "end_time": "10:00:00"}]},
    {"windows": [{"start_time": "09:00:00", "end_time": "10:00:00"}]},
    {"windows": [{"weekday": 1, "start_time": "10:00:00",
                  "end_time": "09:00:00"}]},
    {"windows": [{"weekday": 1, "date": str(today_ist()),
                  "start_time": "09:00:00", "end_time": "10:00:00"}]},
    {"windows": [{"weekday": 1, "start_time": "09:00:00",
                  "end_time": "10:00:00"}] * 51},
    {"windows": "monday"}, {}, {"windows": None},
])
def test_fuzz_availability(client, worker, body):
    resp = client.put("/me/availability", headers=worker["headers"],
                      json=body)
    assert resp.status_code in (400, 422), resp.text
    assert_envelope(resp)


# ----------------------------------------------------- match-action group
@pytest.mark.parametrize("body", [
    {}, {"action": "maybe"}, {"action": None}, {"action": 1},
    {"action": "LIKE"}, {"action": "like", "match_id": "spoof"},
])
def test_fuzz_swipe(client, employer, worker, body):
    shift = make_shift(client, employer)
    assert_envelope(client.post(f"/shifts/{shift['id']}/swipe",
                                headers=worker["headers"], json=body),
                    422, "VALIDATION_ERROR")


@pytest.mark.parametrize("body", [
    {}, {"reason": "whatever"}, {"reason": None}, {"reason": "other"},
    {"reason": "other", "note": "   "},
    {"reason": "illness", "note": "x" * 501},
    {"reason": "illness", "status": "cancelled"},
])
def test_fuzz_cancel(client, employer, worker, body):
    shift, match_id = matched(client, employer, worker)
    resp = client.post(f"/matches/{match_id}/cancel",
                       headers=worker["headers"], json=body)
    assert resp.status_code in (400, 422), resp.text
    assert_envelope(resp)


@pytest.mark.parametrize("body", [
    {}, {"attended": None}, {"attended": "yes"}, {"attended": 1},
    {"attended": True, "fee_inr": 0},
])
def test_fuzz_attendance(client, employer, worker, body):
    shift, match_id = matched(client, employer, worker,
                              date=str(today_ist()))
    resp = client.post(f"/matches/{match_id}/attendance",
                       headers=employer["headers"], json=body)
    assert resp.status_code in (400, 422), resp.text
    assert_envelope(resp)


@pytest.mark.parametrize("body", [
    {"stars": 0}, {"stars": 6}, {"stars": -1}, {"stars": 4.5},
    {"stars": "5"}, {"stars": True}, {"stars": None}, {},
    {"stars": 5, "comment": "x" * 1001},
])
def test_fuzz_rating(client, employer, worker, body):
    _, match_id = attended(client, employer, worker)
    assert_envelope(client.post(f"/matches/{match_id}/rating",
                                headers=worker["headers"], json=body),
                    422, "VALIDATION_ERROR")


@pytest.mark.parametrize("body", [
    {}, {"body": ""}, {"body": "   "}, {"body": None}, {"body": 42},
    {"body": "x" * 2001}, {"body": "hi", "client_msg_id": "x" * 81},
    {"body": "hi", "sender_id": "spoof"},
])
def test_fuzz_chat_message(client, employer, worker, body):
    _, match_id = matched(client, employer, worker)
    assert_envelope(client.post(f"/matches/{match_id}/messages",
                                headers=worker["headers"], json=body),
                    422, "VALIDATION_ERROR")


def test_fuzz_chat_unicode_ok(client, employer, worker):
    _, match_id = matched(client, employer, worker)
    r = client.post(f"/matches/{match_id}/messages",
                    headers=worker["headers"],
                    json={"body": "कल मिलते हैं 🙏 مرحبا"})
    assert r.status_code == 201, r.text


@pytest.mark.parametrize("body", [
    {"match_ids": []}, {"match_ids": "abc"}, {"match_ids": [1, 2]},
    {"match_ids": ["x"] * 101}, {}, {"match_ids": None},
])
def test_fuzz_bulk_accept(client, employer, body):
    shift = make_shift(client, employer)
    assert_envelope(client.post(f"/shifts/{shift['id']}/bulk-accept",
                                headers=employer["headers"], json=body),
                    422, "VALIDATION_ERROR")


def test_fuzz_bulk_accept_duplicate_ids(client, employer, worker):
    shift = make_shift(client, employer)
    match_id = apply(client, worker, shift["id"])
    assert_envelope(client.post(f"/shifts/{shift['id']}/bulk-accept",
                                headers=employer["headers"],
                                json={"match_ids": [match_id, match_id]}),
                    422, "VALIDATION_ERROR")


# ------------------------------------------------- dispute / safety group
@pytest.mark.parametrize("body", [
    {}, {"subject": "ab"}, {"subject": None}, {"subject": "x" * 161},
    {"subject": "ok subject", "description": "x" * 2001},
    {"subject": "ok subject", "status": "resolved"},
    {"subject": "ok subject", "reporter_id": "spoof"},
    {"subject": "ok subject", "match_id": "does-not-exist"},
    {"subject": "ok subject", "shift_id": "does-not-exist"},
])
def test_fuzz_dispute_create(client, worker, body):
    resp = client.post("/disputes", headers=worker["headers"], json=body)
    assert resp.status_code in (403, 404, 422), resp.text
    assert_envelope(resp)


@pytest.mark.parametrize("body", [
    {}, {"reported_user_id": None, "reason": "spam"},
    {"reported_user_id": "nope", "reason": "spam"},
    {"reported_user_id": "x", "reason": "rude"},
    {"reported_user_id": "x", "reason": "spam",
     "description": "x" * 2001},
])
def test_fuzz_report(client, employer, worker, body):
    if body.get("reported_user_id") == "x":
        body = dict(body, reported_user_id=employer["user"]["id"])
    resp = client.post("/reports", headers=worker["headers"], json=body)
    assert resp.status_code in (404, 422), resp.text
    assert_envelope(resp)


@pytest.mark.parametrize("body", [
    {}, {"token": "short"}, {"token": None},
    {"token": "x" * 513}, {"token": "valid-token-123", "platform": "tv"},
    {"token": "valid-token-123", "user_id": "spoof"},
])
def test_fuzz_device_register(client, worker, body):
    assert_envelope(client.post("/me/devices", headers=worker["headers"],
                                json=body), 422, "VALIDATION_ERROR")


@pytest.mark.parametrize("body", [
    {"push_enabled": "yes"}, {"push_enabled": None, "x": 1},
    {"match_updates": 1},
])
def test_fuzz_notification_prefs(client, worker, body):
    resp = client.patch("/notifications/preferences",
                        headers=worker["headers"], json=body)
    assert resp.status_code == 422, resp.text
    assert_envelope(resp)


# ---------------------------------------------------------- admin group
@pytest.mark.parametrize("body", [
    {}, {"action": "delete"}, {"action": None}, {"action": "cancel"},
    {"action": "hide", "status": "open"},
])
def test_fuzz_admin_moderate(client, employer, body):
    admin = make_admin(client)
    shift = make_shift(client, employer)
    resp = client.post(f"/admin/shifts/{shift['id']}/moderate",
                       headers=admin["headers"], json=body)
    assert resp.status_code in (400, 422), resp.text
    assert_envelope(resp)


@pytest.mark.parametrize("body", [
    {}, {"resolution": ""}, {"resolution": "x" * 2001},
    {"resolution": "ok", "status": "open"},
    {"resolution": "ok", "fee_action": "steal_fee"},
    {"resolution": "ok", "status": "rejected", "fee_action": "waive_fee"},
])
def test_fuzz_admin_dispute_resolve(client, employer, worker, body):
    admin = make_admin(client)
    dispute = client.post("/disputes", headers=worker["headers"],
                          json={"subject": "fuzz dispute"}).json()
    resp = client.post(f"/admin/disputes/{dispute['id']}/resolve",
                       headers=admin["headers"], json=body)
    assert resp.status_code in (400, 422), resp.text
    assert_envelope(resp)


@pytest.mark.parametrize("value", [-1, 0, 148, 250, 100000, "199", 199.5,
                                   None, True])
def test_fuzz_admin_config_fee(client, value):
    admin = make_admin(client)
    assert_envelope(client.put("/admin/config/fee_per_filled_shift_inr",
                               headers=admin["headers"],
                               json={"value": value}),
                    422, "VALIDATION_ERROR")


# ---------------------------------------------- transport-level fuzzing
def test_fuzz_malformed_json_and_wrong_content_type(client, employer):
    for kwargs in (
        {"content": b"{not json", "headers": {
            **employer["headers"], "Content-Type": "application/json"}},
        {"content": b"", "headers": {
            **employer["headers"], "Content-Type": "application/json"}},
        {"content": b"[1,2,3]", "headers": {
            **employer["headers"], "Content-Type": "application/json"}},
        {"content": b'"just a string"', "headers": {
            **employer["headers"], "Content-Type": "application/json"}},
        {"content": b"null", "headers": {
            **employer["headers"], "Content-Type": "application/json"}},
        {"content": b'{"title":"x"}', "headers": {
            **employer["headers"], "Content-Type": "text/plain"}},
    ):
        resp = client.post("/shifts", **kwargs)
        assert resp.status_code in (400, 415, 422), resp.text
        assert_envelope(resp)


@pytest.mark.parametrize("method,path", [
    ("GET", "/auth/otp/request"), ("DELETE", "/shifts"),
    ("PUT", "/matches/mine"), ("GET", "/matches/abc/accept"),
    ("PATCH", "/admin/metrics"), ("DELETE", "/health"),
    ("POST", "/employer/fees"), ("GET", "/payments/webhook/razorpay"),
])
def test_fuzz_wrong_method(client, employer, method, path):
    resp = client.request(method, path, headers=employer["headers"])
    assert resp.status_code == 405, resp.text
    assert_envelope(resp, 405)


@pytest.mark.parametrize("qs", [
    "limit=0", "limit=-1", "limit=201", "limit=abc", "limit=1.5",
    "offset=-1", "offset=abc", "offset=999999999999999999999",
    "category=astronaut", "category=' OR '1'='1",
    "lat=18.5", "lng=73.8", "lat=999&lng=73.8", "lat=abc&lng=73.8",
])
def test_fuzz_feed_pagination_and_filters(client, worker, qs):
    resp = client.get(f"/shifts?{qs}", headers=worker["headers"])
    assert resp.status_code in (400, 422), resp.text
    assert_envelope(resp)


@pytest.mark.parametrize("qs", ["limit=0", "limit=501", "offset=-5",
                                "limit=xyz"])
def test_fuzz_list_pagination(client, employer, worker, qs):
    for path, auth in (("/matches/mine", worker),
                       ("/shifts/mine", employer),
                       ("/notifications", worker),
                       ("/disputes/mine", worker)):
        resp = client.get(f"{path}?{qs}", headers=auth["headers"])
        assert resp.status_code == 422, (path, resp.text)
        assert_envelope(resp, 422, "VALIDATION_ERROR")


def test_fuzz_pagination_beyond_end_is_empty_not_error(client, worker):
    r = client.get("/matches/mine?limit=10&offset=100000",
                   headers=worker["headers"])
    assert r.status_code == 200 and r.json() == []
    assert r.headers["x-total-count"] == "0"


def test_fuzz_area_wildcard_does_not_dump_all(client, employer, worker):
    make_shift(client, employer, area="Baner")
    make_shift(client, employer, title="Kothrud shift", area="Kothrud")
    r = client.get("/shifts?area=%25", headers=worker["headers"])  # "%"
    assert r.status_code == 200
    assert r.json() == [], "LIKE wildcard % must be escaped, not match-all"
    r = client.get("/shifts?area=_aner", headers=worker["headers"])
    assert r.json() == [], "LIKE wildcard _ must be escaped"


# ------------------------------------------------- auth / role / IDOR
def test_fuzz_expired_garbage_and_wrong_type_tokens(client, worker):
    expired = expired_access_token(worker["user"]["id"])
    for token in (expired, "garbage", "", worker["refresh_token"],
                  worker["access_token"] + "x"):
        assert_envelope(client.get("/me", headers={
            "Authorization": f"Bearer {token}"}),
            401, "AUTHENTICATION_REQUIRED")
    assert_envelope(client.get("/me"), 401, "AUTHENTICATION_REQUIRED")
    assert_envelope(client.get("/me", headers={
        "Authorization": worker["access_token"]}),
        401, "AUTHENTICATION_REQUIRED")


@pytest.mark.parametrize("method,path,role", [
    ("POST", "/shifts", "worker"),
    ("GET", "/shifts", "employer"),
    ("GET", "/shifts/mine", "worker"),
    ("GET", "/employer/fees", "worker"),
    ("GET", "/employer/invoices", "worker"),
    ("GET", "/admin/metrics", "worker"),
    ("GET", "/admin/metrics", "employer"),
    ("GET", "/admin/users", "worker"),
    ("GET", "/admin/audit-logs", "employer"),
    ("GET", "/admin/config", "worker"),
    ("GET", "/admin/fraud-risk", "employer"),
    ("PUT", "/me/availability", "employer"),
])
def test_fuzz_wrong_role_matrix(client, employer, worker, method, path,
                                role):
    auth = worker if role == "worker" else employer
    resp = client.request(method, path, headers=auth["headers"],
                          json={} if method in ("POST", "PUT") else None)
    assert resp.status_code == 403, (method, path, resp.text)
    assert_envelope(resp, 403, "PERMISSION_DENIED")


def test_fuzz_idor_other_users_resources(client, employer, worker):
    other_emp = make_employer(client, "+919876500201", "Other")
    other_worker = make_worker(client, "+919876500202", "Stranger")
    shift, match_id = matched(client, employer, worker)
    checks = [
        client.patch(f"/shifts/{shift['id']}",
                     headers=other_emp["headers"], json={"title": "Hijack"}),
        client.post(f"/shifts/{shift['id']}/cancel",
                    headers=other_emp["headers"],
                    json={"reason": "event_cancelled"}),
        client.get(f"/shifts/{shift['id']}/candidates",
                   headers=other_emp["headers"]),
        client.post(f"/matches/{match_id}/accept",
                    headers=other_emp["headers"]),
        client.post(f"/matches/{match_id}/attendance",
                    headers=other_emp["headers"], json={"attended": True}),
        client.post(f"/matches/{match_id}/cancel",
                    headers=other_worker["headers"],
                    json={"reason": "illness"}),
        client.get(f"/matches/{match_id}/messages",
                   headers=other_worker["headers"]),
        client.post(f"/matches/{match_id}/messages",
                    headers=other_worker["headers"], json={"body": "hi"}),
        client.post(f"/matches/{match_id}/rating",
                    headers=other_worker["headers"], json={"stars": 1}),
        client.post(f"/matches/{match_id}/check-in",
                    headers=other_worker["headers"], json={}),
        client.post(f"/matches/{match_id}/reconfirm",
                    headers=other_worker["headers"]),
        client.post("/disputes", headers=other_worker["headers"],
                    json={"subject": "not mine", "match_id": match_id}),
    ]
    for resp in checks:
        assert resp.status_code == 403, resp.text
        assert_envelope(resp, 403, "PERMISSION_DENIED")
    # Invoice IDOR: existence not leaked (404)
    attended(client, employer, worker)
    inv = client.get("/employer/invoices",
                     headers=employer["headers"]).json()[0]
    assert_envelope(client.post(
        f"/employer/invoices/{inv['id']}/pay/initiate",
        headers=other_emp["headers"], json={}), 404, "RESOURCE_NOT_FOUND")
    assert_envelope(client.post(
        f"/employer/invoices/{inv['id']}/refund/request",
        headers=other_emp["headers"], json={"reason": "x"}),
        404, "RESOURCE_NOT_FOUND")


def test_fuzz_nonexistent_ids_envelope(client, employer, worker):
    ghost = "00000000-0000-0000-0000-000000000000"
    for resp in (
        client.get(f"/shifts/{ghost}", headers=worker["headers"]),
        client.post(f"/matches/{ghost}/accept",
                    headers=employer["headers"]),
        client.get(f"/matches/{ghost}/messages",
                   headers=worker["headers"]),
        client.post(f"/users/{ghost}/block", headers=worker["headers"]),
        client.post(f"/shifts/{ghost}/swipe", headers=worker["headers"],
                    json={"action": "like"}),
    ):
        assert resp.status_code == 404, resp.text
        assert_envelope(resp, 404, "RESOURCE_NOT_FOUND")
    # SQL-injection-shaped id is just a missing id
    assert_envelope(client.get("/shifts/' OR '1'='1",
                               headers=worker["headers"]), 404)
