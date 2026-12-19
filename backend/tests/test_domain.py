"""Unit tests for the pure domain helpers (Proof: Unit — pytest)."""

from __future__ import annotations

from datetime import date

import pytest

from backend import domain
from backend.domain import (
    expected_revenue,
    funnel_by_stage,
    is_late,
    is_open,
    stage_default_probability,
    trailing_12_months,
    won_by_month,
)

from .conftest import FROZEN_TODAY


def deal(**kw):
    base = dict(stage="New", value=0, probability=0, close_date=None)
    base.update(kw)
    return base


# --- is_open / stage_default_probability -----------------------------------


def test_is_open_for_each_stage():
    assert is_open("New")
    assert is_open("Qualified")
    assert is_open("Proposal")
    assert is_open("Negotiation")
    assert not is_open("Won")
    assert not is_open("Lost")


def test_stage_default_probability():
    assert stage_default_probability("New") == 10
    assert stage_default_probability("Qualified") == 25
    assert stage_default_probability("Proposal") == 50
    assert stage_default_probability("Negotiation") == 75
    assert stage_default_probability("Won") == 100
    assert stage_default_probability("Lost") == 0


# --- is_late ----------------------------------------------------------------


def test_is_late_open_deal_past_close_date(frozen_clock):
    assert is_late(deal(stage="Proposal", close_date=date(2026, 6, 14)))


def test_is_late_open_deal_future_close_date(frozen_clock):
    assert not is_late(deal(stage="Proposal", close_date=date(2026, 6, 16)))


def test_is_late_open_deal_today_is_not_late(frozen_clock):
    # Strictly before today; today itself is not late.
    assert not is_late(deal(stage="Proposal", close_date=FROZEN_TODAY))


def test_is_late_null_close_date_never_late(frozen_clock):
    assert not is_late(deal(stage="Proposal", close_date=None))


def test_is_late_closed_deal_never_late(frozen_clock):
    # Even with a past close date, Won/Lost are never "late".
    assert not is_late(deal(stage="Won", close_date=date(2026, 1, 1)))
    assert not is_late(deal(stage="Lost", close_date=date(2026, 1, 1)))


# --- expected_revenue -------------------------------------------------------


def test_expected_revenue_open_deals_only():
    deals = [
        deal(stage="New", value=100_000, probability=10),       # 10_000
        deal(stage="Qualified", value=200_000, probability=25),  # 50_000
        deal(stage="Negotiation", value=40_000, probability=75), # 30_000
        deal(stage="Won", value=999_999, probability=100),       # excluded
        deal(stage="Lost", value=999_999, probability=0),        # excluded
    ]
    assert expected_revenue(deals) == 10_000 + 50_000 + 30_000


def test_expected_revenue_won_contributes_nothing():
    assert expected_revenue([deal(stage="Won", value=500_000, probability=100)]) == 0


def test_expected_revenue_lost_contributes_nothing():
    assert expected_revenue([deal(stage="Lost", value=500_000, probability=0)]) == 0


def test_expected_revenue_integer_cents_rounding():
    # 3333 cents * 33% = 1099.89 -> rounds to 1100 cents
    assert expected_revenue([deal(stage="New", value=3333, probability=33)]) == 1100


# --- dashboard aggregates ---------------------------------------------------


def test_trailing_12_months_oldest_first(frozen_clock):
    keys = trailing_12_months()
    assert len(keys) == 12
    assert keys[-1] == (2026, 6)   # current month last
    assert keys[0] == (2025, 7)    # 11 months back first


def test_won_by_month_buckets_by_close_date(frozen_clock):
    deals = [
        deal(stage="Won", value=100_000, close_date=date(2026, 6, 1)),
        deal(stage="Won", value=50_000, close_date=date(2026, 6, 20)),
        deal(stage="Won", value=70_000, close_date=date(2025, 12, 5)),
        deal(stage="Won", value=9_999, close_date=date(2024, 1, 1)),  # outside window
        deal(stage="Proposal", value=80_000, close_date=date(2026, 6, 1)),  # not won
    ]
    buckets = won_by_month(deals)
    by_key = {(b.year, b.month): b for b in buckets}
    june = by_key[(2026, 6)]
    assert june.deals_won == 2
    assert june.revenue_won == 150_000
    dec = by_key[(2025, 12)]
    assert dec.deals_won == 1
    assert dec.revenue_won == 70_000
    # The out-of-window Won deal is excluded entirely.
    assert sum(b.deals_won for b in buckets) == 3


def test_funnel_by_stage_sums_open_value(frozen_clock):
    deals = [
        deal(stage="New", value=10_000),
        deal(stage="New", value=5_000),
        deal(stage="Qualified", value=20_000),
        deal(stage="Won", value=99_000),  # excluded from funnel
    ]
    funnel = funnel_by_stage(deals)
    assert funnel == [
        {"stage": "New", "value": 15_000},
        {"stage": "Qualified", "value": 20_000},
        {"stage": "Proposal", "value": 0},
        {"stage": "Negotiation", "value": 0},
    ]
