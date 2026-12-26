# ShiftMatch — WebSocket Specification

Implemented in `backend/app/routers/chat.py` (`ws_router`), client in
`src/services/websocket.ts` + `src/store/chatStore.ts`.

## Endpoint
`ws://<host>/ws/matches/{match_id}?token=<access_token>`
Production must be `wss://`. Token is the JWT access token (30-min life); refresh
tokens are rejected (`decode_token(token, "access")`).

## Handshake outcomes
- Invalid/expired/wrong-type token → close **4401** (before accept).
- Match missing, user not in pair, or status not in {matched, confirmed, attended}
  → close **4403**.
- Otherwise accepted; socket added to the in-memory per-match connection set.

## Messages
Client → server: text frame, JSON `{"body": "hello"}` preferred; non-JSON text is
treated as the raw body. Empty/whitespace bodies are ignored. Body truncated to
2000 chars. Each accepted message is persisted to `messages` first, then broadcast.

Server → all connected peers (including sender), JSON text:
```json
{"id": "<uuid>", "match_id": "<uuid>", "sender_id": "<uuid>",
 "body": "hello", "created_at": "<ISO-8601>"}
```
No ack/error frames, typing indicators, presence, or read receipts yet
(read receipts In progress, FR-026). REST `GET /matches/{id}/messages` is the history
source of truth; clients should refetch on reconnect.

## Client behaviour
`WS_CONFIG` (`src/constants/config.ts`): base URL derived from API URL (http→ws),
reconnect interval 5000 ms. On 401 from REST the client refreshes once, then logs out
(API_CONTRACT.md); WS reconnect should fetch a fresh access token first.

## Known limitations
- Token in query string can leak into proxy logs — mitigate with log scrubbing;
  consider first-frame auth later.
- In-memory registry: single instance only; no cross-instance fan-out (Redis/Valkey
  pub-sub when scaling). Dead peers are pruned on send failure.
- No rate limit or profanity filter; report/block Planned (FR-032).
- Status changes mid-connection (e.g. match cancelled) do not close existing sockets;
  access is checked only at connect. Fix in security review.
- Message ordering relies on DB created_at; no client sequence numbers.
