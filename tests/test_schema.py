from sqlalchemy.dialects import postgresql
from sqlalchemy.schema import CreateIndex

from src.db.models import Appointment, MoodRecord, User


def test_active_appointment_slot_has_postgresql_unique_partial_index() -> None:
    index = next(index for index in Appointment.__table__.indexes if index.name == "uq_appointments_active_slot")
    compiled = str(CreateIndex(index).compile(dialect=postgresql.dialect()))

    assert "UNIQUE INDEX" in compiled
    assert "WHERE status = 'booked'" in compiled


def test_mood_record_has_user_and_date_unique_constraint() -> None:
    constraints = {constraint.name for constraint in MoodRecord.__table__.constraints}

    assert "uq_mood_user_date" in constraints


def test_user_email_has_case_insensitive_unique_postgresql_index() -> None:
    index = next(index for index in User.__table__.indexes if index.name == "uq_users_email_lower")
    compiled = str(CreateIndex(index).compile(dialect=postgresql.dialect()))

    assert "CREATE UNIQUE INDEX uq_users_email_lower" in compiled
    assert "lower(email)" in compiled