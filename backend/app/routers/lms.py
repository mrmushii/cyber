import json
import uuid
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.auth.rbac import require_completed_student_profile, require_permission
from app.config import get_settings
from app.database import get_db
from app.models.content import Concept, Course, Material, Module, Topic, TopicConcept
from app.models.labs import Room
from app.models.quizzes import Quiz, QuizAttempt, QuizQuestion
from app.models.users import User
from app.services.ppt_converter import convert_ppt_to_pdf

router = APIRouter(prefix="/api", tags=["lms"])

ALLOWED_EXTENSIONS = {".pdf", ".ppt", ".pptx"}


class ConceptCreate(BaseModel):
    slug: str
    title: str
    video_url: str
    summary_md: str
    diagram_mermaid: str | None = None


class QuizSubmitRequest(BaseModel):
    answers: dict[str, str]


@router.get("/courses")
def list_courses(
    user: User = Depends(require_completed_student_profile),
    _=Depends(require_permission("course:read")),
    db: Session = Depends(get_db),
):
    courses = db.query(Course).all()
    result = []
    for c in courses:
        modules_out = []
        for m in c.modules:
            topics_out = [
                {"id": t.id, "title": t.title, "summary": t.summary, "order": t.order}
                for t in m.topics
            ]
            modules_out.append(
                {"id": m.id, "title": m.title, "description": m.description, "order": m.order, "topics": topics_out}
            )
        result.append(
            {
                "id": c.id,
                "code": c.code,
                "title": c.title,
                "description": c.description,
                "modules": modules_out,
            }
        )
    return result


@router.get("/topics/{topic_id}")
def get_topic_detail(
    topic_id: int,
    user: User = Depends(require_completed_student_profile),
    _=Depends(require_permission("course:read")),
    db: Session = Depends(get_db),
):
    topic = db.query(Topic).filter(Topic.id == topic_id).first()
    if not topic:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Topic not found")

    materials = [
        {
            "id": mat.id,
            "title": mat.title,
            "type": mat.type,
            "url": mat.url,
            "content_md": mat.content_md,
            "has_file": bool(mat.file_key),
            "has_converted_pdf": bool(mat.converted_pdf_key),
        }
        for mat in topic.materials
    ]
    concepts = [
        {
            "id": tc.concept.id,
            "slug": tc.concept.slug,
            "title": tc.concept.title,
            "video_url": tc.concept.video_url,
            "summary_md": tc.concept.summary_md,
            "diagram_mermaid": tc.concept.diagram_mermaid,
        }
        for tc in topic.topic_concepts
    ]
    rooms = [
        {"id": r.id, "title": r.title, "difficulty": r.difficulty, "lab_mode": r.lab_mode}
        for r in db.query(Room).filter(Room.topic_id == topic.id).all()
    ]
    quizzes = [
        {"id": q.id, "title": q.title, "time_limit_minutes": q.time_limit_minutes, "max_attempts": q.max_attempts}
        for q in db.query(Quiz).filter(Quiz.topic_id == topic.id).all()
    ]
    return {
        "id": topic.id,
        "title": topic.title,
        "summary": topic.summary,
        "materials": materials,
        "concepts": concepts,
        "rooms": rooms,
        "quizzes": quizzes,
    }


@router.post("/topics/{topic_id}/materials")
async def create_material(
    topic_id: int,
    title: str = Form(...),
    type: str = Form(...),
    url: str | None = Form(default=None),
    content_md: str | None = Form(default=None),
    file: UploadFile | None = File(default=None),
    user: User = Depends(require_permission("material:create")),
    db: Session = Depends(get_db),
):
    topic = db.query(Topic).filter(Topic.id == topic_id).first()
    if not topic:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Topic not found")
    if type not in ("pdf", "ppt", "video", "note"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid material type")

    settings = get_settings()
    file_key = None
    converted_pdf_key = None

    if type in ("pdf", "ppt"):
        if not file or not file.filename:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="File upload required for pdf/ppt")
        ext = Path(file.filename).suffix.lower()
        if ext not in ALLOWED_EXTENSIONS:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only PDF, PPT, and PPTX files are allowed")
        content_bytes = await file.read()
        if len(content_bytes) > settings.max_upload_size_bytes:
            raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="File exceeds 25 MB limit")

        upload_root = Path(settings.upload_dir)
        upload_root.mkdir(parents=True, exist_ok=True)
        unique_name = f"{uuid.uuid4().hex}{ext}"
        dest = upload_root / unique_name
        dest.write_bytes(content_bytes)
        file_key = unique_name

        if ext in (".ppt", ".pptx"):
            pdf_path = convert_ppt_to_pdf(dest, upload_root)
            if pdf_path:
                converted_pdf_key = pdf_path.name

    mat = Material(
        topic_id=topic_id,
        title=title.strip(),
        type=type,
        file_key=file_key,
        converted_pdf_key=converted_pdf_key,
        url=url,
        content_md=content_md,
        uploaded_by=user.id,
    )
    db.add(mat)
    db.commit()
    db.refresh(mat)
    return {
        "id": mat.id,
        "title": mat.title,
        "type": mat.type,
        "has_file": bool(mat.file_key),
        "has_converted_pdf": bool(mat.converted_pdf_key),
    }


