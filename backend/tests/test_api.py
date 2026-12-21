"""API tests (Proof: CRUD, stage rule, stage_change, delete-block, dashboard)."""

from __future__ import annotations


import pytest
from fastapi.testclient import TestClient

from backend import db, domain, main
from backend.auth import User, require_user
from backend.seed import reset

from .conftest import FROZEN_TODAY

# These API tests exercise the routes' behaviour, not the token check (that has
# its own tests in test_auth.py). Every route now requires a verified user, so
# the fixtures override the auth dependency with a fixed fake user — no token
# header, no network to Supabase.
TEST_USER = User(id="test-user", email="tester@example.com")


def _fake_require_user() -> User:
    return TEST_USER


@pytest.fixture
def client():
    """A TestClient backed by a fresh in-memory DB and the frozen clock."""
    engine = db.make_engine(":memory:")
    db.create_all(engine)
    main.set_engine(engine)
    main.app.dependency_overrides[require_user] = _fake_require_user
    domain.set_today(FROZEN_TODAY)
    try:
        with TestClient(main.app) as c:
            yield c
    finally:
        domain.set_today(None)
        main.app.dependency_overrides.pop(require_user, None)
        main._engine = None


@pytest.fixture
def seeded_client():
    engine = db.make_engine(":memory:")
    domain.set_today(FROZEN_TODAY)
    reset(engine)
    main.set_engine(engine)
    main.app.dependency_overrides[require_user] = _fake_require_user
    try:
        with TestClient(main.app) as c:
            yield c
    finally:
        domain.set_today(None)
        main.app.dependency_overrides.pop(require_user, None)
        main._engine = None


def _make_org(client, name="Acme") -> int:
    r = client.post("/api/organizations", json={"name": name})
    assert r.status_code == 201, r.text
    return r.json()["id"]


def _make_contact(client, org_id, name="Pat", status="lead") -> int:
    r = client.post(
        "/api/contacts",
        json={"name": name, "organization_id": org_id, "status": status},
    )
    assert r.status_code == 201, r.text
    return r.json()["id"]


def _make_deal(client, org_id, contact_id, **kw) -> dict:
    body = {
        "name": kw.get("name", "A deal"),
        "organization_id": org_id,
        "primary_contact_id": contact_id,
        "stage": kw.get("stage", "New"),
        "value": kw.get("value", 100_000),
    }
    if "probability" in kw:
        body["probability"] = kw["probability"]
    if "close_date" in kw:
        body["close_date"] = kw["close_date"]
    r = client.post("/api/deals", json=body)
    assert r.status_code == 201, r.text
    return r.json()


# --- Meta -------------------------------------------------------------------


def test_meta_stages(client):
    r = client.get("/api/meta/stages")
    assert r.status_code == 200
    stages = {s["stage"]: s for s in r.json()}
    assert stages["New"]["default_probability"] == 10
    assert stages["New"]["is_open"] is True
    assert stages["Won"]["is_open"] is False


# --- CRUD happy paths + 422 -------------------------------------------------


def test_organization_crud(client):
    oid = _make_org(client, "Globex")
    r = client.get(f"/api/organizations/{oid}")
    assert r.json()["name"] == "Globex"
    r = client.patch(f"/api/organizations/{oid}", json={"industry": "Tech"})
    assert r.json()["industry"] == "Tech"
    r = client.delete(f"/api/organizations/{oid}")
    assert r.status_code == 204
    assert client.get(f"/api/organizations/{oid}").status_code == 404


def test_create_organization_requires_name(client):
    r = client.post("/api/organizations", json={"name": ""})
    assert r.status_code == 422


def test_contact_bad_status_422(client):
    oid = _make_org(client)
    r = client.post(
        "/api/contacts",
        json={"name": "X", "organization_id": oid, "status": "nope"},
    )
    assert r.status_code == 422


def test_deal_create_defaults_probability_from_stage(client):
    oid = _make_org(client)
    cid = _make_contact(client, oid)
    deal = _make_deal(client, oid, cid, stage="Qualified")
    assert deal["probability"] == 25
    assert deal["probability_is_manual"] is False


# --- Stage / probability rule ----------------------------------------------


def test_stage_move_sets_default_probability(client):
    oid = _make_org(client)
    cid = _make_contact(client, oid)
    deal = _make_deal(client, oid, cid, stage="New")
    assert deal["probability"] == 10
    r = client.patch(f"/api/deals/{deal['id']}", json={"stage": "Proposal"})
    body = r.json()
    assert body["stage"] == "Proposal"
    assert body["probability"] == 50
    assert body["probability_is_manual"] is False


