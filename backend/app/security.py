import hashlib
import hmac
import secrets
import uuid
from datetime import datetime, timedelta, timezone

from jose import JWTError, jwt

from .config import get_settings

settings = get_settings()
ISSUER = "shiftmatch"
AUDIENCE = "shiftmatch-api"


def hash_value(value: str) -> str:
    return hashlib.sha256(f"{settings.jwt_secret}:{value}".encode()).hexdigest()


def hashes_equal(a: str, b: str) -> bool:
    return hmac.compare_digest(a, b)


def generate_otp() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"


def _make_token(user_id: str, token_type: str, expires: timedelta,
                token_version: int = 0) -> tuple[str, str]:
    jti = str(uuid.uuid4())
    now = datetime.now(timezone.utc)
    payload = {"sub": user_id, "type": token_type, "jti": jti,
               "iss": ISSUER, "aud": AUDIENCE, "tv": token_version,
               "iat": now, "exp": now + expires}
    return jwt.encode(payload, settings.jwt_secret, algorithm="HS256"), jti


def make_access_token(user_id: str, token_version: int = 0) -> str:
    token, _ = _make_token(user_id, "access",
                           timedelta(minutes=settings.access_token_minutes),
                           token_version)
    return token


def make_refresh_token(user_id: str, token_version: int = 0) -> tuple[str, str, datetime]:
    expires = timedelta(days=settings.refresh_token_days)
    token, jti = _make_token(user_id, "refresh", expires, token_version)
    return token, jti, datetime.now(timezone.utc) + expires


def decode_token(token: str, expected_type: str) -> dict | None:
    """Pinned HS256 + iss/aud/exp/iat/sub/jti required (SEC-03). Tokens
    minted before iss/aud existed are rejected: pre-launch, re-login."""
    try:
        payload = jwt.decode(
            token, settings.jwt_secret, algorithms=["HS256"],
            audience=AUDIENCE, issuer=ISSUER,
            options={"require_exp": True, "require_iat": True,
                     "require_sub": True, "require_jti": True})
    except JWTError:
        return None
    if payload.get("type") != expected_type:
        return None
    if not isinstance(payload.get("tv", 0), int):
        return None
    return payload
