import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import {
  RecordCell,
  RecordHead,
  RecordRow,
  RecordTable,
} from "@/components/molecules/record-list";
import type { ApiKey } from "@/lib/api/api-keys";
import { roleLabel } from "@/lib/api/members";

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium" });
const formatDate = (value?: string | null) =>
  value ? dateFormat.format(new Date(value)) : "Never";

/** Organism: the API keys of a workspace; revoking one asks first. */
export function ApiKeyTable({
  keys,
  busyId,
  revokingId,
  setRevokingId,
  onRevoke,
}: {
  keys: ApiKey[];
  /** The key being revoked. */
  busyId?: string;
  /** The key whose confirmation is open. */
  revokingId?: string;
  setRevokingId: (id: string | undefined) => void;
  onRevoke: (id: string) => void;
}) {
  return (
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
      {keys.map((key) => (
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
                className="inline-flex animate-fade-in items-center gap-2"
              >
                <Button
                  variant="destructive"
                  loading={busyId === key.id}
                  onClick={() => onRevoke(key.id)}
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
  );
}
