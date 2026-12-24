import { useMemo } from "react";

import type { OwnerChoice } from "@/components/molecules/lead-form";
import { RecordHead, RecordTable } from "@/components/molecules/record-list";
import { LeadRow } from "@/components/organisms/leads/lead-row";
import type { LeadActions } from "@/components/organisms/leads/use-lead-actions";
import type { Lead } from "@/lib/api/leads";

/** Organism: the rows of the leads page. */
export function LeadTable({
  workspaceId,
  items,
  owners,
  actions,
}: {
  workspaceId: string;
  items: Lead[];
  /** null while loading or when the member list could not be read. */
  owners: OwnerChoice[] | null;
  actions: LeadActions;
}) {
  const {
    writable,
    busyId,
    archivingId,
    setArchivingId,
    archive,
    startConvert,
    startEdit,
  } = actions;
  const ownerEmails = useMemo(
    () => new Map((owners ?? []).map((o) => [o.id, o.email])),
    [owners],
  );

  /** The owner is shown only while they are still a member, so a removed member reads as unassigned. */
  const ownerOf = (lead: Lead) =>
    lead.ownerId && (owners === null || ownerEmails.has(lead.ownerId))
      ? (lead.ownerEmail ?? ownerEmails.get(lead.ownerId))
      : undefined;

  return (
    <RecordTable
      head={
        <>
          <RecordHead>Lead</RecordHead>
          <RecordHead>Company</RecordHead>
          <RecordHead className="max-lg:hidden">Source</RecordHead>
          <RecordHead>Status</RecordHead>
          <RecordHead className="max-lg:hidden">Owner</RecordHead>
          <RecordHead className="max-xl:hidden">Created</RecordHead>
          <RecordHead className="w-28 text-right">
            <span className="sr-only">Actions</span>
          </RecordHead>
        </>
      }
    >
      {items.map((lead) => (
        <LeadRow
          key={lead.id}
          lead={lead}
          ownerEmail={ownerOf(lead)}
          writable={writable}
          busy={busyId === lead.id}
          confirming={archivingId === lead.id}
          workspaceId={workspaceId}
          onConvert={() => startConvert(lead.id)}
          onEdit={() => startEdit(lead.id)}
          onAskArchive={() => setArchivingId(lead.id)}
          onCancelArchive={() => setArchivingId(undefined)}
          onArchive={() => void archive(lead.id)}
        />
      ))}
    </RecordTable>
  );
}
