from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator


class MoodCreateRequest(BaseModel):
    score: int = Field(ge=1, le=5)
    note: str | None = Field(default=None, max_length=280)

    @field_validator("note")
    @classmethod
    def normalize_note(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return value.strip() or None


class MoodRecordResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    recorded_on: date
    score: int
    note: str | None
    created_at: datetime