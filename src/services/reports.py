from datetime import date
from io import BytesIO, StringIO
import csv

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from src.db.models import MoodRecord
from src.schemas.reports import DailyMoodStat, MoodReportResponse

MINIMUM_GROUP_SIZE = 5


def build_mood_report(db: Session, from_date: date, to_date: date, is_coordinator: bool = False) -> MoodReportResponse:
    total_entries, overall_average = db.execute(
        select(func.count(MoodRecord.id), func.avg(MoodRecord.score)).where(
            MoodRecord.recorded_on >= from_date,
            MoodRecord.recorded_on <= to_date,
        )
    ).one()
    total_entries = int(total_entries or 0)
    # Coordinators can see data regardless of group size for monitoring
    enough_data = total_entries >= MINIMUM_GROUP_SIZE or is_coordinator
    if not enough_data:
        return MoodReportResponse(
            from_date=from_date,
            to_date=to_date,
            enough_data=False,
            total_entries=None,
            overall_average=None,
            daily=[],
        )

    daily_rows = db.execute(
        select(
            MoodRecord.recorded_on,
            func.count(MoodRecord.id),
            func.avg(MoodRecord.score),
        )
        .where(
            MoodRecord.recorded_on >= from_date,
            MoodRecord.recorded_on <= to_date,
        )
        .group_by(MoodRecord.recorded_on)
        .order_by(MoodRecord.recorded_on)
    ).all()
    daily = [
        DailyMoodStat(date=recorded_on, entries=int(count), average=float(average))
        for recorded_on, count, average in daily_rows
        if is_coordinator or count >= MINIMUM_GROUP_SIZE
    ]
    return MoodReportResponse(
        from_date=from_date,
        to_date=to_date,
        enough_data=True,
        total_entries=total_entries,
        overall_average=round(float(overall_average), 2),
        daily=daily,
    )


def render_csv(report: MoodReportResponse) -> str:
    buffer = StringIO(newline="")
    writer = csv.writer(buffer)
    writer.writerow(["date", "entries", "average_mood"])
    for day in report.daily:
        writer.writerow([day.date.isoformat(), day.entries, f"{day.average:.2f}"])
    writer.writerow([])
    writer.writerow(["range_from", report.from_date.isoformat()])
    writer.writerow(["range_to", report.to_date.isoformat()])
    if report.enough_data:
        writer.writerow(["total_entries", report.total_entries])
        writer.writerow(["overall_average", f"{report.overall_average:.2f}"])
    else:
        writer.writerow(["result", "insufficient group size"])
    return buffer.getvalue()


def render_pdf(report: MoodReportResponse) -> bytes:
    buffer = BytesIO()
    document = SimpleDocTemplate(buffer, pagesize=letter, title="ZU Anonymous Mood Report")
    styles = getSampleStyleSheet()
    elements = [
        Paragraph("ZU Anonymous Mood Report", styles["Title"]),
        Paragraph(
            f"Date range: {report.from_date.isoformat()} to {report.to_date.isoformat()}",
            styles["Normal"],
        ),
        Spacer(1, 16),
    ]
    if not report.enough_data:
        elements.append(Paragraph("Insufficient group size to protect anonymity.", styles["BodyText"]))
    else:
        elements.extend(
            [
                Paragraph(
                    f"Total records: {report.total_entries} · Overall average: {report.overall_average:.2f} / 5",
                    styles["BodyText"],
                ),
                Spacer(1, 12),
            ]
        )
        rows = [["Date", "Entries", "Average mood"]]
        rows.extend([[item.date.isoformat(), str(item.entries), f"{item.average:.2f}"] for item in report.daily])
        table = Table(rows, repeatRows=1)
        table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#e8f1ef")),
                    ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#b7c8c3")),
                    ("PADDING", (0, 0), (-1, -1), 8),
                ]
            )
        )
        elements.append(table)
    document.build(elements)
    return buffer.getvalue()