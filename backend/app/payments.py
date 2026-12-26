"""Payment provider abstraction (Phase 9 verified/completed).

Selection by env (PAYMENT_PROVIDER):
- "razorpay_sandbox" (default): Razorpay-SHAPED sandbox. No network, no
  real money, order_id "order_sandbox_...", amount in paise, webhook
  HMAC-SHA256 ("X-Razorpay-Signature").
- "razorpay": real Razorpay-shaped HTTP adapter (POST /v1/orders,
  POST /v1/payments/{id}/refund, HTTP Basic auth with env keys
  RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET; webhook secret
  RAZORPAY_WEBHOOK_SECRET). Only selected explicitly; real activation
  (Razorpay account/KYC) is Ajju's step — see
  docs/integrations/PHASE9_INTEGRATIONS.md. Tests inject mocked transport;
  no test ever calls Razorpay.
"""
import hashlib
import hmac
import secrets
from typing import Protocol

import httpx

from .config import get_settings

settings = get_settings()

RAZORPAY_API_BASE = "https://api.razorpay.com/v1"


class PaymentProvider(Protocol):
    name: str
    key_id: str
    sandbox: bool

    def create_order(self, amount_inr: int, receipt: str) -> dict:
        ...

    def verify_webhook_signature(self, raw_body: bytes, signature: str) -> bool:
        ...

    def refund(self, provider_payment_id: str | None, amount_inr: int) -> dict:
        ...


def _verify_hmac(secret: str, raw_body: bytes, signature: str) -> bool:
    if not signature or not secret:
        return False
    expected = hmac.new(secret.encode(), raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature.strip())


class RazorpaySandboxAdapter:
    name = "razorpay_sandbox"
    sandbox = True

    def __init__(self, key_id: str | None = None, webhook_secret: str | None = None):
        self.key_id = key_id or settings.razorpay_key_id
        self._webhook_secret = (webhook_secret
                                if webhook_secret is not None
                                else settings.razorpay_webhook_secret)

    def create_order(self, amount_inr: int, receipt: str) -> dict:
        return {
            "id": f"order_sandbox_{secrets.token_hex(8)}",
            "entity": "order",
            "amount": amount_inr * 100,  # paise, Razorpay style
            "currency": "INR",
            "receipt": receipt,
            "status": "created",
            "sandbox": True,
            "key_id": self.key_id,
        }

    def verify_webhook_signature(self, raw_body: bytes, signature: str) -> bool:
        return _verify_hmac(self._webhook_secret, raw_body, signature)

    def refund(self, provider_payment_id: str | None, amount_inr: int) -> dict:
        return {
            "id": f"rfnd_sandbox_{secrets.token_hex(8)}",
            "entity": "refund",
            "payment_id": provider_payment_id,
            "amount": amount_inr * 100,
            "status": "processed",
            "sandbox": True,
        }


class RazorpayAdapter:
    """Real Razorpay HTTP shape. Never instantiated with real keys in tests;
    `client` is injectable so tests mock the transport."""

    name = "razorpay"
    sandbox = False

    def __init__(self, key_id: str, key_secret: str, webhook_secret: str,
                 client: httpx.Client | None = None, timeout: float = 15.0):
        self.key_id = key_id
        self._key_secret = key_secret
        self._webhook_secret = webhook_secret
        self._client = client
        self.timeout = timeout

    def _post(self, path: str, payload: dict) -> dict:
        url = f"{RAZORPAY_API_BASE}{path}"
        auth = (self.key_id, self._key_secret)
        if self._client is not None:
            resp = self._client.post(url, json=payload, auth=auth)
        else:
            resp = httpx.post(url, json=payload, auth=auth, timeout=self.timeout)
        resp.raise_for_status()
        return resp.json()

    def create_order(self, amount_inr: int, receipt: str) -> dict:
        order = self._post("/orders", {
            "amount": amount_inr * 100,  # paise
            "currency": "INR",
            "receipt": receipt[:40],
            "payment_capture": 1,
        })
        order.setdefault("key_id", self.key_id)
        order.setdefault("sandbox", False)
        return order

    def verify_webhook_signature(self, raw_body: bytes, signature: str) -> bool:
        return _verify_hmac(self._webhook_secret, raw_body, signature)

    def refund(self, provider_payment_id: str | None, amount_inr: int) -> dict:
        if not provider_payment_id:
            raise ValueError("provider_payment_id is required for a real refund")
        return self._post(f"/payments/{provider_payment_id}/refund",
                          {"amount": amount_inr * 100})


def get_payment_provider(settings_override=None) -> PaymentProvider:
    s = settings_override or settings
    provider = (getattr(s, "payment_provider", "razorpay_sandbox")
                or "razorpay_sandbox").lower()
    if provider == "razorpay":
        return RazorpayAdapter(s.razorpay_key_id, s.razorpay_key_secret,
                               s.razorpay_webhook_secret)
    return RazorpaySandboxAdapter(key_id=s.razorpay_key_id,
                                  webhook_secret=s.razorpay_webhook_secret)


def sign_webhook_payload(raw_body: bytes) -> str:
    """Test/dev helper: sandbox secret se signature banao (asli Razorpay aisa bhejta hai)."""
    return hmac.new(
        settings.razorpay_webhook_secret.encode(), raw_body, hashlib.sha256
    ).hexdigest()
