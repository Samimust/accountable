"""Shared pytest fixtures: a frozen clock and a fresh in-memory app/DB."""

from __future__ import annotations

from datetime import date

import pytest

from backend import domain

# A fixed reference date used across time-dependent tests.
FROZEN_TODAY = date(2026, 6, 15)


@pytest.fixture
def frozen_clock():
    """Freeze domain.today() at FROZEN_TODAY for the duration of a test."""
    domain.set_today(FROZEN_TODAY)
    try:
        yield FROZEN_TODAY
    finally:
        domain.set_today(None)
