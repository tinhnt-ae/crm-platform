import { Archive, Pencil } from "lucide-react";
import { useMemo } from "react";

import { PersonCell } from "@/components/molecules/person-cell";
import { Button } from "@/components/atoms/button";
import {
  RecordCell,
  RecordHead,
  RecordRow,
  RecordTable,
} from "@/components/molecules/record-list";
import type { ContactActions } from "@/components/organisms/contacts/use-contact-actions";
import type { Contact, CustomerChoice } from "@/lib/api/contacts";

/** Organism: the rows of the contacts page. */
export function ContactTable({
  items,
  customers,
  actions,
}: {
  items: Contact[];
  customers: CustomerChoice[];
  actions: ContactActions;
}) {
  const { writable, busyId, archivingId, setArchivingId, archive, startEdit } =
    actions;
  const customerNames = useMemo(
    () => new Map(customers.map((c) => [c.id, c])),
    [customers],
  );

  return (
    <RecordTable
      head={
        <>
          <RecordHead>Contact</RecordHead>
          <RecordHead>Customer</RecordHead>
          <RecordHead className="max-lg:hidden">Phone</RecordHead>
          <RecordHead className="max-xl:hidden">Added</RecordHead>
          <RecordHead className="w-24 text-right">
            <span className="sr-only">Actions</span>
          </RecordHead>
        </>
      }
    >
      {items.map((contact) => (
        <ContactRow
          key={contact.id}
          contact={contact}
          customerName={customerNames.get(contact.customerId)?.name}
          writable={writable && contact.status === "ACTIVE"}
          busy={busyId === contact.id}
          confirming={archivingId === contact.id}
          onEdit={() => startEdit(contact.id)}
          onAskArchive={() => setArchivingId(contact.id)}
          onCancelArchive={() => setArchivingId(undefined)}
          onArchive={() => void archive(contact.id)}
        />
      ))}
    </RecordTable>
  );
}

type ContactRowProps = {
  contact: Contact;
  customerName?: string;
  writable: boolean;
  busy: boolean;
  confirming: boolean;
  onEdit: () => void;
  onAskArchive: () => void;
  onCancelArchive: () => void;
  onArchive: () => void;
};

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium" });

function ContactRow({
  contact,
  customerName,
  writable,
  busy,
  confirming,
  onEdit,
  onAskArchive,
  onCancelArchive,
  onArchive,
}: ContactRowProps) {
  const muted = <span className="text-muted-foreground">-</span>;
  return (
    <RecordRow className="max-md:grid-cols-[minmax(0,1fr)_auto] max-md:items-center">
      <RecordCell className="md:max-w-0 md:min-w-40">
        <PersonCell person={contact.name} detail={contact.email}>
          {contact.name}
          {contact.jobTitle ? (
            <span className="ml-2 font-normal text-muted-foreground">
              {contact.jobTitle}
            </span>
          ) : null}
        </PersonCell>
      </RecordCell>
      <RecordCell className="max-md:col-start-1 max-md:row-start-2 max-md:pl-11 max-md:text-muted-foreground md:max-w-0 md:min-w-32">
        <span className="block truncate" title={customerName}>
          {customerName ?? muted}
        </span>
      </RecordCell>
      <RecordCell className="max-lg:hidden">
        {contact.phone || muted}
      </RecordCell>
      <RecordCell className="text-muted-foreground max-xl:hidden">
        {dateFormat.format(new Date(contact.createdAt))}
      </RecordCell>
      <RecordCell className="text-right max-md:col-start-2 max-md:row-start-1 max-md:row-span-2 md:py-1">
        {writable ? (
          confirming ? (
            <span
              role="group"
              aria-label={`Confirm archiving ${contact.name}`}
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
            <span className="-mr-2 inline-flex items-center align-middle">
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Edit ${contact.name}`}
                onClick={onEdit}
              >
                <Pencil />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Archive ${contact.name}`}
                loading={busy}
                onClick={onAskArchive}
              >
                <Archive />
              </Button>
            </span>
          )
        ) : null}
      </RecordCell>
    </RecordRow>
  );
}
