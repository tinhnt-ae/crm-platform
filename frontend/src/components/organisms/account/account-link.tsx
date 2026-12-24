"use client";

import { CircleUserRound } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Avatar } from "@/components/atoms/avatar";
import { currentUser } from "@/lib/api/auth";

/**
 * Organism: the link to the account page, with the signed-in email once it is known. The page itself
 * handles an expired session, so a failure here only leaves the email out.
 */
export function AccountLink() {
  const [email, setEmail] = useState<string>();

  useEffect(() => {
    let cancelled = false;
    currentUser()
      .then((user) => {
        if (!cancelled) setEmail(user?.email);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Link
      href="/account"
      className="flex min-h-11 items-center gap-2.5 rounded-lg px-2 py-1 text-sm outline-none transition-colors hover:bg-foreground/5 focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {email ? (
        <Avatar name={email} size="sm" className="animate-fade-in" />
      ) : (
        <span className="grid size-6 place-items-center">
          <CircleUserRound
            className="size-4 text-muted-foreground"
            aria-hidden="true"
          />
        </span>
      )}
      <span className="min-w-0">
        <span className="font-medium">Account</span>{" "}
        <span className="block h-4.5 truncate text-[13px] leading-4.5 text-muted-foreground">
          {email}
        </span>
      </span>
    </Link>
  );
}
