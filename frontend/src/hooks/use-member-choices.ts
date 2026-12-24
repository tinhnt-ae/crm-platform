import { useEffect, useState } from "react";

import type { OwnerChoice } from "@/components/molecules/lead-form";
import { listMembers } from "@/lib/api/members";

/** Members to pick an owner or assignee from; null while loading or when they could not be read. */
export function useMemberChoices(workspaceId: string) {
  const [members, setMembers] = useState<OwnerChoice[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    void listMembers(workspaceId).then((result) => {
      if (cancelled) return;
      setMembers(
        result.ok
          ? result.data.map((m) => ({ id: m.userId, email: m.email }))
          : null,
      );
    });
    return () => {
      cancelled = true;
    };
  }, [workspaceId]);

  return members;
}
