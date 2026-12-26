"""Core audit (Ajju core-first, 2026-12-26): regression tests for the
remaining bug-hunt Partials BH-39..44 + match-score explanation.

Each test encodes the CORRECT behaviour; they failed before the core-audit
fixes (see docs/evidence/core-audit.md).
"""
from datetime import timedelta

from sqlalchemy import select

from app.models import Match, Notification
from app.timeutil import today_ist
from tests.conftest import TestingSession, login, make_shift
from tests.qa_helpers import apply, make_admin, make_worker


def _feed(client, worker, **params):
    r = client.get("/shifts", headers=worker["headers"], params=params)
    assert r.status_code == 200, r.text
    return r


# BH-40 + score explanation: availability must move the score and the feed
# must explain WHY (per-component breakdown summing to the score).
def test_bh40_availability_in_scoring_and_breakdown(client, employer, worker):
    shift_day = today_ist() + timedelta(days=2)
    shift = make_shift(client, employer, date=str(shift_day),
                       start_time="10:00:00", end_time="18:00:00")
    base = _feed(client, worker).json()[0]
    assert base["id"] == shift["id"]
    breakdown = base["score_breakdown"]
    keys = {c["key"] for c in breakdown}
    assert keys == {"skills", "area", "pay", "language", "reliability",
                    "availability"}, breakdown
    assert abs(sum(c["points"] for c in breakdown) - base["score"]) < 0.15
    for c in breakdown:
        assert 0 <= c["points"] <= c["max_points"] and c["detail"]

    # Availability covering the shift -> score goes UP vs neutral.
    r = client.put("/me/availability", headers=worker["headers"], json={
        "windows": [{"weekday": shift_day.weekday(),
                     "start_time": "09:00:00", "end_time": "19:00:00"}]})
    assert r.status_code == 200, r.text
    covered = _feed(client, worker).json()[0]
    assert covered["score"] > base["score"]
    avail = next(c for c in covered["score_breakdown"]
                 if c["key"] == "availability")
    assert avail["points"] == avail["max_points"]

    # Availability only on a different weekday -> score goes DOWN vs neutral,
    # but the shift is NOT hidden (worker may still choose it).
    other = (shift_day.weekday() + 1) % 7
    client.put("/me/availability", headers=worker["headers"], json={
        "windows": [{"weekday": other,
                     "start_time": "09:00:00", "end_time": "19:00:00"}]})
    uncovered = _feed(client, worker).json()
    assert [s["id"] for s in uncovered] == [shift["id"]]
    assert uncovered[0]["score"] < base["score"]


def test_shift_detail_for_worker_has_score_and_breakdown(client, employer, worker):
    """Detail screen fetches GET /shifts/{id} (not the feed) — score must
    be there too, else the % match pill can never render on detail."""
    shift = make_shift(client, employer)
    r = client.get(f"/shifts/{shift['id']}", headers=worker["headers"])
    assert r.status_code == 200, r.text
    assert r.json()["score"] is not None
    assert r.json()["score_breakdown"], "breakdown missing on detail"
    # Employer viewing own shift: no worker score.
    r = client.get(f"/shifts/{shift['id']}", headers=employer["headers"])
    assert r.json()["score"] is None and r.json()["score_breakdown"] == []


# BH-39 (backend half): offset pagination over a stable order — pages must
# tile the full feed with no dup/skip even when scores tie.
def test_bh39_feed_pagination_tiles_without_dup_or_skip(client, employer, worker):
    ids = []
    for i in range(7):  # identical shifts -> identical scores (tie stress)
        ids.append(make_shift(client, employer,
                              title=f"Tie shift {i}")["id"])
    seen = []
    for offset in (0, 3, 6):
        page = _feed(client, worker, limit=3, offset=offset)
        assert page.headers["x-total-count"] == "7"
        seen += [s["id"] for s in page.json()]
    assert sorted(seen) == sorted(ids) and len(seen) == len(set(seen))


