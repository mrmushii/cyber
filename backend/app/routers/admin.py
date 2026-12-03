import csv
import hashlib
import io

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.auth.rbac import get_user_roles, require_permission
from app.database import get_db
from app.models.labs import LabInstance, Room, Submission
from app.models.users import AuditLog, User
from app.routers.labs import compute_room_competencies
from app.services.audit_service import record_audit

router = APIRouter(prefix="/api", tags=["admin-instructor"])


class ExamModeRequest(BaseModel):
    enabled: bool


@router.get("/instructor/grid")
def instructor_progress_grid(
    _=Depends(require_permission("student:view_progress")),
    db: Session = Depends(get_db),
):
    rooms = db.query(Room).all()
    students = []
    for u in db.query(User).all():
        if "student" in get_user_roles(db, u.id):
            students.append(u)

    grid = []
    for s in students:
        room_scores = []
        for r in rooms:
            comp = compute_room_competencies(db, s.id, r)
            room_scores.append({"room_id": r.id, "room_title": r.title, **comp})
        grid.append(
            {
                "user_id": s.id,
                "email": s.email,
                "name": s.student_profile.name if s.student_profile else s.email,
                "student_id": s.student_profile.student_id if s.student_profile else "N/A",
                "rooms": room_scores,
            }
        )

    shared_alerts = [
        {
            "id": a.id,
            "actor_id": a.actor_id,
            "details": a.details,
            "created_at": a.created_at.isoformat(),
        }
        for a in db.query(AuditLog).filter(AuditLog.action == "SHARED_FLAG_DETECTED").order_by(AuditLog.id.desc()).limit(50).all()
    ]
    return {"students": grid, "shared_flag_alerts": shared_alerts}


@router.post("/instructor/rooms/{room_id}/exam-mode")
def toggle_exam_mode(
    room_id: int,
    payload: ExamModeRequest,
    actor: User = Depends(require_permission("lab:exam_mode")),
    db: Session = Depends(get_db),
):
    room = db.query(Room).filter(Room.id == room_id).first()
    if not room:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Room not found")
    room.exam_mode_enabled = payload.enabled
    db.commit()
    record_audit(db, actor.id, "room:exam_mode", f"room:{room.id}", f"enabled={payload.enabled}")
    return {"room_id": room.id, "exam_mode_enabled": room.exam_mode_enabled}


@router.get("/instructor/export")
def export_pseudonymized_assessments(
    _=Depends(require_permission("export:pseudonymized")),
    db: Session = Depends(get_db),
):
    """Pseudonymized assessment export (Section 12): replaces real email/student_id with deterministic hash."""
    rooms = db.query(Room).all()
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["pseudo_id", "room_id", "room_title", "recognition", "explanation", "remediation", "verification", "total", "content_version", "rubric_version"])

    for u in db.query(User).all():
        if "student" not in get_user_roles(db, u.id):
            continue
        pseudo_id = "STU-" + hashlib.sha256(f"pseudo:{u.id}:{u.email}".encode()).hexdigest()[:10].upper()
        for r in rooms:
            comp = compute_room_competencies(db, u.id, r)
            writer.writerow([
                pseudo_id,
                r.id,
                r.title,
                comp["recognition"],
                comp["explanation"],
                comp["remediation"],
                comp["verification"],
                comp["total"],
                r.version,
                r.rubric_version,
            ])

    return Response(
        content=buf.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=cyberverse_pseudonymized_export.csv"},
    )


@router.get("/admin/users")
def list_users(
    _=Depends(require_permission("user:manage")),
    db: Session = Depends(get_db),
):
    users = db.query(User).order_by(User.id.asc()).all()
    return [
        {
            "id": u.id,
            "email": u.email,
            "auth_provider": u.auth_provider,
            "status": u.status,
            "roles": get_user_roles(db, u.id),
            "created_at": u.created_at.isoformat(),
        }
        for u in users
    ]


@router.post("/admin/instructors/{user_id}/approve")
def approve_instructor(
    user_id: int,
    actor: User = Depends(require_permission("instructor:approve")),
    db: Session = Depends(get_db),
):
    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    target.status = "active"
    target.email_verified = True
    db.commit()
    record_audit(db, actor.id, "instructor:approved", target.email)
    return {"id": target.id, "email": target.email, "status": target.status}


@router.post("/admin/users/{user_id}/suspend")
def suspend_user(
    user_id: int,
    actor: User = Depends(require_permission("user:manage")),
    db: Session = Depends(get_db),
):
    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    target.status = "suspended"
    db.commit()
    record_audit(db, actor.id, "user:suspended", target.email)
    return {"id": target.id, "email": target.email, "status": target.status}


@router.get("/admin/labs")
def list_active_labs(
    _=Depends(require_permission("lab:view_all")),
    db: Session = Depends(get_db),
):
    labs = db.query(LabInstance).order_by(LabInstance.created_at.desc()).limit(100).all()
    return [
        {
            "id": l.id,
            "student_id": l.student_id,
            "room_id": l.room_id,
            "target_ip": l.target_ip,
            "attackbox_type": l.attackbox_type,
            "status": l.status,
            "expires_at": l.expires_at.isoformat(),
        }
        for l in labs
    ]


@router.get("/admin/audit-log")
def get_audit_log(
    _=Depends(require_permission("audit:view")),
    db: Session = Depends(get_db),
):
    logs = db.query(AuditLog).order_by(AuditLog.id.desc()).limit(200).all()
    return [
        {
            "id": l.id,
            "actor_id": l.actor_id,
            "action": l.action,
            "target": l.target,
            "details": l.details,
            "created_at": l.created_at.isoformat(),
        }
        for l in logs
    ]

