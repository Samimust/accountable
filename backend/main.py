"""FastAPI application: CRUD for the four records, the stage/probability rule,
stage_change activities, delete-blocking, the dashboard aggregate and meta."""

from __future__ import annotations

import os
from collections.abc import AsyncGenerator, Iterator
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from sqlalchemy import delete, insert, select, update
from sqlalchemy.engine import Connection, Engine

from backend import auth, db, repo, schemas
from backend.auth import User, require_user
from backend.dashboard import build_dashboard
from backend.domain import (
    OPEN_STAGES,
    STAGES,
    stage_default_probability,
)
from backend.seed import seed_if_empty


@asynccontextmanager
async def _lifespan(_app: FastAPI) -> AsyncGenerator[None]:
    """Create the tables and seed the sample data when empty, at boot.

    In deployment this prepares a fresh Supabase Postgres before the first
    request (docs/specs/accounts.md); `seed_if_empty` only seeds an empty
    database, so it is safe on every restart. When a test has already injected
    an engine via `set_engine`, `get_engine` returns it untouched and does not
    seed, so this is a no-op there."""
    auth.assert_safe_startup()
    get_engine()
    yield


app = FastAPI(title="Accountable API", lifespan=_lifespan)

# Local single-user app: only the dev frontend needs cross-origin access.
# Overridable with ACCOUNTABLE_CORS_ORIGINS (comma-separated) if the dev server
# runs on a different host/port.
_DEFAULT_CORS_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]
_cors_origins = [
    o.strip()
    for o in os.environ.get(
        "ACCOUNTABLE_CORS_ORIGINS", ",".join(_DEFAULT_CORS_ORIGINS)
    ).split(",")
    if o.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

_engine: Engine | None = None


def get_engine() -> Engine:
    global _engine
    if _engine is None:
        _engine = db.make_engine()
        seed_if_empty(_engine)
    return _engine


def set_engine(engine: Engine) -> None:
    """Used by tests to inject a dedicated database."""
    global _engine
    _engine = engine


def conn_dep() -> Iterator[Connection]:
    engine = get_engine()
    with engine.begin() as conn:
        yield conn


# --- Helpers ----------------------------------------------------------------


def _require(obj: dict[str, Any] | None, name: str) -> dict[str, Any]:
    if obj is None:
        raise HTTPException(status_code=404, detail=f"{name} not found")
    return obj


def _stamps_create(user: User) -> dict[str, Any]:
    """Timestamps plus who-added/who-last-changed, both set to the verified user
    on create. The user id comes from the token, never the request body."""
    now = datetime.now(timezone.utc)
    return {
        "created_at": now,
        "updated_at": now,
        "created_by": user.id,
        "updated_by": user.id,
    }


def _stamp_update(user: User) -> dict[str, Any]:
    """Updated timestamp plus who-last-changed, set to the verified user."""
    return {"updated_at": datetime.now(timezone.utc), "updated_by": user.id}


# ===========================================================================
# Meta
# ===========================================================================


@app.get("/api/meta/stages")
def meta_stages(_user: User = Depends(require_user)) -> list[dict[str, Any]]:
    return [
        {
            "stage": s,
            "default_probability": stage_default_probability(s),
            "is_open": s in OPEN_STAGES,
        }
        for s in STAGES
    ]


@app.get("/api/search", response_model=schemas.SearchResults)
def search(
    q: str = Query(default=""),
    conn: Connection = Depends(conn_dep),
    _user: User = Depends(require_user),
):
    """Top-bar search: organizations, contacts and deals whose name contains
    ``q``, case-insensitively, grouped by kind (accounts.md)."""
    return repo.search(conn, q)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/test/reset")
def test_reset() -> dict[str, str]:
    """Reseed the database. Enabled only when ACCOUNTABLE_ALLOW_RESET is set,
    so the e2e suite can isolate tests. Never available in normal runs."""
    from backend.seed import reset

    if not os.environ.get("ACCOUNTABLE_ALLOW_RESET"):
        raise HTTPException(status_code=404, detail="Not found")
    reset(get_engine())
    return {"status": "reseeded"}


# ===========================================================================
# Organizations
# ===========================================================================


@app.get("/api/organizations", response_model=list[schemas.Organization])
def list_organizations(
    search: str | None = Query(default=None),
    conn: Connection = Depends(conn_dep),
    _user: User = Depends(require_user),
):
    rows = repo.list_all(conn, db.organizations)
    if search:
        q = search.lower()
        rows = [
            r
            for r in rows
            if q in (r["name"] or "").lower()
            or q in (r["industry"] or "").lower()
            or q in (r["website"] or "").lower()
        ]
    return rows


@app.get("/api/organizations/{org_id}")
def get_organization(
    org_id: int,
    conn: Connection = Depends(conn_dep),
    _user: User = Depends(require_user),
):
    org = _require(repo.get_one(conn, db.organizations, org_id), "Organization")
    contacts = conn.execute(
        select(db.contacts).where(db.contacts.c.organization_id == org_id)
    ).all()
    deals = conn.execute(
        select(db.deals).where(db.deals.c.organization_id == org_id)
    ).all()
    return {
        **org,
        "contacts": [dict(c._mapping) for c in contacts],
        "deals": [repo.deal_out(dict(d._mapping)) for d in deals],
    }


@app.post("/api/organizations", response_model=schemas.Organization, status_code=201)
def create_organization(
    payload: schemas.OrganizationCreate,
    conn: Connection = Depends(conn_dep),
    user: User = Depends(require_user),
):
    values = {**payload.model_dump(), **_stamps_create(user)}
    res = conn.execute(insert(db.organizations).values(**values))
    return _require(
        repo.get_one(conn, db.organizations, repo.new_id(res)), "Organization"
    )


@app.patch("/api/organizations/{org_id}", response_model=schemas.Organization)
def update_organization(
    org_id: int,
    payload: schemas.OrganizationUpdate,
    conn: Connection = Depends(conn_dep),
    user: User = Depends(require_user),
):
    _require(repo.get_one(conn, db.organizations, org_id), "Organization")
    values = {**payload.model_dump(exclude_unset=True), **_stamp_update(user)}
    conn.execute(
        update(db.organizations).where(db.organizations.c.id == org_id).values(**values)
    )
    return repo.get_one(conn, db.organizations, org_id)


@app.delete("/api/organizations/{org_id}", status_code=204)
def delete_organization(
    org_id: int,
    conn: Connection = Depends(conn_dep),
    _user: User = Depends(require_user),
):
    _require(repo.get_one(conn, db.organizations, org_id), "Organization")
    blockers = repo.organization_blockers(conn, org_id)
    if blockers:
        return JSONResponse(
            status_code=409,
            content={"error": "has_linked_records", "blockers": blockers},
        )
    conn.execute(delete(db.organizations).where(db.organizations.c.id == org_id))
    return Response(status_code=204)


# ===========================================================================
# Contacts
# ===========================================================================


@app.get("/api/contacts", response_model=list[schemas.Contact])
def list_contacts(
    search: str | None = Query(default=None),
    status: str | None = Query(default=None),
    conn: Connection = Depends(conn_dep),
    _user: User = Depends(require_user),
):
    rows = repo.list_all(conn, db.contacts)
    if status:
        rows = [r for r in rows if r["status"] == status]
    if search:
        q = search.lower()
        rows = [
            r
            for r in rows
            if q in (r["name"] or "").lower()
            or q in (r["email"] or "").lower()
            or q in (r["job_title"] or "").lower()
        ]
    return rows


@app.get("/api/contacts/{contact_id}")
def get_contact(
    contact_id: int,
    conn: Connection = Depends(conn_dep),
    _user: User = Depends(require_user),
):
    contact = _require(repo.get_one(conn, db.contacts, contact_id), "Contact")
    org = repo.get_one(conn, db.organizations, contact["organization_id"])
    deals = conn.execute(
        select(db.deals).where(db.deals.c.primary_contact_id == contact_id)
    ).all()
    timeline = conn.execute(
        select(db.activities)
        .where(db.activities.c.contact_id == contact_id)
        .order_by(db.activities.c.happened_at.desc(), db.activities.c.created_at.desc())
    ).all()
    return {
        **contact,
        "organization": org,
        "deals": [repo.deal_out(dict(d._mapping)) for d in deals],
        "timeline": [dict(a._mapping) for a in timeline],
    }


@app.post("/api/contacts", response_model=schemas.Contact, status_code=201)
def create_contact(
    payload: schemas.ContactCreate,
    conn: Connection = Depends(conn_dep),
    user: User = Depends(require_user),
):
    values = {**payload.model_dump(), **_stamps_create(user)}
    res = conn.execute(insert(db.contacts).values(**values))
    return _require(repo.get_one(conn, db.contacts, repo.new_id(res)), "Contact")


@app.patch("/api/contacts/{contact_id}", response_model=schemas.Contact)
def update_contact(
    contact_id: int,
    payload: schemas.ContactUpdate,
    conn: Connection = Depends(conn_dep),
    user: User = Depends(require_user),
):
    _require(repo.get_one(conn, db.contacts, contact_id), "Contact")
    values = {**payload.model_dump(exclude_unset=True), **_stamp_update(user)}
    conn.execute(
        update(db.contacts).where(db.contacts.c.id == contact_id).values(**values)
    )
    return repo.get_one(conn, db.contacts, contact_id)


@app.delete("/api/contacts/{contact_id}", status_code=204)
def delete_contact(
    contact_id: int,
    conn: Connection = Depends(conn_dep),
    _user: User = Depends(require_user),
):
    _require(repo.get_one(conn, db.contacts, contact_id), "Contact")
    blockers = repo.contact_blockers(conn, contact_id)
    if blockers:
        return JSONResponse(
            status_code=409,
            content={"error": "has_linked_records", "blockers": blockers},
        )
    conn.execute(delete(db.contacts).where(db.contacts.c.id == contact_id))
    return Response(status_code=204)


# ===========================================================================
# Deals
# ===========================================================================


@app.get("/api/deals")
def list_deals(
    search: str | None = Query(default=None),
    stage: str | None = Query(default=None),
    conn: Connection = Depends(conn_dep),
    _user: User = Depends(require_user),
):
    rows = repo.list_all(conn, db.deals)
    if stage:
        rows = [r for r in rows if r["stage"] == stage]
    if search:
        q = search.lower()
        rows = [r for r in rows if q in (r["name"] or "").lower()]
    return [repo.deal_out(r) for r in rows]


@app.get("/api/deals/{deal_id}")
def get_deal(
    deal_id: int,
    conn: Connection = Depends(conn_dep),
    _user: User = Depends(require_user),
):
    deal = _require(repo.get_one(conn, db.deals, deal_id), "Deal")
    org = repo.get_one(conn, db.organizations, deal["organization_id"])
    contact = repo.get_one(conn, db.contacts, deal["primary_contact_id"])
    timeline = conn.execute(
        select(db.activities)
        .where(db.activities.c.deal_id == deal_id)
        .order_by(db.activities.c.happened_at.desc(), db.activities.c.created_at.desc())
    ).all()
    return {
        **repo.deal_out(deal),
        "organization": org,
        "primary_contact": contact,
        "timeline": [dict(a._mapping) for a in timeline],
    }


@app.post("/api/deals", status_code=201)
def create_deal(
    payload: schemas.DealCreate,
    conn: Connection = Depends(conn_dep),
    user: User = Depends(require_user),
):
    data = payload.model_dump()
    # The primary contact must belong to the deal's organization (§2.3).
    if not repo.contact_in_org(
        conn, data["primary_contact_id"], data["organization_id"]
    ):
        raise HTTPException(
            status_code=422,
            detail="primary_contact_id must belong to the deal's organization.",
        )
    # Probability (§1.4). Honour an explicit manual flag; otherwise a deal takes
    # its stage's default. We re-derive the default here rather than trusting a
    # supplied probability when the deal isn't flagged manual, so a client that
    # sends a stale/default-for-the-wrong-stage value can't create a deal at the
    # wrong probability.
    manual = bool(data.get("probability_is_manual"))
    if manual and data.get("probability") is not None:
        data["probability_is_manual"] = True
    else:
        data["probability"] = stage_default_probability(data["stage"])
        data["probability_is_manual"] = False

    # board_position: append to the end of the target stage column.
    max_pos = conn.execute(
        select(db.deals.c.board_position).where(db.deals.c.stage == data["stage"])
    ).all()
    data["board_position"] = max(([p[0] for p in max_pos] or [0.0])) + 1000.0

    values = {**data, **_stamps_create(user)}
    res = conn.execute(insert(db.deals).values(**values))
    deal = _require(repo.get_one(conn, db.deals, repo.new_id(res)), "Deal")
    return repo.deal_out(deal)


@app.patch("/api/deals/{deal_id}")
def update_deal(
    deal_id: int,
    payload: schemas.DealUpdate,
    conn: Connection = Depends(conn_dep),
    user: User = Depends(require_user),
):
    current = _require(repo.get_one(conn, db.deals, deal_id), "Deal")
    patch = payload.model_dump(exclude_unset=True)

    # If the org or the primary contact is being changed, keep them consistent:
    # the primary contact must belong to the deal's organization (§2.3).
    if "organization_id" in patch or "primary_contact_id" in patch:
        eff_org = patch.get("organization_id", current["organization_id"])
        eff_contact = patch.get("primary_contact_id", current["primary_contact_id"])
        if not repo.contact_in_org(conn, eff_contact, eff_org):
            raise HTTPException(
                status_code=422,
                detail="primary_contact_id must belong to the deal's organization.",
            )

    new_stage = patch.get("stage", current["stage"])
    stage_changed = "stage" in patch and patch["stage"] != current["stage"]

    # Probability rule (§1.4).
    if "stage" in patch or "probability" in patch:
        prob, is_manual = repo.resolve_probability(
            patch, current, new_stage, stage_changed
        )
        patch["probability"] = prob
        patch["probability_is_manual"] = is_manual

    if stage_changed:
        repo.apply_stage_change(conn, current, new_stage, user.id)

    values = {**patch, **_stamp_update(user)}
    conn.execute(update(db.deals).where(db.deals.c.id == deal_id).values(**values))
    return repo.deal_out(_require(repo.get_one(conn, db.deals, deal_id), "Deal"))


@app.delete("/api/deals/{deal_id}", status_code=204)
def delete_deal(
    deal_id: int,
    conn: Connection = Depends(conn_dep),
    _user: User = Depends(require_user),
):
    _require(repo.get_one(conn, db.deals, deal_id), "Deal")
    # A deal with activities CAN be deleted; its activities go with it (§1.5).
    conn.execute(delete(db.activities).where(db.activities.c.deal_id == deal_id))
    conn.execute(delete(db.deals).where(db.deals.c.id == deal_id))
    return Response(status_code=204)


# ===========================================================================
# Activities
# ===========================================================================


@app.get("/api/activities", response_model=list[schemas.Activity])
def list_activities(
    conn: Connection = Depends(conn_dep),
    _user: User = Depends(require_user),
):
    rows = conn.execute(
        select(db.activities).order_by(
            db.activities.c.happened_at.desc(), db.activities.c.created_at.desc()
        )
    ).all()
    return [dict(a._mapping) for a in rows]


@app.post("/api/activities", response_model=schemas.Activity, status_code=201)
def create_activity(
    payload: schemas.ActivityCreate,
    conn: Connection = Depends(conn_dep),
    user: User = Depends(require_user),
):
    data = payload.model_dump()
    if (data.get("contact_id") is None) == (data.get("deal_id") is None):
        raise HTTPException(
            status_code=422,
            detail="Exactly one of contact_id or deal_id must be set.",
        )
    if data.get("happened_at") is None:
        data["happened_at"] = datetime.now(timezone.utc)
    values = {**data, **_stamps_create(user)}
    res = conn.execute(insert(db.activities).values(**values))
    return _require(repo.get_one(conn, db.activities, repo.new_id(res)), "Activity")


@app.patch("/api/activities/{activity_id}", response_model=schemas.Activity)
def update_activity(
    activity_id: int,
    payload: schemas.ActivityUpdate,
    conn: Connection = Depends(conn_dep),
    user: User = Depends(require_user),
):
    current = _require(repo.get_one(conn, db.activities, activity_id), "Activity")
    if current["type"] == "stage_change":
        raise HTTPException(
            status_code=422, detail="stage_change activities are not editable."
        )
    values = {**payload.model_dump(exclude_unset=True), **_stamp_update(user)}
    conn.execute(
        update(db.activities).where(db.activities.c.id == activity_id).values(**values)
    )
    return repo.get_one(conn, db.activities, activity_id)


@app.delete("/api/activities/{activity_id}", status_code=204)
def delete_activity(
    activity_id: int,
    conn: Connection = Depends(conn_dep),
    _user: User = Depends(require_user),
):
    current = _require(repo.get_one(conn, db.activities, activity_id), "Activity")
    if current["type"] == "stage_change":
        raise HTTPException(
            status_code=422, detail="stage_change activities are not deletable."
        )
    conn.execute(delete(db.activities).where(db.activities.c.id == activity_id))
    return Response(status_code=204)


# ===========================================================================
# Dashboard
# ===========================================================================


@app.get("/api/dashboard")
def dashboard(
    conn: Connection = Depends(conn_dep),
    _user: User = Depends(require_user),
):
    return build_dashboard(conn)


# ===========================================================================
# Static frontend (deployment)
# ===========================================================================
#
# In deployment this one service serves the built Vite app alongside the JSON
# API (docs/specs/accounts.md). The build lands in `frontend/dist`; when it is
# present we serve its hashed assets and fall back to `index.html` for any
# non-/api path so client-side routing works on a hard refresh. When it is
# absent — local dev (Vite serves the UI) and the tests — nothing is mounted,
# so the API behaves exactly as before.

_FRONTEND_DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"


def _mount_frontend(application: FastAPI, dist: Path) -> None:
    index_file = dist / "index.html"
    assets_dir = dist / "assets"
    if assets_dir.is_dir():
        application.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @application.get("/{full_path:path}", include_in_schema=False)
    def spa_fallback(full_path: str) -> Response:
        # The API owns /api/*; never let the SPA fallback shadow it. Routes
        # declared above already match real API paths, so this only fires for
        # an unknown /api path, which should 404 as JSON, not serve the app.
        if full_path == "api" or full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not found")
        # Serve a real build file when the path points at one (e.g. favicon),
        # otherwise hand back index.html for client-side routing.
        candidate = (dist / full_path).resolve()
        if full_path and candidate.is_file() and dist in candidate.parents:
            return FileResponse(candidate)
        return FileResponse(index_file)


if (_FRONTEND_DIST / "index.html").is_file():
    _mount_frontend(app, _FRONTEND_DIST)
