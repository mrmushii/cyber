from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "CyberVerse Lite API"
    database_url: str = "sqlite:///./cyberverse_dev.db"
    secret_key: str = "dev-session-secret-key-please-change-in-prod-32b"
    flag_hmac_secret: str = "dev-flag-hmac-secret-please-change-in-prod-32b"
    google_client_id: str = ""
    allow_dev_auth: bool = False
    cookie_secure: bool = False
    cookie_name: str = "cyberverse_session"
    frontend_url: str = "http://localhost:3000"
    upload_dir: str = "./uploads"
    docker_host: str = ""
    max_upload_size_bytes: int = 25 * 1024 * 1024
    lab_duration_minutes: int = 60
    submission_rate_limit_per_min: int = 10
    login_rate_limit_per_min: int = 10


@lru_cache
def get_settings() -> Settings:
    return Settings()

