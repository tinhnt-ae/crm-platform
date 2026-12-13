"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Button } from "@/components/atoms/button";
import { Skeleton } from "@/components/atoms/skeleton";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/atoms/card";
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
    <Card animate className="mx-auto w-full max-w-md">
      <CardHeader>
        <CardTitle>Your account</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {email ? (
          <div className="flex animate-fade-in items-center gap-3">
            <span
              aria-hidden="true"
              className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-base font-semibold text-accent-foreground uppercase"
            >
              {email.charAt(0)}
            </span>
            <p className="min-w-0 text-sm">
              <span className="block text-muted-foreground">Signed in as</span>
              <span className="block truncate font-medium">{email}</span>
            </p>
          </div>
        ) : (
          <div
            role="status"
            aria-label="Loading your account"
            className="flex items-center gap-3"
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
      </CardContent>
    </Card>
  );
}
