import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const badgeVariants = cva(
  "inline-flex items-center text-xs font-medium whitespace-nowrap",
  {
    variants: {
      tone: {
        neutral: "",
        brand: "",
        success: "",
        warning: "",
        danger: "",
      },
      appearance: {
        /** Tinted pill: roles and counts. */
        soft: "rounded-full px-2 py-0.5",
        /** Coloured dot before plain text: the status of a record. */
        dot: "gap-1.5 align-top text-sm font-normal before:size-2 before:shrink-0 before:rounded-full before:bg-current",
        /** Hollow dot: a record that has not started yet, such as a draft. */
        ring: "gap-1.5 align-top text-sm font-normal before:size-2 before:shrink-0 before:rounded-full before:border-[1.5px] before:border-current",
      },
    },
    compoundVariants: [
      {
        appearance: "soft",
        tone: "neutral",
        className: "bg-muted text-muted-foreground",
      },
      {
        appearance: "soft",
        tone: "brand",
        className: "bg-accent text-accent-foreground",
      },
      {
        appearance: "soft",
        tone: "success",
        className: "bg-success/12 text-success",
      },
      {
        appearance: "soft",
        tone: "warning",
        className: "bg-warning/14 text-warning",
      },
      {
        appearance: "soft",
        tone: "danger",
        className: "bg-destructive/10 text-destructive",
      },
      {
        appearance: ["dot", "ring"],
        tone: "neutral",
        className: "before:text-muted-foreground/70",
      },
      {
        appearance: ["dot", "ring"],
        tone: "brand",
        className: "before:text-primary",
      },
      {
        appearance: ["dot", "ring"],
        tone: "success",
        className: "before:text-success",
      },
      {
        appearance: ["dot", "ring"],
        tone: "warning",
        className: "before:text-warning",
      },
      {
        appearance: ["dot", "ring"],
        tone: "danger",
        className: "before:text-destructive",
      },
    ],
    defaultVariants: { tone: "neutral", appearance: "soft" },
  },
);

/** A small status or role label. */
function Badge({
  className,
  tone,
  appearance,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ tone, appearance }), className)}
      {...props}
    />
  );
}

export { Badge };
