"use client";

import { AlertCircle, KeyRound, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/atoms/button";
import { Skeleton } from "@/components/atoms/skeleton";
import {
  RecordListEmpty,
  RecordListNotice,
} from "@/components/molecules/record-list";
import { ApiKeyDialog } from "@/components/organisms/workspace/api-key-dialog";
import { ApiKeyTable } from "@/components/organisms/workspace/api-key-table";
import {
  apiKeyErrorMessage,
  createApiKey,
  listApiKeys,
  revokeApiKey,
  type ApiKey,
} from "@/lib/api/api-keys";
import type { ApiResult } from "@/lib/api/call";
import type { MemberRole } from "@/lib/api/members";
import type { Workspace } from "@/lib/api/workspaces";

type State =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; keys: ApiKey[] };

/**
 * Organism: integration API keys of a workspace (Owner and Admin). Create shows the secret once in the
 * dialog with a copy button; the list never has it. The backend enforces who may manage keys.
 */
export function WorkspaceApiKeys({ workspace }: { workspace: Workspace }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [notice, setNotice] = useState<string>();
  const [creating, setCreating] = useState(false);
  const [revokingId, setRevokingId] = useState<string>();
  const [busyId, setBusyId] = useState<string>();
  const [retrying, setRetrying] = useState(false);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setState({ kind: "loading" });
      const result = await listApiKeys(workspace.id);
      if (result.ok) setState({ kind: "ready", keys: result.data });
      else if (result.status === 401) router.replace("/login");
      else setState({ kind: "error", message: apiKeyErrorMessage(result) });
    },
    [workspace.id, router],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  function fail(result: Extract<ApiResult<unknown>, { ok: false }>) {
    if (result.status === 401) router.replace("/login");
    return apiKeyErrorMessage(result);
  }

  async function revoke(keyId: string) {
    setBusyId(keyId);
    const result = await revokeApiKey(workspace.id, keyId);
    setBusyId(undefined);
    setRevokingId(undefined);
    setNotice(result.ok ? undefined : fail(result));
    await load(true);
  }

  async function create(name: string, role: MemberRole) {
    const result = await createApiKey(workspace.id, name, role);
    if (!result.ok) return fail(result);
    setNotice(undefined);
    // The secret is shown once, so it does not wait for the list.
    void load(true);
    return result.data;
  }

  const count = state.kind === "ready" ? state.keys.length : 0;

  let body: React.ReactNode;
  if (state.kind === "loading") {
    body = (
      <div
        role="status"
        aria-label="Loading API keys"
        className="-mx-(--gutter) flex animate-appear-late flex-col divide-y border-t"
      >
        {[0, 1, 2].map((row) => (
          <div key={row} className="flex h-14 items-center gap-8 px-(--gutter)">
            <Skeleton className="h-4 w-40 max-w-full" />
            <Skeleton className="h-4 w-24" />
          </div>
        ))}
      </div>
    );
  } else if (state.kind === "error") {
    body = (
      <div className="flex flex-col items-start gap-4">
        <p role="alert" className="flex items-center gap-2 text-sm">
          <AlertCircle
            className="size-4 shrink-0 text-destructive"
            aria-hidden="true"
          />
          {state.message}
        </p>
        <Button
          variant="outline"
          loading={retrying}
          onClick={async () => {
            setRetrying(true);
            await load(true);
            setRetrying(false);
          }}
        >
          Retry
        </Button>
      </div>
    );
  } else if (state.keys.length === 0) {
    body = (
      <RecordListEmpty
        icon={KeyRound}
        title="No API keys yet"
        hint="Connect an app without sharing a password."
      />
    );
  } else {
    body = (
      <div className="-mx-(--gutter) border-y px-(--gutter)">
        <ApiKeyTable
          keys={state.keys}
          busyId={busyId}
          revokingId={revokingId}
          setRevokingId={setRevokingId}
          onRevoke={(id) => void revoke(id)}
        />
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h3 className="text-base font-semibold">
            API keys
            {count > 0 ? (
              <span className="ml-1.5 text-sm font-normal text-muted-foreground tabular-nums">
                {count}
              </span>
            ) : null}
          </h3>
          <p className="text-sm text-muted-foreground">
            Connect other apps to this workspace.
          </p>
        </div>
        <Button variant="outline" onClick={() => setCreating(true)}>
          <Plus aria-hidden="true" />
          Create key
        </Button>
      </div>
      <RecordListNotice>{notice}</RecordListNotice>
      {body}
      <ApiKeyDialog
        open={creating}
        onOpenChange={setCreating}
        onCreate={create}
        onCopyFailed={setNotice}
      />
    </section>
  );
}
