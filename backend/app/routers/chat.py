"""Chat sirf matched pair ke beech. REST + WebSocket, messages DB me save hote hain."""
import json
import logging
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Response, WebSocket, WebSocketDisconnect, status
from sqlalchemy import func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user
from ..models import Match, MatchStatus, Message, RevokedAccessToken, User
from ..errors import USER_BLOCKED, ApiException
from ..safety import is_blocked_pair
from ..ratelimit import check_rate_limit
from ..schemas import MarkedReadOut, MatchUnreadOut, MessageIn, MessageOut, UnreadCountOut
from ..security import decode_token

router = APIRouter(prefix="/matches", tags=["chat"])
chat_router = APIRouter(prefix="/chat", tags=["chat"])
ws_router = APIRouter(tags=["chat"])
logger = logging.getLogger("shiftmatch.chat")

CHAT_ALLOWED = {MatchStatus.matched, MatchStatus.confirmed, MatchStatus.attended}
_connections: dict[str, set[WebSocket]] = {}
_loops: dict[int, object] = {}  # id(websocket) -> event loop (BH-29)


def _broadcast_from_rest(match_id: str, payload: dict) -> None:
    """BH-29: REST send_message never pushed to WS peers — counterpart
    sitting in chat saw nothing until reopen. Schedule onto each peer's
    loop from the sync endpoint thread. Best-effort."""
    import asyncio
    text = json.dumps(payload)
    for peer in list(_connections.get(match_id, set())):
        loop = _loops.get(id(peer))
        if loop is None:
            continue
        try:
            asyncio.run_coroutine_threadsafe(peer.send_text(text), loop)
        except Exception:
            _connections[match_id].discard(peer)


def _check_chat_access(db: Session, match_id: str, user_id: str) -> Match:
    match = db.get(Match, match_id)
    if match is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Match not found")
    if user_id not in (match.worker_id, match.employer_id):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your match")
    if match.status not in CHAT_ALLOWED:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Chat opens only after the employer accepts")
    if is_blocked_pair(db, match.worker_id, match.employer_id):
        raise ApiException(status.HTTP_403_FORBIDDEN, USER_BLOCKED,
                           "Chat is unavailable because one party blocked the other")
    return match


def _message_out(m: Message) -> MessageOut:
    return MessageOut(id=m.id, match_id=m.match_id, sender_id=m.sender_id, body=m.body,
                      client_msg_id=m.client_msg_id, read_at=m.read_at,
                      created_at=m.created_at)


