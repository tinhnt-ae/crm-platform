"use client";

import * as React from "react";
import { cn } from "cn";

/** `required` marks the label with an asterisk; the control itself carries `aria-required`. */
function Label({
  className,
  required = false,
  ...props
}: React.ComponentProps<"label"> & { required?: boolean }) {
  return (
    <label
      data-slot="label"
      className={cn(
        "flex items-center gap-2 text-sm leading-none font-medium select-none group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50",
        required && "gap-0.5 after:text-destructive after:content-['*'_/_'']",
        className,
      )}
      {...props}
    />
  );
}

export { Label };
