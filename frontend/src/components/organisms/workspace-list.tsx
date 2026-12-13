"use client";

import { AlertCircle, Building2, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/atoms/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/atoms/card";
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
      <Card className="mx-auto w-full max-w-2xl">
        <CardHeader>
          <CardTitle>
            <h2>Your workspaces</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div
            role="status"
            aria-label="Loading workspaces"
            className="flex flex-col gap-3"
          >
            {[0, 1, 2].map((row) => (
              <Skeleton key={row} className="h-14 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (state.kind === "error") {
    return (
      <Card animate className="mx-auto w-full max-w-2xl">
        <CardContent className="flex flex-col items-start gap-4">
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
        </CardContent>
      </Card>
    );
  }

  const { workspaces } = state;
  const create = (
    <WorkspaceNameForm
      id="new-workspace-name"
      label="Workspace name"
      submitLabel="Create workspace"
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
      <Card animate className="mx-auto w-full max-w-md">
        <CardContent className="flex flex-col items-start gap-4">
          <span
            aria-hidden="true"
            className="grid size-10 place-items-center rounded-full bg-accent text-accent-foreground"
          >
            <Building2 className="size-5" />
          </span>
          <div className="flex flex-col gap-1">
            <h2 className="text-xl font-semibold tracking-tight">
              Create your first workspace
            </h2>
            <p className="text-sm text-muted-foreground">
              A workspace holds your team&apos;s customers and work. You become
              its Owner.
            </p>
          </div>
          <div className="w-full">{create}</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <Card animate className="mx-auto w-full max-w-2xl">
        <CardHeader>
          <CardTitle>
            <h2>Your workspaces</h2>
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Pick one to see its members, or create a new one.
          </p>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col gap-3">
            {workspaces.map((workspace) => (
              <li key={workspace.id}>
                <Link
                  href={`/workspaces/${workspace.id}`}
                  className="flex min-h-14 items-center gap-3 rounded-lg border bg-card px-4 py-2 outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <span className="min-w-0 flex-1 truncate font-medium">
                    {workspace.name}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {roleLabel(workspace.role)}
                  </span>
                  <ChevronRight
                    className="size-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
      <Card className="mx-auto w-full max-w-2xl">
        <CardHeader>
          <CardTitle>
            <h2>New workspace</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>{create}</CardContent>
      </Card>
    </div>
  );
}
