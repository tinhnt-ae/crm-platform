import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const avatarVariants = cva(
  "inline-grid shrink-0 place-items-center rounded-full bg-accent font-semibold text-accent-foreground",
  {
    variants: {
      size: {
        sm: "size-6 text-[11px]",
        default: "size-8 text-[13px]",
        lg: "size-14 text-xl",
      },
    },
    defaultVariants: { size: "default" },
  },
);

/** The initial of a name or email, or "?" when there is none. */
export const initialOf = (text?: string | null) =>
  text?.trim().charAt(0).toUpperCase() || "?";

/** A round badge with the initial of a person. Decorative unless `label` names it. */
function Avatar({
  name,
  label,
  size,
  className,
  ...props
}: Omit<React.ComponentProps<"span">, "children"> &
  VariantProps<typeof avatarVariants> & {
    /** Name or email the initial is taken from. */
    name?: string | null;
    /** Accessible name; without it the avatar is hidden from assistive technology. */
    label?: string;
  }) {
  return (
    <span
      data-slot="avatar"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn(avatarVariants({ size }), className)}
      {...props}
    >
      {initialOf(name)}
    </span>
  );
}

export { Avatar };
