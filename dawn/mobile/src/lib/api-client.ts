import type { TokenSession, User } from "./types";

/**
 * The dawn API client. It uses the API's token transport (`x-auth-transport: token`): the access token stays in
 * memory, and the refresh token is kept by a TokenStore (the device's secure storage in the app).
 *
 * This file has no React Native imports, so tests can drive it with a fake fetch and an in-memory store.
 */

export type TokenStore = {
  getRefreshToken(): Promise<string | null>;
  setRefreshToken(token: string): Promise<void>;
  clearRefreshToken(): Promise<void>;
};

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
    this.name = "ApiError";
  }
}

export type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  headers?: Record<string, string>;
};

type SendOptions = RequestOptions & {
  timeoutMs?: number;
  /**
   * Adds this device's refresh token as `x-refresh-token`. It is read as each attempt is sent, because a refresh
   * before or during the request replaces it.
   */
  withRefreshToken?: boolean;
};

type ApiClientOptions = {
  baseUrl: string;
  tokenStore: TokenStore;
  /** Labels this session in the account's session list. */
  deviceName?: string;
  fetch?: typeof fetch;
  /** How long to wait for an answer before giving up. Tests shorten it. */
  timeoutMs?: number;
  /** Receives the real cause when a request could not be sent; the user only sees a general message. */
  onNetworkError?: (path: string, error: unknown) => void;
  /** Called whenever the API answers, even with an error, so the app knows it is online. */
  onReachable?: () => void;
};

const NETWORK_ERROR_MESSAGE = "dawn couldn't reach the server. Check your connection and try again.";
const TIMEOUT_ERROR_MESSAGE = "dawn is taking too long to answer. Check your connection and try again.";
/** Long enough for a sleeping server to wake up. Without a limit, a blocked connection would spin forever. */
const REQUEST_TIMEOUT_MS = 60_000;
/** File uploads also have to send the file, which is slow on mobile data. */
const UPLOAD_TIMEOUT_MS = 180_000;
const GENERIC_ERROR_MESSAGE = "Something went wrong. Please try again.";
const SESSION_ENDPOINT = /^\/v1\/auth\/(login|register|refresh|logout)\b/;

/**
 * HTTP header values must be printable ASCII, and phones often name themselves with curly apostrophes
 * ("Mya’s iPhone"), which would make every request fail. Straighten quotes and drop anything else.
 */
export function headerSafeDeviceName(name: string): string {
  return name
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, "\"")
    .replace(/[^\x20-\x7E]/g, "")
    .trim()
    .slice(0, 120);
}

