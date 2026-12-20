"""Shared domain helpers — the single source of truth for business rules.

Everything time-dependent reads `today()`, which tests override so the clock can
be frozen. Money is in integer US-dollar cents; expected-revenue arithmetic
rounds to whole cents.
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass
from datetime import date, datetime, timezone
from typing import Any, Callable

# --- Stages -----------------------------------------------------------------

STAGES: list[str] = ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]
OPEN_STAGES: list[str] = ["New", "Qualified", "Proposal", "Negotiation"]

_DEFAULT_PROBABILITY: dict[str, int] = {
    "New": 10,
    "Qualified": 25,
    "Proposal": 50,
    "Negotiation": 75,
    "Won": 100,
    "Lost": 0,
}

ACTIVITY_TYPES: list[str] = ["note", "call", "email"]
CONTACT_STATUSES: list[str] = ["lead", "qualified", "customer"]


# --- The clock --------------------------------------------------------------


def _system_today() -> date:
    return datetime.now(timezone.utc).date()


_today_fn: Callable[[], date] = _system_today


def today() -> date:
    """Today's date. Tests override this via `set_today`."""
    return _today_fn()


def set_today(fn: Callable[[], date] | date | None) -> None:
    """Freeze or restore the clock. Pass a date, a callable, or None to reset."""
    global _today_fn
    if fn is None:
        _today_fn = _system_today
    elif isinstance(fn, date):
        frozen = fn

        def _frozen_today() -> date:
            return frozen

        _today_fn = _frozen_today
    else:
        _today_fn = fn


# --- Pure rules -------------------------------------------------------------


def is_open(stage: str) -> bool:
    """A deal is open in stages New–Negotiation; Won and Lost are terminal."""
    return stage in OPEN_STAGES


def stage_default_probability(stage: str) -> int:
    return _DEFAULT_PROBABILITY[stage]


def _as_date(value: Any) -> date | None:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    if isinstance(value, str):
        return date.fromisoformat(value[:10])
    return None


def is_late(deal: Mapping[str, Any], ref: date | None = None) -> bool:
    """A deal is late when it is still open and its close_date is strictly
    before today. A deal with no close_date is never late."""
    ref = ref or today()
    if not is_open(deal["stage"]):
        return False
    close = _as_date(deal.get("close_date"))
    if close is None:
        return False
    return close < ref


def expected_revenue(deals: Iterable[Mapping[str, Any]]) -> int:
    """Σ(value × probability / 100) over OPEN deals only, in whole cents.

    Won feeds only 'revenue won'; Lost feeds nothing; both are excluded here.
    """
    total = 0
    for deal in deals:
        if not is_open(deal["stage"]):
            continue
        # value is cents; probability is a whole percent. Round to whole cents.
        total += round(deal["value"] * deal["probability"] / 100)
    return total


def open_pipeline_value(deals: Iterable[Mapping[str, Any]]) -> int:
    """Σ(value) over open deals only, in cents."""
    return sum(d["value"] for d in deals if is_open(d["stage"]))


# --- Dashboard aggregates ---------------------------------------------------


@dataclass
class MonthBucket:
    year: int
    month: int
    label: str  # e.g. "Jan 2026"
    deals_won: int
    revenue_won: int  # cents


def _month_key(d: date) -> tuple[int, int]:
    return (d.year, d.month)


def _month_label(year: int, month: int) -> str:
    names = [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
    ]
    return f"{names[month - 1]} {year}"


def trailing_12_months(ref: date | None = None) -> list[tuple[int, int]]:
    """The 12 month-keys ending with the month containing `ref`, oldest first."""
    ref = ref or today()
    year, month = ref.year, ref.month
    keys: list[tuple[int, int]] = []
    for _ in range(12):
        keys.append((year, month))
        month -= 1
        if month == 0:
            month = 12
            year -= 1
    keys.reverse()
    return keys


def won_by_month(
    deals: Sequence[Mapping[str, Any]], ref: date | None = None
) -> list[MonthBucket]:
    """Deals won and revenue won, bucketed by actual close_date, over the
    trailing 12 months. Months with no wins appear as zeroes."""
    ref = ref or today()
    keys = trailing_12_months(ref)
    counts = {k: 0 for k in keys}
    revenue = {k: 0 for k in keys}
    for deal in deals:
        if deal["stage"] != "Won":
            continue
        close = _as_date(deal.get("close_date"))
        if close is None:
            continue
        key = _month_key(close)
        if key in counts:
            counts[key] += 1
            revenue[key] += deal["value"]
    return [
        MonthBucket(
            year=y,
            month=m,
            label=_month_label(y, m),
            deals_won=counts[(y, m)],
            revenue_won=revenue[(y, m)],
        )
        for (y, m) in keys
    ]


def funnel_by_stage(deals: Iterable[Mapping[str, Any]]) -> list[dict[str, Any]]:
    """Total open value reaching each open stage, in column order."""
    totals = {s: 0 for s in OPEN_STAGES}
    for deal in deals:
        if deal["stage"] in totals:
            totals[deal["stage"]] += deal["value"]
    return [{"stage": s, "value": totals[s]} for s in OPEN_STAGES]
