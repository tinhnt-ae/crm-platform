"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { tokenStore } from "@/lib/api/token-store";

/**
 * Organism: renders nothing. On a public page, sends someone who already holds a session to the
 * workspaces home. Tokens live in memory only, so a full reload still shows the public page.
 */
export function SignedInRedirect() {
  const router = useRouter();
  useEffect(() => {
    if (tokenStore.get()) router.replace("/workspaces");
  }, [router]);
  return null;
}
