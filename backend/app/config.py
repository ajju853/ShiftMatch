"""App settings. Sab kuch environment variables se aata hai, code me koi secret nahi."""
from functools import lru_cache

from pydantic import AliasChoices, Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    env: str = "dev"  # dev | prod
    database_url: str = "sqlite:///./shiftmatch.db"
    jwt_secret: str = "dev-only-change-me"
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = 30
    refresh_token_days: int = 30
    otp_ttl_minutes: int = 5
    otp_max_attempts: int = 5
    otp_max_requests_per_10min: int = 3
    # MSG91 (SMS). Key nahi hai to dev mode: OTP log hota hai, SMS nahi jaata.
    # Phase 9 SMS: SMS_PROVIDER=auto|dev|msg91. MSG91_AUTH_KEY is the
    # canonical name; MSG91_API_KEY kept as legacy alias. Template id is
    # the DLT-approved OTP template (MSG91_OTP_TEMPLATE_ID).
    sms_provider: str = "auto"
    msg91_auth_key: str = Field(
        default="", validation_alias=AliasChoices("MSG91_AUTH_KEY", "MSG91_API_KEY"))
    msg91_api_key: str = ""  # legacy mirror, prefer msg91_auth_key
    msg91_otp_template_id: str = Field(
        default="", validation_alias=AliasChoices(
            "MSG91_OTP_TEMPLATE_ID", "MSG91_TEMPLATE_ID"))
    msg91_template_id: str = ""  # legacy mirror
    msg91_sender_id: str = ""
    # Employer fee per attendance-confirmed filled shift. Approved range: 149-249.
    fee_per_filled_shift_inr: int = 199
    cors_origins: str = "*"
    # Admin seed (app.seed). Khali = seed script ek fictional default admin banata hai (sirf dev).
    admin_phone: str = ""
    # Pending match kitne ghante baad expire ho (ya shift start ho jaye, jo pehle).
    match_expiry_hours: int = 48
    # Attendance contest window (GAP-006): worker attendance/no-show ko itne
    # ghante ke andar dispute kar sakta hai; dispute par fee hold ho jaati hai.
    attendance_contest_hours: int = 48
    # Late cancellation (GAP-005): matched/confirmed booking shift start se
    # itne ghante ke andar cancel ho to late flag + reliability count badhta hai.
    late_cancel_hours: int = 12
    # Payments: sirf sandbox adapter hai, asli paisa kabhi nahi chalta.
    # Razorpay-shaped order/webhook, secret sirf webhook HMAC verify ke liye.
    payment_provider: str = "razorpay_sandbox"
    razorpay_key_id: str = "rzp_test_sandbox"
    razorpay_key_secret: str = "sandbox-secret-change-me"
    razorpay_webhook_secret: str = "sandbox-webhook-secret-change-me"
    # Push: FCM stub adapter (sirf log, koi key nahi, asli push nahi jaata).
    push_provider: str = "fcm_stub"  # fcm_stub | fcm (Phase 9)
    fcm_server_key: str = ""
    fcm_project_id: str = ""
    # Photo upload: dev me local disk. Prod me S3 adapter isi interface par lagega.
    upload_dir: str = "uploads"
    max_photo_bytes: int = 2 * 1024 * 1024
    # Phase 9 object storage: STORAGE_PROVIDER=local|s3 (S3-shaped adapter).
    storage_provider: str = "local"
    s3_bucket: str = ""
    s3_region: str = "ap-south-1"
    s3_endpoint: str = ""  # S3-compatible endpoint, optional
    s3_access_key_id: str = ""
    s3_secret_access_key: str = ""
    s3_public_base_url: str = ""

    @field_validator("fee_per_filled_shift_inr")
    @classmethod
    def fee_in_approved_range(cls, v: int) -> int:
        if not 149 <= v <= 249:
            raise ValueError("FEE_PER_FILLED_SHIFT_INR must be between 149 and 249")
        return v

    @property
    def is_dev(self) -> bool:
        return self.env == "dev"


@lru_cache
def get_settings() -> Settings:
    return Settings()
