import { ApiError, createApiClient, headerSafeDeviceName, type TokenStore } from "./api-client";

type Call = { url: string; method: string; headers: Record<string, string>; body?: unknown };
type Reply = { status: number; body?: unknown } | Error;

/** A fake fetch that records each call and answers from a handler. */
function fakeFetch(handler: (call: Call, index: number) => Reply) {
  const calls: Call[] = [];
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const call: Call = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: (init?.headers ?? {}) as Record<string, string>,
      body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined
    };
    calls.push(call);
    const reply = handler(call, calls.length - 1);
    if (reply instanceof Error) throw reply;
    const text = reply.body === undefined ? "" : JSON.stringify(reply.body);
    return {
      ok: reply.status >= 200 && reply.status < 300,
      status: reply.status,
      text: async () => text,
      json: async () => JSON.parse(text)
    } as Response;
  }) as typeof fetch;
  return { fetchImpl, calls };
}

function memoryStore(initial: string | null = null): TokenStore & { value: string | null } {
  const store = {
    value: initial,
    getRefreshToken: async () => store.value,
    setRefreshToken: async (token: string) => {
      store.value = token;
    },
    clearRefreshToken: async () => {
      store.value = null;
    }
  };
  return store;
}

const user = { id: "user-1", email: "mya@example.com", name: "Mya Su", role: "USER", createdAt: "2026-01-01" };

