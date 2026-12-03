from sqlalchemy.orm import Session
from app.models.users import AuditLog


def record_audit(db: Session, actor_id: int | None, action: str, target: str, details: str | None = None) -> None:
    entry = AuditLog(actor_id=actor_id, action=action, target=target, details=details)
    db.add(entry)
    db.commit()

