from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from ..config import get_settings
from ..database import get_db
from ..deps import bearer
from ..locking import auth_serialized
from ..models import OtpCode, RefreshToken, RevokedAccessToken, Role, User
from ..ratelimit import check_rate_limit
from ..schemas import (OtpRequest, OtpRequestOut, OtpVerify, RefreshIn,
                       SimpleMessageOut, TokenOut)
from ..security import (decode_token, generate_otp, hash_value, hashes_equal,
                        make_access_token, make_refresh_token)
from ..services import send_otp_sms, to_user_out

router = APIRouter(prefix="/auth", tags=["auth"])
settings = get_settings()

# DPDP notice/consent version recorded on first login (SEC-14).
CONSENT_VERSION = "privacy-2026-12-26"


def _aware(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def _client_ip(request: Request) -> str:
    # X-Forwarded-For is attacker-controlled unless a trusted proxy strips
    # it; rate-limit on the socket peer only (SEC-04).
    return request.client.host if request.client else "unknown"


def _issue_tokens(db: Session, user: User, is_new: bool) -> TokenOut:
    refresh, jti, expires = make_refresh_token(user.id, user.token_version or 0)
    db.add(RefreshToken(user_id=user.id, jti_hash=hash_value(jti), expires_at=expires))
    db.commit()
    return TokenOut(
        access_token=make_access_token(user.id, user.token_version or 0),
        refresh_token=refresh, is_new_user=is_new, user=to_user_out(db, user),
    )


@router.post("/otp/request", response_model=OtpRequestOut)
@auth_serialized
def request_otp(body: OtpRequest, request: Request, db: Session = Depends(get_db)):
    check_rate_limit("otp_request_ip", _client_ip(request))
    now = datetime.now(timezone.utc)
    recent = db.scalar(
        select(func.count(OtpCode.id)).where(
            OtpCode.phone == body.phone,
            OtpCode.created_at >= now - timedelta(minutes=10),
        )
    ) or 0
    if recent >= settings.otp_max_requests_per_10min:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Too many OTP requests, try again in 10 minutes")
    code = generate_otp()
    # A new OTP supersedes every earlier unconsumed one for the phone.
    db.execute(update(OtpCode).where(
        OtpCode.phone == body.phone, OtpCode.consumed.is_(False)
    ).values(consumed=True))
    db.add(OtpCode(
        phone=body.phone, code_hash=hash_value(f"{body.phone}:{code}"),
        expires_at=now + timedelta(minutes=settings.otp_ttl_minutes),
    ))
    db.commit()
    try:
        send_otp_sms(body.phone, code)
    except Exception:
        import logging
        logging.getLogger("shiftmatch.auth").exception(
            "OTP SMS dispatch failed for phone ending %s", body.phone[-4:])
    from ..sms import is_dev_sms
    return OtpRequestOut(
        message="OTP sent",
        dev_otp=code if settings.is_dev and is_dev_sms() else None,
    )


@router.post("/otp/verify", response_model=TokenOut)
@auth_serialized
def verify_otp(body: OtpVerify, request: Request, db: Session = Depends(get_db)):
    check_rate_limit("otp_verify_ip", _client_ip(request))
    now = datetime.now(timezone.utc)
    otp = db.scalar(
        select(OtpCode).where(OtpCode.phone == body.phone, OtpCode.consumed.is_(False))
        .order_by(OtpCode.created_at.desc(), OtpCode.id.desc())
    )
    if otp is None or _aware(otp.expires_at) < now:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "OTP expired or not requested")
    if otp.attempts >= settings.otp_max_attempts:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Too many wrong attempts, request a new OTP")
    if not hashes_equal(otp.code_hash, hash_value(f"{body.phone}:{body.code}")):
        otp.attempts += 1
        db.commit()
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Wrong OTP")

    user = db.scalar(select(User).where(User.phone == body.phone))
    is_new = user is None
    # BH-01: the app verifies OTP first, THEN asks new users for a role and
    # re-verifies with the same code. Consuming the OTP on the role-less
    # attempt broke every new signup. Role-missing / invalid-admin attempts
    # do NOT consume; suspended/deleted/success do (no replay, SEC-04).
    if is_new and body.role is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "role (worker|employer) is required for a new user")
    if is_new and body.role == Role.admin and body.phone != settings.admin_phone:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Admin accounts are created by the platform only")
    otp.consumed = True
    if user is not None and user.deleted_at is not None:
        db.commit()
        raise HTTPException(status.HTTP_403_FORBIDDEN, "This account was deleted")
    if user is not None and user.is_suspended:
        db.commit()
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Account suspended. Contact support.")
    if is_new:
        user = User(phone=body.phone, role=body.role,
                    consent_version=CONSENT_VERSION, consent_at=now)
        db.add(user)
        db.flush()
    elif user.consent_version is None:
        user.consent_version = CONSENT_VERSION
        user.consent_at = now
    db.commit()
    db.refresh(user)
    return _issue_tokens(db, user, is_new)


@router.post("/refresh", response_model=TokenOut)
@auth_serialized
def refresh(body: RefreshIn, db: Session = Depends(get_db)):
    payload = decode_token(body.refresh_token, "refresh")
    if payload is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired refresh token")
    stored = db.scalar(select(RefreshToken).where(RefreshToken.jti_hash == hash_value(payload["jti"])))
    if stored is None or _aware(stored.expires_at) < datetime.now(timezone.utc):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Refresh token revoked or expired")
    user = db.get(User, payload["sub"])
    if user is None or user.deleted_at is not None or stored.user_id != user.id:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "User not found")
    if user.is_suspended:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Account suspended. Contact support.")
    if payload.get("tv", 0) != (user.token_version or 0):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Session revoked")
    if stored.revoked:
        # Rotation reuse = probable token theft: revoke the whole family
        # (every refresh token for the user), forcing re-login (SEC-03).
        db.execute(update(RefreshToken).where(
            RefreshToken.user_id == user.id).values(revoked=True))
        db.commit()
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Refresh token revoked or expired")
    stored.revoked = True  # rotation: purana token ek hi baar chalega
    db.commit()
    return _issue_tokens(db, user, False)


@router.post("/logout", response_model=SimpleMessageOut)
@auth_serialized
def logout(body: RefreshIn, db: Session = Depends(get_db),
           creds: HTTPAuthorizationCredentials | None = Depends(bearer)):
    payload = decode_token(body.refresh_token, "refresh")
    if payload is not None:
        stored = db.scalar(select(RefreshToken).where(RefreshToken.jti_hash == hash_value(payload["jti"])))
        if stored is not None:
            stored.revoked = True
    # Also denylist the presented access token so logout is immediate,
    # not "valid for up to 30 more minutes" (SEC-03).
    if creds is not None:
        access = decode_token(creds.credentials, "access")
        if access is not None:
            jti_hash = hash_value(access["jti"])
            if db.scalar(select(RevokedAccessToken.id).where(
                    RevokedAccessToken.jti_hash == jti_hash)) is None:
                db.add(RevokedAccessToken(
                    jti_hash=jti_hash,
                    expires_at=datetime.fromtimestamp(access["exp"], timezone.utc)))
    db.commit()
    return {"message": "Logged out"}
