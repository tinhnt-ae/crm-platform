import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/atoms/button";
import { memberErrorMessage, removeMember } from "@/lib/api/members";
import type { Workspace } from "@/lib/api/workspaces";

/** Organism: lets the caller leave the workspace, after a confirmation. */
export function LeaveWorkspace({
  workspace,
  meId,
  onError,
}: {
  workspace: Workspace;
  /** The signed-in user. */
  meId: string;
  onError: (message: string) => void;
}) {
  const router = useRouter();
  const [leaving, setLeaving] = useState<"idle" | "confirm" | "busy">("idle");

  async function leave() {
    setLeaving("busy");
    const result = await removeMember(workspace.id, meId);
    if (result.ok) {
      router.push("/workspaces");
      return;
    }
    setLeaving("idle");
    if (result.status === 401) router.replace("/login");
    else onError(memberErrorMessage(result));
  }

  return (
    <section className="flex flex-col items-start gap-3 pt-6">
      <div>
        <h3 className="text-sm font-semibold">Leave workspace</h3>
        <p className="text-sm text-muted-foreground">
          You lose access until someone adds you again.
        </p>
      </div>
      {leaving === "idle" ? (
        <Button variant="outline" onClick={() => setLeaving("confirm")}>
          Leave workspace
        </Button>
      ) : (
        <div
          role="group"
          aria-label="Confirm leaving"
          className="flex animate-fade-in flex-col gap-3"
        >
          <p className="text-sm">Leave {workspace.name}?</p>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="destructive"
              loading={leaving === "busy"}
              onClick={() => void leave()}
            >
              Yes, leave
            </Button>
            <Button variant="outline" onClick={() => setLeaving("idle")}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
