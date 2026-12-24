import Link from "next/link";

import { buttonVariants } from "@/components/atoms/button";
import { HomePreview } from "@/components/organisms/home-preview";
import { SignedInRedirect } from "@/components/organisms/signed-in-redirect";
import { AppShell } from "@/components/templates/app-shell";

export default function Home() {
  return (
    <AppShell title="CRM Platform">
      <SignedInRedirect />
      <section className="grid items-center gap-10 py-4 sm:py-10 lg:grid-cols-2 lg:gap-14">
        <div className="flex animate-fade-up flex-col gap-4">
          <h2 className="text-4xl font-semibold tracking-tight text-balance">
            Every customer, deal and conversation in one workspace.
          </h2>
          <p className="max-w-xl text-base text-pretty text-muted-foreground">
            A CRM for small businesses: keep contacts, leads and support in
            sync, with each team member seeing exactly what they should.
          </p>
          <div className="mt-2 flex flex-wrap gap-3">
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
        </div>
        <HomePreview />
      </section>
    </AppShell>
  );
}
