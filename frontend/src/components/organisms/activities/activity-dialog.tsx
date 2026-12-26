import { Dialog, DialogContent } from "@/components/atoms/dialog";
import { ActivityForm } from "@/components/molecules/activity-form";
import type { OwnerChoice } from "@/components/molecules/lead-form";
import type { ActivityDialogState } from "@/components/organisms/activities/use-activity-dialog";
import { activityTypeLabel, type ActivityType } from "@/lib/api/activities";

/** Organism: the dialog that logs an activity, and the side panel that edits one. */
export function ActivityDialog({
  type,
  assignees,
  dialog,
}: {
  /** The type a new activity starts with. */
  type: ActivityType;
  assignees: OwnerChoice[];
  dialog: ActivityDialogState;
}) {
  const { searchCustomers, mode, setMode, setOpen, formOpen, save, archive } =
    dialog;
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
            ? `Edit ${activityTypeLabel(mode.activity.type).toLowerCase()}`
            : "Log an activity"
        }
        placement={mode.kind === "edit" ? "side" : "center"}
        className={mode.kind === "edit" ? "max-w-xl" : undefined}
      >
        {mode.kind === "create" ? (
          <ActivityForm
            label="Log an activity"
            submitLabel="Log activity"
            searchCustomers={searchCustomers}
            assignees={assignees}
            initialType={type}
            onSubmit={save}
            onCancel={() => setOpen(false)}
          />
        ) : null}
        {mode.kind === "edit" ? (
          <ActivityForm
            key={mode.activity.id}
            label="Edit activity"
            submitLabel="Save activity"
            searchCustomers={searchCustomers}
            initialCustomer={mode.customer}
            assignees={assignees}
            initial={mode.activity}
            onSubmit={save}
            onArchive={archive}
            onCancel={() => setOpen(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
