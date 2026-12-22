import { useEffect } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Session } from "@supabase/supabase-js";

// Mock the Supabase seam so no real client is built (the module throws without
// configuration) and no network is touched. The tests drive sign-in state
// entirely through these fakes.
const getSession = vi.fn();
const onAuthChange = vi.fn();
const signInWithPassword = vi.fn();
const signOut = vi.fn();

vi.mock("./supabase", () => ({
  getSession: () => getSession(),
  onAuthChange: (cb: (s: Session | null) => void) => onAuthChange(cb),
  signInWithPassword: (email: string, password: string) => signInWithPassword(email, password),
  signOut: () => signOut(),
}));

import { AuthProvider, useAuth, initialsFromName, addedByLabel, type AuthUser } from "./auth";
import { api, setAuthHandlers } from "./api";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function makeSession(over: Partial<Session["user"]> = {}): Session {
  return {
    access_token: "token-123",
    refresh_token: "refresh",
    expires_in: 3600,
    token_type: "bearer",
    user: {
      id: "11111111-1111-1111-1111-111111111111",
      email: "sam.rivera@example.com",
      app_metadata: {},
      user_metadata: {},
      aud: "authenticated",
      created_at: "2026-01-01T00:00:00Z",
      ...over,
    },
  } as unknown as Session;
}

// A tiny gate that mirrors main.tsx: nothing while loading, SignIn-stand-in
// when signed out, the app-stand-in when signed in. Keeps the test off the
// real main.tsx (which mounts to the DOM on import).
function Gate() {
  const { user, loading, name, initials, signIn, signOut: doSignOut } = useAuth();
  if (loading) {
    return <div>loading</div>;
  }
  if (!user) {
    return (
      <div>
        <h1>Sign in screen</h1>
        <button onClick={() => void signIn("sam@example.com", "pw")}>do sign in</button>
      </div>
    );
  }
  return (
    <div>
      <h1>App shell</h1>
      <span data-testid="name">{name}</span>
      <span data-testid="initials">{initials}</span>
      <button onClick={() => void doSignOut()}>do sign out</button>
    </div>
  );
}

function renderGate() {
  return render(
    <AuthProvider>
      <Gate />
    </AuthProvider>,
  );
}

