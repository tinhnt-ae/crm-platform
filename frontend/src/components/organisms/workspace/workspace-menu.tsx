import { cn } from "cn";
import { Plus } from "lucide-react";

import { Avatar } from "@/components/atoms/avatar";
import { Button } from "@/components/atoms/button";
import { WorkspaceNameForm } from "@/components/molecules/workspace-name-form";
import type { Workspace } from "@/lib/api/workspaces";

/**
 * Organism: the panel under the workspace switcher. It stays in the page while closed so it can also
 * animate out; `hidden` takes it away from the keyboard and screen readers at once.
 */
export function WorkspaceMenu({
  open,
  inRail,
  workspaces,
  activeId,
  creating,
  onStartCreate,
  onCreate,
  onChoose,
}: {
  open: boolean;
  inRail: boolean;
  workspaces: Workspace[];
  activeId?: string;
  /** The form for a new workspace is open. */
  creating: boolean;
  onStartCreate: () => void;
  /** Resolves to a message when it is refused. */
  onCreate: (name: string) => Promise<string | undefined>;
  onChoose: (id: string) => void;
}) {
  const empty = workspaces.length === 0;
  return (
    <div
      id="workspace-panel"
      hidden={!open}
      className={cn(
        "absolute z-50 mt-1 w-72 rounded-xl bg-popover p-2 text-popover-foreground shadow-md ring-1 ring-foreground/10 transition-[opacity,scale,display] transition-discrete duration-(--dur-fast) ease-(--motion-out) starting:scale-[0.97] starting:opacity-0 [&[hidden]]:pointer-events-none [&[hidden]]:scale-[0.97] [&[hidden]]:opacity-0",
        inRail ? "left-0 origin-top-left" : "right-0 origin-top-right",
      )}
    >
      {!empty ? (
        <ul aria-label="Your workspaces" className="flex flex-col gap-1">
          {workspaces.map((workspace) => (
            <li key={workspace.id}>
              <button
                type="button"
                aria-current={workspace.id === activeId ? "true" : undefined}
                className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-3 text-left text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=true]:bg-accent aria-[current=true]:text-accent-foreground"
                onClick={() => onChoose(workspace.id)}
              >
                <Avatar name={workspace.name} size="sm" shape="square" />
                <span className="min-w-0 flex-1 truncate font-medium">
                  {workspace.name}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground capitalize">
                  {workspace.role.toLowerCase()}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-3 py-2 text-sm text-muted-foreground">
          You don&apos;t have a workspace yet.
        </p>
      )}
      {creating ? (
        <div className="mt-2 animate-fade-in border-t px-1 pt-3 pb-1">
          <WorkspaceNameForm
            id="switcher-workspace-name"
            label="Workspace name"
            submitLabel="Create workspace"
            onSubmit={onCreate}
          />
        </div>
      ) : (
        <Button
          variant="ghost"
          size="lg"
          className="mt-1 w-full justify-start px-3 text-sm"
          onClick={onStartCreate}
        >
          <Plus aria-hidden="true" />
          New workspace
        </Button>
      )}
    </div>
  );
}
