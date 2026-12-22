"""Request authentication against Supabase Auth.

Every `/api` route (except the open health check and the gated test reset)
verifies the caller's Supabase access token by calling Supabase's
`/auth/v1/user` and taking the user id and email from the response. There is no
local JWT verification and no signing secret — only the Supabase URL, which is
not a secret (see docs/specs/accounts.md).

The Supabase lookup sits behind the module-level seam `fetch_supabase_user`, so
tests and the e2e suite stub it and never touch the network. The module imports
with `SUPABASE_URL` absent, which is how tests and CI run.
"""

from __future__ import annotations

import os
from dataclasses import dataclass

import httpx
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from backend import config

# How long to wait on Supabase before giving up. A verified token check is on
# the hot path of every request, so the timeout is short.
_SUPABASE_TIMEOUT_SECONDS = 10.0

# Test-only offline auth, gated exactly like ACCOUNTABLE_ALLOW_RESET: when
# ACCOUNTABLE_FAKE_AUTH is set, the token check accepts any non-empty bearer
# token and resolves it to a fixed stand-in user, so the e2e suite (and
# ui-check) can sign in without reaching Supabase and with no real password.
# It is OFF by default and must never be enabled in production.
_FAKE_AUTH_ENV = "ACCOUNTABLE_FAKE_AUTH"
# The id matches the fake Supabase session the e2e browser stub issues
# (e2e/support/auth.ts), so a record created during a test resolves to the
# signed-in user and its detail page shows that user's own name.
_FAKE_USER_ID = "00000000-0000-4000-8000-000000000001"
_FAKE_USER_EMAIL = "e2e@example.test"
_FAKE_USER = None  # built lazily so the id is stable within a process


def _fake_user() -> "User":
    global _FAKE_USER
    if _FAKE_USER is None:
        _FAKE_USER = User(id=_FAKE_USER_ID, email=_FAKE_USER_EMAIL)
    return _FAKE_USER


# `auto_error=False` so a missing/!bearer header reaches us as `None` and we
# raise a plain 401, rather than FastAPI's own 403 for the missing header.
_bearer = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class User:
    """The signed-in user, as resolved from the verified token."""

    id: str
    email: str | None


class AuthUnavailable(Exception):
    """The identity provider could not be reached or errored.

    Distinct from a rejected token: this means we could not decide whether the
    token is valid (Supabase timed out, refused the connection, or returned a
    5xx / 429). The caller maps it to 503, never 401, so a transient Supabase
    problem does not sign every user out (docs/specs/accounts.md).
    """


def _unauthorized() -> HTTPException:
    return HTTPException(
        status_code=401,
        detail="Not authenticated",
        headers={"WWW-Authenticate": "Bearer"},
    )


def _unavailable() -> HTTPException:
    return HTTPException(
        status_code=503,
        detail="Authentication is temporarily unavailable",
    )


def assert_safe_startup() -> None:
    """Refuse to boot when the test-only auth bypass is enabled in deployment.

    ``ACCOUNTABLE_FAKE_AUTH`` accepts any non-empty bearer token, so it must
    never run against a real (Postgres) deployment. ``DATABASE_URL`` is set
    only in deployment, so the two together are a misconfiguration we stop hard
    rather than serve an open API (docs/specs/accounts.md)."""
    if os.environ.get(_FAKE_AUTH_ENV) and config.database_url():
        raise RuntimeError(
            f"{_FAKE_AUTH_ENV} is set together with DATABASE_URL. The fake-auth "
            "bypass accepts any token and must never run against a deployment "
            "database. Unset one of them."
        )


def fetch_supabase_user(token: str) -> User | None:
    """Verify `token` with Supabase and return the user, or None if rejected.

    This is the seam tests replace: it is the only function that reaches the
    network. It returns None only when Supabase actively rejects the token
    (401/403), raises `AuthUnavailable` when Supabase cannot give a verdict (a
    timeout, a network error, a 5xx/429, or an unreadable body), and raises
    `RuntimeError` when the backend is misconfigured (no `SUPABASE_URL`).

    When the gated `ACCOUNTABLE_FAKE_AUTH` env var is set (e2e / ui-check only),
    any non-empty token resolves to a fixed stand-in user and no network call
    is made; an empty token is still rejected.
    """
    if os.environ.get(_FAKE_AUTH_ENV):
        return _fake_user() if token else None
    base = config.supabase_url()
    if not base:
        raise RuntimeError(
            "SUPABASE_URL is not set; cannot verify tokens. "
            "Set it in the environment, or stub fetch_supabase_user in tests."
        )
    api_key = config.supabase_publishable_key()
    if not api_key:
        raise RuntimeError(
            "SUPABASE_PUBLISHABLE_KEY is not set; Supabase's auth gateway "
            "requires it as the 'apikey' header. Set it in the environment, "
            "or stub fetch_supabase_user in tests."
        )
    # Supabase's GoTrue gateway requires the project's apikey on every
    # /auth/v1 request, in addition to the caller's bearer token.
    try:
        resp = httpx.get(
            f"{base}/auth/v1/user",
            headers={"Authorization": f"Bearer {token}", "apikey": api_key},
            timeout=_SUPABASE_TIMEOUT_SECONDS,
        )
    except httpx.HTTPError as exc:
        # Timeout, connection refused, DNS failure, etc.: we cannot tell whether
        # the token is valid, so this is an outage, not a rejection.
        raise AuthUnavailable(str(exc)) from exc
    # Only Supabase actively refusing the token is a rejection. Anything else
    # (5xx, 429, and the unexpected) means Supabase gave no verdict.
    if resp.status_code in (401, 403):
        return None
    if resp.status_code != 200:
        raise AuthUnavailable(f"Supabase returned HTTP {resp.status_code}")
    try:
        data = resp.json()
    except ValueError as exc:
        raise AuthUnavailable("Supabase returned an unreadable body") from exc
    user_id = data.get("id")
    if not user_id:
        # A 200 with no id is not a clean rejection; treat it as an outage
        # rather than silently signing the user out.
        raise AuthUnavailable("Supabase returned 200 with no user id")
    return User(id=str(user_id), email=data.get("email"))


def require_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
) -> User:
    """FastAPI dependency: resolve and return the signed-in user, or fail.

    A missing token, a non-bearer header, or a token Supabase rejects all map to
    401 so the frontend returns to the sign-in screen. A Supabase outage maps to
    503, so the frontend keeps the session and can retry (docs/specs/accounts.md).
    """
    if credentials is None or not credentials.credentials:
        raise _unauthorized()
    try:
        user = fetch_supabase_user(credentials.credentials)
    except AuthUnavailable:
        raise _unavailable() from None
    if user is None:
        raise _unauthorized()
    return user
