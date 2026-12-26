from datetime import date, timedelta

from app.timeutil import today_ist
from tests.conftest import login, make_shift


def test_employer_creates_shift_worker_sees_in_feed(client, employer, worker):
    shift = make_shift(client, employer)
    r = client.get("/shifts", headers=worker["headers"])
    assert r.status_code == 200
    feed = r.json()
    assert len(feed) == 1
    assert feed[0]["id"] == shift["id"]
    assert feed[0]["score"] > 80  # same area, skill match, pay zyada, language match
    assert feed[0]["employer_business_name"] == "Pune Events Co"


def test_worker_cannot_create_shift(client, worker):
    r = client.post("/shifts", headers=worker["headers"], json={
        "title": "X shift", "category": "cafe", "date": str(today_ist() + timedelta(days=1)),
        "start_time": "10:00:00", "end_time": "18:00:00", "city": "Pune", "area": "Baner",
        "pay_inr": 1000,
    })
    assert r.status_code == 403


def test_employer_cannot_swipe_or_see_feed(client, employer):
    shift = make_shift(client, employer)
    assert client.get("/shifts", headers=employer["headers"]).status_code == 403
    r = client.post(f"/shifts/{shift['id']}/swipe", headers=employer["headers"], json={"action": "like"})
    assert r.status_code == 403


def test_past_shift_rejected(client, employer):
    r = client.post("/shifts", headers=employer["headers"], json={
        "title": "Old shift", "category": "cafe", "date": str(today_ist() - timedelta(days=1)),
        "start_time": "10:00:00", "end_time": "18:00:00", "city": "Pune", "area": "Baner",
        "pay_inr": 1000,
    })
    assert r.status_code == 400


def test_feed_only_same_city_and_open(client, employer, worker):
    make_shift(client, employer, city="Mumbai", area="Andheri")
    cancelled = make_shift(client, employer, title="Cancelled one")
    client.post(f"/shifts/{cancelled['id']}/cancel", headers=employer["headers"], json={"reason": "schedule_conflict"})
    feed = client.get("/shifts", headers=worker["headers"]).json()
    assert feed == []


def test_feed_ranking_better_match_first(client, employer, worker):
    make_shift(client, employer, title="Far low pay", area="Kharadi", pay_inr=600,
               required_skills=["warehouse"], language="telugu")
    make_shift(client, employer, title="Perfect match")
    feed = client.get("/shifts", headers=worker["headers"]).json()
    assert feed[0]["title"] == "Perfect match"
    assert feed[0]["score"] > feed[1]["score"]


def test_only_owner_can_patch_or_cancel(client, employer):
    shift = make_shift(client, employer)
    other = login(client, "+919876500099", "employer")
    assert client.patch(f"/shifts/{shift['id']}", headers=other["headers"],
                        json={"pay_inr": 2000}).status_code == 403
    assert client.post(f"/shifts/{shift['id']}/cancel", headers=other["headers"], json={"reason": "schedule_conflict"}).status_code == 403
    assert client.get(f"/shifts/{shift['id']}/candidates", headers=other["headers"]).status_code == 403
