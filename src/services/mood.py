from datetime import date, datetime, timezone
from uuid import UUID
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session

from src.db.models import MoodRecord
from src.schemas.mood import MoodCreateRequest

_PROJECT_TIMEZONE = ZoneInfo("America/Bogota")


def current_record_date() -> date:
    return datetime.now(_PROJECT_TIMEZONE).date()


def create_mood_record(db: Session, user_id: UUID, request: MoodCreateRequest) -> MoodRecord:
    record = MoodRecord(
        user_id=user_id,
        recorded_on=current_record_date(),
        score=request.score,
        note=request.note,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


def get_mood_history(
    db: Session,
    user_id: UUID,
    from_date: date | None = None,
    to_date: date | None = None,
) -> list[MoodRecord]:
    statement = select(MoodRecord).where(MoodRecord.user_id == user_id)
    if from_date is not None:
        statement = statement.where(MoodRecord.recorded_on >= from_date)
    if to_date is not None:
        statement = statement.where(MoodRecord.recorded_on <= to_date)
    statement = statement.order_by(MoodRecord.recorded_on.desc())
    return list(db.scalars(statement).all())


def get_today_mood(db: Session, user_id: UUID) -> MoodRecord | None:
    statement = select(MoodRecord).where(
        MoodRecord.user_id == user_id,
        MoodRecord.recorded_on == current_record_date(),
    )
    return db.scalar(statement)


def get_student_mood_history(
    db: Session,
    user_id: UUID,
    from_date: date | None = None,
    to_date: date | None = None,
) -> list[MoodRecord]:
    """Get mood history for a specific student (coordinator access)."""
    statement = select(MoodRecord).where(MoodRecord.user_id == user_id)
    if from_date is not None:
        statement = statement.where(MoodRecord.recorded_on >= from_date)
    if to_date is not None:
        statement = statement.where(MoodRecord.recorded_on <= to_date)
    statement = statement.order_by(MoodRecord.recorded_on.desc())
    return list(db.scalars(statement).all())