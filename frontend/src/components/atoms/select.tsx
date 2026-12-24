import * as React from "react";
import { cn } from "cn";

/** Native select styled like `Input`: keeps the platform picker, which is best on mobile. */
function Select({ className, ...props }: React.ComponentProps<"select">) {
  return (
    <select
      data-slot="select"
      className={cn(
        "h-11 w-full min-w-0 rounded-lg border select-chevron border-input bg-card py-1 pr-8 pl-3 text-base transition-[border-color,box-shadow] duration-150 ease-(--motion-out) outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:bg-input/30",
        className,
      )}
      {...props}
    />
  );
}

export { Select };
