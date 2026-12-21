import { test as base, expect, type Page, type Route } from "@playwright/test";

// Offline sign-in for the e2e suite.
//
// The app signs in through @supabase/supabase-js, which talks to Supabase's
// GoTrue auth API at `${VITE_SUPABASE_URL}/auth/v1/*`. CI has no Supabase and
// no real password (docs/specs/testing.md), so we intercept those auth calls in
// the browser and answer with a fixed, obviously-synthetic session. The dev
// server is started with placeholder VITE_SUPABASE_* values (see
// playwright.config.ts) so the Supabase client builds; nothing real is reached.
//
// The backend half of the stub is `ACCOUNTABLE_FAKE_AUTH=1` (set on the e2e
// backend in playwright.config.ts): it makes the token check accept the token
// below without calling Supabase. Both halves are test-only and off by default.

// A long-lived, clearly fake access token. Not a secret — any non-empty token
// is accepted by the gated backend seam.
export const E2E_ACCESS_TOKEN = "e2e-access-token";
export const E2E_USER_EMAIL = "e2e@example.test";
const E2E_USER_ID = "00000000-0000-4000-8000-000000000001";
const E2E_DISPLAY_NAME = "E2E Tester";

function fakeUser() {
  return {
    id: E2E_USER_ID,
    aud: "authenticated",
    role: "authenticated",
    email: E2E_USER_EMAIL,
    email_confirmed_at: "2026-01-01T00:00:00Z",
    phone: "",
    confirmed_at: "2026-01-01T00:00:00Z",
    last_sign_in_at: "2026-01-01T00:00:00Z",
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: { name: E2E_DISPLAY_NAME },
    identities: [],
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };
}

function fakeSession() {
  // expires_at well in the future so the client never tries to refresh.
  const expiresAt = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 365;
  return {
    access_token: E2E_ACCESS_TOKEN,
    token_type: "bearer",
    expires_in: 60 * 60 * 24 * 365,
    expires_at: expiresAt,
    refresh_token: "e2e-refresh-token",
    user: fakeUser(),
  };
}

/** Answer every GoTrue auth call with the fixed fake session, never the network. */
async function stubSupabaseAuth(page: Page): Promise<void> {
  await page.route("**/auth/v1/**", (route: Route) => {
    const url = route.request().url();
    if (url.includes("/logout")) {
      return route.fulfill({ status: 204, body: "" });
    }
    if (url.includes("/token")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(fakeSession()),
      });
    }
    if (url.includes("/user")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(fakeUser()),
      });
    }
    // Any other auth call (settings probes, etc.) gets a harmless empty object.
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: "{}",
    });
  });
}

/**
 * Fill in the sign-in screen and wait for the app shell. The password is never
 * real: the stubbed GoTrue /token endpoint accepts anything.
 */
export async function signIn(page: Page): Promise<void> {
  await page.goto("/");
  await page.getByLabel("Email").fill(E2E_USER_EMAIL);
  await page.getByLabel("Password").fill("not-a-real-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  // The shell renders once a session exists; the sidebar nav is a good anchor.
  await expect(page.getByRole("complementary")).toBeVisible();
}

// A `test` that always has the Supabase auth stub installed before any
// navigation, so tests only have to call `signIn(page)` (or seed a session).
export const test = base.extend({
  page: async ({ page }, use) => {
    await stubSupabaseAuth(page);
    await use(page);
  },
});

export { expect };
export type { Page };
