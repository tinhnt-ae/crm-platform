"use client";

import { AlertCircle, Check, Copy, KeyRound, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { Card, CardContent, CardTitle } from "@/components/atoms/card";
import { Dialog, DialogContent } from "@/components/atoms/dialog";
import { Input } from "@/components/atoms/input";
import { Label } from "@/components/atoms/label";
import { Skeleton } from "@/components/atoms/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/atoms/table";
import { ApiKeyCreateForm } from "@/components/molecules/api-key-create-form";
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

  const header = (count?: number) => (
    <div className="flex flex-wrap items-center gap-3 border-b p-4">
      <div className="flex min-w-0 flex-col gap-0.5">
        <CardTitle className="text-base">
          <h3>API keys</h3>
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          {count === undefined
            ? "Let another app work in this workspace."
            : `${count} ${count === 1 ? "key" : "keys"}. Apps send a key in the X-Api-Key header.`}
        </p>
      </div>
      <Button className="ml-auto" onClick={() => setCreating(true)}>
        <Plus aria-hidden="true" />
        Create key
      </Button>
    </div>
  );

  let body: React.ReactNode;
  if (state.kind === "loading") {
    body = (
      <div
        role="status"
        aria-label="Loading API keys"
        className="flex flex-col divide-y"
      >
        {[0, 1, 2].map((row) => (
          <div key={row} className="flex items-center gap-3 px-4 py-4">
            <Skeleton className="h-4 w-40 max-w-full" />
            <Skeleton className="h-4 w-24" />
          </div>
        ))}
      </div>
    );
  } else if (state.kind === "error") {
    body = (
      <CardContent className="flex flex-col items-start gap-4 p-4">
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
      </CardContent>
    );
  } else if (state.keys.length === 0) {
    body = (
      <CardContent className="flex flex-col items-start gap-3 p-4">
        <span
          aria-hidden="true"
          className="grid size-10 place-items-center rounded-full bg-accent text-accent-foreground"
        >
          <KeyRound className="size-5" />
        </span>
        <p className="text-sm text-muted-foreground">
          No API keys yet. Create one to connect an app, such as your studio,
          without sharing a password.
        </p>
      </CardContent>
    );
  } else {
    body = (
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Name</TableHead>
            <TableHead>Role</TableHead>
            <TableHead className="whitespace-nowrap">Created</TableHead>
            <TableHead className="whitespace-nowrap">Last used</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {state.keys.map((key) => (
            <TableRow key={key.id}>
              <TableCell className="max-w-0 min-w-40">
                <p className="truncate font-medium">{key.name}</p>
                <p className="truncate font-mono text-xs text-muted-foreground">
                  {key.prefix}…
                </p>
              </TableCell>
              <TableCell>
                <Badge tone="neutral">{roleLabel(key.role)}</Badge>
              </TableCell>
              <TableCell className="whitespace-nowrap">
                {formatDate(key.createdAt)}
              </TableCell>
              <TableCell className="whitespace-nowrap">
                {formatDate(key.lastUsedAt)}
              </TableCell>
              <TableCell>
                {key.revokedAt ? (
                  <Badge tone="danger">Revoked</Badge>
                ) : (
                  <Badge tone="success">Active</Badge>
                )}
              </TableCell>
              <TableCell className="text-right whitespace-nowrap">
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
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    );
  }

  return (
    <Card animate className="w-full gap-0 py-0">
      {header(state.kind === "ready" ? state.keys.length : undefined)}
      {notice ? (
        <p
          role="alert"
          className="animate-fade-up m-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {notice}
        </p>
      ) : null}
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
    </Card>
  );
}
