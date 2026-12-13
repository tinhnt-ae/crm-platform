"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Button } from "@/components/atoms/button";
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
    <Card className="mx-auto w-full max-w-md">
      <CardHeader>
        <CardTitle>Your account</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p>{email ? `Signed in as ${email}` : "Loading…"}</p>
        <Button
          variant="outline"
          onClick={async () => {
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
