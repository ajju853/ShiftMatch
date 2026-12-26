from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..database import get_db
from ..models import OtpCode, RefreshToken, Role, User
from ..schemas import (OtpRequest, OtpRequestOut, OtpVerify, RefreshIn,
                       SimpleMessageOut, TokenOut)
from ..security import decode_token, generate_otp, hash_value, make_access_token, make_refresh_token
from ..services import send_otp_sms, to_user_out

router = APIRouter(prefix="/auth", tags=["auth"])
settings = get_settings()


def _aware(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def _issue_tokens(db: Session, user: User, is_new: bool) -> TokenOut:
    refresh, jti, expires = make_refresh_token(user.id)
    db.add(RefreshToken(user_id=user.id, jti_hash=hash_value(jti), expires_at=expires))
    db.commit()
    return TokenOut(
        access_token=make_access_token(user.id), refresh_token=refresh,
        is_new_user=is_new, user=to_user_out(db, user),
    )


@router.post("/otp/request", response_model=OtpRequestOut)
def request_otp(body: OtpRequest, db: Session = Depends(get_db)):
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
    db.add(OtpCode(
        phone=body.phone, code_hash=hash_value(f"{body.phone}:{code}"),
        expires_at=now + timedelta(minutes=settings.otp_ttl_minutes),
    ))
    db.commit()
    try:
        send_otp_sms(body.phone, code)
    except Exception:
        # OTP row is committed and valid; provider crash must not turn a
        # successful issuance into a 500 (Phase 11 failure injection).
        import logging
        logging.getLogger("shiftmatch.auth").exception(
            "OTP SMS dispatch failed for %s", body.phone)
    from ..sms import is_dev_sms
    return OtpRequestOut(
        message="OTP sent",
        # dev_otp sirf dev SMS adapter par (Phase 9): MSG91 configured ho
        # to OTP response me kabhi nahi aata.
        dev_otp=code if settings.is_dev and is_dev_sms() else None,
    )


@router.post("/otp/verify", response_model=TokenOut)
def verify_otp(body: OtpVerify, db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)
    otp = db.scalar(
        select(OtpCode).where(OtpCode.phone == body.phone, OtpCode.consumed.is_(False))
        .order_by(OtpCode.created_at.desc())
    )
    if otp is None or _aware(otp.expires_at) < now:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "OTP expired or not requested")
    if otp.attempts >= settings.otp_max_attempts:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Too many wrong attempts, request a new OTP")
    if otp.code_hash != hash_value(f"{body.phone}:{body.code}"):
        otp.attempts += 1
        db.commit()
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Wrong OTP")

    user = db.scalar(select(User).where(User.phone == body.phone))
    is_new = user is None
    if user is not None and user.deleted_at is not None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "This account was deleted")
    if user is not None and user.is_suspended:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Account suspended. Contact support.")
    if is_new:
        if body.role is None:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "role (worker|employer) is required for a new user")
        if body.role == Role.admin and body.phone != settings.admin_phone:
            # Admin khud register nahi hota; seed/ADMIN_PHONE se banta hai.
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Admin accounts are created by the platform only")
        user = User(phone=body.phone, role=body.role)
        db.add(user)
        db.flush()
    otp.consumed = True
    db.commit()
    db.refresh(user)
    return _issue_tokens(db, user, is_new)


@router.post("/refresh", response_model=TokenOut)
def refresh(body: RefreshIn, db: Session = Depends(get_db)):
    payload = decode_token(body.refresh_token, "refresh")
    if payload is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired refresh token")
    stored = db.scalar(select(RefreshToken).where(RefreshToken.jti_hash == hash_value(payload["jti"])))
    if stored is None or stored.revoked or _aware(stored.expires_at) < datetime.now(timezone.utc):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Refresh token revoked or expired")
    user = db.get(User, payload["sub"])
    if user is None or user.deleted_at is not None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "User not found")
    if user.is_suspended:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Account suspended. Contact support.")
    stored.revoked = True  # rotation: purana token ek hi baar chalega
    db.commit()
    return _issue_tokens(db, user, False)


@router.post("/logout", response_model=SimpleMessageOut)
def logout(body: RefreshIn, db: Session = Depends(get_db)):
    payload = decode_token(body.refresh_token, "refresh")
    if payload is not None:
        stored = db.scalar(select(RefreshToken).where(RefreshToken.jti_hash == hash_value(payload["jti"])))
        if stored is not None:
            stored.revoked = True
            db.commit()
    return {"message": "Logged out"}