beforeEach(() => {
  getSession.mockReset();
  onAuthChange.mockReset().mockReturnValue(() => {});
  signInWithPassword.mockReset();
  signOut.mockReset().mockResolvedValue(undefined);
  // Reset the API seam between tests.
  setAuthHandlers({ getAccessToken: () => null, onUnauthorized: () => {} });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("initialsFromName", () => {
  it("takes the first and last initials of a full name", () => {
    expect(initialsFromName("Sam Rivera")).toBe("SR");
  });

  it("takes a single initial from a one-word name", () => {
    expect(initialsFromName("sam")).toBe("S");
  });

  it("is empty for an empty name", () => {
    expect(initialsFromName("")).toBe("");
  });
});

describe("addedByLabel", () => {
  const me: AuthUser = {
    id: "11111111-1111-1111-1111-111111111111",
    email: "sam.rivera@example.com",
    name: "Sam Rivera",
    initials: "SR",
  };

  it("shows the signed-in person's own name for their own record", () => {
    expect(addedByLabel(me.id, me)).toBe("Sam Rivera");
  });

  it("shows a short, stable label for another user's id", () => {
    const other = "22222222-2222-2222-2222-222222222222";
    const label = addedByLabel(other, me);
    expect(label).toBe("user-22222222…");
    // Stable: the same id always yields the same label.
    expect(addedByLabel(other, me)).toBe(label);
  });

  it("labels the seed user id without a lookup", () => {
    expect(addedByLabel("seed-user", me)).toBe("user-seed-use…");
  });

  it("does not truncate an id already within the prefix length", () => {
    expect(addedByLabel("abc123", me)).toBe("user-abc123");
  });

  it("falls back to a short label when no one is signed in", () => {
    expect(addedByLabel(me.id, null)).toBe("user-11111111…");
  });

  it("is 'Unknown' for a missing id", () => {
    expect(addedByLabel(null, me)).toBe("Unknown");
    expect(addedByLabel(undefined, me)).toBe("Unknown");
    expect(addedByLabel("", me)).toBe("Unknown");
  });
});

describe("the sign-in gate", () => {
  it("shows the sign-in screen when there is no session", async () => {
    getSession.mockResolvedValue(null);
    renderGate();
    expect(await screen.findByText("Sign in screen")).toBeInTheDocument();
    expect(screen.queryByText("App shell")).not.toBeInTheDocument();
  });

  it("shows the app when a session already exists", async () => {
    getSession.mockResolvedValue(makeSession());
    renderGate();
    expect(await screen.findByText("App shell")).toBeInTheDocument();
    expect(screen.queryByText("Sign in screen")).not.toBeInTheDocument();
  });

  it("signing in moves from the sign-in screen to the app", async () => {
    getSession.mockResolvedValue(null);
    signInWithPassword.mockResolvedValue(makeSession());
    renderGate();
    await screen.findByText("Sign in screen");
    await userEvent.click(screen.getByText("do sign in"));
    expect(await screen.findByText("App shell")).toBeInTheDocument();
  });

  it("a 401 from the API returns the user to the sign-in screen", async () => {
    getSession.mockResolvedValue(makeSession());
    renderGate();
    await screen.findByText("App shell");

    // The provider has wired its own onUnauthorized handler into the API seam.
    // Drive a real 401 through the API layer so that handler runs, exactly as a
    // rejected token would in the app, and expect the gate to drop back.
    await triggerApiUnauthorized();

    expect(await screen.findByText("Sign in screen")).toBeInTheDocument();
  });

  it("signing out returns to the sign-in screen", async () => {
    getSession.mockResolvedValue(makeSession());
    renderGate();
    await screen.findByText("App shell");
    await userEvent.click(screen.getByText("do sign out"));
    expect(await screen.findByText("Sign in screen")).toBeInTheDocument();
  });

  it("returns to the sign-in screen even when Supabase logout fails", async () => {
    // If the logout network call throws (e.g. Supabase unreachable), the user
    // still asked to sign out, so the app must clear the session and return to
    // the sign-in screen rather than leave them apparently signed in.
    getSession.mockResolvedValue(makeSession());
    signOut.mockRejectedValue(new Error("network down"));
    renderGate();
    await screen.findByText("App shell");
    await userEvent.click(screen.getByText("do sign out"));
    expect(await screen.findByText("Sign in screen")).toBeInTheDocument();
  });

  it("exposes the signed-in user's name and initials", async () => {
    getSession.mockResolvedValue(makeSession({ user_metadata: { name: "Sam Rivera" } }));
    renderGate();
    await screen.findByText("App shell");
    expect(screen.getByTestId("name")).toHaveTextContent("Sam Rivera");
    expect(screen.getByTestId("initials")).toHaveTextContent("SR");
  });
});

// Regression: the first request a child fires must already carry the token.
// React runs child effects before parent effects, so if the provider wired the
// token in a useEffect, a child query in the same commit as the session arriving
// would send no token, get a 401 and sign the user straight back out. The
// provider must make the token available synchronously, before children render.
describe("the token is live before the first child request", () => {
  // A child that, once a user appears, fires exactly one api request from its
  // mount effect — the child effect that runs before the provider's own effects.
  function FirstRequestChild({ onRequest }: { onRequest: () => void }) {
    const { user } = useAuth();
    useEffect(() => {
      if (user) {
        void api.dashboard().catch(() => {});
        onRequest();
      }
      // Fire once, when the user first becomes available.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [Boolean(user)]);
    return user ? <div>app</div> : <div>signin</div>;
  }

  it("sends the Bearer token on the first request after a stored session loads", async () => {
    getSession.mockResolvedValue(makeSession());
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ totals: {} }));
    vi.stubGlobal("fetch", fetchMock);
    const onRequest = vi.fn();

    render(
      <AuthProvider>
        <FirstRequestChild onRequest={onRequest} />
      </AuthProvider>,
    );

    await screen.findByText("app");
    await waitFor(() => expect(onRequest).toHaveBeenCalled());
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());

    const [, init] = fetchMock.mock.calls[0];
    const headers = (init as RequestInit).headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer token-123");

    vi.unstubAllGlobals();
  });
});

// Drive a 401 through the real API layer so the provider's installed
// onUnauthorized handler runs, exactly as a rejected token would in the app.
async function triggerApiUnauthorized() {
  const fetchMock = vi.fn().mockResolvedValue(new Response("", { status: 401 }));
  vi.stubGlobal("fetch", fetchMock);
  const { api } = await import("./api");
  await act(async () => {
    await api.dashboard().catch(() => {});
  });
  vi.unstubAllGlobals();
}
