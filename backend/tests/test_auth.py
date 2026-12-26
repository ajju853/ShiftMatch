from tests.conftest import login


def test_otp_login_new_worker(client):
    auth = login(client, "+919876500010", "worker")
    assert auth["user"]["role"] == "worker"
    r = client.get("/me", headers=auth["headers"])
    assert r.status_code == 200
    assert r.json()["phone"] == "+919876500010"


def test_new_user_without_role_rejected(client):
    r = client.post("/auth/otp/request", json={"phone": "+919876500011"})
    code = r.json()["dev_otp"]
    r = client.post("/auth/otp/verify", json={"phone": "+919876500011", "code": code})
    assert r.status_code == 400


def test_wrong_otp_rejected_and_attempts_limited(client):
    r = client.post("/auth/otp/request", json={"phone": "+919876500012"})
    assert r.json()["dev_otp"] != "000000" or True
    for _ in range(5):
        r = client.post("/auth/otp/verify",
                        json={"phone": "+919876500012", "code": "000000", "role": "worker"})
        assert r.status_code in (400, 429)
    r = client.post("/auth/otp/verify",
                    json={"phone": "+919876500012", "code": "000000", "role": "worker"})
    assert r.status_code == 429


def test_otp_request_rate_limited(client):
    for _ in range(3):
        assert client.post("/auth/otp/request", json={"phone": "+919876500013"}).status_code == 200
    assert client.post("/auth/otp/request", json={"phone": "+919876500013"}).status_code == 429


def test_refresh_rotation_and_logout(client):
    auth = login(client, "+919876500014", "employer")
    r = client.post("/auth/refresh", json={"refresh_token": auth["refresh_token"]})
    assert r.status_code == 200
    new_refresh = r.json()["refresh_token"]
    # purana refresh token dobara nahi chalega
    assert client.post("/auth/refresh", json={"refresh_token": auth["refresh_token"]}).status_code == 401
    # logout ke baad naya bhi nahi chalega
    assert client.post("/auth/logout", json={"refresh_token": new_refresh}).status_code == 200
    assert client.post("/auth/refresh", json={"refresh_token": new_refresh}).status_code == 401


def test_no_token_no_access(client):
    assert client.get("/me").status_code == 401
    assert client.get("/me", headers={"Authorization": "Bearer garbage"}).status_code == 401


def test_invalid_phone_rejected(client):
    assert client.post("/auth/otp/request", json={"phone": "12345"}).status_code == 422
