"""SQLAlchemy Core engine, metadata and the four tables.

Money is stored as integer US-dollar cents throughout. Enumerations (status,
stage, activity type) are validated in Pydantic and kept as plain text here.
"""

from __future__ import annotations

import os
from datetime import datetime, timezone
from pathlib import Path

from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    MetaData,
    Table,
    Text,
    create_engine,
    event,
)
from sqlalchemy.engine import Engine

metadata = MetaData()


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _timestamps() -> list[Column]:
    return [
        Column("created_at", DateTime, nullable=False, default=_now),
        Column("updated_at", DateTime, nullable=False, default=_now, onupdate=_now),
    ]


def _stamps() -> list[Column]:
    """Who added / who last changed: the Supabase user id as plain text, no FK,
    so the identical columns work on Postgres and SQLite (data-model.md).
    Nullable because create_all is used on pre-existing rows; writes always set
    them from the verified token."""
    return [
        Column("created_by", Text),
        Column("updated_by", Text),
    ]


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", Text, nullable=False),
    Column("website", Text),
    Column("industry", Text),
    Column("notes", Text),
    *_timestamps(),
    *_stamps(),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", Text, nullable=False),
    Column("email", Text),
    Column("phone", Text),
    Column("job_title", Text),
    Column("organization_id", Integer, ForeignKey("organizations.id"), nullable=False),
    Column("status", Text, nullable=False),  # lead | qualified | customer
    *_timestamps(),
    *_stamps(),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", Text, nullable=False),
    Column("organization_id", Integer, ForeignKey("organizations.id"), nullable=False),
    Column("primary_contact_id", Integer, ForeignKey("contacts.id"), nullable=False),
    Column(
        "stage", Text, nullable=False
    ),  # New|Qualified|Proposal|Negotiation|Won|Lost
    Column("value", Integer, nullable=False, default=0),  # USD cents
    Column("probability", Integer, nullable=False, default=0),  # 0–100
    Column("probability_is_manual", Boolean, nullable=False, default=False),
    Column("close_date", Date),  # nullable; null => never late
    Column("board_position", Float, nullable=False, default=0.0),
    *_timestamps(),
    *_stamps(),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", Text, nullable=False),  # note|call|email|stage_change
    Column("contact_id", Integer, ForeignKey("contacts.id")),
    Column("deal_id", Integer, ForeignKey("deals.id")),
    Column("description", Text, nullable=False, default=""),
    Column("happened_at", DateTime, nullable=False, default=_now),
    Column("follow_up_date", Date),
    Column("follow_up_done", Boolean, nullable=False, default=False),
    *_timestamps(),
    *_stamps(),
)


def default_db_path() -> str:
    """Location of the SQLite file. Overridable with ACCOUNTABLE_DB."""
    env = os.environ.get("ACCOUNTABLE_DB")
    if env:
        return env
    return str(Path(__file__).resolve().parent.parent / "accountable.db")


def _normalize_postgres_url(url: str) -> str:
    """Pin Postgres URLs to the installed psycopg (v3) driver.

    Supabase hands out a bare ``postgresql://`` URL, which SQLAlchemy maps to
    psycopg2. We ship psycopg v3, so rewrite the scheme to ``postgresql+psycopg``
    unless a driver is already named. Non-Postgres URLs pass through untouched.
    """
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url[len("postgresql://") :]
    if url.startswith("postgres://"):  # legacy alias some providers still emit
        return "postgresql+psycopg://" + url[len("postgres://") :]
    return url


def make_engine(db_path: str | None = None) -> Engine:
    """Create the database engine.

    When ``DATABASE_URL`` is set (Supabase Postgres in deployment) it wins and
    `db_path` is ignored. Otherwise SQLite is used, at `db_path` (or the default
    file, or an in-memory DB for tests) — exactly as the app ran before.
    """
    from backend import config

    if db_path is None:
        database_url = config.database_url()
        if database_url:
            return create_engine(_normalize_postgres_url(database_url), future=True)
        db_path = default_db_path()
    if db_path == ":memory:":
        # A shared in-memory DB: one connection, kept alive, so every caller
        # (and FastAPI request) sees the same tables and rows.
        from sqlalchemy.pool import StaticPool

        engine = create_engine(
            "sqlite+pysqlite:///:memory:",
            future=True,
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
    else:
        engine = create_engine(f"sqlite+pysqlite:///{db_path}", future=True)

    @event.listens_for(engine, "connect")
    def _fk_pragma(dbapi_connection, _record):  # noqa: ANN001
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    return engine


def create_all(engine: Engine) -> None:
    metadata.create_all(engine)
