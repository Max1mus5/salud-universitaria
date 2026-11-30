from datetime import date

from pydantic import BaseModel, Field


class DailyMoodStat(BaseModel):
    date: date
    entries: int = Field(ge=5)
    average: float = Field(ge=1, le=5)


class MoodReportResponse(BaseModel):
    from_date: date
    to_date: date
    enough_data: bool
    total_entries: int | None
    overall_average: float | None
    daily: list[DailyMoodStat]