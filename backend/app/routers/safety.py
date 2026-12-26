"""Report/block + push device registration (Phase 9).

Block (either direction) excludes the pair from chat, swipe/apply,
accept, bulk-accept, standby promotion and the worker feed.
Device tokens are never returned in full (token_last4 only).
"""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import delete as sa_delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user
from ..errors import REPORT_ALREADY_OPEN, VALIDATION_ERROR, ApiException
from ..models import (DeviceToken, DeviceTokenHistory, Match, ReportStatus,
                      Role, Shift, User,
                      UserBlock, UserReport)
from ..ratelimit import check_rate_limit
from ..security import hash_value
from ..schemas import (BlockOut, DeviceDeleteIn, DeviceOut, DeviceRegisterIn,
                       ReportIn, ReportOut, SimpleMessageOut)

router = APIRouter(tags=["safety"])


def report_to_out(r: UserReport) -> ReportOut:
    return ReportOut(
        id=r.id, reporter_id=r.reporter_id, reported_user_id=r.reported_id,
        match_id=r.match_id, shift_id=r.shift_id, reason=r.reason,
        description=r.description or "", status=r.status,
        resolution=r.resolution, created_at=r.created_at)


def _device_out(d: DeviceToken) -> DeviceOut:
    return DeviceOut(id=d.id, platform=d.platform, token_last4=d.token[-4:],
                     failure_count=d.failure_count or 0,
                     last_seen_at=d.last_seen_at, created_at=d.created_at)


# ---------------------------------------------------------------- reports
@router.post("/reports", response_model=ReportOut, status_code=status.HTTP_201_CREATED)
def create_report(body: ReportIn, user: User = Depends(get_current_user),
                  db: Session = Depends(get_db)):
    check_rate_limit("report", user.id)
    if body.reported_user_id == user.id:
        raise ApiException(422, VALIDATION_ERROR, "You cannot report yourself")
    reported = db.get(User, body.reported_user_id)
    if reported is None or reported.deleted_at is not None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Reported user not found")
    if body.match_id is not None:
        match = db.get(Match, body.match_id)
        if match is None or user.id not in (match.worker_id, match.employer_id):
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Match not found")
        counterpart = (match.employer_id if user.id == match.worker_id
                       else match.worker_id)
        if body.reported_user_id != counterpart:
            raise ApiException(422, VALIDATION_ERROR,
                               "reported_user_id must be the match counterpart")
    if body.match_id is not None and body.shift_id is not None:
        m = db.get(Match, body.match_id)
        if m is not None and m.shift_id != body.shift_id:
            raise ApiException(422, VALIDATION_ERROR,
                               "shift_id does not belong to match_id")
    if body.shift_id is not None:
        shift = db.get(Shift, body.shift_id)
        if shift is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Shift not found")
        if body.match_id is None and shift.employer_id != body.reported_user_id \
                and user.id != shift.employer_id:
            raise ApiException(422, VALIDATION_ERROR,
                               "reported_user_id is not connected to this shift")
    open_dup = db.scalar(select(UserReport).where(
        UserReport.reporter_id == user.id,
        UserReport.reported_id == body.reported_user_id,
        UserReport.reason == body.reason,
        UserReport.status == ReportStatus.open))
    if open_dup is not None:
        raise ApiException(status.HTTP_409_CONFLICT, REPORT_ALREADY_OPEN,
                           "An open report for this user and reason already exists",
                           details={"report_id": open_dup.id})
    report = UserReport(
        reporter_id=user.id, reported_id=body.reported_user_id,
        match_id=body.match_id, shift_id=body.shift_id, reason=body.reason,
        description=body.description or "")
    db.add(report)
    try:
        db.commit()
    except IntegrityError:
        # Partial unique index: one open report per (reporter, reported,
        # reason) even under parallel submits.
        db.rollback()
        raise ApiException(status.HTTP_409_CONFLICT, REPORT_ALREADY_OPEN,
                           "An open report for this user and reason already exists")
    db.refresh(report)
    return report_to_out(report)


@router.get("/reports/mine", response_model=list[ReportOut])
def my_reports(response: Response, user: User = Depends(get_current_user),
               limit: int = Query(default=100, ge=1, le=500),
               offset: int = Query(default=0, ge=0, le=1_000_000),
               db: Session = Depends(get_db)):
    total = db.scalar(select(func.count(UserReport.id)).where(
        UserReport.reporter_id == user.id)) or 0
    rows = db.scalars(select(UserReport).where(
        UserReport.reporter_id == user.id)
        .order_by(UserReport.created_at.desc(), UserReport.id.desc()).limit(limit).offset(offset)).all()
    response.headers["X-Total-Count"] = str(total)
    return [report_to_out(r) for r in rows]


