"""Schema tests: `create_all` must bring an existing database up to date, not
only create whole tables. A database created before the who-added/who-last-
changed columns existed must keep working after an upgrade."""

from __future__ import annotations

from sqlalchemy import create_engine, inspect, text

from backend import db


def _columns(engine, table: str) -> set[str]:
    return {col["name"] for col in inspect(engine).get_columns(table)}


def test_create_all_adds_missing_columns_to_existing_table(tmp_path):
    # An "old" database: organizations without the stamp columns, with a row.
    path = tmp_path / "old.db"
    engine = create_engine(f"sqlite+pysqlite:///{path}", future=True)
    with engine.begin() as conn:
        conn.execute(
            text(
                "CREATE TABLE organizations ("
                "id INTEGER PRIMARY KEY, name TEXT NOT NULL, website TEXT, "
                "industry TEXT, notes TEXT, created_at DATETIME, updated_at DATETIME)"
            )
        )
        conn.execute(text("INSERT INTO organizations (name) VALUES ('Old Co')"))

    assert "created_by" not in _columns(engine, "organizations")

    db.create_all(engine)

    cols = _columns(engine, "organizations")
    assert {"created_by", "updated_by"} <= cols
    # The pre-existing row survives and the new columns read as NULL.
    with engine.begin() as conn:
        row = conn.execute(
            text("SELECT name, created_by, updated_by FROM organizations")
        ).one()
    assert row.name == "Old Co"
    assert row.created_by is None
    assert row.updated_by is None


def test_create_all_is_idempotent(tmp_path):
    # Running it twice against a current database adds nothing and does not fail.
    path = tmp_path / "current.db"
    engine = create_engine(f"sqlite+pysqlite:///{path}", future=True)
    db.create_all(engine)
    before = _columns(engine, "organizations")
    db.create_all(engine)
    assert _columns(engine, "organizations") == before
