"use client";

import { AlertCircle, ChevronsUpDown, Plus } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "cn";

import { Button } from "@/components/atoms/button";
import { Skeleton } from "@/components/atoms/skeleton";
import { WorkspaceNameForm } from "@/components/molecules/workspace-name-form";
import { roleLabel } from "@/lib/api/members";
import { WORKSPACES_CHANGED } from "@/lib/api/workspace-events";
import {
  createWorkspace,
  listWorkspaces,
  type Workspace,
} from "@/lib/api/workspaces";

type State =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; workspaces: Workspace[] };

/**
 * Organism: lists the signed-in user's workspaces, switches between them and creates a new one.
 * Nothing is cached between mounts, so a different user never sees a previous user's list.
 * The active workspace comes from the URL (`/workspaces/[workspaceId]`).
 * Roles shown here are informational; the backend enforces access.
 */
export function WorkspaceSwitcher({
  inRail = false,
}: {
  /** In the app rail: a plain control that also names the caller's role, opening to the right. */
  inRail?: boolean;
}) {
  const router = useRouter();
  const activeId = useParams<{ workspaceId?: string }>().workspaceId;
  const [state, setState] = useState<State>({ kind: "loading" });
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const load = useCallback(async () => {
    setState({ kind: "loading" });
    const result = await listWorkspaces();
    if (result.ok) {
      setState({ kind: "ready", workspaces: result.data });
    } else if (result.status === 401) {
      router.replace("/login");
    } else {
      setState({ kind: "error", message: result.message });
    }
  }, [router]);

  useEffect(() => {
    // Fetch on mount; the setState calls happen after the awaited request.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  useEffect(() => {
    // Another component changed a workspace (a rename): refresh the list without a loading flash.
    const refresh = async () => {
      const result = await listWorkspaces();
      if (result.ok) setState({ kind: "ready", workspaces: result.data });
    };
    window.addEventListener(WORKSPACES_CHANGED, refresh);
    return () => window.removeEventListener(WORKSPACES_CHANGED, refresh);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  if (state.kind === "loading") {
    return (
      <div role="status" aria-label="Loading workspaces">
        <Skeleton className={inRail ? "h-9 w-32" : "h-9 w-40"} />
      </div>
    );
  }

  if (state.kind === "error") {
    return (
      <div role="alert" className="flex items-center gap-2 text-sm">
        <AlertCircle className="size-4 text-destructive" aria-hidden="true" />
        <span>Couldn&apos;t load workspaces</span>
        <Button variant="outline" onClick={() => void load()}>
          Retry
        </Button>
      </div>
    );
  }

  const { workspaces } = state;
  const active = workspaces.find((w) => w.id === activeId);
  const empty = workspaces.length === 0;

  function close() {
    setOpen(false);
    setCreating(false);
  }

  return (
    <div
      ref={rootRef}
      className="relative"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          close();
          triggerRef.current?.focus();
        }
      }}
    >
      <Button
        ref={triggerRef}
        variant={inRail ? "ghost" : "outline"}
        aria-expanded={open}
        aria-controls="workspace-panel"
        className={cn(
          "gap-2",
          inRail
            ? "h-11 max-w-52 justify-start px-2 hover:bg-foreground/5 aria-expanded:bg-foreground/5 md:w-45"
            : "h-9 max-w-56 max-md:h-10",
        )}
        onClick={() => {
          setOpen((value) => !value);
          setCreating(empty);
        }}
      >
        <span className="flex min-w-0 flex-col text-left">
          <span className="truncate">
            {empty
              ? "Create a workspace"
              : (active?.name ?? "Select workspace")}
          </span>
          {inRail && active ? (
            <span className="text-xs font-normal text-muted-foreground">
              {roleLabel(active.role)}
            </span>
          ) : null}
        </span>
        <ChevronsUpDown
          className="ml-auto text-muted-foreground"
          aria-hidden="true"
        />
      </Button>
      {open ? (
        <div
          id="workspace-panel"
          className={cn(
            "absolute z-50 mt-1 w-72 animate-pop-in rounded-xl bg-popover p-2 text-popover-foreground shadow-md ring-1 ring-foreground/10",
            inRail ? "left-0 origin-top-left" : "right-0 origin-top-right",
          )}
        >
          {!empty ? (
            <ul aria-label="Your workspaces" className="flex flex-col gap-1">
              {workspaces.map((workspace) => (
                <li key={workspace.id}>
                  <button
                    type="button"
                    aria-current={
                      workspace.id === activeId ? "true" : undefined
                    }
                    className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-3 text-left text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=true]:bg-accent aria-[current=true]:text-accent-foreground"
                    onClick={() => {
                      close();
                      router.push(`/workspaces/${workspace.id}`);
                    }}
                  >
                    <span className="truncate font-medium">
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
              You don&apos;t have a workspace yet. Create one to get started.
            </p>
          )}
          {creating ? (
            <div className="border-t px-1 pt-3 pb-1 mt-2">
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
                  setState({
                    kind: "ready",
                    workspaces: [...workspaces, result.data],
                  });
                  close();
                  router.push(`/workspaces/${result.data.id}`);
                }}
              />
            </div>
          ) : (
            <Button
              variant="ghost"
              size="lg"
              className="mt-1 w-full justify-start px-3 text-sm"
              onClick={() => setCreating(true)}
            >
              <Plus aria-hidden="true" />
              New workspace
            </Button>
          )}
        </div>
      ) : null}
    </div>
  );
}
