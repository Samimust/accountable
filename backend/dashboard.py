"""Assemble the single dashboard payload from the domain helpers, so the board
and dashboard can never drift apart (one source of truth)."""

from __future__ import annotations

from typing import Any

from sqlalchemy import select
from sqlalchemy.engine import Connection

from backend import db
from backend.domain import (
    expected_revenue,
    funnel_by_stage,
    open_pipeline_value,
    today,
    won_by_month,
)


def _rows(conn: Connection, table) -> list[dict[str, Any]]:
    return [dict(r._mapping) for r in conn.execute(select(table)).all()]


def build_dashboard(conn: Connection) -> dict[str, Any]:
    deals = _rows(conn, db.deals)
    ref = today()

    # Monthly won deals & revenue over the trailing 12 months.
    months = [
        {
            "year": b.year,
            "month": b.month,
            "label": b.label,
            "deals_won": b.deals_won,
            "revenue_won": b.revenue_won,
        }
        for b in won_by_month(deals, ref)
    ]

    open_deals = [
        d
        for d in deals
        if d["stage"] in ("New", "Qualified", "Proposal", "Negotiation")
    ]

    # Recent activity: newest first, with contact/deal/org names for display.
    activities = conn.execute(
        select(db.activities).order_by(
            db.activities.c.happened_at.desc(), db.activities.c.created_at.desc()
        )
    ).all()
    contacts_by_id = {c["id"]: c for c in _rows(conn, db.contacts)}
    deals_by_id = {d["id"]: d for d in deals}

    recent = []
    for a in activities[:12]:
        row = dict(a._mapping)
        rel = None
        if row["deal_id"] and row["deal_id"] in deals_by_id:
            rel = deals_by_id[row["deal_id"]]["name"]
        elif row["contact_id"] and row["contact_id"] in contacts_by_id:
            rel = contacts_by_id[row["contact_id"]]["name"]
        row["related_name"] = rel
        recent.append(row)

    # Follow-ups: open (not done) items with a follow_up_date, split by today.
    upcoming, overdue = [], []
    for a in activities:
        row = dict(a._mapping)
        if row["follow_up_date"] is None or row["follow_up_done"]:
            continue
        rel = None
        if row["deal_id"] and row["deal_id"] in deals_by_id:
            rel = deals_by_id[row["deal_id"]]["name"]
        elif row["contact_id"] and row["contact_id"] in contacts_by_id:
            rel = contacts_by_id[row["contact_id"]]["name"]
        row["related_name"] = rel
        fud = row["follow_up_date"]
        if hasattr(fud, "date"):
            fud = fud.date()
        if fud < ref:
            overdue.append(row)
        else:
            upcoming.append(row)
    overdue.sort(key=lambda r: r["follow_up_date"])
    upcoming.sort(key=lambda r: r["follow_up_date"])

    return {
        "today": ref.isoformat(),
        "months": months,
        "open_pipeline_value": open_pipeline_value(deals),
        "expected_revenue": expected_revenue(deals),
        "open_deal_count": len(open_deals),
        "funnel": funnel_by_stage(deals),
        "recent_activity": recent,
        "follow_ups": {
            "overdue": overdue,
            "upcoming": upcoming,
            "overdue_count": len(overdue),
            "upcoming_count": len(upcoming),
        },
    }
