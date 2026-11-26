import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, ApiError, clearTokens } from "@/lib/api";

type Reply = { status: number; body?: unknown; text?: string };

/** A fetch stand-in that answers by "METHOD path" and records every call. */
function mockFetch(routes: Record<string, Reply | Reply[]>) {
  const calls: Array<{ method: string; path: string; headers: Headers }> = [];
  const queues = new Map(Object.entries(routes).map(([key, value]) => [key, Array.isArray(value) ? [...value] : [value]]));
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input));
    const method = (init.method ?? "GET").toUpperCase();
    calls.push({ method, path: url.pathname, headers: new Headers(init.headers) });
    const queue = queues.get(`${method} ${url.pathname}`);
    const reply = queue && (queue.length > 1 ? queue.shift()! : queue[0]);
    if (!reply) throw new Error(`Unexpected request: ${method} ${url.pathname}`);
    const body = reply.text ?? (reply.body === undefined ? "" : JSON.stringify(reply.body));
    return new Response(body || null, { status: reply.status });
  });
  vi.stubGlobal("fetch", fetchMock);
  return calls;
}

const user = { id: "user-1", email: "mya@example.com", name: "Mya", role: "USER", createdAt: "2026-11-26T00:00:00Z" };

beforeEach(() => {
  clearTokens();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("API client session handling", () => {
  it("refreshes an expired session once and retries account requests under /v1/auth", async () => {
    const calls = mockFetch({
      "PATCH /v1/auth/me": [{ status: 401, body: { error: { code: "UNAUTHORIZED", message: "Expired" } } }, { status: 200, body: { user: { ...user, name: "Mya T" } } }],
      "GET /v1/auth/csrf": { status: 200, body: { csrfToken: "csrf-1" } },
      "POST /v1/auth/refresh": { status: 200, body: { accessToken: "new-token" } }
    });

    const updated = await api.updateAccount({ name: "Mya T" });

    expect(updated.name).toBe("Mya T");
    expect(calls.map((call) => `${call.method} ${call.path}`)).toEqual([
      "PATCH /v1/auth/me", "GET /v1/auth/csrf", "POST /v1/auth/refresh", "PATCH /v1/auth/me"
    ]);
    expect(calls[3].headers.get("authorization")).toBe("Bearer new-token");
  });

  it("does not try to refresh when signing in fails", async () => {
    const calls = mockFetch({ "POST /v1/auth/login": { status: 401, body: { error: { code: "INVALID_CREDENTIALS", message: "Email or password is incorrect." } } } });

    await expect(api.login("mya@example.com", "wrong")).rejects.toMatchObject({ status: 401, code: "INVALID_CREDENTIALS", message: "Email or password is incorrect." });
    expect(calls).toHaveLength(1);
  });

  it("shares one refresh between requests that expire at the same time", async () => {
    const calls = mockFetch({
      "GET /v1/jobs": [{ status: 401 }, { status: 401 }, { status: 200, body: { data: [] } }],
      "GET /v1/auth/csrf": { status: 200, body: { csrfToken: "csrf-1" } },
      "POST /v1/auth/refresh": { status: 200, body: { accessToken: "new-token" } }
    });

    await Promise.all([api.listJobs(), api.listJobs()]);

    expect(calls.filter((call) => call.path === "/v1/auth/refresh")).toHaveLength(1);
  });

  it("turns an error page that isn't JSON into a readable error", async () => {
    mockFetch({ "GET /v1/jobs": { status: 502, text: "<html>Bad gateway</html>" } });

    const error = await api.listJobs().catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 502, code: "REQUEST_FAILED", message: "The request could not be completed." });
  });
});
