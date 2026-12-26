import { cn } from "cn";
import { Archive, ArrowRightLeft, Pencil, UserSquare2 } from "lucide-react";
import Link from "next/link";

import { Assignee } from "@/components/molecules/assignee";
import { PersonCell } from "@/components/molecules/person-cell";
import { Badge } from "@/components/atoms/badge";
import { Button, buttonVariants } from "@/components/atoms/button";
import { Tooltip } from "@/components/atoms/tooltip";
import { RecordCell, RecordRow } from "@/components/molecules/record-list";
import { LEAD_STATUS_BADGE } from "@/components/organisms/leads/lead-tones";
import {
  canConvertLead,
  sourceLabel,
  statusLabel,
  type Lead,
} from "@/lib/api/leads";

type LeadRowProps = {
  lead: Lead;
  workspaceId: string;
  onConvert: () => void;
  ownerEmail?: string;
  writable: boolean;
  busy: boolean;
  confirming: boolean;
  onEdit: () => void;
  onAskArchive: () => void;
  onCancelArchive: () => void;
  onArchive: () => void;
};

/** One 32 px cell of the actions column, empty when the row has no such action. */
function ActionSlot({ children }: { children?: React.ReactNode }) {
  return (
    <span className="inline-grid size-8 place-items-center">{children}</span>
  );
}

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium" });

/** Organism: one lead in the table, with its actions. */
export function LeadRow({
  lead,
  workspaceId,
  onConvert,
  ownerEmail,
  writable,
  busy,
  confirming,
  onEdit,
  onAskArchive,
  onCancelArchive,
  onArchive,
}: LeadRowProps) {
  const muted = <span className="text-muted-foreground">-</span>;
  return (
    <RecordRow className="max-md:grid-cols-[minmax(0,1fr)_auto]">
      <RecordCell className="max-md:row-span-2 md:max-w-0 md:min-w-40">
        <PersonCell person={lead.name} detail={lead.email}>
          {lead.name}
        </PersonCell>
      </RecordCell>
      <RecordCell className="max-md:hidden md:max-w-0 md:min-w-32">
        <span className="block truncate" title={lead.company || undefined}>
          {lead.company || muted}
        </span>
      </RecordCell>
      <RecordCell className="max-lg:hidden">
        {sourceLabel(lead.source)}
      </RecordCell>
      <RecordCell className="max-md:justify-self-end">
        <Badge {...LEAD_STATUS_BADGE[lead.status]}>
          {statusLabel(lead.status)}
        </Badge>
      </RecordCell>
      <RecordCell className="max-lg:hidden">
        <Assignee email={ownerEmail} />
      </RecordCell>
      <RecordCell className="text-muted-foreground max-xl:hidden">
        {dateFormat.format(new Date(lead.createdAt))}
      </RecordCell>
      <RecordCell
        className={cn(
          "text-right max-md:col-start-2 max-md:-mb-1.5 md:py-1",
          !writable && lead.status !== "CONVERTED" && "max-md:hidden",
        )}
      >
        {writable && confirming ? (
          <span
            role="group"
            aria-label={`Confirm archiving ${lead.name}`}
            className="inline-flex animate-fade-in items-center gap-2"
          >
            <Button variant="destructive" loading={busy} onClick={onArchive}>
              Archive
            </Button>
            <Button variant="outline" onClick={onCancelArchive}>
              Cancel
            </Button>
          </span>
        ) : (
          // Three fixed slots (convert, edit or customers, archive) keep every row's icons in line.
          <span className="-mr-2 inline-flex items-center justify-end align-middle">
            <ActionSlot>
              {writable && canConvertLead(lead) ? (
                <Tooltip label="Convert to customer">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Convert ${lead.name}`}
                    onClick={onConvert}
                  >
                    <ArrowRightLeft />
                  </Button>
                </Tooltip>
              ) : null}
            </ActionSlot>
            <ActionSlot>
              {lead.status === "CONVERTED" ? (
                <Tooltip label="View customers">
                  <Link
                    href={`/workspaces/${workspaceId}/customers`}
                    aria-label={`View customers for ${lead.name}`}
                    className={buttonVariants({
                      variant: "ghost",
                      size: "icon",
                    })}
                  >
                    <UserSquare2 />
                  </Link>
                </Tooltip>
              ) : writable ? (
                <Tooltip label="Edit lead">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Edit ${lead.name}`}
                    onClick={onEdit}
                  >
                    <Pencil />
                  </Button>
                </Tooltip>
              ) : null}
            </ActionSlot>
            <ActionSlot>
              {writable ? (
                <Tooltip label="Archive lead">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Archive ${lead.name}`}
                    loading={busy}
                    onClick={onAskArchive}
                  >
                    <Archive />
                  </Button>
                </Tooltip>
              ) : null}
            </ActionSlot>
          </span>
        )}
      </RecordCell>
    </RecordRow>
  );
}
