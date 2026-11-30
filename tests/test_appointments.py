from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest
from pydantic import ValidationError

from src.db.models import AppointmentSlot, Professional
from src.schemas.appointments import AppointmentBookingRequest
from src.services.appointments import AppointmentUnavailableError, _ensure_slot_available


class FakeSession:
    def __init__(self, professional: Professional | None, active_booking=None) -> None:
        self.professional = professional
        self.active_booking = active_booking

    def get(self, model, key):
        assert model is Professional
        return self.professional

    def scalar(self, statement):
        return self.active_booking


def make_slot(starts_at: datetime) -> AppointmentSlot:
    return AppointmentSlot(
        id=uuid4(),
        professional_id=uuid4(),
        starts_at=starts_at,
        mode="online",
    )


def test_appointment_request_requires_valid_slot_uuid() -> None:
    slot_id = uuid4()

    assert AppointmentBookingRequest(slot_id=slot_id).slot_id == slot_id
    with pytest.raises(ValidationError):
        AppointmentBookingRequest(slot_id="not-a-uuid")


def test_future_slot_with_active_professional_and_no_booking_is_available() -> None:
    slot = make_slot(datetime.now(timezone.utc) + timedelta(minutes=10))
    professional = Professional(id=slot.professional_id, display_name="Counselor", active=True)

    _ensure_slot_available(FakeSession(professional), slot)


def test_past_slot_is_rejected() -> None:
    slot = make_slot(datetime.now(timezone.utc) - timedelta(minutes=1))
    professional = Professional(id=slot.professional_id, display_name="Counselor", active=True)

    with pytest.raises(AppointmentUnavailableError):
        _ensure_slot_available(FakeSession(professional), slot)


def test_inactive_professional_is_rejected() -> None:
    slot = make_slot(datetime.now(timezone.utc) + timedelta(minutes=10))
    professional = Professional(id=slot.professional_id, display_name="Counselor", active=False)

    with pytest.raises(AppointmentUnavailableError):
        _ensure_slot_available(FakeSession(professional), slot)


def test_already_booked_slot_is_rejected() -> None:
    slot = make_slot(datetime.now(timezone.utc) + timedelta(minutes=10))
    professional = Professional(id=slot.professional_id, display_name="Counselor", active=True)

    with pytest.raises(AppointmentUnavailableError):
        _ensure_slot_available(FakeSession(professional, active_booking=uuid4()), slot)
