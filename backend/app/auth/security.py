import re
import time
from collections import defaultdict
from threading import Lock

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer

from app.config import get_settings

IIUC_STUDENT_EMAIL_RE = re.compile(r"^[a-z]\d{6}@iiuc\.ac\.bd$")
_ph = PasswordHasher()


def hash_password(password: str) -> str:
    return _ph.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return _ph.verify(password_hash, password)
    except VerifyMismatchError:
        return False


def create_session_token(user_id: int) -> str:
    settings = get_settings()
    s = URLSafeTimedSerializer(settings.secret_key, salt="cyberverse-session")
    return s.dumps({"uid": user_id})


def verify_session_token(token: str, max_age_seconds: int = 86400 * 7) -> int | None:
    settings = get_settings()
    s = URLSafeTimedSerializer(settings.secret_key, salt="cyberverse-session")
    try:
        data = s.loads(token, max_age=max_age_seconds)
        return int(data["uid"])
    except (BadSignature, SignatureExpired, KeyError, ValueError, TypeError):
        return None


def set_lab_cookie(response, ticket: str) -> None:
    """Set the per-lab auth cookie. The lab terminal is embedded in an iframe on another host
    (lab-<id>.localhost inside the app page), so the browser only sends this cookie if it is
    SameSite=None, which browsers accept only with Secure. localhost counts as a secure origin."""
    response.set_cookie(
        key="cv_lab_auth",
        value=ticket,
        httponly=True,
        secure=True,
        samesite="none",
        max_age=7200,
        path="/",
    )


def create_lab_ticket(user_id: int, instance_id: str) -> str:
    settings = get_settings()
    s = URLSafeTimedSerializer(settings.secret_key, salt="cyberverse-lab-ticket")
    return s.dumps({"uid": user_id, "lid": instance_id})


def verify_lab_ticket(token: str, instance_id: str, max_age_seconds: int = 7200) -> int | None:
    settings = get_settings()
    s = URLSafeTimedSerializer(settings.secret_key, salt="cyberverse-lab-ticket")
    try:
        data = s.loads(token, max_age=max_age_seconds)
        if data.get("lid") != instance_id:
            return None
        return int(data["uid"])
    except (BadSignature, SignatureExpired, KeyError, ValueError, TypeError):
        return None


def verify_google_token(id_token_str: str) -> dict:
    """Verify Google ID token and return claims dict. Raises ValueError on invalid token."""
    settings = get_settings()
    if not settings.google_client_id:
        raise ValueError("Google OAuth is not configured on the server")
    claims = google_id_token.verify_oauth2_token(
        id_token_str,
        google_requests.Request(),
        settings.google_client_id,
    )
    if not claims.get("email_verified"):
        raise ValueError("Google account email is not verified")
    return claims


def validate_iiuc_student_claims(email: str, hd: str | None) -> str:
    """Validate that both hd claim and email match IIUC student pattern. Returns normalized student_id."""
    normalized = email.strip().lower()
    if not hd or hd.strip().lower() != "iiuc.ac.bd":
        raise ValueError("Student login requires an @iiuc.ac.bd Google Workspace account")
    if not IIUC_STUDENT_EMAIL_RE.match(normalized):
        raise ValueError("Student email must match IIUC student ID format (e.g. c233125@iiuc.ac.bd)")
    return normalized.split("@")[0].upper()


class SlidingWindowRateLimiter:
    """Simple thread-safe sliding-window rate limiter for login and flag submissions."""

    def __init__(self) -> None:
        self._hits: dict[str, list[float]] = defaultdict(list)
        self._lock = Lock()

    def check_and_record(self, key: str, max_requests: int, window_seconds: int = 60) -> bool:
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            recent = [t for t in self._hits[key] if t > cutoff]
            if len(recent) >= max_requests:
                self._hits[key] = recent
                return False
            recent.append(now)
            self._hits[key] = recent
            return True

    def clear(self) -> None:
        with self._lock:
            self._hits.clear()


rate_limiter = SlidingWindowRateLimiter()

