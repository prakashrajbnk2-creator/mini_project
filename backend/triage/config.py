from functools import lru_cache
from typing import Literal

from pydantic import Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_prefix="", extra="ignore")

    app_env: Literal["development", "test", "production"] = "development"
    secret_key: SecretStr = SecretStr("development-only-change-this-secret")
    database_url: str = "sqlite:///./triage.db"
    redis_url: str | None = None
    api_prefix: str = "/api"
    allowed_origins: list[str] = Field(
        default_factory=lambda: ["http://localhost:5173", "http://127.0.0.1:5173"]
    )
    cookie_secure: bool = False
    cookie_samesite: Literal["lax", "strict", "none"] = "lax"
    session_ttl_minutes: int = Field(default=480, ge=5, le=10080)

    region: str = "IN"
    languages: list[str] = Field(default_factory=lambda: ["en-IN"])
    deployment_mode: Literal["test", "shadow", "assist", "live"] = "test"
    cad_enabled: bool = False
    allow_live_test_calls: bool = False
    store_audio: bool = False
    transcript_retention_days: int = Field(default=30, ge=1, le=3650)

    asr_model: str = "small"
    llm_provider: Literal["local", "remote", "stub"] = "stub"
    llm_model: str = "not-configured"

    @model_validator(mode="after")
    def production_guards(self) -> "Settings":
        if self.app_env == "production":
            if self.secret_key.get_secret_value() == "development-only-change-this-secret":
                raise ValueError("SECRET_KEY must be set outside development")
            if not self.cookie_secure:
                raise ValueError("COOKIE_SECURE must be true in production")
            if not self.redis_url:
                raise ValueError("REDIS_URL must be set for cross-worker presence updates")
            if self.database_url.startswith("sqlite"):
                raise ValueError("DATABASE_URL must use a shared database in production")
        if self.cookie_samesite == "none" and not self.cookie_secure:
            raise ValueError("COOKIE_SECURE must be true when COOKIE_SAMESITE=none")
        if self.deployment_mode == "live" and not self.allow_live_test_calls:
            raise ValueError("live mode requires ALLOW_LIVE_TEST_CALLS=true")
        if self.cad_enabled:
            raise ValueError("CAD integration is not implemented; CAD_ENABLED must remain false")
        return self


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
