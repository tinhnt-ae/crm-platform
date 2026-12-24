import Link from "next/link";
import { Suspense } from "react";

import { buttonVariants } from "@/components/atoms/button";
import { WorkspaceSwitcher } from "@/components/organisms/workspace/workspace-switcher";

/** Organism: header navigation for signed-in screens: the workspace switcher and the account link. */
export function SignedInNav() {
  return (
    <div className="flex items-center gap-2">
      {/* The switcher reads the workspace id from the URL, which needs a Suspense boundary. */}
      <Suspense fallback={null}>
        <WorkspaceSwitcher />
      </Suspense>
      <Link href="/account" className={buttonVariants({ variant: "ghost" })}>
        Account
      </Link>
    </div>
  );
}
