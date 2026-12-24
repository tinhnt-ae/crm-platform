"use client";

import { AlertCircle, Building2, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { Avatar } from "@/components/atoms/avatar";
import { Button } from "@/components/atoms/button";
import { Card } from "@/components/atoms/card";
import { Skeleton } from "@/components/atoms/skeleton";
import { WorkspaceNameForm } from "@/components/molecules/workspace-name-form";
import { roleLabel } from "@/lib/api/members";
import { notifyWorkspacesChanged } from "@/lib/api/workspace-events";
import {
  createWorkspace,
  listWorkspaces,
  type Workspace,
} from "@/lib/api/workspaces";

type State =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; workspaces: Workspace[] };

/** The page title over one column of content. */
function Page({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <h2 className="text-xl font-semibold tracking-tight">Your workspaces</h2>
      {children}
    </div>
  );
}

/** Organism: the workspace management home. Lists the caller's workspaces and creates new ones. */
export function WorkspaceList() {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });

  const load = useCallback(async () => {
    setState({ kind: "loading" });
    const result = await listWorkspaces();
    if (result.ok) setState({ kind: "ready", workspaces: result.data });
    else if (result.status === 401) router.replace("/login");
    else setState({ kind: "error", message: result.message });
  }, [router]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  if (state.kind === "loading") {
    return (
      <Page>
        <Card className="gap-0 py-0">
          <div
            role="status"
            aria-label="Loading workspaces"
            className="flex animate-appear-late flex-col divide-y"
          >
            {[0, 1, 2].map((row) => (
              <div key={row} className="flex h-14 items-center px-5">
                <Skeleton className="h-4 w-40" />
              </div>
            ))}
          </div>
        </Card>
      </Page>
    );
  }

  if (state.kind === "error") {
    return (
      <Page>
        <div className="flex flex-col items-start gap-4">
          <p role="alert" className="flex items-center gap-2 text-sm">
            <AlertCircle
              className="size-4 shrink-0 text-destructive"
              aria-hidden="true"
            />
            {state.message}
          </p>
          <Button variant="outline" size="lg" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      </Page>
    );
  }

  const { workspaces } = state;
  const create = (
    <WorkspaceNameForm
      id="new-workspace-name"
      label="Workspace name"
      submitLabel="Create workspace"
      inline={workspaces.length > 0}
      onSubmit={async (name) => {
        const result = await createWorkspace(name);
        if (!result.ok) {
          if (result.status === 401) router.replace("/login");
          return result.message;
        }
        setState({ kind: "ready", workspaces: [...workspaces, result.data] });
        notifyWorkspacesChanged();
      }}
    />
  );

  if (workspaces.length === 0) {
    return (
      <Card animate className="mx-auto w-full max-w-md items-start gap-4 px-6">
        <span
          aria-hidden="true"
          className="grid size-10 place-items-center rounded-lg bg-muted text-muted-foreground"
        >
          <Building2 className="size-5" />
        </span>
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-semibold tracking-tight">
            Create your first workspace
          </h2>
          <p className="text-sm text-muted-foreground">
            It holds your team&apos;s customers and work.
          </p>
        </div>
        <div className="w-full">{create}</div>
      </Card>
    );
  }

  return (
    <Page>
      <Card animate className="gap-0 py-0">
        <ul data-entering className="stagger divide-y">
          {workspaces.map((workspace) => (
            <li key={workspace.id} className="animate-fade-in">
              <Link
                href={`/workspaces/${workspace.id}`}
                className="group flex min-h-14 items-center gap-3 px-5 py-2 outline-none transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
              >
                <Avatar name={workspace.name} shape="square" />
                <span className="min-w-0 flex-1 truncate font-medium">
                  {workspace.name}
                </span>
                <span className="text-muted-foreground">
                  {roleLabel(workspace.role)}
                </span>
                <ChevronRight
                  className="size-4 text-muted-foreground transition-transform duration-(--dur-fast) ease-(--motion-out) group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </li>
          ))}
        </ul>
        <section className="flex flex-col gap-3 border-t bg-muted/40 px-5 pt-4 pb-2 max-sm:pb-5">
          <h3 className="font-semibold">New workspace</h3>
          {create}
        </section>
      </Card>
    </Page>
  );
}
