from datetime import datetime, timezone

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from .database import get_db
from .models import RevokedAccessToken, Role, User
from .security import decode_token, hash_value

bearer = HTTPBearer(auto_error=False)


def _resolve_user(creds, db: Session, allow_suspended: bool) -> User:
    if creds is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Missing access token")
    payload = decode_token(creds.credentials, "access")
    if payload is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired access token")
    revoked = db.scalar(select(RevokedAccessToken.id).where(
        RevokedAccessToken.jti_hash == hash_value(payload["jti"])))
    if revoked is not None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Session logged out")
    user = db.get(User, payload["sub"])
    if user is None or user.deleted_at is not None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "User not found")
    if user.is_suspended and not allow_suspended:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Account suspended. Contact support.")
    # Suspended users keep DPDP export/erasure access with their existing
    # token (suspension bumped token_version; OTP re-login is blocked).
    if payload.get("tv", 0) != (user.token_version or 0) and not (
            allow_suspended and user.is_suspended):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Session revoked")
    return user


def get_current_user(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> User:
    return _resolve_user(creds, db, allow_suspended=False)


def get_current_user_allow_suspended(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> User:
    """DPDP rights (export/erasure) stay available while suspended (SEC-14)."""
    return _resolve_user(creds, db, allow_suspended=True)


def require_role(role: Role):
    def _check(user: User = Depends(get_current_user)) -> User:
        if user.role != role:
            raise HTTPException(status.HTTP_403_FORBIDDEN, f"This action needs a {role.value} account")
        return user

    return _check


def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.role != Role.admin:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Admin access only")
    return user
