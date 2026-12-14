"use client";

import { useState } from "react";

import { Button } from "@/components/atoms/button";
import { Label } from "@/components/atoms/label";
import { Select } from "@/components/atoms/select";
import { Textarea } from "@/components/atoms/textarea";
import {
  OrderItemsEditor,
  blankRow,
  type ItemRow,
  type ItemRowErrors,
} from "@/components/molecules/order-items-editor";
import type { OrderInput } from "@/lib/api/orders";
import {
  validateOrderCustomer,
  validateOrderNotes,
  validateOrderProductName,
  validateOrderQuantity,
  validateOrderUnitPrice,
} from "@/lib/validation";

export type OrderCustomerChoice = { id: string; name: string };

/** The values the form starts from when editing a draft. */
export type OrderFormInitial = {
  customerId: string;
  notes?: string | null;
  items: { productName: string; quantity: number; unitPrice: number }[];
};

type OrderFormProps = {
  label: string;
  submitLabel: string;
  customers: OrderCustomerChoice[];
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
  customers,
  initial,
  dealId,
  customerLocked = false,
  onSubmit,
  onArchive,
  onCancel,
}: OrderFormProps) {
  const [customerId, setCustomerId] = useState(initial?.customerId ?? "");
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
  const [formError, setFormError] = useState<string>();
  const [pending, setPending] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);

  async function run(action: () => Promise<string | undefined>) {
    setFormError(undefined);
    setPending(true);
    try {
      setFormError(await action());
    } catch {
      setFormError("Could not reach the server. Please try again.");
    } finally {
      setPending(false);
    }
  }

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
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="order-customer">Customer</Label>
        <Select
          id="order-customer"
          name="customerId"
          value={customerId}
          disabled={customerLocked || dealId !== undefined}
          aria-invalid={customerError ? true : undefined}
          aria-describedby={customerError ? "order-customer-error" : undefined}
          onChange={(e) => {
            setCustomerId(e.target.value);
            setCustomerError(undefined);
          }}
        >
          <option value="">Choose a customer</option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
        <div aria-live="polite" className="min-h-5">
          {customerLocked || dealId !== undefined ? (
            <p className="text-sm text-muted-foreground">
              This order comes from a won deal, so it keeps the deal&apos;s
              customer.
            </p>
          ) : null}
          {customerError ? (
            <p id="order-customer-error" className="text-sm text-destructive">
              {customerError}
            </p>
          ) : null}
        </div>
      </div>
      <OrderItemsEditor rows={rows} errors={rowErrors} onChange={setRows} />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="order-notes">Notes (optional)</Label>
        <Textarea
          id="order-notes"
          name="notes"
          value={notes}
          aria-invalid={notesError ? true : undefined}
          aria-describedby={notesError ? "order-notes-error" : undefined}
          onChange={(e) => {
            setNotes(e.target.value);
            if (notesError && !validateOrderNotes(e.target.value))
              setNotesError(undefined);
          }}
        />
        <div aria-live="polite" className="min-h-5">
          {notesError ? (
            <p id="order-notes-error" className="text-sm text-destructive">
              {notesError}
            </p>
          ) : null}
        </div>
      </div>
      {formError ? (
        <p
          role="alert"
          className="animate-fade-up rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {formError}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" size="lg" loading={pending}>
          {submitLabel}
        </Button>
        <Button type="button" variant="outline" size="lg" onClick={onCancel}>
          Cancel
        </Button>
        {onArchive ? (
          <Button
            type="button"
            variant="destructive"
            size="lg"
            className="ml-auto"
            disabled={pending}
            onClick={() => {
              if (!confirmArchive) setConfirmArchive(true);
              else void run(onArchive);
            }}
          >
            {confirmArchive ? "Confirm archive" : "Archive order"}
          </Button>
        ) : null}
      </div>
    </form>
  );
}
