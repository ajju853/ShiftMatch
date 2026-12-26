"""App settings. Sab kuch environment variables se aata hai, code me koi secret nahi."""
from functools import lru_cache

from pydantic import field_validator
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
    msg91_api_key: str = ""
    msg91_template_id: str = ""
    # Employer fee per attendance-confirmed filled shift. Approved range: 149-249.
    fee_per_filled_shift_inr: int = 199
    cors_origins: str = "*"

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
