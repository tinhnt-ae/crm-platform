import { Dialog, DialogContent } from "@/components/atoms/dialog";
import { LeadConvertForm } from "@/components/molecules/lead-convert-form";
import { LeadForm, type OwnerChoice } from "@/components/molecules/lead-form";
import type { LeadActions } from "@/components/organisms/leads/use-lead-actions";
import type { Lead } from "@/lib/api/leads";

/** Organism: the dialog that adds, edits or converts a lead. */
export function LeadDialog({
  items,
  owners,
  actions,
}: {
  items: Lead[];
  owners: OwnerChoice[];
  actions: LeadActions;
}) {
  const { searchCustomers, mode, setMode, open, setOpen, save, convert } =
    actions;
  const editing =
    mode.kind === "edit" ? items.find((l) => l.id === mode.id) : undefined;
  const converting =
    mode.kind === "convert" ? items.find((l) => l.id === mode.id) : undefined;
  const formOpen =
    open && (mode.kind === "create" || !!editing || !!converting);

  return (
    <Dialog
      open={formOpen}
      onOpenChange={setOpen}
      onOpenChangeComplete={(isOpen) => {
        if (!isOpen) setMode({ kind: "idle" });
      }}
    >
      <DialogContent
        title={
          mode.kind === "convert"
            ? `Convert ${converting?.name ?? ""}`
            : mode.kind === "edit"
              ? `Edit ${editing?.name ?? ""}`
              : "Add a lead"
        }
        description={
          mode.kind === "convert"
            ? "The lead becomes a contact and can no longer be edited."
            : undefined
        }
      >
        {mode.kind === "convert" && converting ? (
          <LeadConvertForm
            key={converting.id}
            leadName={converting.name}
            customerName={converting.company || converting.name}
            searchCustomers={searchCustomers}
            onSubmit={convert}
            onCancel={() => setOpen(false)}
          />
        ) : null}
        {mode.kind === "create" ? (
          <LeadForm
            label="Add a lead"
            submitLabel="Add lead"
            owners={owners}
            onSubmit={save}
            onCancel={() => setOpen(false)}
          />
        ) : null}
        {mode.kind === "edit" && editing ? (
          <LeadForm
            key={editing.id}
            label={`Edit ${editing.name}`}
            submitLabel="Save changes"
            owners={owners}
            initial={editing}
            onSubmit={save}
            onCancel={() => setOpen(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