@router.get("/{match_id}/messages", response_model=list[MessageOut])
def list_messages(match_id: str, response: Response,
                  limit: int = Query(default=500, ge=1, le=1000),
                  offset: int = Query(default=0, ge=0, le=1_000_000),
                  user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _check_chat_access(db, match_id, user.id)
    total = db.scalar(select(func.count(Message.id))
                      .where(Message.match_id == match_id)) or 0
    rows = db.scalars(
        select(Message).where(Message.match_id == match_id)
        .order_by(Message.created_at.asc(), Message.id.asc()).limit(limit).offset(offset)
    ).all()
    response.headers["X-Total-Count"] = str(total)
    return [_message_out(m) for m in rows]


@router.post("/{match_id}/messages", response_model=MessageOut, status_code=status.HTTP_201_CREATED)
def send_message(match_id: str, body: MessageIn, user: User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    _check_chat_access(db, match_id, user.id)
    check_rate_limit("chat_send", user.id)
    if body.client_msg_id:
        # Duplicate protection: same client_msg_id dobara aaye to wahi message.
        existing = db.scalar(select(Message).where(
            Message.match_id == match_id, Message.sender_id == user.id,
            Message.client_msg_id == body.client_msg_id))
        if existing is not None:
            return _message_out(existing)
    message = Message(match_id=match_id, sender_id=user.id, body=body.body,
                      client_msg_id=body.client_msg_id)
    db.add(message)
    try:
        db.commit()
    except IntegrityError:
        # Parallel duplicate send (same client_msg_id): unique constraint
        # won the race -- return the winner's message, never a 500.
        db.rollback()
        existing = db.scalar(select(Message).where(
            Message.match_id == match_id, Message.sender_id == user.id,
            Message.client_msg_id == body.client_msg_id))
        if existing is None:
            raise
        return _message_out(existing)
    db.refresh(message)
    out = _message_out(message)
    _broadcast_from_rest(match_id, out.model_dump(mode="json"))
    return out


@router.post("/{match_id}/messages/read", response_model=MarkedReadOut)
def mark_messages_read(match_id: str, user: User = Depends(get_current_user),
                       db: Session = Depends(get_db)):
    """Dusri taraf ke saare unread messages read mark karo (read receipts)."""
    _check_chat_access(db, match_id, user.id)
    result = db.execute(update(Message).where(
        Message.match_id == match_id, Message.sender_id != user.id,
        Message.read_at.is_(None)).values(read_at=datetime.now(timezone.utc)))
    db.commit()
    return {"marked_read": result.rowcount or 0}


@router.get("/{match_id}/messages/unread-count", response_model=MatchUnreadOut)
def match_unread_count(match_id: str, user: User = Depends(get_current_user),
                       db: Session = Depends(get_db)):
    _check_chat_access(db, match_id, user.id)
    count = db.scalar(select(func.count(Message.id)).where(
        Message.match_id == match_id, Message.sender_id != user.id,
        Message.read_at.is_(None))) or 0
    return {"match_id": match_id, "unread_count": int(count)}


@ws_router.websocket("/ws/matches/{match_id}")
async def chat_ws(websocket: WebSocket, match_id: str, token: str = Query(...),
                  db: Session = Depends(get_db)):
    """Connect: ws://host/ws/matches/{match_id}?token=<access_token>
    Bhejo: {"body": "hello"}  |  Aayega: message JSON (id, sender_id, body, created_at)"""
    payload = decode_token(token, "access")
    if payload is None:
        await websocket.close(code=4401)
        return

    def _ws_user_ok() -> bool:
        # SEC-06: re-checked on connect AND every frame, so suspension,
        # deletion, logout (token_version bump) or expiry mid-connection
        # ends the socket instead of riding the initial handshake.
        if decode_token(token, "access") is None:
            return False
        db.expire_all()
        # BH-03: logout denylists the access jti without bumping tv — WS
        # must honour the denylist like REST deps do.
        from ..security import hash_value
        if db.scalar(select(RevokedAccessToken.id).where(
                RevokedAccessToken.jti_hash == hash_value(payload["jti"]))):
            return False
        u = db.get(User, payload["sub"])
        return (u is not None and u.deleted_at is None and not u.is_suspended
                and payload.get("tv", 0) == (u.token_version or 0))

    if not _ws_user_ok():
        await websocket.close(code=4403)
        return
    try:
        _check_chat_access(db, match_id, payload["sub"])
    except HTTPException:
        await websocket.close(code=4403)
        return
    await websocket.accept()
    import asyncio
    _connections.setdefault(match_id, set()).add(websocket)
    _loops[id(websocket)] = asyncio.get_running_loop()
    try:
        while True:
            raw = await websocket.receive_text()
            if len(raw) > 8192:
                await websocket.send_text(json.dumps({"error": {
                    "code": "VALIDATION_ERROR",
                    "message": "Frame too large"}}))
                continue
            if not _ws_user_ok():
                await websocket.close(code=4403)
                return
            try:
                _check_chat_access(db, match_id, payload["sub"])
            except HTTPException:
                await websocket.close(code=4403)
                return
            client_msg_id = None
            try:
                parsed = json.loads(raw)
                raw_body = parsed.get("body", "")
                client_msg_id = parsed.get("client_msg_id")
            except (ValueError, AttributeError):
                raw_body = raw
            if not isinstance(raw_body, str):
                await websocket.send_text(json.dumps({"error": {
                    "code": "VALIDATION_ERROR",
                    "message": "body must be a string"}}))
                continue
            body = raw_body.strip()
            if not body:
                continue
            if len(body) > 2000:
                # REST rejects >2000 with 422; WS must not silently
                # truncate and store a different message (Phase 11).
                await websocket.send_text(json.dumps({"error": {
                    "code": "VALIDATION_ERROR",
                    "message": "Message too long (max 2000 characters)"}}))
                continue
            try:
                check_rate_limit("chat_send", payload["sub"])
            except ApiException:
                await websocket.close(code=4429)
                return
            if client_msg_id is not None and (
                    not isinstance(client_msg_id, str) or len(client_msg_id) > 80):
                await websocket.send_text(json.dumps({"error": {
                    "code": "VALIDATION_ERROR",
                    "message": "client_msg_id must be a string of at most 80 characters"}}))
                continue
            if client_msg_id:
                existing = db.scalar(select(Message).where(
                    Message.match_id == match_id, Message.sender_id == payload["sub"],
                    Message.client_msg_id == client_msg_id))
                if existing is not None:
                    continue  # duplicate, dobara broadcast nahi
            message = Message(match_id=match_id, sender_id=payload["sub"], body=body,
                              client_msg_id=client_msg_id or None)
            db.add(message)
            try:
                db.commit()
            except IntegrityError:
                db.rollback()
                continue  # parallel duplicate won; dedupe, never crash socket
            db.refresh(message)
            outgoing = json.dumps({
                "id": message.id, "match_id": match_id, "sender_id": message.sender_id,
                "body": message.body, "client_msg_id": message.client_msg_id,
                "read_at": message.read_at.isoformat() if message.read_at else None,
                "created_at": message.created_at.isoformat(),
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
        _loops.pop(id(websocket), None)
        if not _connections.get(match_id):
            _connections.pop(match_id, None)


@chat_router.get("/unread-count", response_model=UnreadCountOut)
def total_unread_count(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Saare matches mila kar total unread messages."""
    # BH-15: only count chats the user can still open; unread in cancelled/
    # no-show matches was a badge that could never be cleared.
    count = db.scalar(
        select(func.count(Message.id)).join(Match, Message.match_id == Match.id).where(
            (Match.worker_id == user.id) | (Match.employer_id == user.id),
            Match.status.in_(list(CHAT_ALLOWED)),
            Message.sender_id != user.id, Message.read_at.is_(None))) or 0
    return {"unread_count": int(count)}
