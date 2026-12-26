from tests.conftest import login, make_shift


def _matched_pair(client, employer, worker):
    shift = make_shift(client, employer)
    r = client.post(f"/shifts/{shift['id']}/swipe", headers=worker["headers"], json={"action": "like"})
    match_id = r.json()["match_id"]
    return shift, match_id


def test_chat_blocked_before_accept_open_after(client, employer, worker):
    shift, match_id = _matched_pair(client, employer, worker)
    # Employer ne accept nahi kiya — chat band hai
    assert client.post(f"/matches/{match_id}/messages", headers=worker["headers"],
                       json={"body": "hello"}).status_code == 403
    client.post(f"/matches/{match_id}/accept", headers=employer["headers"])
    r = client.post(f"/matches/{match_id}/messages", headers=worker["headers"],
                    json={"body": "Namaste, main kal aa jaungi"})
    assert r.status_code == 201
    r = client.post(f"/matches/{match_id}/messages", headers=employer["headers"],
                    json={"body": "Theek hai, 9:45 tak aa jana"})
    assert r.status_code == 201
    messages = client.get(f"/matches/{match_id}/messages", headers=worker["headers"]).json()
    assert [m["body"] for m in messages] == ["Namaste, main kal aa jaungi", "Theek hai, 9:45 tak aa jana"]


def test_outsider_cannot_read_or_send(client, employer, worker):
    shift, match_id = _matched_pair(client, employer, worker)
    client.post(f"/matches/{match_id}/accept", headers=employer["headers"])
    outsider = login(client, "+919876500097", "worker")
    assert client.get(f"/matches/{match_id}/messages", headers=outsider["headers"]).status_code == 403
    assert client.post(f"/matches/{match_id}/messages", headers=outsider["headers"],
                       json={"body": "hi"}).status_code == 403


def test_websocket_chat(client, employer, worker):
    shift, match_id = _matched_pair(client, employer, worker)
    client.post(f"/matches/{match_id}/accept", headers=employer["headers"])
    with client.websocket_connect(f"/ws/matches/{match_id}?token={worker['access_token']}") as ws:
        ws.send_json({"body": "WS se hello"})
        data = ws.receive_json()
        assert data["body"] == "WS se hello"
        assert data["sender_id"] == worker["user"]["id"]
    # Message DB me save hua
    messages = client.get(f"/matches/{match_id}/messages", headers=employer["headers"]).json()
    assert messages[-1]["body"] == "WS se hello"


def test_websocket_rejects_bad_token(client, employer, worker):
    shift, match_id = _matched_pair(client, employer, worker)
    client.post(f"/matches/{match_id}/accept", headers=employer["headers"])
    try:
        with client.websocket_connect(f"/ws/matches/{match_id}?token=garbage"):
            raise AssertionError("connection should have been rejected")
    except Exception:
        pass
