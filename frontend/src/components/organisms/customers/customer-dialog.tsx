import { Dialog, DialogContent } from "@/components/atoms/dialog";
import { CustomerForm } from "@/components/molecules/customer-form";
import type { CustomerActions } from "@/components/organisms/customers/use-customer-actions";
import type { Customer } from "@/lib/api/customers";

/** Organism: the dialog that adds or edits a customer. */
export function CustomerDialog({
  items,
  actions,
}: {
  items: Customer[];
  actions: CustomerActions;
}) {
  const { mode, setMode, open, setOpen, save } = actions;
  const editing =
    mode.kind === "edit" ? items.find((c) => c.id === mode.id) : undefined;
  const formOpen = open && (mode.kind === "create" || !!editing);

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
          mode.kind === "edit"
            ? `Edit ${editing?.name ?? ""}`
            : "Add a customer"
        }
      >
        {mode.kind === "create" ? (
          <CustomerForm
            label="Add a customer"
            submitLabel="Add customer"
            onSubmit={save}
            onCancel={() => setOpen(false)}
          />
        ) : null}
        {mode.kind === "edit" && editing ? (
          <CustomerForm
            key={editing.id}
            label={`Edit ${editing.name}`}
            submitLabel="Save changes"
            initial={editing}
            onSubmit={save}
            onCancel={() => setOpen(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
