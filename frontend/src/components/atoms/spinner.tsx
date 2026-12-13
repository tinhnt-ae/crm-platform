import { Loader2 } from "lucide-react";
import { cn } from "cn";

/** Atom: an indeterminate spinner. Decorative; pair it with visible or sr-only text. */
function Spinner({ className }: { className?: string }) {
  return (
    <Loader2
      aria-hidden="true"
      data-slot="spinner"
      className={cn("size-4 animate-spin", className)}
    />
  );
}

export { Spinner };
