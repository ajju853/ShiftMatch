#!/usr/bin/env python3
"""ShiftMatch CORE AUDIT — every core flow run FOR REAL against a seeded
backend (real HTTP + WebSocket, no mocks, no TestClient).

Self-contained: creates a temp SQLite DB, seeds it (app.seed: 32 workers /
12 employers / 56 shifts / admin), boots uvicorn on a local port, then runs
the full core journey: OTP login (worker/employer/admin), profile/onboarding,
shift create/edit/pause/resume/cancel, discover feed + score explanation,
search/filters + pagination, swipe like/pass/super-like/undo, candidates
accept/reject/standby/bulk, match-celebration data, chat REST+WS, reconfirm,
standby promotion, cancellation both sides, check-in/out, attendance +
contest, fee ledger/invoice/GST/sandbox pay/refund, ratings, notifications
+ preferences, disputes, report/block, admin metrics/users/verify/moderate/
audit/finance/config/fraud, export/deletion, availability, photo upload,
chunked-body cap.

Run:  backend/.venv/bin/python scripts/core-audit.py
Exit code 0 only if every check passes. Prints one line per check.
No real credentials, no real money (sandbox webhook secret is local-only).
"""
import base64
import hashlib
import hmac
import json
import os
import subprocess
import sys
import tempfile
import time
from datetime import date, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

import httpx
from websockets.sync.client import connect as ws_connect

ROOT = Path(__file__).resolve().parent.parent
BACKEND = ROOT / "backend"
PORT = int(os.environ.get("CORE_AUDIT_PORT", "8017"))
BASE = f"http://127.0.0.1:{PORT}"
WEBHOOK_SECRET = "core-audit-local-sandbox-secret"
IST = ZoneInfo("Asia/Kolkata")
TODAY = date.today()  # replaced below with IST today
from datetime import datetime  # noqa: E402

TODAY = datetime.now(IST).date()

RESULTS = []


def check(name, cond, detail=""):
    RESULTS.append((name, bool(cond), detail))
    print(f"{'PASS' if cond else 'FAIL'}  {name}" + (f" — {detail}" if detail else ""))
    return bool(cond)


class Client:
    def __init__(self):
        # trust_env=False: local audit must never route via proxy env
        self.http = httpx.Client(base_url=BASE, timeout=30, trust_env=False)

    def call(self, method, path, token=None, json_body=None, headers=None,
             params=None, files=None, content=None):
        h = dict(headers or {})
        if token:
            h["Authorization"] = f"Bearer {token}"
        return self.http.request(method, path, json=json_body, headers=h,
                                 params=params, files=files, content=content)

    def ok(self, method, path, token=None, expect=(200, 201), **kw):
        r = self.call(method, path, token=token, **kw)
        assert r.status_code in expect, f"{method} {path} -> {r.status_code}: {r.text[:400]}"
        return r


def login(c: Client, phone: str, role: str | None = None):
    r = c.ok("POST", "/auth/otp/request", json_body={"phone": phone})
    code = r.json()["dev_otp"]
    assert code, "dev_otp missing — backend not in dev SMS mode"
    body = {"phone": phone, "code": code}
    if role:
        body["role"] = role
    r = c.ok("POST", "/auth/otp/verify", json_body=body)
    data = r.json()
    return {"token": data["access_token"], "refresh": data["refresh_token"],
            "user": data["user"], "is_new": data["is_new_user"]}


def make_shift(c, emp, **over):
    payload = {
        "title": "Mall brand promoter", "category": "promoter",
        "description": "Core audit shift",
        "date": str(TODAY + timedelta(days=2)),
        "start_time": "10:00:00", "end_time": "18:00:00",
        "city": "Pune", "area": "Baner", "lat": 18.559, "lng": 73.786,
        "pay_inr": 1500, "slots": 1, "required_skills": ["promoter"],
        "language": "hindi",
    }
    payload.update(over)
    return c.ok("POST", "/shifts", token=emp["token"], json_body=payload).json()


def swipe(c, worker, shift_id, action="like"):
    return c.ok("POST", f"/shifts/{shift_id}/swipe", token=worker["token"],
                json_body={"action": action}).json()


def webhook(c, payload, event_id):
    raw = json.dumps(payload).encode()
    sig = hmac.new(WEBHOOK_SECRET.encode(), raw, hashlib.sha256).hexdigest()
    return c.call("POST", "/payments/webhook/razorpay", content=raw, headers={
        "X-Razorpay-Signature": sig, "X-Razorpay-Event-Id": event_id,
        "Content-Type": "application/json"})


def captured(order_id, paise, pay_id):
    return {"event": "payment.captured", "payload": {"payment": {"entity": {
        "id": pay_id, "order_id": order_id, "amount": paise,
        "currency": "INR", "status": "captured"}}}}


