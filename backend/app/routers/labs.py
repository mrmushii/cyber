import json
import re
from datetime import datetime, timedelta, timezone

from urllib.parse import parse_qs, urlparse
from fastapi import APIRouter, Cookie, Depends, Header, HTTPException, Response, status
from fastapi.responses import RedirectResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.auth.rbac import (
    get_user_permissions,
    require_completed_student_profile,
    require_permission,
)
from app.auth.security import (
    create_lab_ticket,
    rate_limiter,
    verify_lab_ticket,
    verify_session_token,
)
from app.config import get_settings
from app.database import get_db
from app.models.labs import (
    Hint,
    HintUnlock,
    JuiceSolve,
    LabInstance,
    PatchAttempt,
    Question,
    Room,
    Submission,
    Task,
)
from app.models.users import User
from app.services.audit_service import record_audit
from app.services.docker_orchestrator import orchestrator
from app.services.flag_service import (
    detect_shared_flag,
    generate_student_flag,
    hash_answer,
    verify_constant_time_hash,
)
from app.services.patch_checker import run_sqli_patch_checker

router = APIRouter(prefix="/api", tags=["labs"])


class StartLabRequest(BaseModel):
    attackbox_type: str = "terminal"  # terminal | desktop


class SubmitAnswerRequest(BaseModel):
    answer: str


class PatchSubmitRequest(BaseModel):
    code: str


class JuiceWebhookRequest(BaseModel):
    lab_instance_id: str
    challenge: str


def compute_room_competencies(db: Session, student_id: int, room: Room) -> dict:
    scores = {"recognition": 0.0, "explanation": 0.0, "remediation": 0.0, "verification": 0.0}
    q_ids = [q.id for t in room.tasks for q in t.questions]
    if q_ids:
        subs = (
            db.query(Submission, Question)
            .join(Question, Question.id == Submission.question_id)
            .filter(Submission.student_id == student_id, Submission.question_id.in_(q_ids), Submission.correct.is_(True))
            .all()
        )
        best_per_q: dict[int, tuple[str, float]] = {}
        for sub, q in subs:
            prev = best_per_q.get(q.id, (q.competency, 0.0))[1]
            if sub.points_awarded > prev:
                best_per_q[q.id] = (q.competency, sub.points_awarded)
        for comp, pts in best_per_q.values():
            if comp in scores:
                scores[comp] = min(25.0, scores[comp] + pts)

    # Check patch attempts for remediation & verification
    t_ids = [t.id for t in room.tasks]
    if t_ids:
        patches = (
            db.query(PatchAttempt)
            .filter(PatchAttempt.student_id == student_id, PatchAttempt.task_id.in_(t_ids))
            .all()
        )
        if any(p.exploit_passed and p.function_passed for p in patches):
            scores["remediation"] = 25.0
            scores["verification"] = 25.0

    # Include Juice Shop challenge solves toward recognition
    juice_count = (
        db.query(JuiceSolve)
        .join(LabInstance, LabInstance.id == JuiceSolve.lab_instance_id)
        .filter(LabInstance.student_id == student_id, LabInstance.room_id == room.id)
        .count()
    )
    if juice_count > 0:
        scores["recognition"] = 25.0

    total = round(sum(scores.values()), 2)
    return {**scores, "total": total}


def _get_active_lab(db: Session, student_id: int) -> LabInstance | None:
    now = datetime.now(timezone.utc)
    lab = (
        db.query(LabInstance)
        .filter(LabInstance.student_id == student_id, LabInstance.status == "running")
        .first()
    )
    if lab:
        exp = lab.expires_at if lab.expires_at.tzinfo else lab.expires_at.replace(tzinfo=timezone.utc)
        if exp <= now:
            orchestrator.stop_lab(lab.containers_json, lab.network_name)
            lab.status = "expired"
            db.commit()
            return None
    return lab


@router.get("/rooms")
def list_rooms(
    user: User = Depends(require_completed_student_profile),
    _=Depends(require_permission("room:play")),
    db: Session = Depends(get_db),
):
    rooms = db.query(Room).all()
    out = []
    for r in rooms:
        comp = compute_room_competencies(db, user.id, r)
        out.append(
            {
                "id": r.id,
                "topic_id": r.topic_id,
                "title": r.title,
                "difficulty": r.difficulty,
                "description": r.description,
                "lab_mode": r.lab_mode,
                "exam_mode_enabled": r.exam_mode_enabled,
                "competencies": comp,
            }
        )
    return out


