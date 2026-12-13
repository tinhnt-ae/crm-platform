"use client";

import { AlertCircle, SearchX } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/atoms/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/atoms/card";
import { Skeleton } from "@/components/atoms/skeleton";
import { TextLink } from "@/components/atoms/text-link";
import { WorkspaceNameForm } from "@/components/molecules/workspace-name-form";
import { WorkspaceMembers } from "@/components/organisms/workspace-members";
import {
  canRename,
  getWorkspace,
  renameWorkspace,
  type Workspace,
} from "@/lib/api/workspaces";

type State =
  | { kind: "loading" }
  | { kind: "missing" }
  | { kind: "error"; message: string }
  | { kind: "ready"; workspace: Workspace };

/**
 * Organism: the workspace named in the URL, with its name, the caller's role and, for Owner and Admin,
 * a rename form.
 */
export function WorkspaceDetail() {
  const router = useRouter();
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const [state, setState] = useState<State>({ kind: "loading" });

  const load = useCallback(async () => {
    setState({ kind: "loading" });
    const result = await getWorkspace(workspaceId);
    if (result.ok) {
      setState({ kind: "ready", workspace: result.data });
    } else if (result.status === 401) {
      router.replace("/login");
    } else if (result.status === 404 || result.status === 400) {
      setState({ kind: "missing" });
    } else {
      setState({ kind: "error", message: result.message });
    }
  }, [workspaceId, router]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  /** Re-reads the workspace without a loading state, e.g. after the caller's own role changed. */
  const refresh = useCallback(async () => {
    const result = await getWorkspace(workspaceId);
    if (result.ok) setState({ kind: "ready", workspace: result.data });
    else if (result.status === 404) setState({ kind: "missing" });
  }, [workspaceId]);

  if (state.kind === "loading") {
    return (
      <Card className="mx-auto w-full max-w-md">
        <CardHeader>
          <div
            role="status"
            aria-label="Loading workspace"
            className="flex flex-col gap-3"
          >
            <Skeleton className="h-6 w-48 max-w-full" />
            <Skeleton className="h-4 w-24" />
          </div>
        </CardHeader>
      </Card>
    );
  }

  if (state.kind === "missing") {
    return (
      <Card animate className="mx-auto w-full max-w-md">
        <CardContent className="flex flex-col items-start gap-4">
          <span
            aria-hidden="true"
            className="grid size-10 place-items-center rounded-full bg-accent text-accent-foreground"
          >
            <SearchX className="size-5" />
          </span>
          <div role="status" className="flex flex-col gap-1">
            <h2 className="text-xl font-semibold tracking-tight">
              Workspace not found
            </h2>
            <p className="text-sm text-muted-foreground">
              It doesn&apos;t exist, or you aren&apos;t a member of it.
            </p>
          </div>
          <TextLink href="/workspaces">Back to your workspaces</TextLink>
        </CardContent>
      </Card>
    );
  }

  if (state.kind === "error") {
    return (
      <Card animate className="mx-auto w-full max-w-md">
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

  const { workspace } = state;
  return (
    <div className="flex flex-col gap-6">
      <Card animate className="mx-auto w-full max-w-md">
        <CardHeader>
          <CardTitle>
            <h2 className="truncate">{workspace.name}</h2>
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Your role:{" "}
            <span className="font-medium text-foreground capitalize">
              {workspace.role.toLowerCase()}
            </span>
          </p>
        </CardHeader>
        <CardContent>
          {canRename(workspace.role) ? (
            <WorkspaceNameForm
              id="rename-workspace-name"
              label="Rename workspace"
              submitLabel="Save name"
              initialValue={workspace.name}
              onSubmit={async (name) => {
                const result = await renameWorkspace(workspace.id, name);
                if (!result.ok) {
                  if (result.status === 401) router.replace("/login");
                  return result.message;
                }
                setState({ kind: "ready", workspace: result.data });
              }}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              Only Owners and Admins can rename this workspace.
            </p>
          )}
        </CardContent>
      </Card>
      <WorkspaceMembers
        workspace={workspace}
        onChanged={() => void refresh()}
      />
    </div>
  );
}
