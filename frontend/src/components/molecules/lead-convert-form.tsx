"use client";

import { useState } from "react";

import { Button } from "@/components/atoms/button";
import { Label } from "@/components/atoms/label";
import { Select } from "@/components/atoms/select";
import type { CustomerChoice } from "@/lib/api/contacts";

type LeadConvertFormProps = {
  leadName: string;
  /** Name the new customer gets (the lead's company, else its name). */
  customerName: string;
  /** Active customers the lead may join; null when they could not be loaded (only "new customer" is offered). */
  customers: CustomerChoice[] | null;
  /** Receives the chosen customer id, or undefined for a new customer. Resolves to an error message, or undefined on success. */
  onSubmit: (customerId: string | undefined) => Promise<string | undefined>;
  onCancel: () => void;
};

/** Molecule: choose where a converted lead goes, a new customer or an existing one. */
export function LeadConvertForm({
  leadName,
  customerName,
  customers,
  onSubmit,
  onCancel,
}: LeadConvertFormProps) {
  const [customerId, setCustomerId] = useState("");
  const [formError, setFormError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(undefined);
    setPending(true);
    try {
      setFormError(await onSubmit(customerId || undefined));
    } catch {
      setFormError("Could not reach the server. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-label={`Convert ${leadName}`}
      className="flex flex-col gap-3"
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="convert-customer">Customer</Label>
        <Select
          id="convert-customer"
          name="customerId"
          value={customerId}
          onChange={(e) => setCustomerId(e.target.value)}
        >
          <option value="">{`New customer: ${customerName}`}</option>
          {(customers ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {`Add to ${c.name}`}
            </option>
          ))}
        </Select>
        <p className="text-sm text-muted-foreground">
          {customerId
            ? `${leadName} becomes a contact of this customer.`
            : `A customer named ${customerName} is created, with ${leadName} as its contact.`}
        </p>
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
          Convert lead
        </Button>
        <Button type="button" variant="outline" size="lg" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
