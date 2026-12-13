/**
 * Token holder persisted in `localStorage`, so a page reload keeps the session. The session ends only
 * on logout or when the refresh endpoint rejects the refresh token (expired or revoked). `get()` always
 * reads storage, so every tab sees the tokens another tab just rotated. Trade-off: script injected by an
 * XSS bug could read them; the planned HttpOnly-cookie BFF (docs/decisions/0001-authentication.md) removes that.
 */
type Tokens = { accessToken: string; refreshToken: string };

const KEY = "crm.session";

let fallback: Tokens | null = null; // browser only: used when storage is blocked or a write failed
let memoryOnly = false; // true after a failed write, so storage does not hold the current tokens

const storage = (): Storage | null => {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
};

const isTokens = (value: unknown): value is Tokens =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as Tokens).accessToken === "string" &&
  typeof (value as Tokens).refreshToken === "string";

export const tokenStore = {
  get: (): Tokens | null => {
    const store = storage();
    if (!store) return fallback;
    try {
      const raw = store.getItem(KEY);
      // An empty key means logout (maybe in another tab); only trust the memory copy after a failed write.
      if (!raw) return memoryOnly ? fallback : null;
      const parsed: unknown = JSON.parse(raw);
      return isTokens(parsed) ? parsed : memoryOnly ? fallback : null;
    } catch {
      return fallback;
    }
  },
  set: (tokens: Tokens) => {
    // Client-only: module state on the server would be shared between requests.
    if (typeof window === "undefined") return;
    fallback = tokens;
    try {
      storage()?.setItem(KEY, JSON.stringify(tokens));
      memoryOnly = false;
    } catch {
      memoryOnly = true; // storage full or blocked: keep the in-memory copy
    }
  },
  clear: () => {
    fallback = null;
    memoryOnly = false;
    try {
      storage()?.removeItem(KEY);
    } catch {
      // Nothing to clean up.
    }
  },
};
