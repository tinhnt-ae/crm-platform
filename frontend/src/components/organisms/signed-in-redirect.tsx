"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { tokenStore } from "@/lib/api/token-store";

/**
 * Organism: renders nothing. On a public page, sends someone who already holds a session to the
 * workspaces home. Tokens persist across reloads, so a returning user skips the public page.
 */
export function SignedInRedirect() {
  const router = useRouter();
  useEffect(() => {
    if (tokenStore.get()) router.replace("/workspaces");
  }, [router]);
  return null;
}
