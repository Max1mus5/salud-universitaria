from datetime import date

import pytest
from pydantic import ValidationError

from src.schemas.mood import MoodCreateRequest
from src.services.mood import current_record_date


@pytest.mark.parametrize("score", [1, 2, 3, 4, 5])
def test_mood_request_accepts_scores_in_supported_range(score: int) -> None:
    assert MoodCreateRequest(score=score).score == score


@pytest.mark.parametrize("score", [0, 6, -1])
def test_mood_request_rejects_scores_outside_supported_range(score: int) -> None:
    with pytest.raises(ValidationError):
        MoodCreateRequest(score=score)


def test_mood_note_is_trimmed_and_empty_note_is_omitted() -> None:
    assert MoodCreateRequest(score=3, note="  tired  ").note == "tired"
    assert MoodCreateRequest(score=3, note="  ").note is None


def test_record_date_uses_expected_calendar_date_type() -> None:
    assert isinstance(current_record_date(), date)