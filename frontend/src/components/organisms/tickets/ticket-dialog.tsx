import { useRouter } from "next/navigation";

import { Dialog, DialogContent } from "@/components/atoms/dialog";
import { TicketForm } from "@/components/molecules/ticket-form";
import { TicketDetail } from "@/components/organisms/tickets/ticket-detail";
import type { TicketDialogState } from "@/components/organisms/tickets/use-ticket-dialog";
import type { TicketList } from "@/components/organisms/tickets/use-ticket-list";
import type { Workspace } from "@/lib/api/workspaces";

/** Organism: one ticket in a side panel, to read or edit, and the dialog for a new one. */
export function TicketDialog({
  workspace,
  list,
  dialog,
}: {
  workspace: Workspace;
  list: TicketList;
  dialog: TicketDialogState;
}) {
  const router = useRouter();
  const { load } = list;
  const {
    mode,
    setMode,
    setOpen,
    current,
    setCurrent,
    searchCustomers,
    loadContacts,
    writable,
    dialogOpen,
    save,
    archive,
  } = dialog;
  const assigneeOptions = list.members ?? [];
  const title =
    mode.kind === "create"
      ? "Open a ticket"
      : mode.kind === "edit"
        ? "Edit ticket"
        : (current?.subject ?? "Ticket");

  return (
    <Dialog
      open={dialogOpen}
      onOpenChange={setOpen}
      onOpenChangeComplete={(isOpen) => {
        if (!isOpen) {
          setMode({ kind: "idle" });
          setCurrent(undefined);
        }
      }}
    >
      <DialogContent
        title={title}
        placement={mode.kind === "create" ? "center" : "side"}
        className={mode.kind === "create" ? undefined : "max-w-xl"}
      >
        <div key={mode.kind} className="flex flex-1 animate-fade-in flex-col">
          {mode.kind === "create" ? (
            <TicketForm
              label="Open a ticket"
              submitLabel="Open ticket"
              searchCustomers={searchCustomers}
              assignees={assigneeOptions}
              loadContacts={loadContacts}
              onSubmit={save}
              onCancel={() => setOpen(false)}
            />
          ) : null}
          {mode.kind === "edit" && current ? (
            <TicketForm
              key={current.id}
              label="Edit ticket"
              submitLabel="Save ticket"
              searchCustomers={searchCustomers}
              assignees={assigneeOptions}
              loadContacts={loadContacts}
              initialCustomer={{
                id: current.customerId,
                name: current.customerName ?? "Customer",
                archived: false,
              }}
              initial={{
                subject: current.subject,
                description: current.description,
                customerId: current.customerId,
                contactId: current.contactId,
                assigneeId: current.assigneeId,
                priority: current.priority,
              }}
              onSubmit={save}
              onArchive={archive}
              onCancel={() => setMode({ kind: "view", id: current.id })}
            />
          ) : null}
          {mode.kind === "view" && current ? (
            <TicketDetail
              key={current.id}
              workspaceId={workspace.id}
              ticket={current}
              writable={writable}
              onChanged={(updated) => {
                if (updated) setCurrent(updated);
                void load(true);
              }}
              onEdit={() => setMode({ kind: "edit", id: current.id })}
              onUnauthorized={() => router.replace("/login")}
            />
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
