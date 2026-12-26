import hashlib
import secrets
import uuid
from datetime import datetime, timedelta, timezone

from jose import JWTError, jwt

from .config import get_settings

settings = get_settings()


def hash_value(value: str) -> str:
    return hashlib.sha256(f"{settings.jwt_secret}:{value}".encode()).hexdigest()


def generate_otp() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"


def _make_token(user_id: str, token_type: str, expires: timedelta) -> tuple[str, str]:
    jti = str(uuid.uuid4())
    now = datetime.now(timezone.utc)
    payload = {"sub": user_id, "type": token_type, "jti": jti, "iat": now, "exp": now + expires}
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm), jti


def make_access_token(user_id: str) -> str:
    token, _ = _make_token(user_id, "access", timedelta(minutes=settings.access_token_minutes))
    return token


def make_refresh_token(user_id: str) -> tuple[str, str, datetime]:
    expires = timedelta(days=settings.refresh_token_days)
    token, jti = _make_token(user_id, "refresh", expires)
    return token, jti, datetime.now(timezone.utc) + expires


def decode_token(token: str, expected_type: str) -> dict | None:
    try:
        payload = jwt.decode(token, settings.jwt_secret, algorithms=[settings.jwt_algorithm])
    except JWTError:
        return None
    if payload.get("type") != expected_type:
        return None
    return payload
