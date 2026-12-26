import { useRouter } from "next/navigation";

import { Dialog, DialogContent } from "@/components/atoms/dialog";
import { OrderForm } from "@/components/molecules/order-form";
import { OrderDetail } from "@/components/organisms/orders/order-detail";
import type { OrderDialogState } from "@/components/organisms/orders/use-order-dialog";
import type { OrderList } from "@/components/organisms/orders/use-order-list";
import { orderNumber } from "@/lib/api/orders";
import type { Workspace } from "@/lib/api/workspaces";

/** Organism: one order in a side panel, to read or edit, and the dialog for a new one. */
export function OrderDialog({
  workspace,
  list,
  dialog,
}: {
  workspace: Workspace;
  list: OrderList;
  dialog: OrderDialogState;
}) {
  const router = useRouter();
  const { load, loadSummary } = list;
  const {
    mode,
    setMode,
    setOpen,
    current,
    setCurrent,
    searchCustomers,
    writable,
    dialogOpen,
    save,
    archive,
  } = dialog;
  const dialogTitle =
    mode.kind === "create"
      ? "New order"
      : mode.kind === "edit"
        ? "Edit order"
        : current
          ? `Order ${orderNumber(current)}`
          : "Order";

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
        title={dialogTitle}
        placement={mode.kind === "create" ? "center" : "side"}
        className={
          mode.kind === "create"
            ? "max-w-3xl"
            : mode.kind === "edit"
              ? "max-w-xl"
              : undefined
        }
      >
        <div key={mode.kind} className="flex flex-1 animate-fade-in flex-col">
          {mode.kind === "create" ? (
            <OrderForm
              label="New order"
              submitLabel="Create order"
              searchCustomers={searchCustomers}
              dealId={mode.dealId}
              initialCustomer={mode.customer}
              onSubmit={save}
              onCancel={() => setOpen(false)}
            />
          ) : null}
          {mode.kind === "edit" && current ? (
            <OrderForm
              key={current.id}
              label="Edit order"
              customerLocked={current.dealId != null}
              submitLabel="Save order"
              searchCustomers={searchCustomers}
              initialCustomer={{
                id: current.customerId,
                name: current.customerName ?? "Customer",
                archived: false,
              }}
              initial={{
                notes: current.notes,
                items: current.items,
              }}
              onSubmit={save}
              onArchive={archive}
              onCancel={() => setMode({ kind: "view", id: current.id })}
            />
          ) : null}
          {mode.kind === "view" && current ? (
            <OrderDetail
              key={current.id}
              workspaceId={workspace.id}
              order={current}
              writable={writable}
              onChanged={(updated) => {
                setCurrent(updated);
                void loadSummary();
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
