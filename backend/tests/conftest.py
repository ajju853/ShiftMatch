import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.timeutil import today_ist
from app.ratelimit import reset_rate_limits

engine = create_engine(
    "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
)
TestingSession = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def override_get_db():
    db = TestingSession()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db


@pytest.fixture(autouse=True)
def fresh_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    reset_rate_limits()
    yield
    reset_rate_limits()


@pytest.fixture()
def client():
    return TestClient(app)


def login(client: TestClient, phone: str, role: str) -> dict:
    """OTP flow se login karke auth header + user deta hai (dev mode me OTP response me aata hai)."""
    r = client.post("/auth/otp/request", json={"phone": phone})
    assert r.status_code == 200, r.text
    code = r.json()["dev_otp"]
    r = client.post("/auth/otp/verify", json={"phone": phone, "code": code, "role": role})
    assert r.status_code == 200, r.text
    data = r.json()
    return {
        "headers": {"Authorization": f"Bearer {data['access_token']}"},
        "access_token": data["access_token"],
        "refresh_token": data["refresh_token"],
        "user": data["user"],
    }


@pytest.fixture()
def employer(client):
    auth = login(client, "+919876500001", "employer")
    client.patch("/me", headers=auth["headers"], json={
        "name": "Rahul", "business_name": "Pune Events Co", "business_type": "agency",
        "city": "Pune", "area": "Baner",
    })
    return auth


@pytest.fixture()
def worker(client):
    auth = login(client, "+919876500002", "worker")
    client.patch("/me", headers=auth["headers"], json={
        "name": "Sneha", "city": "Pune", "area": "Baner",
        "skills": ["promoter", "english"], "languages": ["hindi", "marathi", "english"],
        "expected_day_rate_inr": 1200,
    })
    return auth


def make_shift(client, employer, **overrides):
    from datetime import date, timedelta

    payload = {
        "title": "Mall brand promoter",
        "category": "promoter",
        "description": "Weekend mall activation",
        "date": str(today_ist() + timedelta(days=1)),
        "start_time": "10:00:00",
        "end_time": "23:59:00",  # today-shifts stay open all day (IST)
        "city": "Pune",
        "area": "Baner",
        "pay_inr": 1500,
        "slots": 1,
        "required_skills": ["promoter"],
        "language": "hindi",
    }
    payload.update(overrides)
    r = client.post("/shifts", headers=employer["headers"], json=payload)
    assert r.status_code == 201, r.text
    return r.json()
