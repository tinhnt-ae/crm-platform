/**
 * In-memory token holder. Tokens are intentionally not persisted (no localStorage), so a page reload
 * means logging in again. A cookie-based BFF is the planned follow-up; see docs/decisions/0001-authentication.md.
 */
type Tokens = { accessToken: string; refreshToken: string };

let current: Tokens | null = null;

export const tokenStore = {
  get: (): Tokens | null => current,
  set: (tokens: Tokens) => {
    current = tokens;
  },
  clear: () => {
    current = null;
  },
};
