"""SMS provider abstraction (Phase 9).

Selection by env (SMS_PROVIDER):
- "dev" (default when no key): logs the OTP, sends nothing. Dev only.
- "msg91": MSG91-shaped adapter. Needs MSG91_AUTH_KEY (legacy alias
  MSG91_API_KEY) + MSG91_OTP_TEMPLATE_ID (DLT-approved template; legacy
  alias MSG91_TEMPLATE_ID). Real activation is Ajju's MSG91/DLT onboarding;
  see docs/integrations/PHASE9_INTEGRATIONS.md. No real call is made unless
  those env vars are set AND SMS_PROVIDER=msg91 (or auto with a key).
- "auto" (default): msg91 if an auth key is configured, else dev.

Tests inject an httpx transport; nothing here calls the network in tests.
"""
import logging
from typing import Protocol

import httpx

from .config import get_settings

logger = logging.getLogger("shiftmatch.sms")

MSG91_OTP_URL = "https://control.msg91.com/api/v5/otp"


class SmsProvider(Protocol):
    name: str

    def send_otp(self, phone: str, code: str) -> bool:
        ...


class DevSmsAdapter:
    """Dev adapter: OTP sirf log hota hai, SMS nahi jaata."""

    name = "dev"

    def send_otp(self, phone: str, code: str) -> bool:
        logger.warning("SMS(dev) OTP for phone ending %s is %s (dev only, not sent)", phone[-4:], code)
        return False


class Msg91Adapter:
    """MSG91 OTP API shape: POST /api/v5/otp?template_id=&mobile=&otp=
    with `authkey` header. `client` is injectable for mocked-HTTP tests."""

    name = "msg91"

    def __init__(self, auth_key: str, template_id: str, sender_id: str = "",
                 client: httpx.Client | None = None, timeout: float = 10.0):
        self.auth_key = auth_key
        self.template_id = template_id
        self.sender_id = sender_id
        self._client = client
        self.timeout = timeout

    def send_otp(self, phone: str, code: str) -> bool:
        if not self.auth_key or not self.template_id:
            logger.error("MSG91 not configured (auth key / DLT template id missing)")
            return False
        params = {"template_id": self.template_id,
                  "mobile": phone.lstrip("+"), "otp": code}
        headers = {"authkey": self.auth_key, "Content-Type": "application/json"}
        try:
            if self._client is not None:
                resp = self._client.post(MSG91_OTP_URL, params=params, headers=headers)
            else:
                resp = httpx.post(MSG91_OTP_URL, params=params, headers=headers,
                                  timeout=self.timeout)
            resp.raise_for_status()
            return True
        except Exception:
            logger.exception("MSG91 OTP send failed for phone ending %s", phone[-4:])
            return False


def get_sms_provider(settings=None) -> SmsProvider:
    s = settings or get_settings()
    provider = (getattr(s, "sms_provider", "auto") or "auto").lower()
    auth_key = getattr(s, "msg91_auth_key", "") or getattr(s, "msg91_api_key", "")
    template_id = (getattr(s, "msg91_otp_template_id", "")
                   or getattr(s, "msg91_template_id", ""))
    if provider == "msg91" or (provider == "auto" and auth_key):
        return Msg91Adapter(auth_key, template_id,
                            sender_id=getattr(s, "msg91_sender_id", ""))
    return DevSmsAdapter()


def is_dev_sms(settings=None) -> bool:
    return get_sms_provider(settings).name == "dev"
