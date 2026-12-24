"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Button } from "@/components/atoms/button";
import { Skeleton } from "@/components/atoms/skeleton";
import { Avatar } from "@/components/atoms/avatar";
import { Card } from "@/components/atoms/card";
import { currentUser, logout } from "@/lib/api/auth";

/** Organism: shows the signed-in user (from /api/me) and a logout button. Redirects to login if unauthenticated. */
export function AccountPanel() {
  const router = useRouter();
  const [email, setEmail] = useState<string>();
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    // The UI only reflects /api/me; the backend decides who is authenticated.
    currentUser()
      .then((user) => {
        if (user) setEmail(user.email);
        else router.replace("/login");
      })
      .catch(() => router.replace("/login"));
  }, [router]);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <h2 className="text-xl font-semibold tracking-tight">Your account</h2>
      <Card
        animate
        className="flex-row flex-wrap items-center justify-between gap-4 px-5 py-4"
      >
        {email ? (
          <div className="flex min-w-0 animate-fade-in items-center gap-3">
            <Avatar name={email} className="size-10 text-base" />
            <p className="min-w-0 text-sm">
              <span className="block text-muted-foreground">Signed in as</span>
              <span className="block truncate font-medium">{email}</span>
            </p>
          </div>
        ) : (
          <div
            role="status"
            aria-label="Loading your account"
            className="flex flex-1 animate-appear-late items-center gap-3"
          >
            <Skeleton className="size-10 rounded-full" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-4 w-48 max-w-full" />
            </div>
          </div>
        )}
        <Button
          variant="outline"
          size="lg"
          className="max-sm:w-full"
          loading={loggingOut}
          onClick={async () => {
            setLoggingOut(true);
            // Tokens are cleared locally first, so leave even if the server call fails.
            await logout().catch(() => undefined);
            router.replace("/login");
          }}
        >
          Log out
        </Button>
      </Card>
    </div>
  );
}
