import { Avatar } from "@/components/atoms/avatar";
import { Tooltip } from "@/components/atoms/tooltip";

/**
 * Molecule: who a record is assigned to, as an avatar. The email is in the tooltip and is read by
 * screen readers; an empty circle means nobody.
 */
export function Assignee({ email }: { email?: string | null }) {
  const label = email ?? "Unassigned";
  return (
    <Tooltip label={label}>
      <span className="inline-flex align-middle">
        <Avatar name={email} size="sm" />
        <span className="sr-only">{label}</span>
      </span>
    </Tooltip>
  );
}
