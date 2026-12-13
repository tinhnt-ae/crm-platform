"use client";

import { useState } from "react";

import { Button } from "@/components/atoms/button";
import { Label } from "@/components/atoms/label";
import { Select } from "@/components/atoms/select";
import { Textarea } from "@/components/atoms/textarea";
import { FormField } from "@/components/molecules/form-field";
import type { ContactInput, CustomerChoice } from "@/lib/api/contacts";
import {
  validateContactCustomer,
  validateContactName,
  validateOptionalEmail,
} from "@/lib/validation";

type ContactFormProps = {
  /** Heading-free label for the form, e.g. "Add a contact". */
  label: string;
  submitLabel: string;
  /** Customers the contact may belong to. An archived current customer is kept as its own option. */
  customers: CustomerChoice[];
  initial?: ContactInput;
  /** Customer preselected on create. */
  defaultCustomerId?: string;
  /** Resolves to an error message to show, or undefined on success. */
  onSubmit: (values: ContactInput) => Promise<string | undefined>;
  onCancel: () => void;
};

/** Molecule: the fields of a contact. Keeps what was typed when the request fails. */
export function ContactForm({
  label,
  submitLabel,
  customers,
  initial,
  defaultCustomerId,
  onSubmit,
  onCancel,
}: ContactFormProps) {
  const [customerId, setCustomerId] = useState(
    initial?.customerId ?? defaultCustomerId ?? "",
  );
  const [name, setName] = useState(initial?.name ?? "");
  const [jobTitle, setJobTitle] = useState(initial?.jobTitle ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [customerError, setCustomerError] = useState<string>();
  const [nameError, setNameError] = useState<string>();
  const [emailError, setEmailError] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [pending, setPending] = useState(false);

  // Active customers, plus the contact's current customer even when archived (it stays editable).
  const options = customers.filter(
    (c) => !c.archived || c.id === initial?.customerId,
  );

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setFormError(undefined);
    const customerMessage = validateContactCustomer(customerId);
    const nameMessage = validateContactName(name);
    const emailMessage = validateOptionalEmail(email);
    setCustomerError(customerMessage);
    setNameError(nameMessage);
    setEmailError(emailMessage);
    if (customerMessage || nameMessage || emailMessage) {
      form.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
      return;
    }
    setPending(true);
    try {
      setFormError(
        await onSubmit({ customerId, name, jobTitle, email, phone, notes }),
      );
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
      aria-label={label}
      className="flex flex-col gap-3"
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="contact-customer">Customer</Label>
        <Select
          id="contact-customer"
          name="customerId"
          value={customerId}
          aria-invalid={customerError ? true : undefined}
          aria-describedby={
            customerError ? "contact-customer-error" : undefined
          }
          onChange={(e) => {
            setCustomerId(e.target.value);
            if (customerError) setCustomerError(undefined);
          }}
        >
          <option value="">Select a customer</option>
          {options.map((c) => (
            <option key={c.id} value={c.id}>
              {c.archived ? `${c.name} (archived)` : c.name}
            </option>
          ))}
        </Select>
        {customerError ? (
          <p id="contact-customer-error" className="text-sm text-destructive">
            {customerError}
          </p>
        ) : null}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField
          id="contact-name"
          name="name"
          label="Name"
          autoComplete="off"
          value={name}
          error={nameError}
          onBlur={() => {
            if (name || nameError) setNameError(validateContactName(name));
          }}
          onChange={(e) => {
            setName(e.target.value);
            if (nameError && !validateContactName(e.target.value))
              setNameError(undefined);
          }}
        />
        <FormField
          id="contact-job-title"
          name="jobTitle"
          label="Job title (optional)"
          autoComplete="off"
          value={jobTitle}
          onChange={(e) => setJobTitle(e.target.value)}
        />
        <FormField
          id="contact-email"
          name="email"
          type="email"
          label="Email (optional)"
          autoComplete="off"
          value={email}
          error={emailError}
          onBlur={() => setEmailError(validateOptionalEmail(email))}
          onChange={(e) => {
            setEmail(e.target.value);
            if (emailError && !validateOptionalEmail(e.target.value))
              setEmailError(undefined);
          }}
        />
        <FormField
          id="contact-phone"
          name="phone"
          type="tel"
          label="Phone (optional)"
          autoComplete="off"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="contact-notes">Notes (optional)</Label>
        <Textarea
          id="contact-notes"
          name="notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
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
      </div>
    </form>
  );
}
