import { Dialog, DialogContent } from "@/components/atoms/dialog";
import { TextLink } from "@/components/atoms/text-link";
import { DealForm } from "@/components/molecules/deal-form";
import type { OwnerChoice } from "@/components/molecules/lead-form";
import type { DealDialogState } from "@/components/organisms/deals/use-deal-dialog";
import { canWriteOrders } from "@/lib/api/orders";
import type { Workspace } from "@/lib/api/workspaces";

/** Organism: the dialog that adds a deal, and the side panel that edits one. */
export function DealDialog({
  workspace,
  owners,
  dialog,
}: {
  workspace: Workspace;
  owners: OwnerChoice[];
  dialog: DealDialogState;
}) {
  const {
    mode,
    setMode,
    setOpen,
    formOpen,
    customerChoices,
    loadContacts,
    save,
    archive,
  } = dialog;
  return (
    <Dialog
      open={formOpen}
      onOpenChange={setOpen}
      onOpenChangeComplete={(isOpen) => {
        if (!isOpen) setMode({ kind: "idle" });
      }}
    >
      <DialogContent
        title={mode.kind === "edit" ? `Edit ${mode.deal.title}` : "Add a deal"}
        placement={mode.kind === "edit" ? "side" : "center"}
        className={mode.kind === "edit" ? "max-w-xl" : undefined}
      >
        {mode.kind === "create" ? (
          <DealForm
            label="Add a deal"
            submitLabel="Add deal"
            customers={customerChoices}
            owners={owners}
            loadContacts={loadContacts}
            initialStage={mode.stage}
            onSubmit={save}
            onCancel={() => setOpen(false)}
          />
        ) : null}
        {mode.kind === "edit" ? (
          <DealForm
            key={mode.deal.id}
            label="Edit deal"
            submitLabel="Save deal"
            customers={customerChoices}
            owners={owners}
            loadContacts={loadContacts}
            initial={{
              stage: mode.deal.stage,
              input: {
                title: mode.deal.title,
                customerId: mode.deal.customerId,
                contactId: mode.deal.contactId,
                leadId: mode.deal.leadId,
                ownerId: mode.deal.ownerId,
                amount: mode.deal.amount,
                expectedCloseDate: mode.deal.expectedCloseDate,
              },
            }}
            onSubmit={save}
            onArchive={archive}
            onCancel={() => setOpen(false)}
          />
        ) : null}
        {mode.kind === "edit" &&
        mode.deal.stage === "WON" &&
        canWriteOrders(workspace.role) ? (
          <p className="mt-3 border-t pt-3 text-sm">
            This deal was won.{" "}
            <TextLink
              onClick={() => setOpen(false)}
              href={`/workspaces/${workspace.id}/orders?dealId=${mode.deal.id}&customerId=${mode.deal.customerId}`}
            >
              Create an order from it
            </TextLink>
          </p>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