# ---------------------------------------------------------------- blocks
@router.post("/users/{user_id}/block", response_model=BlockOut)
def block_user(user_id: str, user: User = Depends(get_current_user),
               db: Session = Depends(get_db)):
    if user_id == user.id:
        raise ApiException(422, VALIDATION_ERROR, "You cannot block yourself")
    target = db.get(User, user_id)
    if target is None or target.deleted_at is not None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found")
    if target.role == Role.admin:
        raise ApiException(422, VALIDATION_ERROR, "Admin accounts cannot be blocked")
    existing = db.scalar(select(UserBlock).where(
        UserBlock.blocker_id == user.id, UserBlock.blocked_id == user_id))
    if existing is None:
        existing = UserBlock(blocker_id=user.id, blocked_id=user_id)
        db.add(existing)
        try:
            db.commit()
        except IntegrityError:
            db.rollback()  # parallel block won; idempotent success
            existing = db.scalar(select(UserBlock).where(
                UserBlock.blocker_id == user.id,
                UserBlock.blocked_id == user_id))
        else:
            db.refresh(existing)
    return BlockOut(blocker_id=existing.blocker_id,
                    blocked_user_id=existing.blocked_id,
                    created_at=existing.created_at)


@router.delete("/users/{user_id}/block", response_model=SimpleMessageOut)
def unblock_user(user_id: str, user: User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    existing = db.scalar(select(UserBlock).where(
        UserBlock.blocker_id == user.id, UserBlock.blocked_id == user_id))
    if existing is not None:
        db.delete(existing)
        db.commit()
    return {"message": "User unblocked"}


@router.get("/me/blocks", response_model=list[BlockOut])
def my_blocks(response: Response, user: User = Depends(get_current_user),
              limit: int = Query(default=100, ge=1, le=500),
              offset: int = Query(default=0, ge=0, le=1_000_000),
              db: Session = Depends(get_db)):
    total = db.scalar(select(func.count(UserBlock.id)).where(
        UserBlock.blocker_id == user.id)) or 0
    rows = db.scalars(select(UserBlock).where(UserBlock.blocker_id == user.id)
                      .order_by(UserBlock.created_at.desc(), UserBlock.id.desc())
                      .limit(limit).offset(offset)).all()
    response.headers["X-Total-Count"] = str(total)
    return [BlockOut(blocker_id=r.blocker_id, blocked_user_id=r.blocked_id,
                     created_at=r.created_at) for r in rows]


# ---------------------------------------------------------------- devices
@router.post("/me/devices", response_model=DeviceOut,
             status_code=status.HTTP_201_CREATED)
def register_device(body: DeviceRegisterIn,
                    user: User = Depends(get_current_user),
                    db: Session = Depends(get_db)):
    check_rate_limit("device_register", user.id)
    # SEC-09: a push token identifies one physical device. Registering it
    # to this account removes it from every other account, so a shared /
    # resold phone never receives the previous owner's notifications.
    db.execute(sa_delete(DeviceToken).where(
        DeviceToken.token == body.token, DeviceToken.user_id != user.id))
    token_hash = hash_value(body.token)
    hist = db.scalar(select(DeviceTokenHistory).where(
        DeviceTokenHistory.token_hash == token_hash,
        DeviceTokenHistory.user_id == user.id))
    if hist is None:
        db.add(DeviceTokenHistory(token_hash=token_hash, user_id=user.id))
    else:
        hist.last_seen_at = datetime.now(timezone.utc)
    existing = db.scalar(select(DeviceToken).where(
        DeviceToken.user_id == user.id, DeviceToken.token == body.token))
    if existing is not None:
        existing.platform = body.platform
        existing.last_seen_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(existing)
        return _device_out(existing)
    device = DeviceToken(user_id=user.id, token=body.token, platform=body.platform)
    db.add(device)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()  # parallel register of same token; idempotent
        device = db.scalar(select(DeviceToken).where(
            DeviceToken.user_id == user.id, DeviceToken.token == body.token))
        if device is None:
            raise
        return _device_out(device)
    db.refresh(device)
    return _device_out(device)


@router.get("/me/devices", response_model=list[DeviceOut])
def my_devices(response: Response, user: User = Depends(get_current_user),
               limit: int = Query(default=100, ge=1, le=500),
               offset: int = Query(default=0, ge=0, le=1_000_000),
               db: Session = Depends(get_db)):
    total = db.scalar(select(func.count(DeviceToken.id)).where(
        DeviceToken.user_id == user.id)) or 0
    rows = db.scalars(select(DeviceToken).where(DeviceToken.user_id == user.id)
                      .order_by(DeviceToken.created_at.desc(), DeviceToken.id.desc())
                      .limit(limit).offset(offset)).all()
    response.headers["X-Total-Count"] = str(total)
    return [_device_out(d) for d in rows]


@router.delete("/me/devices", response_model=SimpleMessageOut)
def delete_device(body: DeviceDeleteIn, user: User = Depends(get_current_user),
                  db: Session = Depends(get_db)):
    existing = db.scalar(select(DeviceToken).where(
        DeviceToken.user_id == user.id, DeviceToken.token == body.token))
    if existing is not None:
        db.delete(existing)
        db.commit()
    return {"message": "Device removed"}
