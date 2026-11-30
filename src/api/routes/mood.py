from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from src.api.dependencies import AuthenticatedPrincipal, require_coordinator, require_student
from src.db.database import get_db
from src.schemas.mood import MoodCreateRequest, MoodRecordResponse
from src.services.mood import (
    create_mood_record,
    get_mood_history,
    get_student_mood_history,
    get_today_mood,
)

router = APIRouter(prefix="/api/v1/mood", tags=["mood"])


@router.post("", response_model=MoodRecordResponse, status_code=status.HTTP_201_CREATED)
def create_today_mood(
    request: MoodCreateRequest,
    principal: AuthenticatedPrincipal = Depends(require_student),
    db: Session = Depends(get_db),
) -> MoodRecordResponse:
    try:
        record = create_mood_record(db, principal.user.id, request)
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Ánimo ya registrado hoy") from error
    return MoodRecordResponse.model_validate(record)


@router.get("", response_model=list[MoodRecordResponse])
def mood_history(
    from_date: date | None = Query(default=None),
    to_date: date | None = Query(default=None),
    principal: AuthenticatedPrincipal = Depends(require_student),
    db: Session = Depends(get_db),
) -> list[MoodRecordResponse]:
    if from_date is not None and to_date is not None and from_date > to_date:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="from_date no puede ser posterior a to_date")
    records = get_mood_history(db, principal.user.id, from_date, to_date)
    return [MoodRecordResponse.model_validate(record) for record in records]


@router.get("/today", response_model=MoodRecordResponse | None)
def today_mood(
    principal: AuthenticatedPrincipal = Depends(require_student),
    db: Session = Depends(get_db),
) -> MoodRecordResponse | None:
    record = get_today_mood(db, principal.user.id)
    return MoodRecordResponse.model_validate(record) if record is not None else None


@router.get("/student/{student_id}", response_model=list[MoodRecordResponse])
def student_mood_history(
    student_id: UUID,
    from_date: date | None = Query(default=None),
    to_date: date | None = Query(default=None),
    _principal: AuthenticatedPrincipal = Depends(require_coordinator),
    db: Session = Depends(get_db),
) -> list[MoodRecordResponse]:
    if from_date is not None and to_date is not None and from_date > to_date:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="from_date no puede ser posterior a to_date")
    records = get_student_mood_history(db, student_id, from_date, to_date)
    return [MoodRecordResponse.model_validate(record) for record in records]