import { Archive, Pencil } from "lucide-react";

import { PersonCell } from "@/components/molecules/person-cell";
import { Button } from "@/components/atoms/button";
import {
  RecordCell,
  RecordHead,
  RecordRow,
  RecordTable,
} from "@/components/molecules/record-list";
import type { CustomerActions } from "@/components/organisms/customers/use-customer-actions";
import type { Customer } from "@/lib/api/customers";

/** Organism: the rows of the customers page. */
export function CustomerTable({
  items,

  actions,
}: {
  items: Customer[];

  actions: CustomerActions;
}) {
  const { writable, busyId, archivingId, setArchivingId, archive, startEdit } =
    actions;
  return (
    <RecordTable
      head={
        <>
          <RecordHead>Customer</RecordHead>
          <RecordHead>Company</RecordHead>
          <RecordHead className="max-lg:hidden">Phone</RecordHead>
          <RecordHead className="max-xl:hidden">Added</RecordHead>
          <RecordHead className="w-24 text-right">
            <span className="sr-only">Actions</span>
          </RecordHead>
        </>
      }
    >
      {items.map((customer) => (
        <CustomerRow
          key={customer.id}
          customer={customer}
          writable={writable && customer.status === "ACTIVE"}
          busy={busyId === customer.id}
          confirming={archivingId === customer.id}
          onEdit={() => startEdit(customer.id)}
          onAskArchive={() => setArchivingId(customer.id)}
          onCancelArchive={() => setArchivingId(undefined)}
          onArchive={() => void archive(customer.id)}
        />
      ))}
    </RecordTable>
  );
}

type CustomerRowProps = {
  customer: Customer;
  writable: boolean;
  busy: boolean;
  confirming: boolean;
  onEdit: () => void;
  onAskArchive: () => void;
  onCancelArchive: () => void;
  onArchive: () => void;
};

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium" });

function CustomerRow({
  customer,
  writable,
  busy,
  confirming,
  onEdit,
  onAskArchive,
  onCancelArchive,
  onArchive,
}: CustomerRowProps) {
  const muted = <span className="text-muted-foreground">-</span>;
  return (
    <RecordRow className="max-md:grid-cols-[minmax(0,1fr)_auto] max-md:items-center">
      <RecordCell className="md:max-w-0 md:min-w-40">
        <PersonCell person={customer.name} detail={customer.email}>
          {customer.name}
        </PersonCell>
      </RecordCell>
      <RecordCell className="max-md:hidden md:max-w-0 md:min-w-32">
        <span className="block truncate" title={customer.company || undefined}>
          {customer.company || muted}
        </span>
      </RecordCell>
      <RecordCell className="max-lg:hidden">
        {customer.phone || muted}
      </RecordCell>
      <RecordCell className="text-muted-foreground max-xl:hidden">
        {dateFormat.format(new Date(customer.createdAt))}
      </RecordCell>
      <RecordCell className="text-right max-md:col-start-2 max-md:row-start-1 md:py-1">
        {writable ? (
          confirming ? (
            <span
              role="group"
              aria-label={`Confirm archiving ${customer.name}`}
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
                aria-label={`Edit ${customer.name}`}
                onClick={onEdit}
              >
                <Pencil />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Archive ${customer.name}`}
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
