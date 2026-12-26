"use client";

import { useState } from "react";

import { SelectField } from "@/components/molecules/select-field";
import { CustomerField } from "@/components/molecules/customer-field";
import type { CustomerSearch } from "@/components/molecules/customer-combobox";
import { FormFooter } from "@/components/molecules/form-footer";
import { useCustomerContacts } from "@/hooks/use-customer-contacts";
import { useFormRequest } from "@/hooks/use-form-request";
import { DateField } from "@/components/molecules/date-field";
import { FormField } from "@/components/molecules/form-field";
import type { OwnerChoice } from "@/components/molecules/lead-form";
import {
  DEAL_STAGES,
  stageLabel,
  type DealInput,
  type DealStage,
} from "@/lib/api/deals";
import type { CustomerChoice } from "@/lib/api/contacts";
import {
  validateDealAmount,
  validateDealCustomer,
  validateDealTitle,
} from "@/lib/validation";

export type DealContactChoice = { id: string; name: string };

export type DealFormValues = { input: DealInput; stage: DealStage };

type DealFormProps = {
  label: string;
  submitLabel: string;
  /** Finds the customers to choose from. */
  searchCustomers: CustomerSearch;
  /** The customer the record has now; it stays chosen even when archived. */
  initialCustomer?: CustomerChoice | null;
  owners: OwnerChoice[];
  /** Contacts of one customer, loaded by the caller. Resolves to null when they could not be read. */
  loadContacts: (customerId: string) => Promise<DealContactChoice[] | null>;
  initial?: { input: DealInput; stage: DealStage };
  /** Stage a new deal starts in (the column "Add deal" was pressed in). */
  initialStage?: DealStage;
  /** Resolves to an error message to show, or undefined on success. */
  onSubmit: (values: DealFormValues) => Promise<string | undefined>;
  /** Present when editing: archives the deal. Resolves like `onSubmit`. */
  onArchive?: () => Promise<string | undefined>;
  onCancel: () => void;
};

/** Molecule: the fields of a deal. Keeps what was typed when the request fails; never fetches itself. */
export function DealForm({
  label,
  submitLabel,
  searchCustomers,
  initialCustomer = null,
  owners,
  loadContacts,
  initial,
  initialStage = "PROSPECTING",
  onSubmit,
  onArchive,
  onCancel,
}: DealFormProps) {
  const start = initial?.input;
  const [title, setTitle] = useState(start?.title ?? "");
  const [customer, setCustomer] = useState(initialCustomer);
  const customerId = customer?.id ?? "";
  const [contactId, setContactId] = useState(start?.contactId ?? "");
  // A current owner who left the workspace is not offered; saving then clears the owner.
  const [ownerId, setOwnerId] = useState(
    owners.some((o) => o.id === start?.ownerId) ? start!.ownerId! : "",
  );
  const [amount, setAmount] = useState(
    start?.amount === undefined || start.amount === null
      ? ""
      : String(start.amount),
  );
  const [closeDate, setCloseDate] = useState(start?.expectedCloseDate ?? "");
  const [stage, setStage] = useState<DealStage>(initial?.stage ?? initialStage);
  const { contacts, clearContacts } = useCustomerContacts(
    customerId,
    loadContacts,
  );
  const [titleError, setTitleError] = useState<string>();
  const [customerError, setCustomerError] = useState<string>();
  const [amountError, setAmountError] = useState<string>();
  const { formError, pending, run } = useFormRequest();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const titleMessage = validateDealTitle(title);
    const customerMessage = validateDealCustomer(customerId);
    const amountMessage = validateDealAmount(amount);
    setTitleError(titleMessage);
    setCustomerError(customerMessage);
    setAmountError(amountMessage);
    if (titleMessage || customerMessage || amountMessage) {
      form.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
      return;
    }
    void run(() =>
      onSubmit({
        stage,
        input: {
          title,
          customerId,
          contactId: contactId || null,
          ownerId: ownerId || null,
          leadId: start?.leadId ?? null,
          amount: amount.trim() ? Number(amount) : null,
          expectedCloseDate: closeDate || null,
        },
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
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <FormField
            id="deal-title"
            name="title"
            label="Title"
            required
            autoComplete="off"
            value={title}
            error={titleError}
            onBlur={() => {
              if (title || titleError) setTitleError(validateDealTitle(title));
            }}
            onChange={(e) => {
              setTitle(e.target.value);
              if (titleError && !validateDealTitle(e.target.value))
                setTitleError(undefined);
            }}
          />
        </div>
        <CustomerField
          id="deal-customer"
          required
          search={searchCustomers}
          error={customerError}
          value={customer}
          onValue={(next) => {
            setCustomer(next);
            clearContacts();
            setContactId("");
            setCustomerError(undefined);
          }}
        />
        <SelectField
          id="deal-contact"
          name="contactId"
          label="Contact"
          empty="No contact"
          disabled={!customerId}
          hint={
            contacts === null
              ? "Could not load this customer's contacts."
              : undefined
          }
          value={contactId}
          options={(contacts ?? []).map((c) => ({
            value: c.id,
            label: c.name,
          }))}
          onValue={setContactId}
        />
        <FormField
          id="deal-amount"
          name="amount"
          type="text"
          inputMode="decimal"
          label="Amount in USD"
          autoComplete="off"
          value={amount}
          error={amountError}
          onBlur={() => setAmountError(validateDealAmount(amount))}
          onChange={(e) => {
            setAmount(e.target.value);
            if (amountError && !validateDealAmount(e.target.value))
              setAmountError(undefined);
          }}
        />
        <DateField
          id="deal-close-date"
          label="Expected close"
          value={closeDate}
          onChange={setCloseDate}
        />
        <SelectField
          id="deal-owner"
          name="ownerId"
          label="Owner"
          empty="Unassigned"
          value={ownerId}
          options={owners.map((o) => ({ value: o.id, label: o.email }))}
          onValue={setOwnerId}
        />
        {initial ? (
          <SelectField
            id="deal-stage"
            name="stage"
            label="Stage"
            value={stage}
            options={DEAL_STAGES.map((x) => ({
              value: x,
              label: stageLabel(x),
            }))}
            onValue={(s) => setStage(s as DealStage)}
          />
        ) : null}
      </div>
      <FormFooter
        error={formError}
        pending={pending}
        submitLabel={submitLabel}
        onCancel={onCancel}
        archiveLabel="Archive deal"
        onArchive={onArchive ? () => void run(onArchive) : undefined}
      />
    </form>
  );
}