def run(c: Client):
    # ---------------------------------------------------------- health/contract
    r = c.ok("GET", "/health")
    check("health", r.json()["status"] == "ok", r.text)
    spec = c.ok("GET", "/openapi.json").json()
    paths = spec["paths"]
    check("openapi contract surface", len(paths) >= 55,
          f"{len(paths)} paths documented")
    r = c.call("GET", "/me")
    body = r.json()
    check("error envelope (401, machine code, no stack leak)",
          r.status_code == 401 and body["error"]["code"] == "AUTHENTICATION_REQUIRED"
          and "traceback" not in r.text.lower(), r.text[:160])
    r = c.call("GET", "/shifts/does-not-exist")
    check("unauthenticated shift detail blocked", r.status_code == 401)

    # ---------------------------------------------------------- OTP login
    # New user: role-less verify first (app flow), then role (BH-01).
    phone_e = "+919700000001"
    otp = c.ok("POST", "/auth/otp/request", json_body={"phone": phone_e}).json()["dev_otp"]
    r = c.call("POST", "/auth/otp/verify", json_body={"phone": phone_e, "code": otp})
    check("new user role-less verify asks role, OTP not consumed",
          r.status_code == 400 and "role" in r.text.lower())
    r = c.call("POST", "/auth/otp/verify",
               json_body={"phone": phone_e, "code": "000000", "role": "employer"})
    check("wrong OTP rejected", r.status_code == 400)
    emp = login(c, phone_e, "employer") if False else None
    # same OTP still works after role-less + wrong attempts (<5)
    r = c.ok("POST", "/auth/otp/verify",
             json_body={"phone": phone_e, "code": otp, "role": "employer"})
    emp = {"token": r.json()["access_token"], "refresh": r.json()["refresh_token"],
           "user": r.json()["user"]}
    check("employer OTP signup", r.json()["is_new_user"] is True
          and emp["user"]["role"] == "employer")
    r = c.call("POST", "/auth/otp/verify",
               json_body={"phone": phone_e, "code": otp, "role": "employer"})
    check("OTP replay rejected (consumed)", r.status_code == 400)

    w1 = login(c, "+919700000002", "worker")
    w2 = login(c, "+919700000003", "worker")
    w3 = login(c, "+919700000004", "worker")
    w4 = login(c, "+919700000005", "worker")
    emp2 = login(c, "+919700000006", "employer")
    check("worker OTP signup x4 + employer2", all(
        x["user"]["role"] == "worker" for x in (w1, w2, w3, w4)))
    admin = login(c, "+919800009999")  # seed admin
    check("admin OTP login (seed admin, no public admin signup)",
          admin["user"]["role"] == "admin")
    r = c.call("POST", "/auth/otp/request", json_body={"phone": "+919700000099"})
    code99 = r.json()["dev_otp"]
    r = c.call("POST", "/auth/otp/verify",
               json_body={"phone": "+919700000099", "code": code99, "role": "admin"})
    check("public admin registration refused", r.status_code == 403)

    # refresh rotation + reuse + logout (throwaway worker)
    throw = login(c, "+919700000007", "worker")
    r = c.ok("POST", "/auth/refresh", json_body={"refresh_token": throw["refresh"]})
    new_refresh = r.json()["refresh_token"]
    check("refresh rotation issues new tokens", new_refresh != throw["refresh"])
    r = c.call("POST", "/auth/refresh", json_body={"refresh_token": throw["refresh"]})
    check("old refresh reuse rejected", r.status_code in (400, 401))
    throw2 = login(c, "+919700000008", "worker")
    c.ok("POST", "/auth/logout", token=throw2["token"],
         json_body={"refresh_token": throw2["refresh"]})  # FE presents access token
    r = c.call("GET", "/me", token=throw2["token"])
    check("logout revokes access token", r.status_code == 401)

    # ---------------------------------------------------------- profile/onboarding
    r = c.ok("PATCH", "/me", token=emp["token"], json_body={
        "name": "Audit Employer", "business_name": "Core Audit Events",
        "business_type": "agency", "city": "Pune", "area": "Baner",
        "gstin": "27AAAPL1234C1Z5"})
    check("employer profile/onboarding patch (+GSTIN)",
          r.json()["business_name"] == "Core Audit Events"
          and r.json()["gstin"] == "27AAAPL1234C1Z5")
    c.ok("PATCH", "/me", token=emp2["token"], json_body={
        "name": "Second Employer", "business_name": "Second Events",
        "business_type": "cafe", "city": "Pune", "area": "Wakad"})
    for w, name in ((w1, "Worker One"), (w2, "Worker Two"),
                    (w3, "Worker Three"), (w4, "Worker Four")):
        c.ok("PATCH", "/me", token=w["token"], json_body={
            "name": name, "city": "Pune", "area": "Baner",
            "skills": ["promoter", "english"],
            "languages": ["hindi", "marathi", "english"],
            "expected_day_rate_inr": 1200})
    me = c.ok("GET", "/me", token=w1["token"]).json()
    check("worker profile/onboarding patch + stats fields",
          me["skills"] == ["promoter", "english"] and "rating_avg" in me
          and "show_up_rate" in me)
    r = c.call("PATCH", "/me", token=w1["token"],
               json_body={"business_name": "Nope"})
    check("cross-role profile field rejected 422", r.status_code == 422)
    r = c.call("PATCH", "/me", token=w1["token"],
               json_body={"photo_url": "https://evil.example/x.jpg"})
    check("photo_url not patchable (upload only)", r.status_code == 422)

    # photo upload: structurally valid 1x1 PNG + invalid content
    png = base64.b64decode(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=")
    r = c.ok("POST", "/me/photo", token=w1["token"],
             files={"file": ("p.png", png, "image/png")})
    photo_url = r.json()["photo_url"]
    check("photo upload (valid PNG)", bool(photo_url), str(photo_url))
    r = c.call("GET", photo_url)
    check("uploaded photo served", r.status_code == 200 and len(r.content) > 0)
    r = c.call("POST", "/me/photo", token=w1["token"],
               files={"file": ("p.png", b"not an image", "image/png")})
    check("photo upload rejects fake image", r.status_code == 400)

    # availability CRUD
    shift_day = TODAY + timedelta(days=2)
    r = c.ok("PUT", "/me/availability", token=w1["token"], json_body={"windows": [
        {"weekday": shift_day.weekday(), "start_time": "09:00:00",
         "end_time": "19:00:00"}]})
    check("availability PUT/GET", len(r.json()) == 1
          and len(c.ok("GET", "/me/availability", token=w1["token"]).json()) == 1)

    # ---------------------------------------------------------- shift CRUD
    shift = make_shift(c, emp)
    check("shift create", shift["status"] == "open" and shift["timezone"] == "Asia/Kolkata"
          and shift["lat"] == 18.559, "owner sees exact coords")
    r = c.ok("PATCH", f"/shifts/{shift['id']}", token=emp["token"],
             json_body={"pay_inr": 1600, "title": "Mall brand promoter (updated)"})
    check("shift edit (pay/title)", r.json()["pay_inr"] == 1600)
    mine = c.ok("GET", "/shifts/mine", token=emp["token"]).json()
    check("employer my-shifts list", any(s["id"] == shift["id"] for s in mine))
    r = c.ok("POST", f"/shifts/{shift['id']}/pause", token=emp["token"])
    check("shift pause", r.json()["status"] == "paused")
    feed = c.ok("GET", "/shifts", token=w2["token"], params={"limit": 200}).json()
    check("paused shift absent from feed",
          all(s["id"] != shift["id"] for s in feed))
    r = c.call("POST", f"/shifts/{shift['id']}/swipe", token=w2["token"],
               json_body={"action": "like"})
    check("swipe on paused shift blocked 409", r.status_code == 409)
    r = c.ok("POST", f"/shifts/{shift['id']}/resume", token=emp["token"])
    check("shift resume", r.json()["status"] == "open")
    cancel_shift = make_shift(c, emp, title="Shift to cancel")
    r = c.call("POST", f"/shifts/{cancel_shift['id']}/cancel", token=emp["token"],
               json_body={})
    check("shift cancel requires reason", r.status_code == 422)
    r = c.ok("POST", f"/shifts/{cancel_shift['id']}/cancel", token=emp["token"],
             json_body={"reason": "event_cancelled"})
    check("shift cancel with reason", r.json()["status"] == "cancelled")
    r = c.call("GET", f"/shifts/{cancel_shift['id']}", token=w1["token"])
    check("cancelled shift hidden from worker (404)", r.status_code == 404)

    # ---------------------------------------------------------- feed/score/search/pagination
    feed_r = c.ok("GET", "/shifts", token=w1["token"], params={"limit": 5})
    feed = feed_r.json()
    total = int(feed_r.headers["x-total-count"])
    check("discover feed (seeded + created, X-Total-Count)",
          total >= 20 and len(feed) == 5, f"total={total}")
    top = feed[0]
    breakdown = top["score_breakdown"]
    check("match score + explanation breakdown sums to score",
          top["score"] is not None and len(breakdown) == 6
          and abs(sum(x["points"] for x in breakdown) - top["score"]) < 0.15,
          f"score={top['score']} parts={[(x['key'], x['points']) for x in breakdown]}")
    check("feed hides exact venue coords pre-match", top["lat"] is None)
    scores = [s["score"] for s in c.ok(
        "GET", "/shifts", token=w1["token"], params={"limit": 50}).json()]
    check("feed ranked by score desc", scores == sorted(scores, reverse=True))
    # availability effect live: w1 covers shift_day; clear it -> score drops
    detail = c.ok("GET", f"/shifts/{shift['id']}", token=w1["token"]).json()
    check("shift detail score+breakdown for worker",
          detail["score"] is not None and len(detail["score_breakdown"]) == 6)
    avail_pts = next(x["points"] for x in detail["score_breakdown"]
                     if x["key"] == "availability")
    check("availability covering shift scores full (BH-40)", avail_pts == 10)
    c.ok("PUT", "/me/availability", token=w1["token"], json_body={"windows": []})
    detail2 = c.ok("GET", f"/shifts/{shift['id']}", token=w1["token"]).json()
    check("availability unset is neutral, score lower",
          detail2["score"] < detail["score"],
          f"{detail['score']} -> {detail2['score']}")
    # restore covering availability
    c.ok("PUT", "/me/availability", token=w1["token"], json_body={"windows": [
        {"weekday": shift_day.weekday(), "start_time": "09:00:00",
         "end_time": "19:00:00"}]})
    # filters
    cafe = c.ok("GET", "/shifts", token=w1["token"],
                params={"category": "cafe", "limit": 200}).json()
    check("search/filter by category",
          cafe and all(s["category"] == "cafe" for s in cafe), f"{len(cafe)} cafe")
    baner = c.ok("GET", "/shifts", token=w1["token"],
                 params={"area": "Baner", "limit": 200}).json()
    check("search/filter by area",
          baner and all("baner" in s["area"].lower() for s in baner))
    # pagination tiling (BH-39 backend + stable order)
    seen, offset = [], 0
    while offset < total:
        page = c.ok("GET", "/shifts", token=w1["token"],
                    params={"limit": 7, "offset": offset}).json()
        if not page:
            break
        seen += [s["id"] for s in page]
        offset += 7
    check("feed pagination tiles full feed, no dup/skip (BH-39)",
          len(seen) == total and len(set(seen)) == total,
          f"{len(seen)} ids over pages, total={total}")

    # ---------------------------------------------------------- swipe flows
    pass_shift = make_shift(c, emp, title="Pass target")
    r = swipe(c, w4, pass_shift["id"], "pass")
    check("swipe pass", r["action"] == "pass" and r["match_id"] is None)
    feed4 = c.ok("GET", "/shifts", token=w4["token"], params={"limit": 200}).json()
    check("passed shift does not reappear in feed",
          all(s["id"] != pass_shift["id"] for s in feed4))

    undo_shift = make_shift(c, emp, title="Undo target")
    r = swipe(c, w4, undo_shift["id"], "like")
    check("swipe like creates pending application",
          r["match_status"] == "pending_employer")
    r = swipe(c, w4, undo_shift["id"], "pass")  # undo = pass withdraws pending
    check("undo like (pass withdraws pending)", r["match_status"] == "withdrawn")
    r = swipe(c, w4, undo_shift["id"], "super_like")
    check("swipe super-like reopens as pending", r["match_status"] == "pending_employer")
    undo_match = r["match_id"]

    # main match: w1 super-like, w2 like, w3 like on 1-slot shift
    m1 = swipe(c, w1, shift["id"], "super_like")["match_id"]
    m2 = swipe(c, w2, shift["id"], "like")["match_id"]
    m3 = swipe(c, w3, shift["id"], "like")["match_id"]
    cands = c.ok("GET", f"/shifts/{shift['id']}/candidates",
                 token=emp["token"]).json()
    check("employer candidates: super-like first, no phone pre-match",
          cands[0]["match_id"] == m1
          and "phone" not in json.dumps(cands)
          and "expected_day_rate" not in json.dumps(cands),
          f"{len(cands)} candidates")
    # reject + re-like (BH-42 cooldown checked in pytest; here flow works)
    r = c.ok("POST", f"/matches/{m3}/reject", token=emp["token"])
    check("employer reject candidate", r.json()["status"] == "rejected")
    r = swipe(c, w3, shift["id"], "like")
    check("re-like after rejection reopens application",
          r["match_status"] == "pending_employer" and r["match_id"] == m3)

    # accept w1 (slot), accept w2 -> standby, accept w3 -> standby 2
    acc = c.ok("POST", f"/matches/{m1}/accept", token=emp["token"]).json()
    check("employer accept -> matched", acc["status"] == "matched")
    check("match celebration data (counterpart/shift/phone after accept)",
          acc["counterpart_name"] == "Worker One"
          and acc["counterpart_phone"] == "+919700000002"
          and acc["shift"]["title"].startswith("Mall brand promoter")
          and acc["shift"]["pay_inr"] == 1600)
    r = c.call("POST", f"/shifts/{shift['id']}/swipe", token=w1["token"],
               json_body={"action": "pass"})
    check("pass after matched blocked (cancel instead) 409", r.status_code == 409)
    sb1 = c.ok("POST", f"/matches/{m2}/accept", token=emp["token"]).json()
    sb2 = c.ok("POST", f"/matches/{m3}/accept", token=emp["token"]).json()
    check("accept beyond slots -> standby with dense positions",
          sb1["status"] == "standby" and sb1["standby_position"] == 1
          and sb2["status"] == "standby" and sb2["standby_position"] == 2)
    check("standby phone not revealed", sb1["counterpart_phone"] is None)

    # bulk accept on a 2-slot shift
    # different date: same-time bulk booking would (correctly) make standby
    # promotion skip w2/w3 via the overlap-conflict guard
    bulk_shift = make_shift(c, emp, title="Bulk shift", slots=2,
                            date=str(TODAY + timedelta(days=4)))
    b1 = swipe(c, w2, bulk_shift["id"])["match_id"]
    b2 = swipe(c, w3, bulk_shift["id"])["match_id"]
    r = c.ok("POST", f"/shifts/{bulk_shift['id']}/bulk-accept", token=emp["token"],
             json_body={"match_ids": [b1, b2]})
    check("bulk accept", r.json()["accepted_count"] == 2)

    # ---------------------------------------------------------- chat REST + WS
    r = c.call("GET", f"/matches/{m2}/messages", token=w2["token"])
    check("chat blocked before accept (standby) 403", r.status_code == 403)
    msg = c.ok("POST", f"/matches/{m1}/messages", token=emp["token"],
               json_body={"body": "Namaste, report karna time par",
                          "client_msg_id": "audit-1"}).json()
    dup = c.ok("POST", f"/matches/{m1}/messages", token=emp["token"],
               json_body={"body": "Namaste, report karna time par",
                          "client_msg_id": "audit-1"}).json()
    check("chat REST send + client_msg_id dedupe", msg["id"] == dup["id"])
    unread = c.ok("GET", f"/matches/{m1}/messages/unread-count",
                  token=w1["token"]).json()
    check("chat unread count", unread["unread_count"] == 1)
    # WS: worker connects, employer REST-sends (broadcast), worker WS-sends
    ws_url = f"ws://127.0.0.1:{PORT}/ws/matches/{m1}?token={w1['token']}"
    with ws_connect(ws_url, open_timeout=10) as ws:
        c.ok("POST", f"/matches/{m1}/messages", token=emp["token"],
             json_body={"body": "REST se WS par aana chahiye"})
        got = json.loads(ws.recv(timeout=10))
        check("chat REST->WS broadcast to peer",
              got["body"] == "REST se WS par aana chahiye")
        ws.send(json.dumps({"body": "Ji, main aa jaunga",
                            "client_msg_id": "audit-ws-1"}))
        echo = json.loads(ws.recv(timeout=10))
        check("chat WS send + echo persisted shape",
              echo["body"] == "Ji, main aa jaunga" and echo["match_id"] == m1)
    hist = c.ok("GET", f"/matches/{m1}/messages", token=w1["token"]).json()
    check("chat history contains REST+WS messages", len(hist) == 3)
    marked = c.ok("POST", f"/matches/{m1}/messages/read", token=w1["token"]).json()
    check("chat mark read", marked["marked_read"] == 2)
    total_unread = c.ok("GET", "/chat/unread-count", token=w1["token"]).json()
    check("chat total unread badge", total_unread["unread_count"] == 0)

    # ---------------------------------------------------------- reconfirm + standby promotion + cancels
    r = c.ok("POST", f"/matches/{m1}/reconfirm", token=w1["token"])
    check("worker reconfirm (within 3-day window)", r.json()["status"] == "confirmed")
    # worker cancels confirmed -> standby w2 promoted
    r = c.ok("POST", f"/matches/{m1}/cancel", token=w1["token"],
             json_body={"reason": "schedule_conflict"})
    check("worker cancels booking with reason", r.json()["status"] == "cancelled")
    mine2 = c.ok("GET", "/matches/mine", token=w2["token"]).json()
    promoted = next(m for m in mine2 if m["id"] == m2)
    check("standby promotion after cancellation",
          promoted["status"] == "matched" and promoted["standby_position"] is None)
    mine3 = c.ok("GET", "/matches/mine", token=w3["token"]).json()
    check("standby renumbered dense after promotion",
          next(m for m in mine3 if m["id"] == m3)["standby_position"] == 1)
    # employer cancels promoted booking -> w3 promoted
    r = c.ok("POST", f"/matches/{m2}/cancel", token=emp["token"],
             json_body={"reason": "staffing_no_longer_needed"})
    check("employer cancels booking with reason", r.json()["status"] == "cancelled")
    mine3 = c.ok("GET", "/matches/mine", token=w3["token"]).json()
    check("second standby promotion (employer-side cancel)",
          next(m for m in mine3 if m["id"] == m3)["status"] == "matched")
    # shift cancel cascade notifies + cancels matches
    cascade = make_shift(c, emp, title="Cascade cancel shift")
    cm = swipe(c, w4, cascade["id"])["match_id"]
    c.ok("POST", f"/matches/{cm}/accept", token=emp["token"])
    c.ok("POST", f"/shifts/{cascade['id']}/cancel", token=emp["token"],
         json_body={"reason": "event_cancelled", "note": "venue band"})
    mine4 = c.ok("GET", "/matches/mine", token=w4["token"]).json()
    check("shift cancel cascades to matches",
          next(m for m in mine4 if m["id"] == cm)["status"] == "cancelled")
    notifs4 = c.ok("GET", "/notifications", token=w4["token"]).json()
    check("shift-cancel notification always sent",
          any(n["type"] == "shift_cancelled" for n in notifs4))

    # ---------------------------------------------------------- today shift: check-in/out, attendance, contest
    today_shift = make_shift(c, emp, title="Today shift", date=str(TODAY),
                             start_time="00:00:00", end_time="23:59:00", slots=2)
    t1 = swipe(c, w1, today_shift["id"], "super_like")["match_id"]
    t2 = swipe(c, w2, today_shift["id"])["match_id"]
    c.ok("POST", f"/matches/{t1}/accept", token=emp["token"])
    c.ok("POST", f"/matches/{t2}/accept", token=emp["token"])
    c.ok("POST", f"/matches/{t1}/reconfirm", token=w1["token"])
    r = c.call("POST", f"/matches/{t1}/check-in", token=w1["token"],
               json_body={"lat": 18.559123, "lng": 73.786456,
                          "location_consent": False})
    check("check-in location without consent rejected 422", r.status_code == 422)
    r = c.ok("POST", f"/matches/{t1}/check-in", token=w1["token"],
             json_body={"lat": 18.559123, "lng": 73.786456,
                        "location_consent": True})
    check("worker check-in (coarse location only)",
          r.json()["checked_in_at"] is not None
          and abs(r.json()["checkin_lat"] - 18.559) < 0.001)
    r = c.ok("POST", f"/matches/{t1}/check-out", token=w1["token"])
    check("worker check-out", r.json()["checked_out_at"] is not None)

    att = c.ok("POST", f"/matches/{t1}/attendance", token=emp["token"],
               json_body={"attended": True}).json()
    check("attendance attended + contest deadline snapshot",
          att["status"] == "attended" and att["attendance_contest_deadline"])
    fees = c.ok("GET", "/employer/fees", token=emp["token"]).json()
    check("fee ledger: Rs199 owed per attended filled shift",
          fees["total_owed_inr"] == 199 and len(fees["fees"]) == 1,
          f"owed={fees['total_owed_inr']}")
    fee_id = fees["fees"][0]["id"]
    # contest -> fee held
    dispute = c.ok("POST", f"/matches/{t1}/attendance/contest", token=w1["token"],
                   json_body={"description": "Fee galat hai, main aaya tha"}).json()
    fees = c.ok("GET", "/employer/fees", token=emp["token"]).json()
    check("attendance contest holds fee (not collectible)",
          fees["total_held_inr"] == 199 and fees["total_owed_inr"] == 0)
    # admin resolves uphold -> fee owed again
    r = c.ok("POST", f"/admin/disputes/{dispute['id']}/resolve",
             token=admin["token"],
             json_body={"resolution": "Attendance sahi hai, fee lagegi",
                        "status": "resolved", "fee_action": "uphold_fee"})
    fees = c.ok("GET", "/employer/fees", token=emp["token"]).json()
    check("admin contest resolve (uphold) releases fee to owed",
          fees["total_owed_inr"] == 199 and fees["total_held_inr"] == 0)
    # no-show: no fee
    att2 = c.ok("POST", f"/matches/{t2}/attendance", token=emp["token"],
                json_body={"attended": False}).json()
    fees = c.ok("GET", "/employer/fees", token=emp["token"]).json()
    check("no-show creates no fee", att2["status"] == "no_show"
          and fees["total_owed_inr"] == 199)
    me2 = c.ok("GET", "/me", token=w2["token"]).json()
    check("show-up rate reflects no-show", me2["show_up_rate"] == 0.0)

    # ratings both sides after attended
    r = c.ok("POST", f"/matches/{t1}/rating", token=w1["token"],
             json_body={"stars": 5, "comment": "Payment time par"})
    check("worker rates employer", r.json()["stars"] == 5)
    c.ok("POST", f"/matches/{t1}/rating", token=emp["token"],
         json_body={"stars": 4, "comment": "Time par aaya"})
    r = c.call("POST", f"/matches/{t1}/rating", token=w1["token"],
               json_body={"stars": 1})
    check("duplicate rating rejected", r.status_code == 400)
    me1 = c.ok("GET", "/me", token=w1["token"]).json()
    check("rating average on profile", me1["rating_avg"] == 4.0
          and me1["shifts_completed"] == 1)

    # ---------------------------------------------------------- invoice/GST/pay/refund (sandbox)
    invoices = c.ok("GET", "/employer/invoices", token=emp["token"]).json()
    inv = next(i for i in invoices if i["status"] == "unpaid")
    check("invoice grouped from fee with GST breakup (199 + 18% = 235)",
          inv["taxable_amount_inr"] == 199 and inv["gst_amount_inr"] == 36
          and inv["total_amount_inr"] == 235 and inv["gstin"] == "27AAAPL1234C1Z5",
          f"{inv['taxable_amount_inr']}+{inv['gst_amount_inr']}={inv['total_amount_inr']}")
    pay = c.ok("POST", f"/employer/invoices/{inv['id']}/pay/initiate",
               token=emp["token"], json_body={"idempotency_key": "audit-pay-1"}).json()
    check("sandbox pay initiate (payable incl GST, paise)",
          pay["amount_inr"] == 235 and pay["amount_paise"] == 23500
          and pay["sandbox"] is True)
    pay2 = c.ok("POST", f"/employer/invoices/{inv['id']}/pay/initiate",
                token=emp["token"], json_body={"idempotency_key": "audit-pay-1"}).json()
    check("pay initiate idempotent (same order, no double-charge)",
          pay2["provider_order_id"] == pay["provider_order_id"])
    # wrong amount webhook quarantined
    r = webhook(c, captured(pay["provider_order_id"], 19900, "pay_wrong"),
                "evt-wrong-amount")
    check("webhook amount mismatch quarantined, invoice not paid",
          r.json()["status"] == "quarantined_amount_mismatch")
    # correct webhook pays; duplicate ignored
    r = webhook(c, captured(pay["provider_order_id"], 23500, "pay_audit_1"),
                "evt-captured-1")
    check("webhook captured -> invoice paid",
          r.json()["status"] == "processed" and r.json()["invoice_status"] == "paid")
    r = webhook(c, captured(pay["provider_order_id"], 23500, "pay_audit_1"),
                "evt-captured-1")
    check("webhook duplicate event ignored", r.json()["status"] == "duplicate_ignored")
    fees = c.ok("GET", "/employer/fees", token=emp["token"]).json()
    check("fee marked paid after webhook", fees["total_paid_inr"] == 199)
    # refund flow
    r = c.ok("POST", f"/employer/invoices/{inv['id']}/refund/request",
             token=emp["token"], json_body={"reason": "galti se pay hua"})
    check("refund request", r.json()["status"] == "refund_requested")
    r = c.ok("POST", f"/admin/invoices/{inv['id']}/refund/approve",
             token=admin["token"])
    check("admin refund approve", r.json()["status"] == "refund_approved")
    r = c.ok("POST", f"/admin/invoices/{inv['id']}/refund/process",
             token=admin["token"])
    check("admin refund process (sandbox) -> refunded",
          r.json()["status"] == "refunded")
    fees = c.ok("GET", "/employer/fees", token=emp["token"]).json()
    check("paid fee back to owed after refund", fees["total_owed_inr"] == 199
          and fees["total_paid_inr"] == 0)
    # admin waive the owed fee
    r = c.ok("POST", f"/admin/fees/{fee_id}/waive", token=admin["token"],
             json_body={"reason": "core audit waive"})
    check("admin fee waive", r.json()["status"] == "waived")

    # ---------------------------------------------------------- notifications + preferences
    notifs = c.ok("GET", "/notifications", token=emp["token"],
                  params={"limit": 50}).json()
    types = {n["type"] for n in notifs}
    check("notifications delivered (candidate/fee/contest...)",
          {"new_candidate", "fee_created", "attendance_contested"} <= types,
          f"types={sorted(types)}")
    unread = c.ok("GET", "/notifications/unread-count", token=emp["token"]).json()
    check("notification unread count", unread["unread_count"] > 0)
    first = notifs[0]
    r = c.ok("POST", f"/notifications/{first['id']}/read", token=emp["token"])
    check("notification mark read", r.json()["read_at"] is not None)
    prefs = c.ok("GET", "/notifications/preferences", token=emp2["token"]).json()
    check("notification preferences default on", prefs["new_candidate"] is True)
    c.ok("PATCH", "/notifications/preferences", token=emp2["token"],
         json_body={"new_candidate": False})
    pref_shift = make_shift(c, emp2, title="Pref off shift")
    swipe(c, w4, pref_shift["id"])
    notifs2 = c.ok("GET", "/notifications", token=emp2["token"]).json()
    check("preference off suppresses new_candidate notification",
          all(n["type"] != "new_candidate" for n in notifs2))
    c.ok("PATCH", "/notifications/preferences", token=emp2["token"],
         json_body={"new_candidate": True})
    r = c.ok("POST", "/notifications/read-all", token=emp["token"])
    unread = c.ok("GET", "/notifications/unread-count", token=emp["token"]).json()
    check("notifications read-all", unread["unread_count"] == 0)

    # device registration (push stub; token never returned full)
    r = c.ok("POST", "/me/devices", token=w1["token"],
             json_body={"token": "audit-device-token-1234", "platform": "android"})
    check("device register (last4 only)",
          r.json()["token_last4"] == "1234" and "audit-device" not in r.text)
    devices = c.ok("GET", "/me/devices", token=w1["token"]).json()
    check("device list", len(devices) == 1)

    # ---------------------------------------------------------- disputes (general)
    disp = c.ok("POST", "/disputes", token=w1["token"], json_body={
        "match_id": t1, "shift_id": today_shift["id"],
        "subject": "Payment timing", "description": "Pay late mila"}).json()
    check("general dispute create", disp["status"] == "open")
    mine_disp = c.ok("GET", "/disputes/mine", token=w1["token"]).json()
    check("my disputes list", any(d["id"] == disp["id"] for d in mine_disp))
    admin_disp = c.ok("GET", "/admin/disputes", token=admin["token"],
                      params={"status": "open"}).json()
    check("admin dispute queue", any(d["id"] == disp["id"] for d in admin_disp))
    r = c.ok("POST", f"/admin/disputes/{disp['id']}/resolve", token=admin["token"],
             json_body={"resolution": "Employer ko bola gaya hai",
                        "status": "resolved"})
    check("admin dispute resolve", r.json()["status"] == "resolved")

    # ---------------------------------------------------------- report / block
    rep = c.ok("POST", "/reports", token=w4["token"], json_body={
        "reported_user_id": emp2["user"]["id"], "reason": "spam",
        "description": "spam shift", "shift_id": pref_shift["id"]}).json()
    check("report create", rep["status"] == "open")
    r = c.call("POST", "/reports", token=w4["token"], json_body={
        "reported_user_id": emp2["user"]["id"], "reason": "spam",
        "shift_id": pref_shift["id"]})
    check("duplicate open report rejected 409", r.status_code == 409)
    admin_reports = c.ok("GET", "/admin/reports", token=admin["token"]).json()
    check("admin report queue", any(x["id"] == rep["id"] for x in admin_reports))
    r = c.ok("POST", f"/admin/reports/{rep['id']}/resolve", token=admin["token"],
             json_body={"status": "reviewed", "resolution": "warning di gayi"})
    check("admin report resolve", r.json()["status"] == "reviewed")
    # block: w4 blocks emp2 -> emp2 shifts leave feed, swipe blocked
    r = c.ok("POST", f"/users/{emp2['user']['id']}/block", token=w4["token"])
    check("block user", r.json()["blocked_user_id"] == emp2["user"]["id"])
    feed4 = c.ok("GET", "/shifts", token=w4["token"], params={"limit": 200}).json()
    check("blocked employer shifts excluded from feed",
          all(s["employer_id"] != emp2["user"]["id"] for s in feed4))
    r = c.call("POST", f"/shifts/{pref_shift['id']}/swipe", token=w4["token"],
               json_body={"action": "like"})
    check("swipe blocked pair 403", r.status_code == 403)
    blocks = c.ok("GET", "/me/blocks", token=w4["token"]).json()
    check("my blocks list", len(blocks) == 1)
    c.ok("DELETE", f"/users/{emp2['user']['id']}/block", token=w4["token"])
    blocks = c.ok("GET", "/me/blocks", token=w4["token"]).json()
    check("unblock", len(blocks) == 0)

    # ---------------------------------------------------------- admin: metrics/users/verify/moderate/audit/finance
    metrics_seed = c.ok("GET", "/admin/metrics", token=admin["token"],
                        params={"include_seed": "true"}).json()
    metrics_real = c.ok("GET", "/admin/metrics", token=admin["token"]).json()
    check("admin metrics (seed excluded by default, included on demand)",
          metrics_seed["total_users"] > metrics_real["total_users"]
          and metrics_seed["workers"] >= 32 and metrics_real["workers"] >= 4,
          f"seed_users={metrics_seed['total_users']} real={metrics_real['total_users']}")
    users = c.ok("GET", "/admin/users", token=admin["token"],
                 params={"search": "Worker One"}).json()
    check("admin users search", any(u["id"] == w1["user"]["id"] for u in users))
    r = c.ok("POST", f"/admin/employers/{emp['user']['id']}/verify",
             token=admin["token"])
    check("admin verify employer", r.json()["is_verified"] is True)
    detail = c.ok("GET", f"/shifts/{shift['id']}", token=w4["token"]).json()
    check("verified badge data on shift", detail["employer_is_verified"] is True)
    # moderate hide/unhide/cancel
    mod_shift = make_shift(c, emp, title="Moderate me")
    r = c.ok("POST", f"/admin/shifts/{mod_shift['id']}/moderate",
             token=admin["token"], json_body={"action": "hide", "reason": "check"})
    check("admin moderate hide", r.json()["status"] == "hidden")
    feed = c.ok("GET", "/shifts", token=w4["token"], params={"limit": 200}).json()
    check("hidden shift absent from feed",
          all(s["id"] != mod_shift["id"] for s in feed))
    r = c.ok("POST", f"/admin/shifts/{mod_shift['id']}/moderate",
             token=admin["token"], json_body={"action": "unhide"})
    check("admin moderate unhide", r.json()["status"] == "open")
    r = c.ok("POST", f"/admin/shifts/{mod_shift['id']}/moderate",
             token=admin["token"],
             json_body={"action": "cancel", "cancellation_reason": "policy_violation"})
    check("admin moderate cancel with reason", r.json()["status"] == "cancelled")
    admin_shifts = c.ok("GET", "/admin/shifts", token=admin["token"],
                        params={"status": "cancelled"}).json()
    check("admin shifts list filter", len(admin_shifts) >= 1)
    # suspend/unsuspend kills sessions
    susp = login(c, "+919700000009", "worker")
    r = c.ok("POST", f"/admin/users/{susp['user']['id']}/suspend",
             token=admin["token"])
    check("admin suspend user", r.json()["is_suspended"] is True)
    r = c.call("GET", "/me", token=susp["token"])
    check("suspended user session dead", r.status_code in (401, 403))
    r = c.ok("POST", f"/admin/users/{susp['user']['id']}/unsuspend",
             token=admin["token"])
    check("admin unsuspend user", r.json()["is_suspended"] is False)
    # finance + config + fraud + audit
    admin_fees = c.ok("GET", "/admin/fees", token=admin["token"]).json()
    admin_inv = c.ok("GET", "/admin/invoices", token=admin["token"]).json()
    check("admin finance lists (fees+invoices)",
          len(admin_fees) >= 1 and len(admin_inv) >= 1)
    config = c.ok("GET", "/admin/config", token=admin["token"]).json()
    check("admin platform config list",
          {x["key"] for x in config} == {"fee_per_filled_shift_inr",
                                         "attendance_contest_hours"})
    r = c.ok("PUT", "/admin/config/fee_per_filled_shift_inr",
             token=admin["token"], json_body={"value": 199})
    check("admin config update (in approved range)", r.json()["value"] == 199)
    r = c.call("PUT", "/admin/config/fee_per_filled_shift_inr",
               token=admin["token"], json_body={"value": 999})
    check("admin config out-of-range rejected", r.status_code == 422)
    fraud = c.ok("GET", "/admin/fraud-risk", token=admin["token"])
    check("admin fraud-risk queue responds", isinstance(fraud.json(), list))
    audit = c.ok("GET", "/admin/audit-logs", token=admin["token"],
                 params={"limit": 100}).json()
    actions = {a["action"] for a in audit}
    check("admin audit logs record actions",
          {"employer.verify", "shift.hide", "user.suspend", "fee.waive",
           "dispute.resolve"} <= actions, f"actions={sorted(actions)}")
    r = c.call("GET", "/admin/metrics", token=w1["token"])
    check("admin endpoints forbidden for worker", r.status_code == 403)

    # ---------------------------------------------------------- export / deletion
    export = c.ok("GET", "/me/export", token=w1["token"]).json()
    check("DPDP export contains profile/matches/messages/ratings",
          export["profile"]["id"] == w1["user"]["id"]
          and len(export["matches"]) >= 1 and len(export["messages"]) >= 1
          and len(export["ratings_given"]) == 1
          and "retention_note" in export)
    check("export leaks no token/OTP hashes",
          "code_hash" not in json.dumps(export)
          and "jti_hash" not in json.dumps(export))
    # employer deletion cancels open shifts (BH-02)
    del_emp = login(c, "+919700000010", "employer")
    c.ok("PATCH", "/me", token=del_emp["token"], json_body={
        "name": "Delete Me", "business_name": "Delete Events",
        "city": "Pune", "area": "Baner"})
    del_shift = make_shift(c, del_emp, title="Deleted employer shift")
    r = c.ok("DELETE", "/me", token=del_emp["token"])
    check("account deletion", "deleted" in r.json()["message"].lower())
    r = c.call("GET", "/me", token=del_emp["token"])
    check("deleted account token dead", r.status_code in (401, 403))
    feed = c.ok("GET", "/shifts", token=w4["token"], params={"limit": 200}).json()
    check("deleted employer shifts leave feed (BH-02)",
          all(s["id"] != del_shift["id"] for s in feed))
    # worker deletion
    del_w = login(c, "+919700000011", "worker")
    c.ok("DELETE", "/me", token=del_w["token"])
    r = c.call("GET", "/me", token=del_w["token"])
    check("worker deletion token dead", r.status_code in (401, 403))

    # ---------------------------------------------------------- chunked body cap (BH-43 live)
    def big_chunks():
        yield b'{"phone": "+919700000012", "pad": "'
        yield b"x" * (3 * 1024 * 1024)
        yield b'"}'

    r = c.call("POST", "/auth/otp/request", content=big_chunks(),
               headers={"Content-Type": "application/json"})
    check("chunked oversized body capped 413 (BH-43)", r.status_code == 413,
          r.text[:120])

    # seed data sanity: seed worker can login, feed has seed shifts
    seed_w = login(c, "+919800000001")
    check("seed worker login", seed_w["user"]["role"] == "worker")


def main() -> int:
    tmp = tempfile.mkdtemp(prefix="shiftmatch-core-audit-")
    env = dict(os.environ)
    env.update({
        "ENV": "dev",
        "DATABASE_URL": f"sqlite:///{tmp}/core-audit.db",
        "UPLOAD_DIR": f"{tmp}/uploads",
        "RAZORPAY_WEBHOOK_SECRET": WEBHOOK_SECRET,
        "PYTHONPATH": str(BACKEND),
    })
    py = sys.executable
    print(f"Seeding temp DB in {tmp} ...")
    seed = subprocess.run([py, "-m", "app.seed"], cwd=BACKEND, env=env,
                          capture_output=True, text=True, timeout=120)
    print(seed.stdout.strip())
    if seed.returncode != 0:
        print(seed.stderr[-2000:])
        return 2
    server = subprocess.Popen(
        [py, "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1",
         "--port", str(PORT)],
        cwd=BACKEND, env=env, stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL)
    try:
        c = Client()
        for _ in range(100):
            try:
                if c.http.get("/health").status_code == 200:
                    break
            except httpx.HTTPError:
                time.sleep(0.2)
        else:
            print("Backend did not start")
            return 2
        print(f"Backend up at {BASE} (seeded). Running core flows...\n")
        run(c)
    finally:
        server.terminate()
        try:
            server.wait(timeout=10)
        except subprocess.TimeoutExpired:
            server.kill()
    passed = sum(1 for _, ok, _ in RESULTS if ok)
    failed = [n for n, ok, _ in RESULTS if not ok]
    print(f"\nCORE AUDIT: {passed}/{len(RESULTS)} checks passed"
          + (f"; FAILED: {failed}" if failed else ""))
    return 0 if not failed else 1


if __name__ == "__main__":
    raise SystemExit(main())
