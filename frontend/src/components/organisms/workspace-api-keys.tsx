"use client";

import { AlertCircle, Check, Copy, KeyRound, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { Dialog, DialogContent } from "@/components/atoms/dialog";
import { Input } from "@/components/atoms/input";
import { Label } from "@/components/atoms/label";
import { Skeleton } from "@/components/atoms/skeleton";
import { ApiKeyCreateForm } from "@/components/molecules/api-key-create-form";
import {
  RecordCell,
  RecordHead,
  RecordListEmpty,
  RecordListNotice,
  RecordRow,
  RecordTable,
} from "@/components/molecules/record-list";
import type { ApiResult } from "@/lib/api/call";
import {
  apiKeyErrorMessage,
  createApiKey,
  listApiKeys,
  revokeApiKey,
  type ApiKey,
  type CreatedApiKey,
} from "@/lib/api/api-keys";
import { roleLabel } from "@/lib/api/members";
import type { Workspace } from "@/lib/api/workspaces";

type State =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; keys: ApiKey[] };

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium" });
const formatDate = (value?: string | null) =>
  value ? dateFormat.format(new Date(value)) : "Never";

/**
 * Organism: integration API keys of a workspace (Owner and Admin). Create shows the secret once in the
 * dialog with a copy button; the list never has it. The backend enforces who may manage keys.
 */
export function WorkspaceApiKeys({ workspace }: { workspace: Workspace }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [notice, setNotice] = useState<string>();
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<CreatedApiKey>();
  const [copied, setCopied] = useState(false);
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

  async function copySecret(secret: string) {
    try {
      await navigator.clipboard.writeText(secret);
      setCopied(true);
    } catch {
      setCopied(false);
      setNotice("Could not copy. Select the key and copy it yourself.");
    }
  }

  function closeDialog(open: boolean) {
    setCreating(open);
    if (!open) {
      setCreated(undefined);
      setCopied(false);
    }
  }

  const count = state.kind === "ready" ? state.keys.length : 0;

  let body: React.ReactNode;
  if (state.kind === "loading") {
    body = (
      <div
        role="status"
        aria-label="Loading API keys"
        className="-mx-(--gutter) flex flex-col divide-y border-t"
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
        hint="Create one to connect an app, such as your studio, without sharing a password."
      />
    );
  } else {
    body = (
      <div className="-mx-(--gutter) border-y px-(--gutter)">
        <RecordTable
          head={
            <>
              <RecordHead>Name</RecordHead>
              <RecordHead>Role</RecordHead>
              <RecordHead className="md:max-lg:hidden">Created</RecordHead>
              <RecordHead className="whitespace-nowrap">Last used</RecordHead>
              <RecordHead>Status</RecordHead>
              <RecordHead className="text-right">
                <span className="sr-only">Actions</span>
              </RecordHead>
            </>
          }
        >
          {state.keys.map((key) => (
            <RecordRow
              key={key.id}
              className="max-md:grid-cols-[minmax(0,1fr)_auto] max-md:items-center"
            >
              <RecordCell className="md:max-w-0 md:min-w-40">
                <p className="truncate font-medium">{key.name}</p>
                <p className="truncate font-mono text-xs text-muted-foreground">
                  {key.prefix}…
                </p>
              </RecordCell>
              <RecordCell className="max-md:col-start-2 max-md:row-start-2 max-md:text-right">
                <Badge tone="neutral">{roleLabel(key.role)}</Badge>
              </RecordCell>
              <RecordCell className="whitespace-nowrap text-muted-foreground max-md:col-start-1 max-md:row-start-2 md:max-lg:hidden">
                <span className="md:hidden">Created </span>
                <span>{formatDate(key.createdAt)}</span>
              </RecordCell>
              <RecordCell className="whitespace-nowrap text-muted-foreground max-md:col-start-1 max-md:row-start-3">
                <span className="md:hidden">Last used: </span>
                <span>{formatDate(key.lastUsedAt)}</span>
              </RecordCell>
              <RecordCell className="max-md:col-start-2 max-md:row-start-1 max-md:text-right">
                {key.revokedAt ? (
                  <Badge appearance="dot">Revoked</Badge>
                ) : (
                  <Badge tone="success" appearance="dot">
                    Active
                  </Badge>
                )}
              </RecordCell>
              <RecordCell className="text-right whitespace-nowrap max-md:col-start-2 max-md:row-start-3">
                {key.revokedAt ? null : revokingId === key.id ? (
                  <span
                    role="group"
                    aria-label={`Confirm revoking ${key.name}`}
                    className="inline-flex items-center gap-2"
                  >
                    <Button
                      variant="destructive"
                      loading={busyId === key.id}
                      onClick={() => void revoke(key.id)}
                    >
                      Revoke
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setRevokingId(undefined)}
                    >
                      Cancel
                    </Button>
                  </span>
                ) : (
                  <Button
                    variant="outline"
                    aria-label={`Revoke ${key.name}`}
                    onClick={() => setRevokingId(key.id)}
                  >
                    Revoke
                  </Button>
                )}
              </RecordCell>
            </RecordRow>
          ))}
        </RecordTable>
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
            Let another app work in this workspace. It sends the key in the
            X-Api-Key header.
          </p>
        </div>
        <Button variant="outline" onClick={() => setCreating(true)}>
          <Plus aria-hidden="true" />
          Create key
        </Button>
      </div>
      <RecordListNotice>{notice}</RecordListNotice>
      {body}
      <Dialog open={creating} onOpenChange={closeDialog}>
        {created ? (
          <DialogContent
            title="Copy your new key"
            description="This is the only time the full key is shown. Store it in the app that will use it."
          >
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="api-key-secret">{created.name}</Label>
              <div className="flex gap-2">
                <Input
                  id="api-key-secret"
                  readOnly
                  value={created.key}
                  className="font-mono"
                  onFocus={(e) => e.currentTarget.select()}
                />
                <Button
                  size="lg"
                  variant="outline"
                  onClick={() => void copySecret(created.key)}
                >
                  {copied ? (
                    <Check aria-hidden="true" />
                  ) : (
                    <Copy aria-hidden="true" />
                  )}
                  {copied ? "Copied" : "Copy"}
                </Button>
              </div>
              <p role="status" className="text-sm text-muted-foreground">
                {copied ? "Key copied to the clipboard." : ""}
              </p>
            </div>
            <Button size="lg" onClick={() => closeDialog(false)}>
              Done
            </Button>
          </DialogContent>
        ) : (
          <DialogContent
            title="Create an API key"
            description="An app uses the key to read and write this workspace's data."
          >
            <ApiKeyCreateForm
              onSubmit={async (name, role) => {
                const result = await createApiKey(workspace.id, name, role);
                if (!result.ok) return fail(result);
                setNotice(undefined);
                setCreated(result.data);
                await load(true);
                return undefined;
              }}
            />
          </DialogContent>
        )}
      </Dialog>
    </section>
  );
}
