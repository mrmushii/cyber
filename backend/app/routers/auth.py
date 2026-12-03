import json
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel, EmailStr
from sqlalchemy.orm import Session

from app.auth.rbac import (
    get_current_user,
    get_user_permissions,
    get_user_roles,
)
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from app.auth.security import (
    create_session_token,
    hash_password,
    rate_limiter,
    validate_iiuc_student_claims,
    verify_google_token,
    verify_password,
)
from app.config import get_settings
from app.database import get_db
from app.models.users import PrePostForm, Role, StudentProfile, User, UserRole
from app.services.audit_service import record_audit

router = APIRouter(prefix="/api/auth", tags=["auth"])


class GoogleStudentLoginRequest(BaseModel):
    id_token: str
    dev_email: str | None = None
    dev_hd: str | None = None
    dev_name: str | None = None


class InstructorSignupRequest(BaseModel):
    email: EmailStr
    password: str


class PasswordLoginRequest(BaseModel):
    email: EmailStr
    password: str


class PasswordResetRequest(BaseModel):
    email: EmailStr


class PasswordResetConfirmRequest(BaseModel):
    token: str
    new_password: str


class StudentProfileRequest(BaseModel):
    name: str
    department: str
    semester: str


class PrePostFormRequest(BaseModel):
    phase: str  # pre | post
    responses: dict


def _set_session_cookie(response: Response, user_id: int) -> None:
    settings = get_settings()
    token = create_session_token(user_id)
    response.set_cookie(
        key=settings.cookie_name,
        value=token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        max_age=86400 * 7,
        path="/",
    )


def _serialize_user(db: Session, user: User) -> dict:
    roles = get_user_roles(db, user.id)
    perms = sorted(get_user_permissions(db, user.id))
    profile = None
    if user.student_profile:
        profile = {
            "name": user.student_profile.name,
            "student_id": user.student_profile.student_id,
            "department": user.student_profile.department,
            "semester": user.student_profile.semester,
            "completed": user.student_profile.completed_at is not None,
        }
    return {
        "id": user.id,
        "email": user.email,
        "status": user.status,
        "roles": roles,
        "permissions": perms,
        "student_profile": profile,
    }


@router.post("/student/google")
def student_google_login(
    payload: GoogleStudentLoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    settings = get_settings()
    client_ip = request.client.host if request.client else "unknown"
    if not rate_limiter.check_and_record(f"login:{client_ip}", settings.login_rate_limit_per_min):
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="Too many login attempts")

    if payload.id_token == "dev" and settings.allow_dev_auth and payload.dev_email:
        email = payload.dev_email
        hd = payload.dev_hd
        google_name = payload.dev_name or payload.dev_email.split("@")[0].upper()
    else:
        try:
            claims = verify_google_token(payload.id_token)
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(exc)) from exc
        email = claims.get("email", "")
        hd = claims.get("hd")
        google_name = claims.get("name") or email.split("@")[0].upper()

    try:
        student_id = validate_iiuc_student_claims(email, hd)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc

    normalized_email = email.strip().lower()
    user = db.query(User).filter(User.email == normalized_email).first()
    if not user:
        user = User(
            email=normalized_email,
            auth_provider="google",
            status="active",
            email_verified=True,
        )
        db.add(user)
        db.flush()
        student_role = db.query(Role).filter(Role.name == "student").first()
        if student_role:
            db.add(UserRole(user_id=user.id, role_id=student_role.id))
        db.add(
            StudentProfile(
                user_id=user.id,
                name=google_name,
                student_id=student_id,
                department="",
                semester="",
                completed_at=None,
            )
        )
        db.commit()
        db.refresh(user)
        record_audit(db, user.id, "student:registered", normalized_email)

    if user.status == "suspended":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account suspended")

    _set_session_cookie(response, user.id)
    return _serialize_user(db, user)


@router.post("/instructor/signup")
def instructor_signup(payload: InstructorSignupRequest, db: Session = Depends(get_db)):
    normalized = payload.email.strip().lower()
    if db.query(User).filter(User.email == normalized).first():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unable to register with this email")
    if len(payload.password) < 8:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Password must be at least 8 characters")

    user = User(
        email=normalized,
        auth_provider="password",
        password_hash=hash_password(payload.password),
        status="pending",
        email_verified=False,
    )
    db.add(user)
    db.flush()
    inst_role = db.query(Role).filter(Role.name == "instructor").first()
    if inst_role:
        db.add(UserRole(user_id=user.id, role_id=inst_role.id))
    db.commit()
    db.refresh(user)
    record_audit(db, user.id, "instructor:signup_pending", normalized)
    return {"id": user.id, "email": user.email, "status": user.status}


