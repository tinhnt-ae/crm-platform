import createClient from "openapi-fetch";

import type { paths } from "./schema";

/** Typed backend client. Regenerate `schema.d.ts` with `pnpm generate:api` (backend must be running). */
export const api = createClient<paths>({
  baseUrl: process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8080",
});
