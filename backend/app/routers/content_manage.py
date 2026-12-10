"""Edit and delete for course content. Creation lives in lms.py; permissions mirror it."""
import json
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.auth.rbac import require_permission
from app.config import get_settings
from app.database import get_db
from app.models.content import Concept, Material, Module, Topic, TopicConcept
from app.models.labs import Room
from app.models.quizzes import Quiz, QuizAttempt, QuizQuestion
from app.models.users import User
from app.routers.lms import QuizCreate, QuizQuestionCreate, clean_video_url
from app.services.audit_service import record_audit

router = APIRouter(prefix="/api", tags=["content-manage"])


def _get(db: Session, model, ident: int, label: str):
    row = db.query(model).filter(model.id == ident).first()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"{label} not found")
    return row


# ---------- quizzes ----------

class QuizQuestionUpdate(QuizQuestionCreate):
    id: int | None = None  # present = edit that question in place, absent = new question


class QuizUpdate(QuizCreate):
    questions: list[QuizQuestionUpdate] = []


def _quiz_full(quiz: Quiz) -> dict:
    return {
        "id": quiz.id,
        "topic_id": quiz.topic_id,
        "title": quiz.title,
        "time_limit_minutes": quiz.time_limit_minutes,
        "max_attempts": quiz.max_attempts,
        "opens_at": quiz.opens_at.isoformat() if quiz.opens_at else None,
        "closes_at": quiz.closes_at.isoformat() if quiz.closes_at else None,
        "questions": [
            {
                "id": q.id,
                "type": q.type,
                "body": q.body,
                "options": json.loads(q.options_json) if q.options_json else None,
                "answer_key": q.answer_key,
                "explanation": q.explanation,
                "points": q.points,
            }
            for q in quiz.questions
        ],
    }


@router.get("/instructor/quizzes/{quiz_id}")
def get_quiz_for_editing(quiz_id: int, _=Depends(require_permission("quiz:manage")), db: Session = Depends(get_db)):
    return _quiz_full(_get(db, Quiz, quiz_id, "Quiz"))


@router.put("/quizzes/{quiz_id}")
def update_quiz(
    quiz_id: int,
    payload: QuizUpdate,
    actor: User = Depends(require_permission("quiz:manage")),
    db: Session = Depends(get_db),
):
    quiz = _get(db, Quiz, quiz_id, "Quiz")
    quiz.title = payload.title.strip()
    quiz.time_limit_minutes = payload.time_limit_minutes
    quiz.max_attempts = payload.max_attempts
    quiz.opens_at = payload.opens_at
    quiz.closes_at = payload.closes_at

    existing = {q.id: q for q in quiz.questions}
    keep: set[int] = set()
    for idx, item in enumerate(payload.questions, start=1):
        row = existing.get(item.id) if item.id is not None else None
        if item.id is not None and row is None:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Question {item.id} is not part of this quiz")
        if row is None:
            row = QuizQuestion(quiz_id=quiz.id)
            db.add(row)
        row.type = item.type
        row.body = item.body.strip()
        row.options_json = json.dumps(item.options) if item.options else None
        row.answer_key = item.answer_key.strip()
        row.explanation = item.explanation
        row.points = item.points
        row.order = idx
        if row.id is not None:
            keep.add(row.id)
    for qid, row in existing.items():
        if qid not in keep:
            db.delete(row)
    quiz.version += 1
    db.commit()
    record_audit(db, actor.id, "quiz:updated", f"quiz:{quiz.id}", quiz.title)
    db.refresh(quiz)
    return _quiz_full(quiz)


def _purge_quiz(db: Session, quiz: Quiz) -> None:
    db.query(QuizAttempt).filter(QuizAttempt.quiz_id == quiz.id).delete()
    db.delete(quiz)