# BH-42: reject -> re-like cycles must not re-notify the employer every time
# (24h notification cooldown; the application itself still reopens).
def test_bh42_relike_after_reject_notification_cooldown(client, employer, worker):
    shift = make_shift(client, employer)
    match_id = apply(client, worker, shift["id"])

    def candidate_notifs():
        db = TestingSession()
        try:
            return len(db.scalars(select(Notification).where(
                Notification.user_id == employer["user"]["id"],
                Notification.type == "new_candidate")).all())
        finally:
            db.close()

    assert candidate_notifs() == 1
    for _ in range(3):
        r = client.post(f"/matches/{match_id}/reject",
                        headers=employer["headers"])
        assert r.status_code == 200, r.text
        r = client.post(f"/shifts/{shift['id']}/swipe",
                        headers=worker["headers"], json={"action": "like"})
        assert r.status_code == 200, r.text
        assert r.json()["match_status"] == "pending_employer"
    assert candidate_notifs() == 1, "employer re-notified on every re-like"


# BH-41: contest deadline is snapshotted at attendance-marking time;
# changing platform config afterwards must not move it.
def test_bh41_contest_deadline_snapshot(client, employer, worker):
    admin = make_admin(client)
    shift = make_shift(client, employer, date=str(today_ist()),
                       start_time="00:00:00")
    match_id = apply(client, worker, shift["id"])
    client.post(f"/matches/{match_id}/accept", headers=employer["headers"])
    r = client.post(f"/matches/{match_id}/attendance",
                    headers=employer["headers"], json={"attended": True})
    assert r.status_code == 200, r.text
    deadline_before = r.json()["attendance_contest_deadline"]
    assert deadline_before

    r = client.put("/admin/config/attendance_contest_hours",
                   headers=admin["headers"], json={"value": 1})
    assert r.status_code == 200, r.text

    mine = client.get("/matches/mine", headers=worker["headers"]).json()
    mine = next(m for m in mine if m["id"] == match_id)
    assert mine["attendance_contest_deadline"] == deadline_before
    # And contesting still works (deadline did not collapse to +1h... it is
    # still in the future either way, so mainly the equality above matters).
    r = client.post(f"/matches/{match_id}/attendance/contest",
                    headers=worker["headers"],
                    json={"description": "Main aaya tha"})
    assert r.status_code == 201, r.text


# BH-43: body-size cap must apply to chunked bodies (no Content-Length).
def test_bh43_chunked_body_cap(client):
    def big_chunks():
        yield b'{"phone": "+919876543210", "pad": "'
        yield b"x" * (3 * 1024 * 1024)
        yield b'"}'

    r = client.post("/auth/otp/request", content=big_chunks(),
                    headers={"Content-Type": "application/json"})
    assert r.status_code == 413, r.text[:200]
    assert r.json()["error"]["code"] == "VALIDATION_ERROR"

    # A small chunked body still reaches the handler normally.
    def small_chunks():
        yield b'{"phone": '
        yield b'"+919876543299"}'

    r = client.post("/auth/otp/request", content=small_chunks(),
                    headers={"Content-Type": "application/json"})
    assert r.status_code == 200, r.text


# BH-44: list pagination tiebreaks — rows created in the same instant must
# page deterministically (no dup/skip). Notifications are the visible case;
# the same id-tiebreak is applied to every created_at-ordered list.
def test_bh44_notification_pagination_ties(client, employer, worker):
    # Generate several notifications for the employer quickly.
    for i in range(5):
        w = make_worker(client, f"+9198765010{i:02d}", name=f"W{i}")
        shift = make_shift(client, employer, title=f"Notif shift {i}")
        apply(client, w, shift["id"])
    seen = []
    for offset in (0, 2, 4):
        r = client.get("/notifications", headers=employer["headers"],
                       params={"limit": 2, "offset": offset})
        assert r.status_code == 200, r.text
        seen += [n["id"] for n in r.json()]
    assert len(seen) == len(set(seen)) == 5
    # Deterministic: repeating the first page gives the same rows.
    again = client.get("/notifications", headers=employer["headers"],
                       params={"limit": 2, "offset": 0}).json()
    assert [n["id"] for n in again] == seen[:2]
