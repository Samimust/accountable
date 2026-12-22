"""Small environment reader for the settings the backend needs.

Settings live in the environment (`.env` in dev, Render's config in deployment).
None of these is a signing secret: the app verifies tokens by calling Supabase,
so it only needs to know where Supabase is. See docs/specs/accounts.md.
"""

from __future__ import annotations

import os


def supabase_url() -> str | None:
    """Base URL of the Supabase project, e.g. https://abc.supabase.co.

    Absent in tests and CI, which never reach Supabase; the module stays
    importable so the token-check seam can be faked.
    """
    url = os.environ.get("SUPABASE_URL")
    return url.rstrip("/") if url else None


def supabase_publishable_key() -> str | None:
    """Supabase publishable (anon) key.

    Supabase's Auth gateway (`/auth/v1/*`) requires it as the ``apikey`` header
    on every request, alongside the user's bearer token. It is not a signing
    secret (docs/specs/accounts.md). Absent in tests, which stub the lookup.
    """
    return os.environ.get("SUPABASE_PUBLISHABLE_KEY") or None


def database_url() -> str | None:
    """SQLAlchemy URL for the deployment database (Supabase Postgres).

    Absent locally and in tests, where SQLite is used instead.
    """
    return os.environ.get("DATABASE_URL") or None
