import { api } from "./client";
import { tokenStore } from "./token-store";

export type AuthResult = { ok: true } | { ok: false; message: string };

const failure = (error: unknown, fallback: string): AuthResult => ({
  ok: false,
  message:
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
      ? error.message
      : fallback,
});

export async function register(
  email: string,
  password: string,
): Promise<AuthResult> {
  const { error } = await api.POST("/api/auth/register", {
    body: { email, password },
  });
  return error ? failure(error, "Registration failed") : { ok: true };
}

export async function login(
  email: string,
  password: string,
): Promise<AuthResult> {
  const { data, error } = await api.POST("/api/auth/login", {
    body: { email, password },
  });
  if (!data) return failure(error, "Login failed");
  tokenStore.set({
    accessToken: data.accessToken,
    refreshToken: data.refreshToken,
  });
  return { ok: true };
}

export async function logout(): Promise<void> {
  const tokens = tokenStore.get();
  tokenStore.clear();
  if (tokens) {
    await api.POST("/api/auth/logout", {
      body: { refreshToken: tokens.refreshToken },
    });
  }
}

export async function requestPasswordReset(email: string): Promise<AuthResult> {
  const { error } = await api.POST("/api/auth/password-reset/request", {
    body: { email },
  });
  return error ? failure(error, "Request failed") : { ok: true };
}

export async function confirmPasswordReset(
  token: string,
  newPassword: string,
): Promise<AuthResult> {
  const { error } = await api.POST("/api/auth/password-reset/confirm", {
    body: { token, newPassword },
  });
  return error ? failure(error, "Reset failed") : { ok: true };
}

export async function currentUser() {
  const { data } = await api.GET("/api/me");
  return data ?? null;
}
