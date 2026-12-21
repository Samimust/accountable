import { defineConfig, devices } from "@playwright/test";
import path from "node:path";

const ROOT = path.resolve(__dirname, "..");
// A database of the e2e suite's own, so running tests never touches real data.
const TEST_DB = path.join(ROOT, "accountable.e2e.db");

export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://localhost:5173",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chrome",
      use: { ...devices["Desktop Chrome"], channel: "chrome" },
    },
  ],
  webServer: [
    {
      // Reseed the test DB, then start the backend against it. ACCOUNTABLE_FAKE_AUTH
      // makes the token check accept the e2e's stubbed token without reaching
      // Supabase (see support/auth.ts); it is gated off by default in production.
      command: `sh -c 'rm -f "${TEST_DB}" && ACCOUNTABLE_DB="${TEST_DB}" uv run python -m backend.seed && ACCOUNTABLE_DB="${TEST_DB}" ACCOUNTABLE_ALLOW_RESET=1 ACCOUNTABLE_FAKE_AUTH=1 uv run uvicorn backend.main:app --port 8000'`,
      cwd: ROOT,
      url: "http://localhost:8000/api/health",
      reuseExistingServer: false,
      stdout: "pipe",
      stderr: "pipe",
      timeout: 60_000,
    },
    {
      // Placeholder Supabase config so the Supabase client builds. Sign-in is
      // stubbed in the browser (support/auth.ts); nothing real is reached, and
      // these values are not secrets.
      command: "npm --workspace frontend run dev",
      cwd: ROOT,
      env: {
        VITE_SUPABASE_URL: "https://stub.supabase.test",
        // A placeholder, never a real key: the Supabase client only has to
        // build; sign-in is stubbed in the browser (support/auth.ts).
        VITE_SUPABASE_PUBLISHABLE_KEY: "stub-key",
      },
      url: "http://localhost:5173",
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
