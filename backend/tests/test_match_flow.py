from datetime import date

from app.timeutil import today_ist
from tests.conftest import login, make_shift


def _like(client, worker, shift_id, action="like"):
    r = client.post(f"/shifts/{shift_id}/swipe", headers=worker["headers"], json={"action": action})
    assert r.status_code == 200, r.text
    return r.json()


def test_full_flow_swipe_match_reconfirm_attendance_fee_rating(client, employer, worker):
    # Aaj ki shift taaki attendance mark ho sake; reconfirm window me bhi hai
    shift = make_shift(client, employer, date=str(today_ist()))
    swipe = _like(client, worker, shift["id"], "super_like")
    assert swipe["match_status"] == "pending_employer"
    match_id = swipe["match_id"]

    candidates = client.get(f"/shifts/{shift['id']}/candidates", headers=employer["headers"]).json()
    assert len(candidates) == 1
    assert candidates[0]["worker"]["name"] == "Sneha"
    assert candidates[0]["super_like"] is True

    r = client.post(f"/matches/{match_id}/accept", headers=employer["headers"])
    assert r.json()["status"] == "matched"

    r = client.post(f"/matches/{match_id}/reconfirm", headers=worker["headers"])
    assert r.json()["status"] == "confirmed"

    r = client.post(f"/matches/{match_id}/attendance", headers=employer["headers"],
                    json={"attended": True})
    assert r.json()["status"] == "attended"

    fees = client.get("/employer/fees", headers=employer["headers"]).json()
    assert fees["total_owed_inr"] == 199
    assert len(fees["fees"]) == 1

    # Dono side rating de sakte hain, ek hi baar
    assert client.post(f"/matches/{match_id}/rating", headers=employer["headers"],
                       json={"stars": 5, "comment": "Great"}).status_code == 201
    assert client.post(f"/matches/{match_id}/rating", headers=employer["headers"],
                       json={"stars": 5}).status_code == 400
    assert client.post(f"/matches/{match_id}/rating", headers=worker["headers"],
                       json={"stars": 4}).status_code == 201

    me = client.get("/me", headers=worker["headers"]).json()
    assert me["rating_avg"] == 5.0
    assert me["show_up_rate"] == 1.0
    assert me["shifts_completed"] == 1


def test_no_show_no_fee_and_show_up_rate_drops(client, employer, worker):
    shift = make_shift(client, employer, date=str(today_ist()))
    match_id = _like(client, worker, shift["id"])["match_id"]
    client.post(f"/matches/{match_id}/accept", headers=employer["headers"])
    r = client.post(f"/matches/{match_id}/attendance", headers=employer["headers"],
                    json={"attended": False})
    assert r.json()["status"] == "no_show"
    assert client.get("/employer/fees", headers=employer["headers"]).json()["total_owed_inr"] == 0
    assert client.get("/me", headers=worker["headers"]).json()["show_up_rate"] == 0.0


def test_slots_full_goes_to_standby_and_promotion_on_cancel(client, employer, worker):
    worker2 = login(client, "+919876500003", "worker")
    client.patch("/me", headers=worker2["headers"], json={"name": "Amit", "city": "Pune", "area": "Baner"})
    shift = make_shift(client, employer, slots=1)

    m1 = _like(client, worker, shift["id"])["match_id"]
    m2 = _like(client, worker2, shift["id"])["match_id"]

    assert client.post(f"/matches/{m1}/accept", headers=employer["headers"]).json()["status"] == "matched"
    r = client.post(f"/matches/{m2}/accept", headers=employer["headers"]).json()
    assert r["status"] == "standby"
    assert r["standby_position"] == 1

    # Pehla worker cancel kare to standby wala promote ho jaata hai
    client.post(f"/matches/{m1}/cancel", headers=worker["headers"], json={"reason": "schedule_conflict"})
    mine = client.get("/matches/mine", headers=worker2["headers"]).json()
    assert mine[0]["status"] == "matched"
    assert mine[0]["standby_position"] is None


def test_pass_withdraws_and_relike_reopens(client, employer, worker):
    shift = make_shift(client, employer)
    match_id = _like(client, worker, shift["id"])["match_id"]
    r = _like(client, worker, shift["id"], "pass")
    assert r["match_status"] == "withdrawn"
    assert client.get(f"/shifts/{shift['id']}/candidates", headers=employer["headers"]).json() == []
    r = _like(client, worker, shift["id"], "like")
    assert r["match_status"] == "pending_employer"
    assert r["match_id"] == match_id


def test_reject_and_wrong_owner_blocked(client, employer, worker):
    shift = make_shift(client, employer)
    match_id = _like(client, worker, shift["id"])["match_id"]
    other = login(client, "+919876500098", "employer")
    assert client.post(f"/matches/{match_id}/accept", headers=other["headers"]).status_code == 403
    assert client.post(f"/matches/{match_id}/reject", headers=employer["headers"]).json()["status"] == "rejected"
    # Reject ke baad accept nahi hoga
    assert client.post(f"/matches/{match_id}/accept", headers=employer["headers"]).status_code == 400


def test_attendance_before_shift_date_blocked(client, employer, worker):
    shift = make_shift(client, employer)  # kal ki shift
    match_id = _like(client, worker, shift["id"])["match_id"]
    client.post(f"/matches/{match_id}/accept", headers=employer["headers"])
    r = client.post(f"/matches/{match_id}/attendance", headers=employer["headers"],
                    json={"attended": True})
    assert r.status_code == 400
