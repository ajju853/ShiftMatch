"""In-app notifications + preferences. Sirf apni notifications dikhti/badli jaati hain."""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user
from ..models import Notification, User
from ..notify import get_prefs
from ..schemas import (MarkedReadOut, NotificationOut, NotificationPrefsOut,
                       NotificationPrefsPatch, UnreadCountOut)

router = APIRouter(prefix="/notifications", tags=["notifications"])


def _to_out(n: Notification) -> NotificationOut:
    return NotificationOut(id=n.id, type=n.type, title=n.title, body=n.body,
                           data=n.data or {}, push_status=n.push_status or "not_attempted",
                           push_error=n.push_error,
                           read_at=n.read_at, created_at=n.created_at)


@router.get("", response_model=list[NotificationOut])
def list_notifications(response: Response,
                       limit: int = Query(default=50, ge=1, le=200),
                       offset: int = Query(default=0, ge=0, le=1_000_000),
                       user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    total = db.scalar(select(func.count(Notification.id))
                      .where(Notification.user_id == user.id)) or 0
    rows = db.scalars(select(Notification).where(Notification.user_id == user.id)
                      .order_by(Notification.created_at.desc(), Notification.id.desc())
                      .limit(limit).offset(offset)).all()
    response.headers["X-Total-Count"] = str(total)
    return [_to_out(n) for n in rows]


@router.get("/unread-count", response_model=UnreadCountOut)
def unread_count(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    count = db.scalar(select(func.count(Notification.id)).where(
        Notification.user_id == user.id, Notification.read_at.is_(None))) or 0
    return {"unread_count": int(count)}


@router.get("/preferences", response_model=NotificationPrefsOut)
def get_preferences(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    prefs = get_prefs(db, user.id)
    db.commit()
    return NotificationPrefsOut(**{f: getattr(prefs, f) for f in NotificationPrefsOut.model_fields})


@router.patch("/preferences", response_model=NotificationPrefsOut)
def patch_preferences(body: NotificationPrefsPatch,
                      user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    prefs = get_prefs(db, user.id)
    for field, value in body.model_dump(exclude_unset=True).items():
        if value is not None:
            setattr(prefs, field, value)
    db.commit()
    db.refresh(prefs)
    return NotificationPrefsOut(**{f: getattr(prefs, f) for f in NotificationPrefsOut.model_fields})


@router.post("/read-all", response_model=MarkedReadOut)
def read_all(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    result = db.execute(update(Notification).where(
        Notification.user_id == user.id, Notification.read_at.is_(None)
    ).values(read_at=datetime.now(timezone.utc)))
    db.commit()
    return {"marked_read": result.rowcount or 0}


@router.post("/{notification_id}/read", response_model=NotificationOut)
def mark_read(notification_id: str, user: User = Depends(get_current_user),
              db: Session = Depends(get_db)):
    notif = db.get(Notification, notification_id)
    # Dusre ki notification = 404 (existence bhi leak nahi karte)
    if notif is None or notif.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Notification not found")
    if notif.read_at is None:
        notif.read_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(notif)
    return _to_out(notif)
