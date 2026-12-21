"""Thin data-access helpers over SQLAlchemy Core, plus the business rules that
span a write (stage/probability rule, stage_change activity, delete-blocking).

Everything here takes a Connection so routes control the transaction boundary.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from sqlalchemy import func, insert, select
from sqlalchemy.engine import Connection, CursorResult

from backend import db
from backend.domain import is_late, stage_default_probability


def _row_to_dict(row) -> dict[str, Any]:
    return dict(row._mapping)


def new_id(res: CursorResult[Any]) -> int:
    """The primary key of a just-inserted single row.

    SQLAlchemy types ``inserted_primary_key`` as optionally absent; after a
    single-row INSERT it is always present, so narrow it here.
    """
    pk = res.inserted_primary_key
    if pk is None:
        raise RuntimeError("INSERT did not return a primary key")
    return int(pk[0])


# --- Generic fetch ----------------------------------------------------------


def get_one(conn: Connection, table, id_: int) -> dict[str, Any] | None:
    row = conn.execute(select(table).where(table.c.id == id_)).first()
    return _row_to_dict(row) if row else None


def list_all(conn: Connection, table) -> list[dict[str, Any]]:
    rows = conn.execute(select(table)).all()
    return [_row_to_dict(r) for r in rows]


# --- Top-bar search ---------------------------------------------------------

# Kind label -> table, used to build one search query per record type. The
# label is what the API returns so the frontend can link to the detail page.
_SEARCH_TABLES: tuple[tuple[str, Any], ...] = (
    ("organization", db.organizations),
    ("contact", db.contacts),
    ("deal", db.deals),
)


def _search_one(conn: Connection, table, needle: str) -> list[dict[str, Any]]:
    """id/name of a table's rows whose name contains ``needle`` (already
    lower-cased), ordered by name.

    Case-folding is done with ``lower()`` on both sides inside the query — not a
    database-specific collation — so SQLite and Postgres return the same rows
    (overview.md Concern 14). The needle is bound as a parameter (no string
    concatenation into SQL); only the LIKE wildcards are literal.
    """
    pattern = f"%{needle}%"
    rows = conn.execute(
        select(table.c.id, table.c.name)
        .where(func.lower(table.c.name).like(pattern))
        .order_by(table.c.name)
    ).all()
    return [{"id": r[0], "name": r[1]} for r in rows]


def search(conn: Connection, query: str) -> dict[str, list[dict[str, Any]]]:
    """Find organizations, contacts and deals by a case-insensitive substring of
    their name, grouped by kind (accounts.md). Each result carries id/kind/name.

    An empty or whitespace-only query matches nothing.
    """
    needle = query.strip().lower()
    grouped: dict[str, list[dict[str, Any]]] = {
        "organizations": [],
        "contacts": [],
        "deals": [],
    }
    if not needle:
        return grouped
    for kind, table in _SEARCH_TABLES:
        hits = [{**row, "kind": kind} for row in _search_one(conn, table, needle)]
        grouped[f"{kind}s"] = hits
    return grouped


# --- Deals: validation + derived + stage rule ------------------------------


def contact_in_org(conn: Connection, contact_id: int, org_id: int) -> bool:
    """True if the contact exists and belongs to the given organization.

    A deal's primary contact must belong to the deal's organization (§2.3).
    """
    row = conn.execute(
        select(db.contacts.c.organization_id).where(db.contacts.c.id == contact_id)
    ).first()
    return row is not None and row[0] == org_id


def deal_out(deal: dict[str, Any]) -> dict[str, Any]:
    """Attach the derived is_late flag for responses."""
    d = dict(deal)
    d["is_late"] = is_late(deal)
    return d


def apply_stage_change(
    conn: Connection, deal: dict[str, Any], new_stage: str, user_id: str
) -> None:
    """Write a stage_change activity for a deal that moved stages.

    The activity is stamped with the user who made the change (the verified
    token's user id), like any other write.
    """
    conn.execute(
        insert(db.activities).values(
            type="stage_change",
            deal_id=deal["id"],
            description=f"Moved from {deal['stage']} to {new_stage}",
            happened_at=datetime.now(timezone.utc),
            follow_up_done=False,
            created_by=user_id,
            updated_by=user_id,
        )
    )


def resolve_probability(
    patch: dict[str, Any], current: dict[str, Any], new_stage: str, stage_changed: bool
) -> tuple[int, bool]:
    """Decide the probability and the manual flag after an update.

    Rules (§1.4):
      - A stage change always wins: the new stage's default is applied and the
        manual flag clears — unless the same patch sets the probability by hand.
      - A probability given in the patch is hand-set. The caller may say so
        explicitly with `probability_is_manual`; when it doesn't, a probability
        in the patch is taken as manual. This lets a client re-send the current
        probability on an unrelated edit (flag=false) without flipping it to
        manual (§1.4 bug: editing any field marked a default deal as manual).
      - Otherwise the current probability and manual flag are kept.
    """
    prob_given = "probability" in patch and patch["probability"] is not None
    manual_given = patch.get("probability_is_manual")

    if prob_given:
        is_manual = bool(manual_given) if manual_given is not None else True
        # A stage change in the same patch still overrides unless the
        # probability is explicitly flagged manual.
        if stage_changed and not is_manual:
            return stage_default_probability(new_stage), False
        return int(patch["probability"]), is_manual
    if stage_changed:
        return stage_default_probability(new_stage), False
    return int(current["probability"]), bool(current["probability_is_manual"])


# --- Delete-blocking --------------------------------------------------------


def organization_blockers(conn: Connection, org_id: int) -> list[dict[str, Any]]:
    blockers: list[dict[str, Any]] = []
    contacts = conn.execute(
        select(func.count())
        .select_from(db.contacts)
        .where(db.contacts.c.organization_id == org_id)
    ).scalar()
    deals = conn.execute(
        select(func.count())
        .select_from(db.deals)
        .where(db.deals.c.organization_id == org_id)
    ).scalar()
    if contacts:
        blockers.append({"type": "contacts", "count": contacts})
    if deals:
        blockers.append({"type": "deals", "count": deals})
    return blockers


def contact_blockers(conn: Connection, contact_id: int) -> list[dict[str, Any]]:
    blockers: list[dict[str, Any]] = []
    deals = conn.execute(
        select(func.count())
        .select_from(db.deals)
        .where(db.deals.c.primary_contact_id == contact_id)
    ).scalar()
    activities = conn.execute(
        select(func.count())
        .select_from(db.activities)
        .where(db.activities.c.contact_id == contact_id)
    ).scalar()
    if deals:
        blockers.append({"type": "deals", "count": deals})
    if activities:
        blockers.append({"type": "activities", "count": activities})
    return blockers