@router.get("/rooms/{room_id}")
def get_room_detail(
    room_id: int,
    user: User = Depends(require_completed_student_profile),
    _=Depends(require_permission("room:play")),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    if not rate_limiter.check_and_record(f"lab_start:{user.id}", settings.submission_rate_limit_per_min):
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="Rate limit: too many lab start requests")

    room = db.query(Room).filter(Room.id == room_id).first()
    if not room:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Room not found")

    active_lab = _get_active_lab(db, user.id)
    machine_ip = active_lab.target_ip if (active_lab and active_lab.room_id == room.id) else "MACHINE_IP"

    unlocked_hint_ids = {
        hu.hint_id for hu in db.query(HintUnlock).filter(HintUnlock.student_id == user.id).all()
    }
    solved_q_ids = {
        s.question_id
        for s in db.query(Submission)
        .filter(Submission.student_id == user.id, Submission.correct.is_(True))
        .all()
    }

    tasks_out = []
    for t in room.tasks:
        questions_out = []
        for q in t.questions:
            hints_out = []
            if not room.exam_mode_enabled:
                for h in q.hints:
                    unlocked = h.id in unlocked_hint_ids
                    hints_out.append(
                        {
                            "id": h.id,
                            "cost_pct": h.cost_pct,
                            "unlocked": unlocked,
                            "body": h.body if unlocked else None,
                        }
                    )
            questions_out.append(
                {
                    "id": q.id,
                    "prompt": q.prompt.replace("MACHINE_IP", machine_ip),
                    "type": q.type,
                    "options": json.loads(q.options_json) if q.options_json else None,
                    "points": q.points,
                    "competency": q.competency,
                    "starter_code": q.starter_code,
                    "solved": q.id in solved_q_ids,
                    "hints": hints_out,
                }
            )
        tasks_out.append(
            {
                "id": t.id,
                "title": t.title,
                "body_md": t.body_md.replace("MACHINE_IP", machine_ip),
                "target_image": t.target_image,
                "questions": questions_out,
            }
        )

    lab_out = None
    if active_lab and active_lab.room_id == room.id:
        ticket = create_lab_ticket(user.id, active_lab.id)
        lab_out = {
            "id": active_lab.id,
            "target_ip": active_lab.target_ip,
            "attackbox_type": active_lab.attackbox_type,
            "attackbox_url": f"{active_lab.attackbox_url}/_cv_auth?lab_ticket={ticket}",
            "expires_at": active_lab.expires_at.isoformat(),
            "status": active_lab.status,
            "exam_mode": active_lab.exam_mode,
        }

    return {
        "id": room.id,
        "topic_id": room.topic_id,
        "title": room.title,
        "difficulty": room.difficulty,
        "description": room.description.replace("MACHINE_IP", machine_ip),
        "lab_mode": room.lab_mode,
        "exam_mode_enabled": room.exam_mode_enabled,
        "competencies": compute_room_competencies(db, user.id, room),
        "active_lab": lab_out,
        "tasks": tasks_out,
    }


@router.post("/rooms/{room_id}/start")
def start_lab(
    room_id: int,
    payload: StartLabRequest,
    user: User = Depends(require_completed_student_profile),
    _=Depends(require_permission("lab:start")),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    if not rate_limiter.check_and_record(f"lab_start:{user.id}", settings.submission_rate_limit_per_min):
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="Rate limit: too many lab start requests")

    room = db.query(Room).filter(Room.id == room_id).first()
    if not room:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Room not found")
    if room.lab_mode == "browser_crypto":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Crypto lab runs in browser; no container needed")
    if payload.attackbox_type not in ("terminal", "desktop"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid attackbox_type")

    existing = _get_active_lab(db, user.id)
    if existing:
        if existing.room_id == room.id:
            return {
                "id": existing.id,
                "target_ip": existing.target_ip,
                "attackbox_type": existing.attackbox_type,
                "attackbox_url": existing.attackbox_url,
                "expires_at": existing.expires_at.isoformat(),
                "status": existing.status,
            }
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You already have an active lab running. Terminate it before starting another.",
        )

    target_image = next((t.target_image for t in room.tasks if t.target_image), "sqli-box")
    challenge_id = next((q.challenge_id for t in room.tasks for q in t.questions if q.challenge_id), "sqli-admin-secret")

    info = orchestrator.start_lab(
        student_id=user.id,
        room_id=room.id,
        target_image_key=target_image,
        attackbox_type=payload.attackbox_type,
        exam_mode=room.exam_mode_enabled,
        challenge_id=challenge_id,
    )
    lab = LabInstance(
        id=info["id"],
        student_id=user.id,
        room_id=room.id,
        containers_json=info["containers_json"],
        network_name=info["network_name"],
        target_ip=info["target_ip"],
        attackbox_type=info["attackbox_type"],
        attackbox_url=info["attackbox_url"],
        flag_seed=info["flag_seed"],
        exam_mode=room.exam_mode_enabled,
        expires_at=info["expires_at"],
        status="running",
    )
    db.add(lab)
    db.commit()
    record_audit(db, user.id, "lab:start", f"room:{room.id}", f"instance={lab.id} type={payload.attackbox_type}")
    ticket = create_lab_ticket(user.id, lab.id)
    return {
        "id": lab.id,
        "target_ip": lab.target_ip,
        "attackbox_type": lab.attackbox_type,
        "attackbox_url": f"{lab.attackbox_url}/_cv_auth?lab_ticket={ticket}",
        "expires_at": lab.expires_at.isoformat(),
        "status": lab.status,
    }