@router.post("/instructor/google")
def instructor_google_login(
    payload: GoogleStudentLoginRequest,
    response: Response,
    db: Session = Depends(get_db),
):
    settings = get_settings()
    if payload.id_token == "dev" and settings.allow_dev_auth and payload.dev_email:
        email = payload.dev_email
    else:
        try:
            claims = verify_google_token(payload.id_token)
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(exc)) from exc
        email = claims.get("email", "")

    normalized = email.strip().lower()
    user = db.query(User).filter(User.email == normalized).first()
    if not user:
        user = User(email=normalized, auth_provider="google", status="pending", email_verified=True)
        db.add(user)
        db.flush()
        inst_role = db.query(Role).filter(Role.name == "instructor").first()
        if inst_role:
            db.add(UserRole(user_id=user.id, role_id=inst_role.id))
        db.commit()
        db.refresh(user)
        record_audit(db, user.id, "instructor:signup_pending", normalized)

    if user.status == "suspended":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account suspended")

    _set_session_cookie(response, user.id)
    return _serialize_user(db, user)


@router.post("/instructor/password-reset-request")
def request_password_reset(payload: PasswordResetRequest, db: Session = Depends(get_db)):
    settings = get_settings()
    normalized = payload.email.strip().lower()
    user = db.query(User).filter(User.email == normalized, User.auth_provider == "password").first()
    token = None
    if user:
        s = URLSafeTimedSerializer(settings.secret_key, salt="cyberverse-pw-reset")
        token = s.dumps({"uid": user.id})
        record_audit(db, user.id, "auth:password_reset_requested", normalized)
    return {"ok": True, "dev_reset_token": token if settings.allow_dev_auth else None}


@router.post("/instructor/password-reset-confirm")
def confirm_password_reset(payload: PasswordResetConfirmRequest, db: Session = Depends(get_db)):
    if len(payload.new_password) < 8:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Password must be at least 8 characters")
    settings = get_settings()
    s = URLSafeTimedSerializer(settings.secret_key, salt="cyberverse-pw-reset")
    try:
        data = s.loads(payload.token, max_age=1800)
        uid = int(data["uid"])
    except (BadSignature, SignatureExpired, KeyError, ValueError, TypeError) as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired reset token") from exc

    user = db.query(User).filter(User.id == uid).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    user.password_hash = hash_password(payload.new_password)
    db.commit()
    record_audit(db, user.id, "auth:password_reset_completed", user.email)
    return {"ok": True}


@router.post("/login")
def password_login(
    payload: PasswordLoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    settings = get_settings()
    client_ip = request.client.host if request.client else "unknown"
    if not rate_limiter.check_and_record(f"login:{client_ip}", settings.login_rate_limit_per_min):
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="Too many login attempts")

    normalized = payload.email.strip().lower()
    user = db.query(User).filter(User.email == normalized).first()
    # Non-leaking error message (Section 12)
    if not user or not user.password_hash or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    if user.status == "suspended":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account suspended")

    _set_session_cookie(response, user.id)
    return _serialize_user(db, user)


@router.post("/logout")
def logout(response: Response):
    settings = get_settings()
    response.delete_cookie(settings.cookie_name, path="/")
    return {"ok": True}


@router.get("/me")
def me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _serialize_user(db, user)


@router.post("/student/profile")
def complete_student_profile(
    payload: StudentProfileRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not user.student_profile:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Student profile record not found")
    if not payload.name.strip() or not payload.department.strip() or not payload.semester.strip():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="All profile fields are required")

    user.student_profile.name = payload.name.strip()
    user.student_profile.department = payload.department.strip()
    user.student_profile.semester = payload.semester.strip()
    now = datetime.now(timezone.utc)
    if not user.student_profile.completed_at:
        user.student_profile.completed_at = now
    user.student_profile.term_confirmed_at = now
    db.commit()
    db.refresh(user)
    return _serialize_user(db, user)


@router.post("/pre-post-form")
def submit_pre_post_form(
    payload: PrePostFormRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.phase not in ("pre", "post"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Phase must be 'pre' or 'post'")
    form = PrePostForm(
        student_id=user.id,
        phase=payload.phase,
        responses_json=json.dumps(payload.responses),
    )
    db.add(form)
    db.commit()
    return {"ok": True, "phase": payload.phase}

