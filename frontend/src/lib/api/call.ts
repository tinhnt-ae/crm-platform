export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; code?: string; message: string };

const textField = (error: unknown, key: "message" | "error") => {
  if (typeof error !== "object" || error === null) return undefined;
  const value = (error as Record<string, unknown>)[key];
  return typeof value === "string" ? value : undefined;
};

/**
 * Runs one generated-client request and turns every outcome into an `ApiResult`. The backend's error
 * body is `{ error: <code>, message }`. Network failures become status 0 so callers handle them like
 * any other failed call. A 2xx without a body (204) is a success with no data.
 */
export async function call<T>(
  request: () => Promise<{ data?: T; error?: unknown; response: Response }>,
  fallback: string,
): Promise<ApiResult<T>> {
  try {
    const { data, error, response } = await request();
    if (error === undefined && response.status < 400) {
      return { ok: true, data: data as T };
    }
    return {
      ok: false,
      status: response.status,
      code: textField(error, "error"),
      message: textField(error, "message") ?? fallback,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      message: "Could not reach the server. Please try again.",
    };
  }
}
