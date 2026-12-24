import { Dialog, DialogContent } from "@/components/atoms/dialog";
import { ContactForm } from "@/components/molecules/contact-form";
import type { ContactActions } from "@/components/organisms/contacts/use-contact-actions";
import type { Contact, CustomerChoice } from "@/lib/api/contacts";

/** Organism: the dialog that adds or edits a contact. */
export function ContactDialog({
  items,
  customers,
  customerId,
  actions,
}: {
  items: Contact[];
  customers: CustomerChoice[];
  /** The customer the list is filtered by; a new contact starts with it. */
  customerId: string;
  actions: ContactActions;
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
          mode.kind === "edit" ? `Edit ${editing?.name ?? ""}` : "Add a contact"
        }
      >
        {mode.kind === "create" ? (
          <ContactForm
            label="Add a contact"
            submitLabel="Add contact"
            customers={customers}
            defaultCustomerId={customerId}
            onSubmit={save}
            onCancel={() => setOpen(false)}
          />
        ) : null}
        {mode.kind === "edit" && editing ? (
          <ContactForm
            key={editing.id}
            label={`Edit ${editing.name}`}
            submitLabel="Save changes"
            customers={customers}
            initial={editing}
            onSubmit={save}
            onCancel={() => setOpen(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