export function createApiClient(options: ApiClientOptions) {
  const baseUrl = options.baseUrl.replace(/\/+$/, "");
  const { tokenStore } = options;
  const doFetch: typeof fetch = options.fetch ?? ((input, init) => fetch(input, init));
  const deviceName = options.deviceName ? headerSafeDeviceName(options.deviceName) : "";
  const baseHeaders: Record<string, string> = {
    "x-auth-transport": "token",
    ...(deviceName ? { "x-device-name": deviceName } : {})
  };

  let accessToken: string | null = null;
  let refreshPromise: Promise<boolean> | null = null;
  const signedOutListeners = new Set<() => void>();

  async function send(path: string, init: SendOptions, token: string | null): Promise<Response> {
    const headers: Record<string, string> = { ...baseHeaders, ...init.headers };
    if (init.withRefreshToken) {
      const refreshToken = await tokenStore.getRefreshToken();
      if (refreshToken) headers["x-refresh-token"] = refreshToken;
    }
    // A FormData body (a file upload) sets its own multipart content type and boundary.
    const isForm = typeof FormData !== "undefined" && init.body instanceof FormData;
    if (init.body !== undefined && !isForm) headers["content-type"] = "application/json";
    if (token) headers.authorization = `Bearer ${token}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? init.timeoutMs ?? (isForm ? UPLOAD_TIMEOUT_MS : REQUEST_TIMEOUT_MS));
    try {
      const response = await doFetch(baseUrl + path, {
        method: init.method ?? "GET",
        headers,
        signal: controller.signal,
        body: init.body === undefined ? undefined : isForm ? init.body as FormData : JSON.stringify(init.body)
      });
      options.onReachable?.();
      return response;
    } catch (error) {
      options.onNetworkError?.(path, error);
      if (controller.signal.aborted) throw new ApiError(0, "TIMEOUT", TIMEOUT_ERROR_MESSAGE);
      throw new ApiError(0, "NETWORK_ERROR", NETWORK_ERROR_MESSAGE);
    } finally {
      clearTimeout(timeout);
    }
  }

  async function parse<T>(response: Response): Promise<T> {
    if (response.status === 204) return undefined as T;
    const text = await response.text();
    let data: unknown;
    try {
      data = text ? JSON.parse(text) : undefined;
    } catch {
      data = undefined;
    }

    if (!response.ok) {
      const error = (data as { error?: { code?: string; message?: string } } | undefined)?.error;
      throw new ApiError(response.status, error?.code ?? "REQUEST_FAILED", error?.message ?? GENERIC_ERROR_MESSAGE);
    }
    return data as T;
  }

  async function saveSession(session: TokenSession) {
    accessToken = session.accessToken;
    await tokenStore.setRefreshToken(session.refreshToken);
  }

  async function clearSession() {
    accessToken = null;
    await tokenStore.clearRefreshToken();
  }

  function notifySignedOut() {
    for (const listener of signedOutListeners) listener();
  }

  /**
   * Swaps the stored refresh token for a new session. Resolves false when there is no session to restore (no
   * token, or the API rejected it). Throws when the API could not be reached or failed, and keeps the token so a
   * later try can still work. Calls made at the same time share one refresh, because each token works only once.
   */
  function refresh(): Promise<boolean> {
    if (refreshPromise) return refreshPromise;

    const inFlight = (async () => {
      const refreshToken = await tokenStore.getRefreshToken();
      if (!refreshToken) return false;

      const response = await send("/v1/auth/refresh", { method: "POST", body: { refreshToken } }, null);
      if (response.status === 401) {
        await clearSession();
        return false;
      }
      await saveSession(await parse<TokenSession>(response));
      return true;
    })();

    refreshPromise = inFlight;
    const reset = () => {
      if (refreshPromise === inFlight) refreshPromise = null;
    };
    inFlight.then(reset, reset);
    return inFlight;
  }

  /** Calls the API as the signed-in user, refreshing the session once if the access token has expired. */
  async function request<T>(path: string, init: SendOptions = {}): Promise<T> {
    return parse<T>(await sendSignedIn(path, init));
  }

  /** Downloads a file. Resolves null when the API answers that there is none (204). */
  async function requestBytes(path: string, init: SendOptions = {}): Promise<Uint8Array | null> {
    const response = await sendSignedIn(path, { timeoutMs: UPLOAD_TIMEOUT_MS, ...init });
    if (!response.ok) await parse(response);
    if (response.status === 204) return null;
    return new Uint8Array(await response.arrayBuffer());
  }

  async function sendSignedIn(path: string, init: SendOptions): Promise<Response> {
    if (!accessToken && !SESSION_ENDPOINT.test(path)) await refresh();

    let response = await send(path, init, accessToken);
    if (response.status === 401 && !SESSION_ENDPOINT.test(path)) {
      if (await refresh()) {
        response = await send(path, init, accessToken);
      } else {
        notifySignedOut();
      }
    }
    return response;
  }

  async function me(): Promise<User> {
    return (await request<{ user: User }>("/v1/auth/me")).user;
  }

  return {
    request,
    requestBytes,

    async signIn(email: string, password: string): Promise<User> {
      const session = await parse<TokenSession>(
        await send("/v1/auth/login", { method: "POST", body: { email, password } }, null)
      );
      await saveSession(session);
      return session.user!;
    },

    async register(name: string, email: string, password: string): Promise<User> {
      const session = await parse<TokenSession>(
        await send("/v1/auth/register", { method: "POST", body: { name, email, password } }, null)
      );
      await saveSession(session);
      return session.user!;
    },

    /** Signs back in with the stored refresh token. Resolves null when there is no session to restore. */
    async restoreSession(): Promise<User | null> {
      if (!(await refresh())) return null;
      return me();
    },

    me,

    /** Ends the session on the server when possible, and always forgets it on this device. */
    async signOut(): Promise<void> {
      const refreshToken = await tokenStore.getRefreshToken();
      await clearSession();
      if (!refreshToken) return;
      try {
        await send("/v1/auth/logout", { method: "POST", body: { refreshToken } }, null);
      } catch {
        // Offline: the token is already gone from this device and expires on the server by itself.
      }
    },

    /**
     * Changes the password. The API signs out every other session; sending this device's refresh token keeps
     * this one signed in.
     */
    async changePassword(input: { currentPassword: string; newPassword: string }): Promise<void> {
      await request<void>("/v1/auth/password", { method: "POST", body: input, withRefreshToken: true });
    },

    /** Deletes the account and everything in it, then forgets the session on this device. */
    async deleteAccount(input: { password: string; confirmation: string }): Promise<void> {
      await request<void>("/v1/auth/me", { method: "DELETE", body: input });
      await clearSession();
    },

    /** Called when the API ends the session (for example, the password was changed on another device). */
    onSignedOut(listener: () => void): () => void {
      signedOutListeners.add(listener);
      return () => signedOutListeners.delete(listener);
    }
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
