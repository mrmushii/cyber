import hashlib
import hmac

from app.config import get_settings


def generate_student_flag(student_id: int, challenge_id: str) -> str:
    """Generate deterministic per-student flag: CYBERVERSE{<24-hex-hmac>}."""
    settings = get_settings()
    msg = f"{student_id}:{challenge_id}".encode("utf-8")
    digest = hmac.new(settings.flag_hmac_secret.encode("utf-8"), msg, hashlib.sha256).hexdigest()[:24]
    return f"CYBERVERSE{{{digest}}}"


def hash_answer(value: str) -> str:
    return hashlib.sha256(value.strip().encode("utf-8")).hexdigest()


def verify_constant_time_hash(submitted_value: str, expected_hash: str) -> bool:
    submitted_hash = hash_answer(submitted_value)
    return hmac.compare_digest(submitted_hash, expected_hash)


def detect_shared_flag(
    submitted_value: str,
    current_student_id: int,
    challenge_id: str,
    candidate_student_ids: list[int],
) -> int | None:
    """Return the owner student_id if submitted_value matches another student's flag."""
    submitted_hash = hash_answer(submitted_value)
    for other_id in candidate_student_ids:
        if other_id == current_student_id:
            continue
        other_flag = generate_student_flag(other_id, challenge_id)
        if hmac.compare_digest(submitted_hash, hash_answer(other_flag)):
            return other_id
    return None

