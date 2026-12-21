"""Top-bar search tests (Proof: GET /api/search finds an organization, a
contact and a deal by a case-insensitive substring of the name, on SQLite)."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from backend import db, main
from backend.auth import User, require_user

# Search hits guarded routes, so reuse Part 1A's dependency override: a fixed
# fake user, no token header, no network to Supabase.
TEST_USER = User(id="test-user", email="tester@example.com")


def _fake_require_user() -> User:
    return TEST_USER


@pytest.fixture
def client():
    """A TestClient backed by a fresh in-memory DB, with auth overridden."""
    engine = db.make_engine(":memory:")
    db.create_all(engine)
    main.set_engine(engine)
    main.app.dependency_overrides[require_user] = _fake_require_user
    try:
        with TestClient(main.app) as c:
            yield c
    finally:
        main.app.dependency_overrides.pop(require_user, None)
        main._engine = None


def _make_org(client, name: str) -> int:
    r = client.post("/api/organizations", json={"name": name})
    assert r.status_code == 201, r.text
    return r.json()["id"]


def _make_contact(client, org_id: int, name: str) -> int:
    r = client.post(
        "/api/contacts",
        json={"name": name, "organization_id": org_id, "status": "lead"},
    )
    assert r.status_code == 201, r.text
    return r.json()["id"]


def _make_deal(client, org_id: int, contact_id: int, name: str) -> int:
    r = client.post(
        "/api/deals",
        json={
            "name": name,
            "organization_id": org_id,
            "primary_contact_id": contact_id,
            "stage": "New",
            "value": 100_000,
        },
    )
    assert r.status_code == 201, r.text
    return r.json()["id"]


def test_search_requires_auth():
    """Without the auth override the route is guarded (401)."""
    engine = db.make_engine(":memory:")
    db.create_all(engine)
    main.set_engine(engine)
    try:
        with TestClient(main.app) as c:
            r = c.get("/api/search", params={"q": "anything"})
        assert r.status_code == 401
    finally:
        main._engine = None


def test_search_finds_org_contact_and_deal_case_insensitively(client):
    """A single case-insensitive substring finds a matching organization,
    contact and deal, each grouped by kind with id/kind/name."""
    org_id = _make_org(client, "Globex Corporation")
    contact_id = _make_contact(client, org_id, "Gloria Estevez")
    deal_id = _make_deal(client, org_id, contact_id, "Glossy rebrand")

    # Decoy rows that must not match "glo".
    other_org = _make_org(client, "Initech")
    _make_contact(client, other_org, "Peter Gibbons")
    oc = _make_contact(client, org_id, "Gloria Estevez decoy filter")  # still matches

    r = client.get("/api/search", params={"q": "GLO"})
    assert r.status_code == 200, r.text
    body = r.json()

    assert {o["id"] for o in body["organizations"]} == {org_id}
    assert body["organizations"][0] == {
        "id": org_id,
        "kind": "organization",
        "name": "Globex Corporation",
    }

    contact_ids = {c["id"] for c in body["contacts"]}
    assert contact_id in contact_ids and oc in contact_ids
    assert all(c["kind"] == "contact" for c in body["contacts"])

    assert [d["id"] for d in body["deals"]] == [deal_id]
    assert body["deals"][0]["kind"] == "deal"
    assert body["deals"][0]["name"] == "Glossy rebrand"


def test_search_lowercase_query_matches_mixed_case_name(client):
    """A lower-case query matches a name stored in mixed/upper case."""
    org_id = _make_org(client, "ACME Widgets")
    r = client.get("/api/search", params={"q": "acme"})
    assert r.status_code == 200, r.text
    assert [o["id"] for o in r.json()["organizations"]] == [org_id]


def test_search_no_match_returns_empty_groups(client):
    """A query that matches nothing returns the three empty groups."""
    _make_org(client, "Globex Corporation")
    r = client.get("/api/search", params={"q": "zzz-nothing"})
    assert r.status_code == 200, r.text
    assert r.json() == {"organizations": [], "contacts": [], "deals": []}


def test_search_blank_query_matches_nothing(client):
    """An empty / whitespace query returns no results rather than everything."""
    org_id = _make_org(client, "Globex Corporation")
    _make_contact(client, org_id, "Gloria Estevez")
    for q in ("", "   "):
        r = client.get("/api/search", params={"q": q})
        assert r.status_code == 200, r.text
        assert r.json() == {"organizations": [], "contacts": [], "deals": []}
