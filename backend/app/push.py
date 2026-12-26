"""Push provider abstraction (Phase 9).

Selection by env (PUSH_PROVIDER):
- "fcm_stub" (default): logs only, no network, no key. Sandbox.
- "fcm": FCM-shaped adapter. Needs FCM_SERVER_KEY (+ FCM_PROJECT_ID for
  records). Uses the legacy HTTP shape POST https://fcm.googleapis.com/fcm/send
  with `Authorization: key=<server key>`; real activation (Firebase project,
  HTTP v1 OAuth service account) is documented in
  docs/integrations/PHASE9_INTEGRATIONS.md. Tests inject a mocked transport.

Dispatch (app.notify) sends per registered device token; failures are
recorded on the device row + notification.push_status, never fatal.
"""
import logging
from typing import Protocol

import httpx

from .config import get_settings

logger = logging.getLogger("shiftmatch.push")

FCM_SEND_URL = "https://fcm.googleapis.com/fcm/send"


class PushProvider(Protocol):
    name: str

    def send_to_token(self, token: str, title: str, body: str, data: dict) -> bool:
        ...

    def send(self, user_id: str, title: str, body: str, data: dict) -> bool:
        ...


class FCMStubAdapter:
    """Sandbox/stub: koi key nahi, koi network call nahi, sirf log."""

    name = "fcm_stub"

    def send_to_token(self, token: str, title: str, body: str, data: dict) -> bool:
        logger.info("PUSH(stub) token=%s... title=%r", token[:8], title)
        return True

    def send(self, user_id: str, title: str, body: str, data: dict) -> bool:
        logger.info("PUSH(stub) user=%s title=%r body=%r data=%s",
                    user_id, title, body, data)
        return True


class FCMAdapter:
    """FCM legacy-HTTP-shaped adapter. `client` injectable for tests."""

    name = "fcm"

    def __init__(self, server_key: str, project_id: str = "",
                 client: httpx.Client | None = None, timeout: float = 10.0):
        self.server_key = server_key
        self.project_id = project_id
        self._client = client
        self.timeout = timeout

    def send_to_token(self, token: str, title: str, body: str, data: dict) -> bool:
        if not self.server_key:
            logger.error("FCM_SERVER_KEY not configured")
            return False
        payload = {
            "to": token,
            "notification": {"title": title, "body": body},
            # FCM data values must be strings.
            "data": {str(k): "" if v is None else str(v) for k, v in (data or {}).items()},
            "priority": "high",
        }
        headers = {"Authorization": f"key={self.server_key}",
                   "Content-Type": "application/json"}
        try:
            if self._client is not None:
                resp = self._client.post(FCM_SEND_URL, json=payload, headers=headers)
            else:
                resp = httpx.post(FCM_SEND_URL, json=payload, headers=headers,
                                  timeout=self.timeout)
            resp.raise_for_status()
            result = resp.json() if resp.content else {}
            # Legacy FCM: HTTP 200 with failure count for bad tokens.
            if isinstance(result, dict) and result.get("failure"):
                logger.warning("FCM reported failure for token %s...: %s",
                               token[:8], result)
                return False
            return True
        except Exception:
            logger.exception("FCM send failed for token %s...", token[:8])
            return False

    def send(self, user_id: str, title: str, body: str, data: dict) -> bool:
        # Token-less legacy path: dispatch goes through send_to_token.
        logger.warning("FCM send(user) without device token for %s skipped", user_id)
        return False


def get_push_provider(settings=None) -> PushProvider:
    s = settings or get_settings()
    provider = (getattr(s, "push_provider", "fcm_stub") or "fcm_stub").lower()
    if provider == "fcm":
        return FCMAdapter(getattr(s, "fcm_server_key", ""),
                          project_id=getattr(s, "fcm_project_id", ""))
    return FCMStubAdapter()
