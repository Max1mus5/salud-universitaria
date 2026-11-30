from datetime import date, datetime, time
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator


class AppointmentBookingRequest(BaseModel):
    slot_id: UUID


class ProfessionalCreateRequest(BaseModel):
    display_name: str = Field(min_length=1, max_length=160)

    @field_validator("display_name")
    @classmethod
    def normalize_display_name(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("Professional name is required")
        return normalized


class ProfessionalResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    display_name: str
    active: bool


class AppointmentSlotCreateRequest(BaseModel):
    professional_id: UUID
    starts_at: datetime
    duration_minutes: int = Field(default=50, ge=15, le=180)
    mode: Literal["in_person", "online"]

    @field_validator("starts_at")
    @classmethod
    def require_timezone(cls, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("starts_at must include a timezone")
        return value


class AppointmentSlotResponse(BaseModel):
    id: UUID
    date: date
    time: time
    counselor: str
    mode: Literal["In person", "Online"]
    taken_by_others: bool


class AppointmentResponse(BaseModel):
    id: UUID
    slot_id: UUID
    date: date
    time: time
    counselor: str
    mode: Literal["In person", "Online"]
    status: Literal["booked", "cancelled"]
    created_at: datetime


class StudentSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    full_name: str
    email: str


class AppointmentWithStudent(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    slot_id: UUID
    date: date
    time: time
    counselor: str
    mode: Literal["In person", "Online"]
    status: Literal["booked", "cancelled"]
    created_at: datetime
    student: StudentSummary


class AppointmentOverviewResponse(BaseModel):
    slots: list[AppointmentSlotResponse]
    appointments: list[AppointmentResponse]