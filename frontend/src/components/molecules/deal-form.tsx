"use client";

import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/atoms/button";
import { Label } from "@/components/atoms/label";
import { Select } from "@/components/atoms/select";
import { DateField } from "@/components/molecules/date-field";
import { FormField } from "@/components/molecules/form-field";
import type { OwnerChoice } from "@/components/molecules/lead-form";
import {
  DEAL_STAGES,
  stageLabel,
  type DealInput,
  type DealStage,
} from "@/lib/api/deals";
import {
  validateDealAmount,
  validateDealCustomer,
  validateDealTitle,
} from "@/lib/validation";

export type DealCustomerChoice = { id: string; name: string };
export type DealContactChoice = { id: string; name: string };

export type DealFormValues = { input: DealInput; stage: DealStage };

type DealFormProps = {
  label: string;
  submitLabel: string;
  customers: DealCustomerChoice[];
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
  customers,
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
  const [customerId, setCustomerId] = useState(start?.customerId ?? "");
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
  const [contacts, setContacts] = useState<DealContactChoice[] | null>([]);
  const [titleError, setTitleError] = useState<string>();
  const [customerError, setCustomerError] = useState<string>();
  const [amountError, setAmountError] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [pending, setPending] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const wanted = useRef(customerId);

  useEffect(() => {
    wanted.current = customerId;
    if (!customerId) return;
    let cancelled = false;
    void loadContacts(customerId).then((found) => {
      if (!cancelled && wanted.current === customerId) setContacts(found);
    });
    return () => {
      cancelled = true;
    };
  }, [customerId, loadContacts]);

  const contactChoices = customerId ? contacts : [];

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
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="deal-customer">Customer</Label>
          <Select
            id="deal-customer"
            name="customerId"
            value={customerId}
            aria-invalid={customerError ? true : undefined}
            aria-describedby={customerError ? "deal-customer-error" : undefined}
            onChange={(e) => {
              setCustomerId(e.target.value);
              setContacts([]);
              setContactId("");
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
            {customerError ? (
              <p id="deal-customer-error" className="text-sm text-destructive">
                {customerError}
              </p>
            ) : null}
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="deal-contact">Contact (optional)</Label>
          <Select
            id="deal-contact"
            name="contactId"
            value={contactId}
            disabled={!customerId}
            onChange={(e) => setContactId(e.target.value)}
          >
            <option value="">No contact</option>
            {(contactChoices ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <div aria-live="polite" className="min-h-5">
            {contactChoices === null ? (
              <p className="text-sm text-muted-foreground">
                Could not load this customer&apos;s contacts.
              </p>
            ) : null}
          </div>
        </div>
        <FormField
          id="deal-amount"
          name="amount"
          type="text"
          inputMode="decimal"
          label="Amount in USD (optional)"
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
          label="Expected close (optional)"
          value={closeDate}
          onChange={setCloseDate}
        />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="deal-owner">Owner (optional)</Label>
          <Select
            id="deal-owner"
            name="ownerId"
            value={ownerId}
            onChange={(e) => setOwnerId(e.target.value)}
          >
            <option value="">Unassigned</option>
            {owners.map((o) => (
              <option key={o.id} value={o.id}>
                {o.email}
              </option>
            ))}
          </Select>
          <div className="min-h-5" />
        </div>
        {initial ? (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="deal-stage">Stage</Label>
            <Select
              id="deal-stage"
              name="stage"
              value={stage}
              onChange={(e) => setStage(e.target.value as DealStage)}
            >
              {DEAL_STAGES.map((s) => (
                <option key={s} value={s}>
                  {stageLabel(s)}
                </option>
              ))}
            </Select>
            <div className="min-h-5" />
          </div>
        ) : null}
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
            {confirmArchive ? "Confirm archive" : "Archive deal"}
          </Button>
        ) : null}
      </div>
    </form>
  );
}
