"""Chat sirf matched pair ke beech. REST + WebSocket, messages DB me save hote hain."""
import json
import logging

from fastapi import APIRouter, Depends, HTTPException, Query, WebSocket, WebSocketDisconnect, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user
from ..models import Match, MatchStatus, Message, User
from ..schemas import MessageIn, MessageOut
from ..security import decode_token

router = APIRouter(prefix="/matches", tags=["chat"])
ws_router = APIRouter(tags=["chat"])
logger = logging.getLogger("shiftmatch.chat")

CHAT_ALLOWED = {MatchStatus.matched, MatchStatus.confirmed, MatchStatus.attended}
_connections: dict[str, set[WebSocket]] = {}


def _check_chat_access(db: Session, match_id: str, user_id: str) -> Match:
    match = db.get(Match, match_id)
    if match is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Match not found")
    if user_id not in (match.worker_id, match.employer_id):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your match")
    if match.status not in CHAT_ALLOWED:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Chat opens only after the employer accepts")
    return match


@router.get("/{match_id}/messages", response_model=list[MessageOut])
def list_messages(match_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _check_chat_access(db, match_id, user.id)
    return db.scalars(
        select(Message).where(Message.match_id == match_id).order_by(Message.created_at.asc())
    ).all()


@router.post("/{match_id}/messages", response_model=MessageOut, status_code=status.HTTP_201_CREATED)
def send_message(match_id: str, body: MessageIn, user: User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    _check_chat_access(db, match_id, user.id)
    message = Message(match_id=match_id, sender_id=user.id, body=body.body)
    db.add(message)
    db.commit()
    db.refresh(message)
    return message


@ws_router.websocket("/ws/matches/{match_id}")
async def chat_ws(websocket: WebSocket, match_id: str, token: str = Query(...),
                  db: Session = Depends(get_db)):
    """Connect: ws://host/ws/matches/{match_id}?token=<access_token>
    Bhejo: {"body": "hello"}  |  Aayega: message JSON (id, sender_id, body, created_at)"""
    payload = decode_token(token, "access")
    if payload is None:
        await websocket.close(code=4401)
        return
    try:
        _check_chat_access(db, match_id, payload["sub"])
    except HTTPException:
        await websocket.close(code=4403)
        return
    await websocket.accept()
    _connections.setdefault(match_id, set()).add(websocket)
    try:
        while True:
            raw = await websocket.receive_text()
            try:
                body = str(json.loads(raw).get("body", "")).strip()
            except (ValueError, AttributeError):
                body = raw.strip()
            if not body:
                continue
            message = Message(match_id=match_id, sender_id=payload["sub"], body=body[:2000])
            db.add(message)
            db.commit()
            db.refresh(message)
            outgoing = json.dumps({
                "id": message.id, "match_id": match_id, "sender_id": message.sender_id,
                "body": message.body, "created_at": message.created_at.isoformat(),
            })
            for peer in list(_connections.get(match_id, set())):
                try:
                    await peer.send_text(outgoing)
                except Exception:
                    _connections[match_id].discard(peer)
    except WebSocketDisconnect:
        pass
    finally:
        _connections.get(match_id, set()).discard(websocket)
