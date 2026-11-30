from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from src.api.dependencies import AuthenticatedPrincipal, get_current_principal, require_coordinator, require_student
from src.db.database import get_db
from src.schemas.appointments import (
    AppointmentBookingRequest,
    AppointmentOverviewResponse,
    AppointmentSlotCreateRequest,
    AppointmentSlotResponse,
    AppointmentWithStudent,
    AppointmentResponse,
    ProfessionalCreateRequest,
    ProfessionalResponse,
    StudentSummary,
)
from src.services.appointments import (
    AppointmentAlreadyCancelledError,
    AppointmentNotFoundError,
    AppointmentUnavailableError,
    book_appointment,
    cancel_appointment,
    create_professional,
    create_slot,
    get_all_appointments,
    get_all_students,
    get_my_appointments,
    get_professionals,
    get_slots,
    reschedule_appointment,
)

router = APIRouter(prefix="/api/v1/appointments", tags=["appointments"])


@router.get("/professionals", response_model=list[ProfessionalResponse])
def professionals(
    _principal: AuthenticatedPrincipal = Depends(require_coordinator),
    db: Session = Depends(get_db),
) -> list[ProfessionalResponse]:
    return get_professionals(db)


@router.post("/professionals", response_model=ProfessionalResponse, status_code=status.HTTP_201_CREATED)
def add_professional(
    request: ProfessionalCreateRequest,
    principal: AuthenticatedPrincipal = Depends(require_coordinator),
    db: Session = Depends(get_db),
) -> ProfessionalResponse:
    return create_professional(db, principal.user.id, request)


@router.post("/slots", response_model=AppointmentSlotResponse, status_code=status.HTTP_201_CREATED)
def add_slot(
    request: AppointmentSlotCreateRequest,
    principal: AuthenticatedPrincipal = Depends(require_coordinator),
    db: Session = Depends(get_db),
) -> AppointmentSlotResponse:
    try:
        return create_slot(db, principal.user.id, request)
    except AppointmentNotFoundError as error:
        db.rollback()
        raise HTTPException(status_code=404, detail="Profesional activo no encontrado") from error
    except AppointmentUnavailableError as error:
        db.rollback()
        raise HTTPException(status_code=422, detail="El horario debe ser en el futuro") from error
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(status_code=409, detail="El profesional ya tiene un horario en ese momento") from error


@router.get("/slots", response_model=list[AppointmentSlotResponse])
def available_slots(
    from_date: date | None = Query(default=None),
    to_date: date | None = Query(default=None),
    _principal: AuthenticatedPrincipal = Depends(get_current_principal),
    db: Session = Depends(get_db),
) -> list[AppointmentSlotResponse]:
    if _principal.user.role not in {"student", "coordinator"}:
        raise HTTPException(status_code=403, detail="Se requiere acceso a citas")
    if from_date is not None and to_date is not None and from_date > to_date:
        raise HTTPException(status_code=422, detail="from_date no puede ser posterior a to_date")
    return get_slots(db, from_date, to_date)


@router.get("/students", response_model=list[StudentSummary])
def list_students(
    _principal: AuthenticatedPrincipal = Depends(require_coordinator),
    db: Session = Depends(get_db),
) -> list[StudentSummary]:
    from src.services.appointments import get_all_students
    return get_all_students(db)


@router.get("/all", response_model=list[AppointmentWithStudent])
def list_all_appointments(
    _principal: AuthenticatedPrincipal = Depends(require_coordinator),
    db: Session = Depends(get_db),
) -> list[AppointmentWithStudent]:
    return get_all_appointments(db)


@router.get("/mine", response_model=list[AppointmentResponse])
def my_appointments(
    principal: AuthenticatedPrincipal = Depends(require_student),
    db: Session = Depends(get_db),
) -> list[AppointmentResponse]:
    return get_my_appointments(db, principal.user.id)


@router.post("", response_model=AppointmentResponse, status_code=status.HTTP_201_CREATED)
def create_appointment(
    request: AppointmentBookingRequest,
    principal: AuthenticatedPrincipal = Depends(require_student),
    db: Session = Depends(get_db),
) -> AppointmentResponse:
    try:
        return book_appointment(db, principal.user.id, request.slot_id)
    except AppointmentNotFoundError as error:
        db.rollback()
        raise HTTPException(status_code=404, detail="Horario de cita no encontrado") from error
    except AppointmentUnavailableError as error:
        db.rollback()
        raise HTTPException(status_code=409, detail="El horario de cita ya no está disponible") from error
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(status_code=409, detail="El horario de cita ya no está disponible") from error


@router.patch("/mine/{appointment_id}", response_model=AppointmentResponse)
def update_appointment(
    appointment_id: UUID,
    request: AppointmentBookingRequest,
    principal: AuthenticatedPrincipal = Depends(require_student),
    db: Session = Depends(get_db),
) -> AppointmentResponse:
    try:
        return reschedule_appointment(db, principal.user.id, appointment_id, request.slot_id)
    except AppointmentNotFoundError as error:
        db.rollback()
        raise HTTPException(status_code=404, detail="Cita no encontrada") from error
    except AppointmentAlreadyCancelledError as error:
        db.rollback()
        raise HTTPException(status_code=409, detail="La cita ya está cancelada") from error
    except AppointmentUnavailableError as error:
        db.rollback()
        raise HTTPException(status_code=409, detail="El horario de cita ya no está disponible") from error
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(status_code=409, detail="El horario de cita ya no está disponible") from error


@router.delete("/mine/{appointment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_appointment(
    appointment_id: UUID,
    principal: AuthenticatedPrincipal = Depends(require_student),
    db: Session = Depends(get_db),
) -> Response:
    try:
        cancel_appointment(db, principal.user.id, appointment_id)
    except AppointmentNotFoundError as error:
        db.rollback()
        raise HTTPException(status_code=404, detail="Cita no encontrada") from error
    except AppointmentAlreadyCancelledError as error:
        db.rollback()
        raise HTTPException(status_code=409, detail="La cita ya está cancelada") from error
    return Response(status_code=status.HTTP_204_NO_CONTENT)