@router.get("/materials/{material_id}/file")
def download_material_file(
    material_id: int,
    preview_pdf: bool = False,
    _=Depends(require_permission("course:read")),
    db: Session = Depends(get_db),
):
    mat = db.query(Material).filter(Material.id == material_id).first()
    if not mat:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Material not found")
    key = mat.converted_pdf_key if (preview_pdf and mat.converted_pdf_key) else mat.file_key
    if not key:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No file attached to this material")
    path = Path(get_settings().upload_dir) / key
    if not path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File missing from storage")
    return FileResponse(path)


@router.get("/concepts")
def list_concepts(_=Depends(require_permission("course:read")), db: Session = Depends(get_db)):
    return [
        {
            "id": c.id,
            "slug": c.slug,
            "title": c.title,
            "video_url": c.video_url,
            "summary_md": c.summary_md,
            "diagram_mermaid": c.diagram_mermaid,
        }
        for c in db.query(Concept).all()
    ]


@router.post("/concepts")
def create_concept(
    payload: ConceptCreate,
    _=Depends(require_permission("concept:manage")),
    db: Session = Depends(get_db),
):
    if db.query(Concept).filter(Concept.slug == payload.slug).first():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Concept slug already exists")
    c = Concept(**payload.model_dump())
    db.add(c)
    db.commit()
    db.refresh(c)
    return {"id": c.id, "slug": c.slug, "title": c.title}


@router.get("/quizzes/{quiz_id}")
def get_quiz(
    quiz_id: int,
    user: User = Depends(require_completed_student_profile),
    _=Depends(require_permission("course:read")),
    db: Session = Depends(get_db),
):
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quiz not found")

    now = datetime.now(timezone.utc)
    closes_at = quiz.closes_at
    if closes_at and closes_at.tzinfo is None:
        closes_at = closes_at.replace(tzinfo=timezone.utc)
    show_answers = bool(closes_at and now >= closes_at)

    attempts = (
        db.query(QuizAttempt)
        .filter(QuizAttempt.quiz_id == quiz.id, QuizAttempt.student_id == user.id)
        .all()
    )
    questions_out = []
    for q in quiz.questions:
        item = {
            "id": q.id,
            "type": q.type,
            "body": q.body,
            "options": json.loads(q.options_json) if q.options_json else None,
            "points": q.points,
        }
        if show_answers:
            item["answer_key"] = q.answer_key
            item["explanation"] = q.explanation
        questions_out.append(item)

    return {
        "id": quiz.id,
        "title": quiz.title,
        "time_limit_minutes": quiz.time_limit_minutes,
        "max_attempts": quiz.max_attempts,
        "closes_at": quiz.closes_at.isoformat() if quiz.closes_at else None,
        "answers_released": show_answers,
        "attempts_used": len(attempts),
        "best_score": max((a.score for a in attempts), default=0.0),
        "questions": questions_out,
    }


@router.post("/quizzes/{quiz_id}/attempt")
def submit_quiz_attempt(
    quiz_id: int,
    payload: QuizSubmitRequest,
    user: User = Depends(require_completed_student_profile),
    _=Depends(require_permission("quiz:take")),
    db: Session = Depends(get_db),
):
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quiz not found")

    used = (
        db.query(QuizAttempt)
        .filter(QuizAttempt.quiz_id == quiz.id, QuizAttempt.student_id == user.id)
        .count()
    )
    if used >= quiz.max_attempts:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Maximum quiz attempts reached")

    now = datetime.now(timezone.utc)
    if quiz.opens_at:
        opens_at = quiz.opens_at if quiz.opens_at.tzinfo else quiz.opens_at.replace(tzinfo=timezone.utc)
        if now < opens_at:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Quiz is not open yet")
    if quiz.closes_at:
        closes_at = quiz.closes_at if quiz.closes_at.tzinfo else quiz.closes_at.replace(tzinfo=timezone.utc)
        if now > closes_at:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Quiz is closed")

    score = 0.0
    max_score = 0.0
    for q in quiz.questions:
        max_score += q.points
        ans = payload.answers.get(str(q.id), "").strip()
        if ans.lower() == q.answer_key.strip().lower():
            score += q.points

    attempt = QuizAttempt(
        quiz_id=quiz.id,
        student_id=user.id,
        answers_json=json.dumps(payload.answers),
        score=score,
        max_score=max_score,
        content_version=quiz.version,
        submitted_at=now,
    )
    db.add(attempt)
    db.commit()
    return {"score": score, "max_score": max_score, "attempts_used": used + 1}

