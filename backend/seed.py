"""Sample-data seeder. Generates realistic data relative to today, so every
screen looks alive on first run. Running it resets the database."""

from __future__ import annotations

from datetime import date, datetime, time, timedelta, timezone
from typing import cast

from sqlalchemy import delete, insert
from sqlalchemy.engine import Engine

from backend import db
from backend.domain import stage_default_probability, today
from backend.repo import new_id


# A fixed, synthetic user id for the who-added/who-last-changed stamps on seeded
# rows. It is not a real Supabase user; it just gives the sample data a stable,
# non-null author so detail pages have something to show on first run.
SEED_USER_ID = "seed-user"


def _dt(d: date, hour: int = 9, minute: int = 0) -> datetime:
    return datetime.combine(d, time(hour, minute), tzinfo=timezone.utc)


def reset(engine: Engine) -> None:
    """Drop all rows and insert a fresh sample dataset."""
    db.create_all(engine)
    ref = today()
    _stamp = {"created_by": SEED_USER_ID, "updated_by": SEED_USER_ID}

    with engine.begin() as conn:
        # Clear in FK-safe order.
        conn.execute(delete(db.activities))
        conn.execute(delete(db.deals))
        conn.execute(delete(db.contacts))
        conn.execute(delete(db.organizations))

        # --- Organizations ---
        orgs = [
            {
                "name": "Brightwave Media",
                "website": "brightwave.example",
                "industry": "Media",
                "notes": "Long-standing account; renews annually.",
            },
            {
                "name": "Northwind Logistics",
                "website": "northwind.example",
                "industry": "Logistics",
                "notes": "Expanding into new regions.",
            },
            {
                "name": "Atlas Foods",
                "website": "atlasfoods.example",
                "industry": "Food & Beverage",
                "notes": "Price-sensitive; values support.",
            },
            {
                "name": "Vireo Health",
                "website": "vireohealth.example",
                "industry": "Healthcare",
                "notes": "Compliance matters a great deal.",
            },
            {
                "name": "Coastal Supply",
                "website": "coastalsupply.example",
                "industry": "Retail",
                "notes": "Seasonal demand.",
            },
            {
                "name": "Harbor Dynamics",
                "website": "harbordynamics.example",
                "industry": "Manufacturing",
                "notes": "Evaluating a platform migration.",
            },
            {
                "name": "Westbrook Retail",
                "website": "westbrook.example",
                "industry": "Retail",
                "notes": "Multi-site rollout under discussion.",
            },
            {
                "name": "Summit Analytics",
                "website": "summitanalytics.example",
                "industry": "Software",
                "notes": "Data-driven buyer.",
            },
        ]
        org_ids = [
            new_id(conn.execute(insert(db.organizations).values(**o, **_stamp)))
            for o in orgs
        ]
        org = {o["name"]: oid for o, oid in zip(orgs, org_ids)}

        # --- Contacts (at every status) ---
        contacts = [
            {
                "name": "Dana Osei",
                "email": "dana@brightwave.example",
                "phone": "555-0101",
                "job_title": "Marketing Director",
                "org": "Brightwave Media",
                "status": "customer",
            },
            {
                "name": "Omar Haddad",
                "email": "omar@northwind.example",
                "phone": "555-0102",
                "job_title": "Operations Lead",
                "org": "Northwind Logistics",
                "status": "qualified",
            },
            {
                "name": "Marco Díaz",
                "email": "marco@atlasfoods.example",
                "phone": "555-0103",
                "job_title": "Procurement Manager",
                "org": "Atlas Foods",
                "status": "lead",
            },
            {
                "name": "Priya Nair",
                "email": "priya@vireohealth.example",
                "phone": "555-0104",
                "job_title": "Compliance Officer",
                "org": "Vireo Health",
                "status": "qualified",
            },
            {
                "name": "Lena Park",
                "email": "lena@coastalsupply.example",
                "phone": "555-0105",
                "job_title": "Store Operations",
                "org": "Coastal Supply",
                "status": "lead",
            },
            {
                "name": "Rae Collins",
                "email": "rae@harbordynamics.example",
                "phone": "555-0106",
                "job_title": "CTO",
                "org": "Harbor Dynamics",
                "status": "customer",
            },
            {
                "name": "Jo Tan",
                "email": "jo@westbrook.example",
                "phone": "555-0107",
                "job_title": "Regional Manager",
                "org": "Westbrook Retail",
                "status": "qualified",
            },
            {
                "name": "Sofia Ruiz",
                "email": "sofia@summitanalytics.example",
                "phone": "555-0108",
                "job_title": "Head of Data",
                "org": "Summit Analytics",
                "status": "customer",
            },
            {
                "name": "Evan Brooks",
                "email": "evan@brightwave.example",
                "phone": "555-0109",
                "job_title": "Finance",
                "org": "Brightwave Media",
                "status": "lead",
            },
            {
                "name": "Nadia Khan",
                "email": "nadia@northwind.example",
                "phone": "555-0110",
                "job_title": "CEO",
                "org": "Northwind Logistics",
                "status": "customer",
            },
        ]
        contact_ids: dict[str, int] = {}
        for c in contacts:
            cid = new_id(
                conn.execute(
                    insert(db.contacts).values(
                        name=c["name"],
                        email=c["email"],
                        phone=c["phone"],
                        job_title=c["job_title"],
                        organization_id=org[c["org"]],
                        status=c["status"],
                        **_stamp,
                    )
                )
            )
            contact_ids[c["name"]] = cid

        def D(days: int) -> date:  # noqa: N802 — relative date helper
            return ref + timedelta(days=days)

        # --- Deals ---
        # (name, org, contact, stage, value_cents, close_date, manual_prob)
        deal_specs = [
            # Open — New
            (
                "Pilot rollout — East region",
                "Coastal Supply",
                "Lena Park",
                "New",
                4_800_000,
                D(40),
                None,
            ),
            (
                "Inventory add-on",
                "Atlas Foods",
                "Marco Díaz",
                "New",
                3_200_000,
                D(55),
                None,
            ),
            (
                "Returns portal",
                "Vireo Health",
                "Priya Nair",
                "New",
                5_400_000,
                D(-6),
                None,
            ),  # late
            # Open — Qualified
            (
                "Warehouse software",
                "Northwind Logistics",
                "Omar Haddad",
                "Qualified",
                8_600_000,
                D(30),
                None,
            ),
            (
                "Seasonal expansion",
                "Westbrook Retail",
                "Jo Tan",
                "Qualified",
                6_200_000,
                D(25),
                None,
            ),
            (
                "Support tier upgrade",
                "Brightwave Media",
                "Dana Osei",
                "Qualified",
                5_000_000,
                D(48),
                None,
            ),
            # Open — Proposal
            (
                "Platform migration",
                "Harbor Dynamics",
                "Rae Collins",
                "Proposal",
                13_200_000,
                D(20),
                None,
            ),
            (
                "Analytics bundle",
                "Atlas Foods",
                "Marco Díaz",
                "Proposal",
                7_400_000,
                D(-10),
                None,
            ),  # late
            (
                "Compliance module",
                "Vireo Health",
                "Priya Nair",
                "Proposal",
                4_000_000,
                D(35),
                60,
            ),  # manual prob
            # Open — Negotiation
            (
                "Enterprise license",
                "Northwind Logistics",
                "Nadia Khan",
                "Negotiation",
                9_800_000,
                D(12),
                None,
            ),
            (
                "Multi-site contract",
                "Westbrook Retail",
                "Jo Tan",
                "Negotiation",
                5_800_000,
                D(18),
                None,
            ),
            (
                "Renewal + expansion",
                "Brightwave Media",
                "Dana Osei",
                "Negotiation",
                3_000_000,
                D(-3),
                None,
            ),  # late
            # Won — spread over the trailing year
            (
                "Harbor platform phase 1",
                "Harbor Dynamics",
                "Rae Collins",
                "Won",
                12_400_000,
                D(-14),
                None,
            ),
            (
                "Brightwave annual renewal",
                "Brightwave Media",
                "Dana Osei",
                "Won",
                8_000_000,
                D(-45),
                None,
            ),
            (
                "Summit data pipeline",
                "Summit Analytics",
                "Sofia Ruiz",
                "Won",
                9_500_000,
                D(-80),
                None,
            ),
            (
                "Coastal seasonal order",
                "Coastal Supply",
                "Lena Park",
                "Won",
                4_200_000,
                D(-120),
                None,
            ),
            (
                "Northwind fleet system",
                "Northwind Logistics",
                "Nadia Khan",
                "Won",
                11_000_000,
                D(-160),
                None,
            ),
            (
                "Atlas supply contract",
                "Atlas Foods",
                "Marco Díaz",
                "Won",
                6_700_000,
                D(-210),
                None,
            ),
            (
                "Westbrook pilot",
                "Westbrook Retail",
                "Jo Tan",
                "Won",
                5_300_000,
                D(-250),
                None,
            ),
            (
                "Vireo onboarding",
                "Vireo Health",
                "Priya Nair",
                "Won",
                7_100_000,
                D(-300),
                None,
            ),
            # Lost
            (
                "Legacy integration",
                "Atlas Foods",
                "Marco Díaz",
                "Lost",
                4_500_000,
                D(-30),
                None,
            ),
            (
                "Trial that lapsed",
                "Coastal Supply",
                "Lena Park",
                "Lost",
                2_800_000,
                D(-90),
                None,
            ),
        ]

        deal_ids: dict[str, int] = {}
        position_by_stage: dict[str, float] = {}
        for name, org_name, contact_name, stage, value, cd, manual in deal_specs:
            if manual is not None:
                prob = manual
                is_manual = True
            else:
                prob = stage_default_probability(stage)
                is_manual = False
            pos = position_by_stage.get(stage, 0.0) + 1000.0
            position_by_stage[stage] = pos
            did = new_id(
                conn.execute(
                    insert(db.deals).values(
                        name=name,
                        organization_id=org[org_name],
                        primary_contact_id=contact_ids[contact_name],
                        stage=stage,
                        value=value,
                        probability=prob,
                        probability_is_manual=is_manual,
                        close_date=cd,
                        board_position=pos,
                        **_stamp,
                    )
                )
            )
            deal_ids[name] = did

        # --- Activities (notes/calls/emails + follow-ups + stage changes) ---
        acts = [
            # Follow-ups: some overdue, some due soon.
            {
                "type": "call",
                "contact": "Dana Osei",
                "deal": "Renewal + expansion",
                "description": "Call Dana about renewal terms",
                "happened": D(-2),
                "follow_up": D(-2),
                "done": False,
            },
            {
                "type": "email",
                "contact": "Omar Haddad",
                "deal": "Warehouse software",
                "description": "Send proposal to Northwind",
                "happened": D(-1),
                "follow_up": D(-1),
                "done": False,
            },
            {
                "type": "note",
                "contact": "Marco Díaz",
                "deal": "Analytics bundle",
                "description": "Follow up on contract redlines",
                "happened": D(-3),
                "follow_up": D(-4),
                "done": False,
            },
            {
                "type": "call",
                "contact": "Priya Nair",
                "deal": "Compliance module",
                "description": "Demo with Priya Nair",
                "happened": D(0),
                "follow_up": D(1),
                "done": False,
            },
            {
                "type": "email",
                "contact": "Lena Park",
                "deal": "Pilot rollout — East region",
                "description": "Check in after onboarding",
                "happened": D(0),
                "follow_up": D(3),
                "done": False,
            },
            # Plain logged activity, newest first in timelines.
            {
                "type": "note",
                "contact": "Rae Collins",
                "deal": "Platform migration",
                "description": "Reviewed architecture requirements",
                "happened": D(-5),
                "follow_up": None,
                "done": False,
            },
            {
                "type": "email",
                "contact": "Jo Tan",
                "deal": "Multi-site contract",
                "description": "Shared pricing for all sites",
                "happened": D(-6),
                "follow_up": D(-8),
                "done": True,
            },  # done
            {
                "type": "call",
                "contact": "Sofia Ruiz",
                "deal": None,
                "description": "Quarterly check-in",
                "happened": D(-7),
                "follow_up": None,
                "done": False,
            },
        ]
        for a in acts:
            conn.execute(
                insert(db.activities).values(
                    type=a["type"],
                    contact_id=contact_ids.get(a["contact"]) if a["contact"] else None,
                    deal_id=deal_ids.get(a["deal"]) if a["deal"] else None,
                    description=a["description"],
                    happened_at=_dt(cast(date, a["happened"]), 9, 30),
                    follow_up_date=a["follow_up"],
                    follow_up_done=a["done"],
                    **_stamp,
                )
            )

        # A couple of automatic stage-change entries so recent activity has them.
        conn.execute(
            insert(db.activities).values(
                type="stage_change",
                deal_id=deal_ids["Platform migration"],
                description="Moved from Qualified to Proposal",
                happened_at=_dt(D(-4), 10, 0),
                **_stamp,
            )
        )
        conn.execute(
            insert(db.activities).values(
                type="stage_change",
                deal_id=deal_ids["Harbor platform phase 1"],
                description="Moved from Negotiation to Won",
                happened_at=_dt(D(-14), 11, 20),
                **_stamp,
            )
        )


def seed_if_empty(engine: Engine) -> bool:
    """Seed only when the database has no organizations (a new DB). Returns
    True if it seeded."""
    from sqlalchemy import func, select

    db.create_all(engine)
    with engine.connect() as conn:
        count = conn.execute(
            select(func.count()).select_from(db.organizations)
        ).scalar()
    if count == 0:
        reset(engine)
        return True
    return False


def main() -> None:
    path = db.default_db_path()
    engine = db.make_engine(path)
    reset(engine)
    print(f"Seeded sample data into {path}")


if __name__ == "__main__":
    main()
