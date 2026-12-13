import Link from "next/link";
import * as React from "react";
import { cn } from "cn";

/** Atom: an inline text link with a visible focus ring and a hover underline. */
function TextLink({ className, ...props }: React.ComponentProps<typeof Link>) {
  return (
    <Link
      data-slot="text-link"
      className={cn(
        "inline-flex min-h-6 items-center rounded-sm font-medium text-primary underline-offset-4 transition-colors outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50",
        className,
      )}
      {...props}
    />
  );
}

export { TextLink };