@router.post("/labs/{instance_id}/extend")
def extend_lab(
    instance_id: str,
    user: User = Depends(require_completed_student_profile),
    db: Session = Depends(get_db),
):
    lab = db.query(LabInstance).filter(LabInstance.id == instance_id, LabInstance.student_id == user.id).first()
    if not lab or lab.status != "running":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Active lab not found")
    lab.expires_at = datetime.now(timezone.utc) + timedelta(minutes=get_settings().lab_duration_minutes)
    db.commit()
    return {"id": lab.id, "expires_at": lab.expires_at.isoformat()}


@router.post("/labs/{instance_id}/terminate")
def terminate_lab(
    instance_id: str,
    user: User = Depends(require_completed_student_profile),
    db: Session = Depends(get_db),
):
    lab = db.query(LabInstance).filter(LabInstance.id == instance_id, LabInstance.student_id == user.id).first()
    if not lab:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lab instance not found")
    orchestrator.stop_lab(lab.containers_json, lab.network_name)
    lab.status = "terminated"
    db.commit()
    record_audit(db, user.id, "lab:terminate", f"instance:{lab.id}")
    return {"ok": True, "status": "terminated"}


@router.get("/labs/forward-auth")
def lab_forward_auth(
    response: Response,
    x_forwarded_host: str | None = Header(default=None),
    x_forwarded_uri: str | None = Header(default=None),
    cyberverse_session: str | None = Cookie(default=None),
    cv_lab_auth: str | None = Cookie(default=None),
    db: Session = Depends(get_db),
):
    """Traefik forward-auth endpoint verifying session or lab-scoped ticket and lab-<id> ownership."""
    host = (x_forwarded_host or "").split(":")[0].lower()
    if not re.match(r"^lab-[a-f0-9]{12}\.localhost$", host):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid lab host")
    instance_id = host.removeprefix("lab-").split(".")[0]

    user_id: int | None = None
    ticket_qs = parse_qs(urlparse(x_forwarded_uri or "").query).get("lab_ticket", [None])[0]
    if ticket_qs:
        user_id = verify_lab_ticket(ticket_qs, instance_id)
    elif cv_lab_auth:
        user_id = verify_lab_ticket(cv_lab_auth, instance_id)
    elif cyberverse_session:
        user_id = verify_session_token(cyberverse_session)

    if not user_id:
        path_only = urlparse(x_forwarded_uri or "").path.lower()
        static_exts = (".css", ".js", ".svg", ".png", ".jpg", ".jpeg", ".gif", ".ico", ".woff", ".woff2", ".ttf", ".map", ".json")
        if path_only.endswith(static_exts):
            lab = db.query(LabInstance).filter(LabInstance.id == instance_id, LabInstance.status == "running").first()
            if lab:
                return {"ok": True}
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or missing lab auth")

    user = db.query(User).filter(User.id == user_id, User.status == "active").first()
    if not user:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="User not active")

    lab = db.query(LabInstance).filter(LabInstance.id == instance_id, LabInstance.status == "running").first()
    if not lab:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lab not running")
    exp = lab.expires_at if lab.expires_at.tzinfo else lab.expires_at.replace(tzinfo=timezone.utc)
    if exp <= datetime.now(timezone.utc):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Lab expired")

    perms = get_user_permissions(db, user_id)
    if lab.student_id != user_id and "lab:view_all" not in perms:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized for this lab")

    if ticket_qs:
        response.set_cookie(
            key="cv_lab_auth",
            value=ticket_qs,
            httponly=True,
            secure=get_settings().cookie_secure,
            samesite="lax",
            max_age=7200,
            path="/",
        )
    response.headers["X-Lab-Student-Id"] = str(lab.student_id)
    response.headers["X-Lab-Instance-Id"] = lab.id
    return {"ok": True}