describe("api client", () => {
  it("signs in with the token transport and keeps the refresh token", async () => {
    const store = memoryStore();
    const { fetchImpl, calls } = fakeFetch(() => ({
      status: 200,
      body: { user, accessToken: "access-1", refreshToken: "refresh-1" }
    }));
    const api = createApiClient({ baseUrl: "http://api.test/", tokenStore: store, deviceName: "Pixel 9", fetch: fetchImpl });

    await expect(api.signIn("mya@example.com", "password-1")).resolves.toEqual(user);

    expect(calls[0].url).toBe("http://api.test/v1/auth/login");
    expect(calls[0].headers).toMatchObject({ "x-auth-transport": "token", "x-device-name": "Pixel 9" });
    expect(calls[0].headers.authorization).toBeUndefined();
    expect(store.value).toBe("refresh-1");
  });

  it("restores a saved session by refreshing, then loading the user", async () => {
    const store = memoryStore("refresh-1");
    const { fetchImpl, calls } = fakeFetch((call) => call.url.endsWith("/refresh")
      ? { status: 200, body: { accessToken: "access-2", refreshToken: "refresh-2" } }
      : { status: 200, body: { user } });
    const api = createApiClient({ baseUrl: "http://api.test", tokenStore: store, fetch: fetchImpl });

    await expect(api.restoreSession()).resolves.toEqual(user);

    expect(calls[0].body).toEqual({ refreshToken: "refresh-1" });
    expect(calls[1].headers.authorization).toBe("Bearer access-2");
    expect(store.value).toBe("refresh-2");
  });

  it("restores nothing when no token is saved, without calling the API", async () => {
    const { fetchImpl, calls } = fakeFetch(() => ({ status: 500 }));
    const api = createApiClient({ baseUrl: "http://api.test", tokenStore: memoryStore(), fetch: fetchImpl });

    await expect(api.restoreSession()).resolves.toBeNull();
    expect(calls).toHaveLength(0);
  });

  it("forgets a refresh token the API rejects", async () => {
    const store = memoryStore("revoked");
    const { fetchImpl } = fakeFetch(() => ({ status: 401, body: { error: { code: "INVALID_REFRESH_TOKEN", message: "Expired." } } }));
    const api = createApiClient({ baseUrl: "http://api.test", tokenStore: store, fetch: fetchImpl });

    await expect(api.restoreSession()).resolves.toBeNull();
    expect(store.value).toBeNull();
  });

  it("keeps the refresh token when the API can't be reached", async () => {
    const store = memoryStore("refresh-1");
    const { fetchImpl } = fakeFetch(() => new TypeError("Network request failed"));
    const api = createApiClient({ baseUrl: "http://api.test", tokenStore: store, fetch: fetchImpl });

    await expect(api.restoreSession()).rejects.toMatchObject({ code: "NETWORK_ERROR" });
    expect(store.value).toBe("refresh-1");
  });

  it("gives up with a clear error when the API never answers, and keeps the refresh token", async () => {
    const store = memoryStore("refresh-1");
    const neverAnswers = ((_input: RequestInfo | URL, init?: RequestInit) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new Error("Aborted")));
    })) as typeof fetch;
    const api = createApiClient({ baseUrl: "http://api.test", tokenStore: store, fetch: neverAnswers, timeoutMs: 20 });

    await expect(api.restoreSession()).rejects.toMatchObject({ code: "TIMEOUT" });
    expect(store.value).toBe("refresh-1");
  });

  it("refreshes once and retries when the access token has expired", async () => {
    const store = memoryStore();
    let meCalls = 0;
    const { fetchImpl, calls } = fakeFetch((call) => {
      if (call.url.endsWith("/login")) return { status: 200, body: { user, accessToken: "old", refreshToken: "refresh-1" } };
      if (call.url.endsWith("/refresh")) return { status: 200, body: { accessToken: "new", refreshToken: "refresh-2" } };
      meCalls += 1;
      return meCalls === 1 ? { status: 401 } : { status: 200, body: { user } };
    });
    const api = createApiClient({ baseUrl: "http://api.test", tokenStore: store, fetch: fetchImpl });
    await api.signIn("mya@example.com", "password-1");

    await expect(api.me()).resolves.toEqual(user);

    expect(calls.map((call) => call.url.replace("http://api.test", ""))).toEqual([
      "/v1/auth/login", "/v1/auth/me", "/v1/auth/refresh", "/v1/auth/me"
    ]);
    expect(calls[3].headers.authorization).toBe("Bearer new");
  });

  it("shares one refresh between requests that expire at the same time", async () => {
    const store = memoryStore("refresh-1");
    const { fetchImpl, calls } = fakeFetch((call) => call.url.endsWith("/refresh")
      ? { status: 200, body: { accessToken: "access-2", refreshToken: "refresh-2" } }
      : { status: 200, body: { user } });
    const api = createApiClient({ baseUrl: "http://api.test", tokenStore: store, fetch: fetchImpl });

    await Promise.all([api.me(), api.me(), api.request("/v1/jobs")]);

    expect(calls.filter((call) => call.url.endsWith("/refresh"))).toHaveLength(1);
  });

  it("tells listeners when the API ends the session", async () => {
    const store = memoryStore("refresh-1");
    const { fetchImpl } = fakeFetch((call) => call.url.endsWith("/refresh")
      ? { status: 401 }
      : { status: 401, body: { error: { code: "UNAUTHORIZED", message: "Authentication is required." } } });
    const api = createApiClient({ baseUrl: "http://api.test", tokenStore: store, fetch: fetchImpl });
    const listener = jest.fn();
    api.onSignedOut(listener);

    await expect(api.me()).rejects.toBeInstanceOf(ApiError);
    expect(listener).toHaveBeenCalled();
    expect(store.value).toBeNull();
  });

  it("returns the API's error code and message", async () => {
    const { fetchImpl } = fakeFetch(() => ({
      status: 401,
      body: { error: { code: "INVALID_CREDENTIALS", message: "Email or password is incorrect." } }
    }));
    const api = createApiClient({ baseUrl: "http://api.test", tokenStore: memoryStore(), fetch: fetchImpl });

    await expect(api.signIn("mya@example.com", "wrong")).rejects.toMatchObject({
      status: 401,
      code: "INVALID_CREDENTIALS",
      message: "Email or password is incorrect."
    });
  });

  it("forgets the session on this device even when logout can't reach the API", async () => {
    const store = memoryStore("refresh-1");
    const { fetchImpl, calls } = fakeFetch(() => new TypeError("Network request failed"));
    const api = createApiClient({ baseUrl: "http://api.test", tokenStore: store, fetch: fetchImpl });

    await expect(api.signOut()).resolves.toBeUndefined();
    expect(store.value).toBeNull();
    expect(calls[0].body).toEqual({ refreshToken: "refresh-1" });
  });
});

