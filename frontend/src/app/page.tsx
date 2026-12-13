import Link from "next/link";

import { buttonVariants } from "@/components/atoms/button";
import { SignedInRedirect } from "@/components/organisms/signed-in-redirect";
import { AppShell } from "@/components/templates/app-shell";

export default function Home() {
  return (
    <AppShell title="CRM Platform">
      <SignedInRedirect />
      <section className="flex flex-col items-start gap-6 py-10 sm:py-16">
        <div className="flex max-w-2xl animate-fade-up flex-col gap-4">
          <h2 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            Every customer, deal and conversation in one workspace.
          </h2>
          <p className="max-w-xl text-lg text-muted-foreground">
            A CRM for small businesses: keep contacts, leads and support in
            sync, with each team member seeing exactly what they should.
          </p>
        </div>
        <div className="flex animate-fade-up flex-wrap gap-3 [animation-delay:60ms]">
          <Link href="/login" className={buttonVariants({ size: "lg" })}>
            Log in
          </Link>
          <Link
            href="/register"
            className={buttonVariants({ size: "lg", variant: "outline" })}
          >
            Create an account
          </Link>
        </div>
      </section>
    </AppShell>
  );
}
