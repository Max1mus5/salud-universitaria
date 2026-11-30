from datetime import date, datetime, time, timedelta, timezone
from typing import Any
from uuid import UUID
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session

from src.db.models import Appointment, AppointmentSlot, AuditLog, Professional, User
from src.schemas.appointments import (
    AppointmentResponse,
    AppointmentSlotCreateRequest,
    AppointmentSlotResponse,
    AppointmentWithStudent,
    ProfessionalCreateRequest,
    ProfessionalResponse,
    StudentSummary,
)

_PROJECT_TIMEZONE = ZoneInfo("America/Bogota")


class AppointmentNotFoundError(ValueError):
    pass


class AppointmentUnavailableError(ValueError):
    pass


class AppointmentAlreadyCancelledError(ValueError):
    pass


def get_professionals(db: Session) -> list[ProfessionalResponse]:
    professionals = db.scalars(
        select(Professional).where(Professional.active.is_(True)).order_by(Professional.display_name)
    ).all()
    return [ProfessionalResponse.model_validate(professional) for professional in professionals]


def create_professional(
    db: Session,
    actor_id: UUID,
    request: ProfessionalCreateRequest,
) -> ProfessionalResponse:
    professional = Professional(display_name=request.display_name)
    db.add(professional)
    db.flush()
    db.add(
        AuditLog(
            actor_id=actor_id,
            action="appointments.professional.create",
            entity_type="professional",
            entity_id=professional.id,
        )
    )
    db.commit()
    db.refresh(professional)
    return ProfessionalResponse.model_validate(professional)


def create_slot(
    db: Session,
    actor_id: UUID,
    request: AppointmentSlotCreateRequest,
) -> AppointmentSlotResponse:
    if request.starts_at <= datetime.now(timezone.utc):
        raise AppointmentUnavailableError
    professional = db.get(Professional, request.professional_id)
    if professional is None or not professional.active:
        raise AppointmentNotFoundError

    slot = AppointmentSlot(
        professional_id=professional.id,
        starts_at=request.starts_at,
        duration_minutes=request.duration_minutes,
        mode=request.mode,
    )
    db.add(slot)
    db.flush()
    db.add(
        AuditLog(
            actor_id=actor_id,
            action="appointments.slot.create",
            entity_type="appointment_slot",
            entity_id=slot.id,
        )
    )
    db.commit()
    db.refresh(slot)
    local_start = slot.starts_at.astimezone(_PROJECT_TIMEZONE)
    return AppointmentSlotResponse(
        id=slot.id,
        date=local_start.date(),
        time=local_start.time().replace(tzinfo=None),
        counselor=professional.display_name,
        mode="In person" if slot.mode == "in_person" else "Online",
        taken_by_others=False,
    )


def get_slots(
    db: Session,
    from_date: date | None = None,
    to_date: date | None = None,
) -> list[AppointmentSlotResponse]:
    start_date = from_date or datetime.now(_PROJECT_TIMEZONE).date()
    end_date = to_date or (start_date + timedelta(days=30))
    start_at = datetime.combine(start_date, time.min, tzinfo=_PROJECT_TIMEZONE)
    end_at = datetime.combine(end_date + timedelta(days=1), time.min, tzinfo=_PROJECT_TIMEZONE)
    start_at = max(start_at, datetime.now(timezone.utc))

    rows = db.execute(
        select(AppointmentSlot, Professional.display_name)
        .join(Professional, Professional.id == AppointmentSlot.professional_id)
        .where(
            AppointmentSlot.starts_at >= start_at,
            AppointmentSlot.starts_at < end_at,
            Professional.active.is_(True),
        )
        .order_by(AppointmentSlot.starts_at)
    ).all()
    active_slot_ids = set(
        db.scalars(
            select(Appointment.slot_id).where(Appointment.status == "booked")
        ).all()
    )

    return [
        AppointmentSlotResponse(
            id=slot.id,
            date=slot.starts_at.astimezone(_PROJECT_TIMEZONE).date(),
            time=slot.starts_at.astimezone(_PROJECT_TIMEZONE).time().replace(tzinfo=None),
            counselor=display_name,
            mode="In person" if slot.mode == "in_person" else "Online",
            taken_by_others=slot.id in active_slot_ids,
        )
        for slot, display_name in rows
    ]


def get_all_students(db: Session) -> list[StudentSummary]:
    students = db.scalars(
        select(User).where(User.role == "student").order_by(User.full_name)
    ).all()
    return [StudentSummary.model_validate(student) for student in students]