describe("account actions", () => {
  it("sends this device's refresh token when changing the password, so it stays signed in", async () => {
    const store = memoryStore("refresh-1");
    const { fetchImpl, calls } = fakeFetch((call) => call.url.endsWith("/refresh")
      ? { status: 200, body: { accessToken: "access-1", refreshToken: "refresh-2" } }
      : { status: 204 });
    const api = createApiClient({ baseUrl: "http://api.test", tokenStore: store, fetch: fetchImpl });

    await api.changePassword({ currentPassword: "old-password", newPassword: "new-password" });

    const passwordCall = calls.find((call) => call.url.endsWith("/v1/auth/password"))!;
    expect(passwordCall.headers["x-refresh-token"]).toBe("refresh-2");
    expect(passwordCall.body).toEqual({ currentPassword: "old-password", newPassword: "new-password" });
  });

  it("forgets the session after deleting the account", async () => {
    const store = memoryStore("refresh-1");
    const { fetchImpl } = fakeFetch((call) => call.url.endsWith("/refresh")
      ? { status: 200, body: { accessToken: "access-1", refreshToken: "refresh-2" } }
      : { status: 204 });
    const api = createApiClient({ baseUrl: "http://api.test", tokenStore: store, fetch: fetchImpl });

    await api.deleteAccount({ password: "password-1", confirmation: "DELETE" });
    expect(store.value).toBeNull();
  });

  it("sends a FormData body as is, without a JSON content type", async () => {
    const { fetchImpl } = fakeFetch(() => ({ status: 201, body: { resume: { id: "resume-1" } } }));
    let sentInit: RequestInit | undefined;
    const spy = (async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).endsWith("/uploads")) sentInit = init;
      return fetchImpl(input, { ...init, body: undefined });
    }) as typeof fetch;
    const api = createApiClient({ baseUrl: "http://api.test", tokenStore: memoryStore("refresh-1"), fetch: spy });
    const form = new FormData();
    form.append("file", "resume text");

    await api.request("/v1/resume-sources/uploads", { method: "POST", body: form });

    expect(sentInit?.body).toBe(form);
    expect((sentInit?.headers as Record<string, string>)["content-type"]).toBeUndefined();
  });
});

describe("file downloads", () => {
  const download = (reply: Partial<Response>) => createApiClient({
    baseUrl: "http://api.test",
    tokenStore: memoryStore("refresh-1"),
    fetch: (async (input: RequestInfo | URL) => (String(input).endsWith("/refresh")
      ? { ok: true, status: 200, text: async () => JSON.stringify({ accessToken: "access-1", refreshToken: "refresh-2" }) }
      : reply) as Response) as typeof fetch
  }).requestBytes("/v1/file");

  it("returns the bytes, or null when the API says there is no file", async () => {
    await expect(download({ ok: true, status: 200, arrayBuffer: async () => Uint8Array.from([1, 2, 3]).buffer })).resolves.toEqual(Uint8Array.from([1, 2, 3]));
    await expect(download({ ok: true, status: 204 })).resolves.toBeNull();
  });

  it("reports the API's error instead of saving it as a file", async () => {
    const body = JSON.stringify({ error: { code: "PDF_EXPORT_BUSY", message: "PDF export is busy right now." } });
    await expect(download({ ok: false, status: 503, text: async () => body })).rejects.toMatchObject({ code: "PDF_EXPORT_BUSY" });
  });
});

describe("headerSafeDeviceName", () => {
  it("straightens curly quotes and drops characters a header can't carry", () => {
    expect(headerSafeDeviceName("Mya’s iPhone 📱")).toBe("Mya's iPhone");
    expect(headerSafeDeviceName("Galaxy “S30”")).toBe("Galaxy \"S30\"");
  });
});
