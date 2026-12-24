import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

import { hueOf, initialsOf } from "@/lib/avatar";

const avatarVariants = cva(
  "inline-grid shrink-0 place-items-center font-semibold select-none",
  {
    variants: {
      size: {
        xs: "size-5 text-[9px]",
        sm: "size-6 text-[10px]",
        default: "size-8 text-xs",
        lg: "size-14 text-xl",
      },
      shape: { circle: "rounded-full", square: "rounded-md" },
    },
    defaultVariants: { size: "default", shape: "circle" },
  },
);

/**
 * The initials of a person (circle) or a workspace (square) on a colour that is always the same for
 * the same name. Without a name it is an empty dashed circle. Decorative unless `label` names it.
 */
function Avatar({
  name,
  label,
  size,
  shape,
  className,
  style,
  ...props
}: Omit<React.ComponentProps<"span">, "children"> &
  VariantProps<typeof avatarVariants> & {
    /** Name or email the initials and the colour are taken from. */
    name?: string | null;
    /** Accessible name; without it the avatar is hidden from assistive technology. */
    label?: string;
  }) {
  const hue = name ? { "--avatar-hue": hueOf(name) } : undefined;
  return (
    <span
      data-slot="avatar"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn(
        avatarVariants({ size, shape }),
        name ? "avatar-tone" : "border border-dashed border-input",
        className,
      )}
      style={{ ...hue, ...style } as React.CSSProperties}
      {...props}
    >
      {name ? initialsOf(name) : null}
    </span>
  );
}

export { Avatar };
