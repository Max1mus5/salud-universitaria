from datetime import date, timedelta
from io import BytesIO

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from src.api.dependencies import AuthenticatedPrincipal, require_coordinator
from src.db.database import get_db
from src.schemas.reports import MoodReportResponse
from src.services.reports import build_mood_report, render_csv, render_pdf

router = APIRouter(prefix="/api/v1/reports", tags=["reports"])


def _validate_range(from_date: date, to_date: date) -> None:
    if from_date > to_date:
        raise HTTPException(status_code=422, detail="from_date no puede ser posterior a to_date")
    if (to_date - from_date).days > 366:
        raise HTTPException(status_code=422, detail="El rango del reporte no puede exceder 366 días")
    if to_date >= date.today():
        raise HTTPException(status_code=422, detail="Los reportes solo pueden incluir días completados")


def _report(
    from_date: date,
    to_date: date,
    _principal: AuthenticatedPrincipal,
    db: Session,
) -> MoodReportResponse:
    _validate_range(from_date, to_date)
    return build_mood_report(db, from_date, to_date, is_coordinator=True)


@router.get("/mood", response_model=MoodReportResponse)
def mood_report(
    from_date: date = Query(default_factory=lambda: date.today() - timedelta(days=30)),
    to_date: date = Query(default_factory=lambda: date.today() - timedelta(days=1)),
    principal: AuthenticatedPrincipal = Depends(require_coordinator),
    db: Session = Depends(get_db),
) -> MoodReportResponse:
    return _report(from_date, to_date, principal, db)


@router.get("/mood.csv")
def mood_report_csv(
    from_date: date = Query(default_factory=lambda: date.today() - timedelta(days=30)),
    to_date: date = Query(default_factory=lambda: date.today() - timedelta(days=1)),
    principal: AuthenticatedPrincipal = Depends(require_coordinator),
    db: Session = Depends(get_db),
) -> StreamingResponse:
    report = _report(from_date, to_date, principal, db)
    content = render_csv(report)
    filename = f"zu-mood-report-{from_date.isoformat()}-{to_date.isoformat()}.csv"
    return StreamingResponse(
        iter([content]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/mood.pdf")
def mood_report_pdf(
    from_date: date = Query(default_factory=lambda: date.today() - timedelta(days=30)),
    to_date: date = Query(default_factory=lambda: date.today() - timedelta(days=1)),
    principal: AuthenticatedPrincipal = Depends(require_coordinator),
    db: Session = Depends(get_db),
) -> StreamingResponse:
    report = _report(from_date, to_date, principal, db)
    content = render_pdf(report)
    filename = f"zu-mood-report-{from_date.isoformat()}-{to_date.isoformat()}.pdf"
    return StreamingResponse(
        BytesIO(content),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )