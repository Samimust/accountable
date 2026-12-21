import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { api, ApiError, setAuthHandlers } from "./api";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  // Default: signed out, no-op on 401.
  setAuthHandlers({ getAccessToken: () => null, onUnauthorized: () => {} });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the access token on API requests", () => {
  it("sends Authorization: Bearer <token> when a token is available", async () => {
    setAuthHandlers({ getAccessToken: () => "token-abc", onUnauthorized: () => {} });
    fetchMock.mockResolvedValue(jsonResponse({ totals: {} }));

    await api.dashboard();

    const [, init] = fetchMock.mock.calls[0];
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer token-abc");
  });

  it("omits the Authorization header when there is no token", async () => {
    fetchMock.mockResolvedValue(jsonResponse([]));

    await api.organizations();

    const [, init] = fetchMock.mock.calls[0];
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBeUndefined();
  });

  it("keeps the token on write requests alongside the content-type header", async () => {
    setAuthHandlers({ getAccessToken: () => "token-xyz", onUnauthorized: () => {} });
    fetchMock.mockResolvedValue(jsonResponse({ id: 1 }));

    await api.createOrganization({ name: "Globex" });

    const [path, init] = fetchMock.mock.calls[0];
    expect(path).toBe("/api/organizations");
    expect(init.method).toBe("POST");
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer token-xyz");
    expect(headers["Content-Type"]).toBe("application/json");
  });
});

describe("a 401 response", () => {
  it("calls onUnauthorized and throws a 401 ApiError", async () => {
    const onUnauthorized = vi.fn();
    setAuthHandlers({ getAccessToken: () => "stale", onUnauthorized });
    fetchMock.mockResolvedValue(new Response("", { status: 401 }));

    await expect(api.dashboard()).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });

  it("the thrown error is an ApiError", async () => {
    setAuthHandlers({ getAccessToken: () => "stale", onUnauthorized: () => {} });
    fetchMock.mockResolvedValue(new Response("", { status: 401 }));

    await expect(api.dashboard()).rejects.toBeInstanceOf(ApiError);
  });
});
