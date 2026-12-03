from datetime import datetime, timezone
from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Room(Base):
    __tablename__ = "rooms"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    topic_id: Mapped[int] = mapped_column(ForeignKey("topics.id", ondelete="CASCADE"), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    difficulty: Mapped[str] = mapped_column(String(32), default="beginner", nullable=False)
    description: Mapped[str] = mapped_column(Text, default="", nullable=False)
    lab_mode: Mapped[str] = mapped_column(String(32), default="container", nullable=False)  # container | browser_crypto
    exam_mode_enabled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    rubric_version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)

    tasks: Mapped[list["Task"]] = relationship(
        back_populates="room", order_by="Task.order", cascade="all, delete-orphan"
    )


class Task(Base):
    __tablename__ = "tasks"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    room_id: Mapped[int] = mapped_column(ForeignKey("rooms.id", ondelete="CASCADE"), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    body_md: Mapped[str] = mapped_column(Text, nullable=False)
    target_image: Mapped[str | None] = mapped_column(String(200), nullable=True)  # e.g., sqli-box | xss-box | juice-shop
    order: Mapped[int] = mapped_column(Integer, default=1, nullable=False)

    room: Mapped["Room"] = relationship(back_populates="tasks")
    questions: Mapped[list["Question"]] = relationship(
        back_populates="task", order_by="Question.order", cascade="all, delete-orphan"
    )


class Question(Base):
    __tablename__ = "questions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    task_id: Mapped[int] = mapped_column(ForeignKey("tasks.id", ondelete="CASCADE"), nullable=False)
    prompt: Mapped[str] = mapped_column(Text, nullable=False)
    type: Mapped[str] = mapped_column(String(32), nullable=False)  # flag | short_answer | mcq | patch
    answer_hash: Mapped[str | None] = mapped_column(String(128), nullable=True)
    answer_regex: Mapped[str | None] = mapped_column(String(500), nullable=True)
    options_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    points: Mapped[float] = mapped_column(Float, default=25.0, nullable=False)
    competency: Mapped[str] = mapped_column(
        String(32), nullable=False
    )  # recognition | explanation | remediation | verification
    challenge_id: Mapped[str | None] = mapped_column(String(100), nullable=True)  # for per-student HMAC flag
    starter_code: Mapped[str | None] = mapped_column(Text, nullable=True)
    order: Mapped[int] = mapped_column(Integer, default=1, nullable=False)

    task: Mapped["Task"] = relationship(back_populates="questions")
    hints: Mapped[list["Hint"]] = relationship(
        back_populates="question", order_by="Hint.order", cascade="all, delete-orphan"
    )


class Hint(Base):
    __tablename__ = "hints"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    question_id: Mapped[int] = mapped_column(ForeignKey("questions.id", ondelete="CASCADE"), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    cost_pct: Mapped[int] = mapped_column(Integer, default=10, nullable=False)
    order: Mapped[int] = mapped_column(Integer, default=1, nullable=False)

    question: Mapped["Question"] = relationship(back_populates="hints")


class HintUnlock(Base):
    __tablename__ = "hint_unlocks"
    __table_args__ = (UniqueConstraint("student_id", "hint_id", name="uq_hint_unlock"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    hint_id: Mapped[int] = mapped_column(ForeignKey("hints.id", ondelete="CASCADE"), nullable=False)
    unlocked_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class LabInstance(Base):
    __tablename__ = "lab_instances"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    room_id: Mapped[int] = mapped_column(ForeignKey("rooms.id", ondelete="CASCADE"), nullable=False)
    containers_json: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    network_name: Mapped[str] = mapped_column(String(128), nullable=False)
    target_ip: Mapped[str] = mapped_column(String(64), nullable=False)
    attackbox_type: Mapped[str] = mapped_column(String(32), default="terminal", nullable=False)
    attackbox_url: Mapped[str] = mapped_column(String(500), nullable=False)
    flag_seed: Mapped[str] = mapped_column(String(128), nullable=False)
    exam_mode: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="running", nullable=False)  # starting | running | terminated | expired
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class Submission(Base):
    __tablename__ = "submissions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    question_id: Mapped[int] = mapped_column(ForeignKey("questions.id", ondelete="CASCADE"), nullable=False, index=True)
    value_hash: Mapped[str] = mapped_column(String(128), nullable=False)
    correct: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    points_awarded: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    shared_flag_from_student_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    content_version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    rubric_version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class PatchAttempt(Base):
    __tablename__ = "patch_attempts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    task_id: Mapped[int] = mapped_column(ForeignKey("tasks.id", ondelete="CASCADE"), nullable=False)
    code: Mapped[str] = mapped_column(Text, nullable=False)
    exploit_passed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    function_passed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    output_log: Mapped[str] = mapped_column(Text, default="", nullable=False)
    content_version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    rubric_version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class JuiceSolve(Base):
    __tablename__ = "juice_solves"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    lab_instance_id: Mapped[str] = mapped_column(ForeignKey("lab_instances.id", ondelete="CASCADE"), nullable=False)
    challenge: Mapped[str] = mapped_column(String(200), nullable=False)
    solved_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