def get_all_appointments(db: Session) -> list[AppointmentWithStudent]:
    rows = db.execute(
        select(Appointment, AppointmentSlot, Professional.display_name, User)
        .join(AppointmentSlot, AppointmentSlot.id == Appointment.slot_id)
        .join(Professional, Professional.id == AppointmentSlot.professional_id)
        .join(User, User.id == Appointment.student_id)
        .order_by(AppointmentSlot.starts_at)
    ).all()
    return [
        AppointmentWithStudent(
            id=appointment.id,
            slot_id=slot.id,
            date=slot.starts_at.astimezone(_PROJECT_TIMEZONE).date(),
            time=slot.starts_at.astimezone(_PROJECT_TIMEZONE).time().replace(tzinfo=None),
            counselor=display_name,
            mode="In person" if slot.mode == "in_person" else "Online",
            status=appointment.status,
            created_at=appointment.created_at,
            student=StudentSummary.model_validate(student),
        )
        for appointment, slot, display_name, student in rows
    ]


def get_my_appointments(db: Session, user_id: UUID) -> list[AppointmentResponse]:
    rows = db.execute(
        select(Appointment, AppointmentSlot, Professional.display_name)
        .join(AppointmentSlot, AppointmentSlot.id == Appointment.slot_id)
        .join(Professional, Professional.id == AppointmentSlot.professional_id)
        .where(Appointment.student_id == user_id, Appointment.status == "booked")
        .order_by(AppointmentSlot.starts_at)
    ).all()
    return [_appointment_response(appointment, slot, display_name) for appointment, slot, display_name in rows]


def book_appointment(db: Session, user_id: UUID, slot_id: UUID) -> AppointmentResponse:
    slot = db.scalar(
        select(AppointmentSlot).where(AppointmentSlot.id == slot_id).with_for_update()
    )
    if slot is None:
        raise AppointmentNotFoundError
    _ensure_slot_available(db, slot)

    appointment = Appointment(student_id=user_id, slot_id=slot.id, status="booked")
    db.add(appointment)
    db.flush()
    response = _load_appointment_response(db, appointment, slot)
    db.commit()
    return response


def reschedule_appointment(
    db: Session,
    user_id: UUID,
    appointment_id: UUID,
    slot_id: UUID,
) -> AppointmentResponse:
    appointment = db.scalar(
        select(Appointment)
        .where(Appointment.id == appointment_id, Appointment.student_id == user_id)
        .with_for_update()
    )
    if appointment is None:
        raise AppointmentNotFoundError
    if appointment.status != "booked":
        raise AppointmentAlreadyCancelledError

    slot = db.scalar(
        select(AppointmentSlot).where(AppointmentSlot.id == slot_id).with_for_update()
    )
    if slot is None:
        raise AppointmentNotFoundError
    if slot.id != appointment.slot_id:
        _ensure_slot_available(db, slot)
    appointment.slot_id = slot.id
    response = _load_appointment_response(db, appointment, slot)
    db.commit()
    return response


def cancel_appointment(db: Session, user_id: UUID, appointment_id: UUID) -> None:
    appointment = db.scalar(
        select(Appointment)
        .where(Appointment.id == appointment_id, Appointment.student_id == user_id)
        .with_for_update()
    )
    if appointment is None:
        raise AppointmentNotFoundError
    if appointment.status != "booked":
        raise AppointmentAlreadyCancelledError
    appointment.status = "cancelled"
    appointment.cancelled_at = datetime.now(timezone.utc)
    db.commit()


def _ensure_slot_available(db: Session, slot: AppointmentSlot) -> None:
    now = datetime.now(timezone.utc)
    if slot.starts_at <= now:
        raise AppointmentUnavailableError
    professional = db.get(Professional, slot.professional_id)
    if professional is None or not professional.active:
        raise AppointmentUnavailableError
    active_booking = db.scalar(
        select(Appointment.id).where(
            Appointment.slot_id == slot.id,
            Appointment.status == "booked",
        )
    )
    if active_booking is not None:
        raise AppointmentUnavailableError


def _load_appointment_response(
    db: Session,
    appointment: Appointment,
    slot: AppointmentSlot,
) -> AppointmentResponse:
    display_name = db.scalar(
        select(Professional.display_name).where(Professional.id == slot.professional_id)
    )
    if display_name is None:
        raise AppointmentNotFoundError
    return _appointment_response(appointment, slot, display_name)


def _appointment_response(
    appointment: Appointment,
    slot: AppointmentSlot,
    display_name: str,
) -> AppointmentResponse:
    local_start = slot.starts_at.astimezone(_PROJECT_TIMEZONE)
    return AppointmentResponse(
        id=appointment.id,
        slot_id=slot.id,
        date=local_start.date(),
        time=local_start.time().replace(tzinfo=None),
        counselor=display_name,
        mode="In person" if slot.mode == "in_person" else "Online",
        status=appointment.status,
        created_at=appointment.created_at,
    )