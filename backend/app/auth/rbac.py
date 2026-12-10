from collections.abc import Callable
from fastapi import Cookie, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth.security import verify_session_token
from app.config import get_settings
from app.database import get_db
from app.models.users import Permission, Role, RolePermission, User, UserRole

ALL_PERMISSIONS = [
    "course:read",
    "course:manage",
    "material:create",
    "material:delete",
    "concept:manage",
    "quiz:take",
    "quiz:manage",
    "quiz:grade",
    "room:play",
    "room:manage",
    "lab:start",
    "lab:view_all",
    "lab:exam_mode",
    "student:view_progress",
    "export:pseudonymized",
    "user:manage",
    "instructor:approve",
    "audit:view",
]

ROLE_PERMISSIONS_MAP = {
    "superadmin": ALL_PERMISSIONS,
    "instructor": [
        "course:read",
        "course:manage",
        "material:create",
        "material:delete",
        "concept:manage",
        "quiz:manage",
        "quiz:grade",
        "room:manage",
        "room:play",
        "lab:start",
        "lab:view_all",
        "lab:exam_mode",
        "student:view_progress",
        "export:pseudonymized",
    ],
    "student": [
        "course:read",
        "quiz:take",
        "room:play",
        "lab:start",
    ],
}


def get_user_roles(db: Session, user_id: int) -> list[str]:
    rows = (
        db.query(Role.name)
        .join(UserRole, UserRole.role_id == Role.id)
        .filter(UserRole.user_id == user_id)
        .all()
    )
    return [r[0] for r in rows]


def get_user_permissions(db: Session, user_id: int) -> set[str]:
    rows = (
        db.query(Permission.code)
        .join(RolePermission, RolePermission.permission_id == Permission.id)
        .join(UserRole, UserRole.role_id == RolePermission.role_id)
        .filter(UserRole.user_id == user_id)
        .all()
    )
    return {r[0] for r in rows}


def get_current_user(
    db: Session = Depends(get_db),
    cyberverse_session: str | None = Cookie(default=None),
) -> User:
    settings = get_settings()
    token = cyberverse_session
    if not token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")
    user_id = verify_session_token(token)
    if not user_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired session")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    if user.status == "suspended":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account suspended")
    return user


def get_active_user(user: User = Depends(get_current_user)) -> User:
    if user.status != "active":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is pending approval")
    return user


def require_permission(permission_code: str) -> Callable:
    def _checker(
        user: User = Depends(get_active_user),
        db: Session = Depends(get_db),
    ) -> User:
        perms = get_user_permissions(db, user.id)
        if permission_code not in perms:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Missing required permission: {permission_code}",
            )
        return user

    return _checker


def require_completed_student_profile(
    user: User = Depends(get_active_user),
    db: Session = Depends(get_db),
) -> User:
    roles = get_user_roles(db, user.id)
    if "student" in roles and "instructor" not in roles and "superadmin" not in roles:
        if not user.student_profile or not user.student_profile.completed_at:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Complete your student profile before accessing course resources",
            )
    return user

