from datetime import date

from src.services.reports import build_mood_report


class FakeResult:
    def __init__(self, value) -> None:
        self.value = value

    def one(self):
        return self.value

    def all(self):
        return self.value


class FakeSession:
    def __init__(self, total_result, daily_result=()) -> None:
        self.results = [FakeResult(total_result), FakeResult(daily_result)]
        self.query_count = 0

    def execute(self, statement):
        result = self.results[self.query_count]
        self.query_count += 1
        return result


def test_small_report_suppresses_count_and_average() -> None:
    session = FakeSession((4, 3.25))

    report = build_mood_report(session, date(2026, 1, 1), date(2026, 1, 7))

    assert report.enough_data is False
    assert report.total_entries is None
    assert report.overall_average is None
    assert report.daily == []
    assert session.query_count == 1


def test_daily_groups_smaller_than_five_are_not_published() -> None:
    session = FakeSession(
        (9, 3.5),
        [
            (date(2026, 1, 1), 4, 2.5),
            (date(2026, 1, 2), 5, 4.0),
        ],
    )

    report = build_mood_report(session, date(2026, 1, 1), date(2026, 1, 7))

    assert report.total_entries == 9
    assert len(report.daily) == 1
    assert report.daily[0].date == date(2026, 1, 2)
    assert report.daily[0].entries == 5