def test_manual_probability_kept_then_cleared_on_move(client):
    oid = _make_org(client)
    cid = _make_contact(client, oid)
    deal = _make_deal(client, oid, cid, stage="New")
    # Set probability by hand.
    r = client.patch(f"/api/deals/{deal['id']}", json={"probability": 42})
    body = r.json()
    assert body["probability"] == 42
    assert body["probability_is_manual"] is True
    # A value-only edit keeps the manual probability.
    r = client.patch(f"/api/deals/{deal['id']}", json={"value": 222_000})
    assert r.json()["probability"] == 42
    # A stage move clears it and applies the new default.
    r = client.patch(f"/api/deals/{deal['id']}", json={"stage": "Negotiation"})
    body = r.json()
    assert body["probability"] == 75
    assert body["probability_is_manual"] is False


def test_non_probability_edit_keeps_default_not_manual(client):
    # Regression (§1.4): editing an unrelated field must not flip a
    # stage-default deal to manual. The client re-sends the probability with an
    # explicit probability_is_manual=False, which the server must honour.
    oid = _make_org(client)
    cid = _make_contact(client, oid)
    deal = _make_deal(client, oid, cid, stage="Qualified")
    assert deal["probability_is_manual"] is False
    r = client.patch(
        f"/api/deals/{deal['id']}",
        json={"name": "Renamed", "probability": 25, "probability_is_manual": False},
    )
    body = r.json()
    assert body["probability"] == 25
    assert body["probability_is_manual"] is False


def test_create_non_new_stage_uses_stage_default_not_manual(client):
    # Regression (§1.4): creating a deal at a non-New stage without the manual
    # flag must take that stage's default, even if a stale/other probability is
    # sent — and must not be flagged manual.
    oid = _make_org(client)
    cid = _make_contact(client, oid)
    r = client.post(
        "/api/deals",
        json={
            "name": "Proposal deal",
            "organization_id": oid,
            "primary_contact_id": cid,
            "stage": "Proposal",
            "probability": 10,  # stale New default; should be ignored
        },
    )
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["probability"] == 50
    assert body["probability_is_manual"] is False


def test_create_with_explicit_manual_probability(client):
    oid = _make_org(client)
    cid = _make_contact(client, oid)
    r = client.post(
        "/api/deals",
        json={
            "name": "Hand-set deal",
            "organization_id": oid,
            "primary_contact_id": cid,
            "stage": "Proposal",
            "probability": 65,
            "probability_is_manual": True,
        },
    )
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["probability"] == 65
    assert body["probability_is_manual"] is True


def test_explicit_manual_flag_is_honoured(client):
    oid = _make_org(client)
    cid = _make_contact(client, oid)
    deal = _make_deal(client, oid, cid, stage="Proposal")
    # Set the default value by hand (flagged manual): must stay manual.
    r = client.patch(
        f"/api/deals/{deal['id']}",
        json={"probability": 50, "probability_is_manual": True},
    )
    assert r.json()["probability_is_manual"] is True


def test_deal_contact_must_belong_to_org(client):
    oid1 = _make_org(client, "Org One")
    oid2 = _make_org(client, "Org Two")
    cid2 = _make_contact(client, oid2)  # contact in the other org
    r = client.post(
        "/api/deals",
        json={
            "name": "Mismatch",
            "organization_id": oid1,
            "primary_contact_id": cid2,
            "stage": "New",
        },
    )
    assert r.status_code == 422
    # And on update: moving the contact to one outside the org is rejected.
    cid1 = _make_contact(client, oid1)
    deal = _make_deal(client, oid1, cid1)
    r = client.patch(f"/api/deals/{deal['id']}", json={"primary_contact_id": cid2})
    assert r.status_code == 422


def test_stage_change_writes_activity(client):
    oid = _make_org(client)
    cid = _make_contact(client, oid)
    deal = _make_deal(client, oid, cid, stage="Proposal")
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "Negotiation"})
    r = client.get(f"/api/deals/{deal['id']}")
    timeline = r.json()["timeline"]
    stage_changes = [a for a in timeline if a["type"] == "stage_change"]
    assert len(stage_changes) == 1
    assert stage_changes[0]["description"] == "Moved from Proposal to Negotiation"


def test_mark_won_updates_stage_and_probability(client):
    oid = _make_org(client)
    cid = _make_contact(client, oid)
    deal = _make_deal(client, oid, cid, stage="Negotiation")
    r = client.patch(f"/api/deals/{deal['id']}", json={"stage": "Won"})
    assert r.json()["stage"] == "Won"
    assert r.json()["probability"] == 100


# --- Late flag --------------------------------------------------------------


