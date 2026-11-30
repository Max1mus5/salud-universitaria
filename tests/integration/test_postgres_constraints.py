import re
from collections.abc import Iterator
from datetime import date, datetime, timedelta, timezone
from uuid import uuid4

import pytest
from sqlalchemy import create_engine, inspect
from sqlalchemy.engine import make_url
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from src.core.config import get_settings
from src.db.models import Appointment, AppointmentSlot, MoodRecord, Professional, User


@pytest.fixture
def postgres_session() -> Iterator[Session]:
    configured_url = get_settings().test_database_url
    if configured_url is None:
        pytest.skip("TEST_DATABASE_URL is not configured")

    raw_url = configured_url.get_secret_value()
    url = make_url(raw_url)
    if url.drivername not in {"postgresql", "postgresql+psycopg"}:
        pytest.skip("PostgreSQL integration tests require a PostgreSQL test database")
    template_values = {"TEST_USER", "TEST_PASSWORD", "TEST_HOST", "TEST_DATABASE"}
    if any(value in template_values for value in (url.username, url.password, url.host, url.database)):
        pytest.skip("TEST_DATABASE_URL still contains template values")
    if url.query.get("sslmode") not in {"require", "verify-full"}:
        pytest.skip("TEST_DATABASE_URL must require TLS")
    if not re.search(r"(^|[_-])test($|[_-])", url.database or "", re.IGNORECASE):
        pytest.skip("Refusing integration test database without 'test' in its name")

    engine = create_engine(
        url.set(drivername="postgresql+psycopg"),
        pool_pre_ping=True,
    )
    try:
        with engine.connect() as connection:
            required_tables = {"users", "appointment_slots", "appointments", "mood_records", "professionals"}
            if not required_tables.issubset(set(inspect(connection).get_table_names())):
                pytest.skip("Run Alembic migrations against the isolated test database first")
            transaction = connection.begin()
            session = Session(bind=connection, join_transaction_mode="create_savepoint")
            try:
                yield session
            finally:
                session.close()
                transaction.rollback()
    finally:
        engine.dispose()


def test_postgres_prevents_two_active_bookings_for_one_slot(postgres_session: Session) -> None:
    session = postgres_session
    user_one = User(email=f"one-{uuid4()}@example.edu", full_name="Student One", password_hash="hash")
    user_two = User(email=f"two-{uuid4()}@example.edu", full_name="Student Two", password_hash="hash")
    professional = Professional(display_name="Test Counselor")
    session.add_all([user_one, user_two, professional])
    session.flush()
    slot = AppointmentSlot(
        professional_id=professional.id,
        starts_at=datetime.now(timezone.utc) + timedelta(days=1),
        mode="online",
    )
    session.add(slot)
    session.flush()
    session.add(Appointment(student_id=user_one.id, slot_id=slot.id, status="booked"))
    session.flush()

    session.add(Appointment(student_id=user_two.id, slot_id=slot.id, status="booked"))
    with pytest.raises(IntegrityError):
        session.flush()


def test_postgres_allows_booking_after_slot_is_cancelled(postgres_session: Session) -> None:
    session = postgres_session
    student = User(email=f"student-{uuid4()}@example.edu", full_name="Student", password_hash="hash")
    professional = Professional(display_name="Test Counselor")
    session.add_all([student, professional])
    session.flush()
    slot = AppointmentSlot(
        professional_id=professional.id,
        starts_at=datetime.now(timezone.utc) + timedelta(days=1),
        mode="online",
    )
    session.add(slot)
    session.flush()
    session.add(Appointment(student_id=student.id, slot_id=slot.id, status="cancelled"))
    session.flush()
    session.add(Appointment(student_id=student.id, slot_id=slot.id, status="booked"))

    session.flush()


def test_postgres_prevents_two_mood_entries_for_one_local_day(postgres_session: Session) -> None:
    session = postgres_session
    student = User(email=f"student-{uuid4()}@example.edu", full_name="Student", password_hash="hash")
    session.add(student)
    session.flush()
    today = date.today()
    session.add(MoodRecord(user_id=student.id, recorded_on=today, score=3))
    session.flush()
    session.add(MoodRecord(user_id=student.id, recorded_on=today, score=4))

    with pytest.raises(IntegrityError):
        session.flush()
