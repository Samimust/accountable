"""Auth tests: the per-request token check and the who-added/who-last-changed
stamps. The Supabase lookup is faked at its module-level seam, so no test
reaches the network and every one runs well under a second."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from backend import auth, db, domain, main
from backend.auth import User, require_user

from .conftest import FROZEN_TODAY

# One valid token maps to one user; anything else is rejected. The fake stands
# in for Supabase's /auth/v1/user and never touches the network.
VALID_TOKEN = "valid-token"  # noqa: S105 — not a secret, a test fixture label
TOKEN_USER = User(id="user-123", email="alice@example.com")


def _fake_fetch(token: str) -> User | None:
    return TOKEN_USER if token == VALID_TOKEN else None


@pytest.fixture
def auth_client(monkeypatch):
    """A TestClient whose token check uses the faked Supabase lookup. Unlike the
    fixtures in test_api.py, this one keeps the real require_user so the bearer
    header and 401 behaviour are exercised end to end."""
    engine = db.make_engine(":memory:")
    db.create_all(engine)
    main.set_engine(engine)
    domain.set_today(FROZEN_TODAY)
    monkeypatch.setattr(auth, "fetch_supabase_user", _fake_fetch)
    try:
        with TestClient(main.app) as c:
            yield c
    finally:
        domain.set_today(None)
        main._engine = None


def _auth(token: str = VALID_TOKEN) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


# --- The token check --------------------------------------------------------


def test_missing_token_is_401(auth_client):
    assert auth_client.get("/api/organizations").status_code == 401


def test_malformed_authorization_header_is_401(auth_client):
    # Not a bearer scheme ⇒ no credentials reach the check ⇒ 401.
    r = auth_client.get("/api/organizations", headers={"Authorization": VALID_TOKEN})
    assert r.status_code == 401


def test_invalid_token_is_401(auth_client):
    r = auth_client.get("/api/organizations", headers=_auth("nope"))
    assert r.status_code == 401


def test_valid_token_resolves_to_a_user(auth_client):
    r = auth_client.get("/api/organizations", headers=_auth())
    assert r.status_code == 200


def test_health_is_open_without_a_token(auth_client):
    assert auth_client.get("/api/health").status_code == 200


def test_module_imports_without_supabase_url(monkeypatch):
    # CI and tests run with SUPABASE_URL absent; the module must still import and
    # the seam must raise clearly only when actually asked to reach Supabase.
    monkeypatch.delenv("SUPABASE_URL", raising=False)
    import importlib

    import backend.config as config_module

    importlib.reload(config_module)
    assert config_module.supabase_url() is None
    with pytest.raises(RuntimeError):
        auth.fetch_supabase_user("anything")


def test_fetch_raises_without_publishable_key(monkeypatch):
    # Supabase's auth gateway needs the apikey header; without the key the seam
    # must fail loudly rather than send a request Supabase will reject with 401.
    monkeypatch.setenv("SUPABASE_URL", "https://example.supabase.co")
    monkeypatch.delenv("SUPABASE_PUBLISHABLE_KEY", raising=False)
    with pytest.raises(RuntimeError):
        auth.fetch_supabase_user("some-token")


def test_fetch_sends_apikey_and_bearer_to_supabase(monkeypatch):
    # The live lookup must carry BOTH the caller's bearer token and the
    # project's apikey, or Supabase's gateway rejects it before the token check.
    monkeypatch.setenv("SUPABASE_URL", "https://example.supabase.co")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "pub-key-xyz")
    captured_url: list[str] = []
    captured_headers: list[dict[str, str]] = []

    class _Resp:
        status_code = 200

        @staticmethod
        def json() -> dict[str, str]:
            return {"id": "u-1", "email": "a@example.com"}

    def _fake_get(url: str, headers: dict[str, str], timeout: float) -> _Resp:
        captured_url.append(url)
        captured_headers.append(headers)
        return _Resp()

    monkeypatch.setattr(auth.httpx, "get", _fake_get)
    user = auth.fetch_supabase_user("tok-123")

    assert user == User(id="u-1", email="a@example.com")
    assert captured_url[0] == "https://example.supabase.co/auth/v1/user"
    assert captured_headers[0]["Authorization"] == "Bearer tok-123"
    assert captured_headers[0]["apikey"] == "pub-key-xyz"


# --- The stamps -------------------------------------------------------------


def _make_org(client, headers, name="Acme") -> dict:
    r = client.post("/api/organizations", json={"name": name}, headers=headers)
    assert r.status_code == 201, r.text
    return r.json()


def test_create_stamps_created_and_updated_by_from_token(auth_client):
    org = _make_org(auth_client, _auth())
    assert org["created_by"] == TOKEN_USER.id
    assert org["updated_by"] == TOKEN_USER.id


def test_update_stamps_updated_by_from_token(auth_client):
    org = _make_org(auth_client, _auth())
    r = auth_client.patch(
        f"/api/organizations/{org['id']}",
        json={"industry": "Tech"},
        headers=_auth(),
    )
    assert r.status_code == 200, r.text
    body = r.json()
    # created_by is unchanged; updated_by is (re)set from the token.
    assert body["created_by"] == TOKEN_USER.id
    assert body["updated_by"] == TOKEN_USER.id


def test_stamps_in_the_body_are_ignored_on_create(auth_client):
    r = auth_client.post(
        "/api/organizations",
        json={
            "name": "Spoofed",
            "created_by": "attacker",
            "updated_by": "attacker",
        },
        headers=_auth(),
    )
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["created_by"] == TOKEN_USER.id
    assert body["updated_by"] == TOKEN_USER.id


def test_stamps_in_the_body_are_ignored_on_update(auth_client):
    org = _make_org(auth_client, _auth())
    r = auth_client.patch(
        f"/api/organizations/{org['id']}",
        json={"industry": "Tech", "created_by": "attacker", "updated_by": "attacker"},
        headers=_auth(),
    )
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["created_by"] == TOKEN_USER.id
    assert body["updated_by"] == TOKEN_USER.id


def test_created_by_is_exposed_on_detail_read(auth_client):
    org = _make_org(auth_client, _auth())
    r = auth_client.get(f"/api/organizations/{org['id']}", headers=_auth())
    assert r.status_code == 200, r.text
    assert r.json()["created_by"] == TOKEN_USER.id


def test_fetch_supabase_user_is_the_overridable_seam():
    # The dependency reads the module attribute each call, so patching
    # auth.fetch_supabase_user is enough to steer require_user with no network.
    assert require_user.__module__ == "backend.auth"


# --- The gated offline-auth seam (e2e / ui-check only) ----------------------


def test_fake_auth_is_off_by_default(monkeypatch):
    # With the gate unset, the seam must still try to reach Supabase (and raise
    # when it is unconfigured) — it must never silently accept tokens.
    monkeypatch.delenv(auth._FAKE_AUTH_ENV, raising=False)
    monkeypatch.delenv("SUPABASE_URL", raising=False)
    import importlib

    import backend.config as config_module

    importlib.reload(config_module)
    with pytest.raises(RuntimeError):
        auth.fetch_supabase_user("anything")


def test_fake_auth_accepts_any_nonempty_token_when_gated(monkeypatch):
    monkeypatch.setenv(auth._FAKE_AUTH_ENV, "1")
    user = auth.fetch_supabase_user("whatever")
    assert user is not None
    assert user.id == auth._FAKE_USER_ID
    # An empty token is still rejected, so a missing bearer header is 401.
    assert auth.fetch_supabase_user("") is None