def test_is_late_flag_in_response(client):
    oid = _make_org(client)
    cid = _make_contact(client, oid)
    late = _make_deal(client, oid, cid, stage="Proposal", close_date="2026-06-01")
    ontime = _make_deal(client, oid, cid, stage="Proposal", close_date="2026-12-01")
    assert late["is_late"] is True
    assert ontime["is_late"] is False


# --- Delete-blocking --------------------------------------------------------


def test_delete_org_blocked_by_contacts_and_deals(client):
    oid = _make_org(client)
    cid = _make_contact(client, oid)
    _make_deal(client, oid, cid)
    r = client.delete(f"/api/organizations/{oid}")
    assert r.status_code == 409
    body = r.json()
    assert body["error"] == "has_linked_records"
    types = {b["type"]: b["count"] for b in body["blockers"]}
    assert types["contacts"] == 1
    assert types["deals"] == 1


def test_delete_contact_blocked_by_deals_and_activities(client):
    oid = _make_org(client)
    cid = _make_contact(client, oid)
    _make_deal(client, oid, cid)
    client.post(
        "/api/activities",
        json={"type": "note", "contact_id": cid, "description": "hi"},
    )
    r = client.delete(f"/api/contacts/{cid}")
    assert r.status_code == 409
    types = {b["type"]: b["count"] for b in r.json()["blockers"]}
    assert types["deals"] == 1
    assert types["activities"] == 1


def test_delete_org_allowed_when_empty(client):
    oid = _make_org(client)
    assert client.delete(f"/api/organizations/{oid}").status_code == 204


# --- Activities -------------------------------------------------------------


def test_activity_requires_exactly_one_parent(client):
    r = client.post("/api/activities", json={"type": "note", "description": "x"})
    assert r.status_code == 422
    oid = _make_org(client)
    cid = _make_contact(client, oid)
    deal = _make_deal(client, oid, cid)
    r = client.post(
        "/api/activities",
        json={"type": "note", "contact_id": cid, "deal_id": deal["id"]},
    )
    assert r.status_code == 422


def test_stage_change_activity_not_editable(client):
    oid = _make_org(client)
    cid = _make_contact(client, oid)
    deal = _make_deal(client, oid, cid, stage="New")
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "Qualified"})
    r = client.get(f"/api/deals/{deal['id']}")
    sc = [a for a in r.json()["timeline"] if a["type"] == "stage_change"][0]
    assert (
        client.patch(
            f"/api/activities/{sc['id']}", json={"description": "x"}
        ).status_code
        == 422
    )
    assert client.delete(f"/api/activities/{sc['id']}").status_code == 422


# --- Search, sort, filter ---------------------------------------------------


def test_contacts_filter_by_status(client):
    oid = _make_org(client)
    _make_contact(client, oid, name="Lead One", status="lead")
    _make_contact(client, oid, name="Cust One", status="customer")
    r = client.get("/api/contacts", params={"status": "customer"})
    names = [c["name"] for c in r.json()]
    assert names == ["Cust One"]


def test_organizations_search(client):
    _make_org(client, "Alpha")
    _make_org(client, "Beta")
    r = client.get("/api/organizations", params={"search": "alph"})
    assert [o["name"] for o in r.json()] == ["Alpha"]


# --- Dashboard aggregates ---------------------------------------------------


def test_dashboard_aggregates(seeded_client):
    r = seeded_client.get("/api/dashboard")
    assert r.status_code == 200
    body = r.json()
    assert len(body["months"]) == 12
    assert body["months"][-1]["label"].endswith("2026")
    # Expected revenue and pipeline value are positive with sample data.
    assert body["expected_revenue"] > 0
    assert body["open_pipeline_value"] > 0
    assert len(body["funnel"]) == 4
    # Some follow-ups are overdue and some upcoming in the sample data.
    assert body["follow_ups"]["overdue_count"] >= 1
    assert body["follow_ups"]["upcoming_count"] >= 1


def test_dashboard_reflects_a_new_won_deal(seeded_client):
    before = seeded_client.get("/api/dashboard").json()
    before_june = next(
        m for m in before["months"] if m["month"] == 6 and m["year"] == 2026
    )
    # Create a deal and mark it Won with a close date this month.
    oid = _make_org(seeded_client, "Newco")
    cid = _make_contact(seeded_client, oid, status="customer")
    deal = _make_deal(
        seeded_client,
        oid,
        cid,
        stage="Negotiation",
        value=500_000,
        close_date="2026-06-10",
    )
    seeded_client.patch(f"/api/deals/{deal['id']}", json={"stage": "Won"})
    after = seeded_client.get("/api/dashboard").json()
    after_june = next(
        m for m in after["months"] if m["month"] == 6 and m["year"] == 2026
    )
    assert after_june["deals_won"] == before_june["deals_won"] + 1
    assert after_june["revenue_won"] == before_june["revenue_won"] + 500_000
