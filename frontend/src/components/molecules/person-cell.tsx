import { cn } from "cn";

import { Avatar } from "@/components/atoms/avatar";

/** Molecule: the first cell of a list row: whose record it is, its title and one muted line. */
export function PersonCell({
  person,
  detail,
  children,
}: {
  /** Name the avatar is drawn from. */
  person: string;
  /** The muted second line. */
  detail?: React.ReactNode;
  /** The title. */
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar name={person} />
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">{children}</div>
        {detail ? (
          <p className="truncate text-muted-foreground">{detail}</p>
        ) : null}
      </div>
    </div>
  );
}

/** Molecule: a small avatar and a name on one line. */
export function PersonName({
  name,
  size = "sm",
  className,
}: {
  name: string;
  size?: "xs" | "sm";
  className?: string;
}) {
  return (
    <span className={cn("flex min-w-0 items-center gap-2", className)}>
      <Avatar name={name} size={size} />
      <span className="truncate">{name}</span>
    </span>
  );
}
