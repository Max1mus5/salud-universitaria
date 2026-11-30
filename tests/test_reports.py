from datetime import date
from io import BytesIO
from types import SimpleNamespace

from src.schemas.reports import DailyMoodStat, MoodReportResponse
from src.services.reports import render_csv, render_pdf


def test_csv_export_contains_aggregates_without_identifiers() -> None:
    report = MoodReportResponse(
        from_date=date(2026, 1, 1),
        to_date=date(2026, 1, 7),
        enough_data=True,
        total_entries=7,
        overall_average=3.5,
        daily=[DailyMoodStat(date=date(2026, 1, 1), entries=7, average=3.5)],
    )

    content = render_csv(report)

    assert "Ánimo promedio" in content
    assert "2026-01-01,7,3.50" in content
    assert "student" not in content
    assert "email" not in content


def test_pdf_export_generates_valid_pdf_bytes() -> None:
    report = MoodReportResponse(
        from_date=date(2026, 1, 1),
        to_date=date(2026, 1, 7),
        enough_data=True,
        total_entries=7,
        overall_average=3.5,
        daily=[DailyMoodStat(date=date(2026, 1, 1), entries=7, average=3.5)],
    )

    content = render_pdf(report)

    assert content.startswith(b"%PDF-")
    assert len(content) > 500


def test_csv_insufficient_data_does_not_disclose_count() -> None:
    report = MoodReportResponse(
        from_date=date(2026, 1, 1),
        to_date=date(2026, 1, 7),
        enough_data=False,
        total_entries=None,
        overall_average=None,
        daily=[],
    )

    content = render_csv(report)

    assert "tamaño de grupo insuficiente" in content
    assert "total_entradas" not in content