@router.delete("/quizzes/{quiz_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_quiz(quiz_id: int, actor: User = Depends(require_permission("quiz:manage")), db: Session = Depends(get_db)):
    quiz = _get(db, Quiz, quiz_id, "Quiz")
    title = quiz.title
    _purge_quiz(db, quiz)
    db.commit()
    record_audit(db, actor.id, "quiz:deleted", f"quiz:{quiz_id}", title)


# ---------- materials ----------

class MaterialUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    url: str | None = None
    content_md: str | None = None


@router.patch("/materials/{material_id}")
def update_material(
    material_id: int,
    payload: MaterialUpdate,
    actor: User = Depends(require_permission("material:create")),
    db: Session = Depends(get_db),
):
    mat = _get(db, Material, material_id, "Material")
    if payload.title is not None:
        mat.title = payload.title.strip()
    if payload.url is not None:
        if mat.type != "video":
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only video materials have a link")
        mat.url = clean_video_url(payload.url)
    if payload.content_md is not None:
        if mat.type != "note":
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only notes have text content")
        mat.content_md = payload.content_md
    mat.version += 1
    db.commit()
    record_audit(db, actor.id, "material:updated", f"material:{mat.id}", mat.title)
    return {"id": mat.id, "title": mat.title, "type": mat.type, "url": mat.url}


def _remove_files(*keys: str | None) -> None:
    root = Path(get_settings().upload_dir).resolve()
    for key in keys:
        if not key:
            continue
        path = (root / key).resolve()
        if path.parent == root and path.is_file():
            path.unlink()


def _purge_material(db: Session, mat: Material) -> None:
    _remove_files(mat.file_key, mat.converted_pdf_key)
    db.delete(mat)


@router.delete("/materials/{material_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_material(
    material_id: int, actor: User = Depends(require_permission("material:delete")), db: Session = Depends(get_db)
):
    mat = _get(db, Material, material_id, "Material")
    title = mat.title
    _purge_material(db, mat)
    db.commit()
    record_audit(db, actor.id, "material:deleted", f"material:{material_id}", title)


# ---------- concepts (short explainers) ----------

class ConceptUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    video_url: str | None = None
    summary_md: str | None = None


@router.patch("/concepts/{concept_id}")
def update_concept(
    concept_id: int,
    payload: ConceptUpdate,
    actor: User = Depends(require_permission("concept:manage")),
    db: Session = Depends(get_db),
):
    c = _get(db, Concept, concept_id, "Concept")
    if payload.title is not None:
        c.title = payload.title.strip()
    if payload.video_url is not None:
        c.video_url = clean_video_url(payload.video_url)
    if payload.summary_md is not None:
        c.summary_md = payload.summary_md
    db.commit()
    record_audit(db, actor.id, "concept:updated", f"concept:{c.id}", c.title)
    return {"id": c.id, "slug": c.slug, "title": c.title, "video_url": c.video_url}


@router.delete("/concepts/{concept_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_concept(
    concept_id: int, actor: User = Depends(require_permission("concept:manage")), db: Session = Depends(get_db)
):
    c = _get(db, Concept, concept_id, "Concept")
    title = c.title
    db.query(TopicConcept).filter(TopicConcept.concept_id == c.id).delete()
    db.delete(c)
    db.commit()
    record_audit(db, actor.id, "concept:deleted", f"concept:{concept_id}", title)


# ---------- structure: learning paths (modules) and classes (topics) ----------

class StructureUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None  # modules
    summary: str | None = None  # topics
    order: int | None = Field(default=None, ge=1)


def _apply(row, payload: StructureUpdate, fields: tuple[str, ...]) -> None:
    for name in fields:
        value = getattr(payload, name)
        if value is not None:
            setattr(row, name, value.strip() if name == "title" else value)


@router.patch("/modules/{module_id}")
def update_module(
    module_id: int,
    payload: StructureUpdate,
    actor: User = Depends(require_permission("course:manage")),
    db: Session = Depends(get_db),
):
    mod = _get(db, Module, module_id, "Learning path")
    _apply(mod, payload, ("title", "description", "order"))
    db.commit()
    record_audit(db, actor.id, "module:updated", f"module:{mod.id}", mod.title)
    return {"id": mod.id, "title": mod.title}


@router.patch("/topics/{topic_id}")
def update_topic(
    topic_id: int,
    payload: StructureUpdate,
    actor: User = Depends(require_permission("course:manage")),
    db: Session = Depends(get_db),
):
    topic = _get(db, Topic, topic_id, "Class")
    _apply(topic, payload, ("title", "summary", "order"))
    db.commit()
    record_audit(db, actor.id, "topic:updated", f"topic:{topic.id}", topic.title)
    return {"id": topic.id, "title": topic.title}


def _purge_topic(db: Session, topic: Topic) -> None:
    for mat in list(topic.materials):
        _purge_material(db, mat)
    for quiz in db.query(Quiz).filter(Quiz.topic_id == topic.id).all():
        _purge_quiz(db, quiz)
    db.delete(topic)


def _refuse_if_rooms(db: Session, topic_ids: list[int], what: str) -> None:
    if topic_ids and db.query(Room).filter(Room.topic_id.in_(topic_ids)).count():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"This {what} has practice rooms, and rooms can't be deleted yet, so it can't be removed.",
        )


@router.delete("/topics/{topic_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_topic(topic_id: int, actor: User = Depends(require_permission("course:manage")), db: Session = Depends(get_db)):
    topic = _get(db, Topic, topic_id, "Class")
    _refuse_if_rooms(db, [topic.id], "class")
    title = topic.title
    _purge_topic(db, topic)
    db.commit()
    record_audit(db, actor.id, "topic:deleted", f"topic:{topic_id}", title)


@router.delete("/modules/{module_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_module(module_id: int, actor: User = Depends(require_permission("course:manage")), db: Session = Depends(get_db)):
    mod = _get(db, Module, module_id, "Learning path")
    _refuse_if_rooms(db, [t.id for t in mod.topics], "learning path")
    title = mod.title
    for topic in list(mod.topics):
        _purge_topic(db, topic)
    db.delete(mod)
    db.commit()
    record_audit(db, actor.id, "module:deleted", f"module:{module_id}", title)
