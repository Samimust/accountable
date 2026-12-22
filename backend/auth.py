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


def _unauthorized() -> HTTPException:
    return HTTPException(
        status_code=401,
        detail="Not authenticated",
        headers={"WWW-Authenticate": "Bearer"},
    )


def fetch_supabase_user(token: str) -> User | None:
    """Verify `token` with Supabase and return the user, or None if rejected.

    This is the seam tests replace: it is the only function that reaches the
    network. It returns None for any token Supabase does not accept, and raises
    only when the backend is misconfigured (no `SUPABASE_URL`).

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
    resp = httpx.get(
        f"{base}/auth/v1/user",
        headers={"Authorization": f"Bearer {token}", "apikey": api_key},
        timeout=_SUPABASE_TIMEOUT_SECONDS,
    )
    if resp.status_code != 200:
        return None
    data = resp.json()
    user_id = data.get("id")
    if not user_id:
        return None
    return User(id=str(user_id), email=data.get("email"))


def require_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
) -> User:
    """FastAPI dependency: resolve and return the signed-in user, or 401.

    A missing token, a non-bearer header, or a token Supabase rejects all map to
    401 so the frontend returns to the sign-in screen.
    """
    if credentials is None or not credentials.credentials:
        raise _unauthorized()
    user = fetch_supabase_user(credentials.credentials)
    if user is None:
        raise _unauthorized()
    return user
