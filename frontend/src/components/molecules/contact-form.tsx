"use client";

import { useState } from "react";

import { TextAreaField } from "@/components/molecules/text-area-field";
import { CustomerField } from "@/components/molecules/customer-field";
import type { CustomerSearch } from "@/components/molecules/customer-combobox";
import { FormFooter } from "@/components/molecules/form-footer";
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
  /** Finds the customers to choose from. */
  searchCustomers: CustomerSearch;
  /** The customer the contact has now (archived or not), or the one a new contact starts with. */
  initialCustomer?: CustomerChoice | null;
  initial?: ContactInput;
  /** Resolves to an error message to show, or undefined on success. */
  onSubmit: (values: ContactInput) => Promise<string | undefined>;
  onCancel: () => void;
};

/** Molecule: the fields of a contact. Keeps what was typed when the request fails. */
export function ContactForm({
  label,
  submitLabel,
  searchCustomers,
  initialCustomer = null,
  initial,
  onSubmit,
  onCancel,
}: ContactFormProps) {
  const [customer, setCustomer] = useState(initialCustomer);
  const customerId = customer?.id ?? "";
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
      <CustomerField
        id="contact-customer"
        required
        placeholder="Select a customer"
        search={searchCustomers}
        error={customerError}
        value={customer}
        onValue={(next) => {
          setCustomer(next);
          setCustomerError(undefined);
        }}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField
          id="contact-name"
          name="name"
          label="Name"
          required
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
          label="Job title"
          autoComplete="off"
          value={jobTitle}
          onChange={(e) => setJobTitle(e.target.value)}
        />
        <FormField
          id="contact-email"
          name="email"
          type="email"
          label="Email"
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
          label="Phone"
          autoComplete="off"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
      </div>
      <TextAreaField
        id="contact-notes"
        name="notes"
        label="Notes"
        flush
        value={notes}
        onValue={setNotes}
      />
      <FormFooter
        error={formError}
        pending={pending}
        submitLabel={submitLabel}
        onCancel={onCancel}
      />
    </form>
  );
}
