"use client";

import { useState } from "react";

import { TextAreaField } from "@/components/molecules/text-area-field";
import { CustomerField } from "@/components/molecules/customer-field";
import type { CustomerSearch } from "@/components/molecules/customer-combobox";
import { FormFooter } from "@/components/molecules/form-footer";
import { useFormRequest } from "@/hooks/use-form-request";
import {
  OrderItemsEditor,
  blankRow,
  type ItemRow,
  type ItemRowErrors,
} from "@/components/molecules/order-items-editor";
import type { CustomerChoice } from "@/lib/api/contacts";
import type { OrderInput } from "@/lib/api/orders";
import {
  validateOrderCustomer,
  validateOrderNotes,
  validateOrderProductName,
  validateOrderQuantity,
  validateOrderUnitPrice,
} from "@/lib/validation";

/** The values the form starts from when editing a draft. */
export type OrderFormInitial = {
  notes?: string | null;
  items: { productName: string; quantity: number; unitPrice: number }[];
};

type OrderFormProps = {
  label: string;
  submitLabel: string;
  /** Finds the customers to choose from. */
  searchCustomers: CustomerSearch;
  /** The customer the record has now; it stays chosen even when archived. */
  initialCustomer?: CustomerChoice | null;
  initial?: OrderFormInitial;
  /** Set when the order comes from a won deal: it is sent with the order and the customer is fixed. */
  dealId?: string;
  /** Fixes the customer without sending a deal: an edited draft that came from a deal keeps the deal's customer. */
  customerLocked?: boolean;
  /** Resolves to an error message to show, or undefined on success. */
  onSubmit: (input: OrderInput) => Promise<string | undefined>;
  /** Present when editing: archives the draft. Resolves like `onSubmit`. */
  onArchive?: () => Promise<string | undefined>;
  onCancel: () => void;
};

const hasError = (e: ItemRowErrors) =>
  !!(e.productName || e.quantity || e.unitPrice);

/** Molecule: the fields of a draft order. Keeps what was typed when the request fails; never fetches itself. */
export function OrderForm({
  label,
  submitLabel,
  searchCustomers,
  initialCustomer = null,
  initial,
  dealId,
  customerLocked = false,
  onSubmit,
  onArchive,
  onCancel,
}: OrderFormProps) {
  const [customer, setCustomer] = useState(initialCustomer);
  const customerId = customer?.id ?? "";
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [rows, setRows] = useState<ItemRow[]>(() =>
    initial && initial.items.length > 0
      ? initial.items.map((item) => ({
          ...blankRow(),
          productName: item.productName,
          quantity: String(item.quantity),
          unitPrice: item.unitPrice.toFixed(2),
        }))
      : [blankRow()],
  );
  const [customerError, setCustomerError] = useState<string>();
  const [notesError, setNotesError] = useState<string>();
  const [rowErrors, setRowErrors] = useState<ItemRowErrors[]>([]);
  const { formError, pending, run } = useFormRequest();

  const fixed = customerLocked || dealId !== undefined;

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const customerMessage = validateOrderCustomer(customerId);
    const notesMessage = validateOrderNotes(notes);
    const itemMessages = rows.map<ItemRowErrors>((row) => ({
      productName: validateOrderProductName(row.productName),
      quantity: validateOrderQuantity(row.quantity),
      unitPrice: validateOrderUnitPrice(row.unitPrice),
    }));
    setCustomerError(customerMessage);
    setNotesError(notesMessage);
    setRowErrors(itemMessages);
    if (customerMessage || notesMessage || itemMessages.some(hasError)) {
      form.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
      return;
    }
    void run(() =>
      onSubmit({
        customerId,
        dealId,
        notes: notes.trim() || null,
        items: rows.map((row) => ({
          productName: row.productName.trim(),
          quantity: Number(row.quantity),
          unitPrice: Number(row.unitPrice),
        })),
      }),
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-label={label}
      className="flex flex-col gap-3"
    >
      <CustomerField
        id="order-customer"
        required
        search={searchCustomers}
        disabled={fixed}
        error={customerError}
        hint={fixed ? "Set by the won deal." : undefined}
        value={customer}
        onValue={(next) => {
          setCustomer(next);
          setCustomerError(undefined);
        }}
      />
      <OrderItemsEditor rows={rows} errors={rowErrors} onChange={setRows} />
      <TextAreaField
        id="order-notes"
        name="notes"
        label="Notes"
        value={notes}
        error={notesError}
        onValue={(text) => {
          setNotes(text);
          if (notesError && !validateOrderNotes(text)) setNotesError(undefined);
        }}
      />
      <FormFooter
        error={formError}
        pending={pending}
        submitLabel={submitLabel}
        onCancel={onCancel}
        archiveLabel="Archive order"
        onArchive={onArchive ? () => void run(onArchive) : undefined}
      />
    </form>
  );
}
