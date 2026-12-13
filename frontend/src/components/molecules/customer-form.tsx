"use client";

import { useState } from "react";

import { Button } from "@/components/atoms/button";
import { Label } from "@/components/atoms/label";
import { Textarea } from "@/components/atoms/textarea";
import { FormField } from "@/components/molecules/form-field";
import type { CustomerInput } from "@/lib/api/customers";
import { validateCustomerName, validateOptionalEmail } from "@/lib/validation";

type CustomerFormProps = {
  /** Heading-free label for the form, e.g. "Add a customer". */
  label: string;
  submitLabel: string;
  initial?: CustomerInput;
  /** Resolves to an error message to show, or undefined on success. */
  onSubmit: (values: CustomerInput) => Promise<string | undefined>;
  onCancel: () => void;
};

/** Molecule: the fields of a customer. Keeps what was typed when the request fails. */
export function CustomerForm({
  label,
  submitLabel,
  initial,
  onSubmit,
  onCancel,
}: CustomerFormProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [company, setCompany] = useState(initial?.company ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [nameError, setNameError] = useState<string>();
  const [emailError, setEmailError] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setFormError(undefined);
    const nameMessage = validateCustomerName(name);
    const emailMessage = validateOptionalEmail(email);
    setNameError(nameMessage);
    setEmailError(emailMessage);
    if (nameMessage || emailMessage) {
      form.querySelector<HTMLInputElement>("[aria-invalid='true']")?.focus();
      return;
    }
    setPending(true);
    try {
      setFormError(await onSubmit({ name, email, phone, company, notes }));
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
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField
          id="customer-name"
          name="name"
          label="Name"
          autoComplete="off"
          value={name}
          error={nameError}
          onBlur={() => {
            if (name || nameError) setNameError(validateCustomerName(name));
          }}
          onChange={(e) => {
            setName(e.target.value);
            if (nameError && !validateCustomerName(e.target.value))
              setNameError(undefined);
          }}
        />
        <FormField
          id="customer-company"
          name="company"
          label="Company (optional)"
          autoComplete="off"
          value={company}
          onChange={(e) => setCompany(e.target.value)}
        />
        <FormField
          id="customer-email"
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
          id="customer-phone"
          name="phone"
          type="tel"
          label="Phone (optional)"
          autoComplete="off"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="customer-notes">Notes (optional)</Label>
        <Textarea
          id="customer-notes"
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