@router.post("/questions/{question_id}/hint")
def unlock_hint(
    question_id: int,
    user: User = Depends(require_completed_student_profile),
    _=Depends(require_permission("room:play")),
    db: Session = Depends(get_db),
):
    question = db.query(Question).filter(Question.id == question_id).first()
    if not question:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Question not found")
    if question.task.room.exam_mode_enabled:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Hints are disabled in exam mode")

    unlocked_ids = {
        hu.hint_id for hu in db.query(HintUnlock).filter(HintUnlock.student_id == user.id).all()
    }
    next_hint = next((h for h in question.hints if h.id not in unlocked_ids), None)
    if not next_hint:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="All hints already unlocked")

    db.add(HintUnlock(student_id=user.id, hint_id=next_hint.id))
    db.commit()
    return {"id": next_hint.id, "cost_pct": next_hint.cost_pct, "body": next_hint.body}


@router.post("/questions/{question_id}/submit")
def submit_question_answer(
    question_id: int,
    payload: SubmitAnswerRequest,
    user: User = Depends(require_completed_student_profile),
    _=Depends(require_permission("room:play")),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    if not rate_limiter.check_and_record(f"sub:{user.id}", settings.submission_rate_limit_per_min):
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="Rate limit: max 10 submissions/min")

    question = db.query(Question).filter(Question.id == question_id).first()
    if not question:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Question not found")
    room = question.task.room
    submitted = payload.answer.strip()
    if not submitted:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Answer cannot be empty")

    correct = False
    shared_from_id: int | None = None

    if question.type == "flag" and question.challenge_id:
        expected_flag = generate_student_flag(user.id, question.challenge_id)
        correct = verify_constant_time_hash(submitted, hash_answer(expected_flag))
        if not correct:
            all_student_ids = [u.id for u in db.query(User.id).all()]
            shared_from_id = detect_shared_flag(submitted, user.id, question.challenge_id, all_student_ids)
            if shared_from_id:
                record_audit(
                    db,
                    user.id,
                    "SHARED_FLAG_DETECTED",
                    f"question:{question.id}",
                    f"submitter={user.id} owner={shared_from_id}",
                )
    elif question.answer_hash:
        correct = verify_constant_time_hash(submitted, question.answer_hash)
    elif question.answer_regex:
        correct = bool(re.match(question.answer_regex, submitted))

    # Hint penalty calculation
    penalty_pct = 0
    if not room.exam_mode_enabled:
        unlocked_costs = [
            h.cost_pct
            for h in question.hints
            if db.query(HintUnlock).filter(HintUnlock.student_id == user.id, HintUnlock.hint_id == h.id).first()
        ]
        penalty_pct = min(50, sum(unlocked_costs))

    points_awarded = round(question.points * (1.0 - penalty_pct / 100.0), 2) if correct else 0.0

    sub = Submission(
        student_id=user.id,
        question_id=question.id,
        value_hash=hash_answer(submitted),
        correct=correct,
        points_awarded=points_awarded,
        shared_flag_from_student_id=shared_from_id,
        content_version=room.version,
        rubric_version=room.rubric_version,
    )
    db.add(sub)
    db.commit()

    feedback = "Correct!" if correct else "Not quite right. Check your payload or use a concept explainer."
    if shared_from_id:
        feedback = "Flag belongs to another student's session. This incident has been logged."
    return {
        "correct": correct,
        "points_awarded": points_awarded,
        "feedback": feedback,
        "competencies": compute_room_competencies(db, user.id, room),
    }


@router.post("/tasks/{task_id}/patch")
def submit_patch(
    task_id: int,
    payload: PatchSubmitRequest,
    user: User = Depends(require_completed_student_profile),
    _=Depends(require_permission("room:play")),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    if not rate_limiter.check_and_record(f"patch:{user.id}", settings.submission_rate_limit_per_min):
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="Rate limit: max 10 patch checks/min")

    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    room = task.room
    result = run_sqli_patch_checker(payload.code)

    attempt = PatchAttempt(
        student_id=user.id,
        task_id=task.id,
        code=payload.code,
        exploit_passed=result.exploit_passed,
        function_passed=result.function_passed,
        output_log=result.output_log,
        content_version=room.version,
        rubric_version=room.rubric_version,
    )
    db.add(attempt)
    db.commit()
    return {
        "exploit_passed": result.exploit_passed,
        "function_passed": result.function_passed,
        "output_log": result.output_log,
        "competencies": compute_room_competencies(db, user.id, room),
    }


@router.post("/labs/juice-webhook")
def juice_shop_webhook(
    payload: JuiceWebhookRequest,
    x_juice_secret: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    lab = db.query(LabInstance).filter(LabInstance.id == payload.lab_instance_id).first()
    if not lab:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lab instance not found")
    expected_secret = hash_answer(f"{lab.id}:{lab.flag_seed}")
    if not x_juice_secret or not verify_constant_time_hash(x_juice_secret, hash_answer(expected_secret)):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid webhook signature")
    solve = JuiceSolve(lab_instance_id=lab.id, challenge=payload.challenge)
    db.add(solve)
    db.commit()
    return {"ok": True}

