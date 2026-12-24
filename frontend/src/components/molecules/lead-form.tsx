"use client";

import { useState } from "react";

import { TextAreaField } from "@/components/molecules/text-area-field";
import { SelectField } from "@/components/molecules/select-field";
import { FormFooter } from "@/components/molecules/form-footer";
import { FormField } from "@/components/molecules/form-field";
import {
  LEAD_SOURCES,
  LEAD_STATUSES,
  sourceLabel,
  statusLabel,
  type LeadInput,
  type LeadSource,
  type LeadStatus,
} from "@/lib/api/leads";
import { validateLeadName, validateOptionalEmail } from "@/lib/validation";

export type OwnerChoice = { id: string; email: string };

type LeadFormProps = {
  /** Heading-free label for the form, e.g. "Add a lead". */
  label: string;
  submitLabel: string;
  /** Members who can own a lead. */
  owners: OwnerChoice[];
  initial?: LeadInput;
  /** Resolves to an error message to show, or undefined on success. */
  onSubmit: (values: LeadInput) => Promise<string | undefined>;
  onCancel: () => void;
};

/** Molecule: the fields of a lead. Keeps what was typed when the request fails. */
export function LeadForm({
  label,
  submitLabel,
  owners,
  initial,
  onSubmit,
  onCancel,
}: LeadFormProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [company, setCompany] = useState(initial?.company ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [source, setSource] = useState<LeadSource>(
    initial?.source ?? "WEBSITE",
  );
  const [status, setStatus] = useState<LeadStatus>(initial?.status ?? "NEW");
  // A current owner who left the workspace is not offered; saving then clears the owner.
  const [ownerId, setOwnerId] = useState(
    owners.some((o) => o.id === initial?.ownerId) ? initial!.ownerId! : "",
  );
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [nameError, setNameError] = useState<string>();
  const [emailError, setEmailError] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setFormError(undefined);
    const nameMessage = validateLeadName(name);
    const emailMessage = validateOptionalEmail(email);
    setNameError(nameMessage);
    setEmailError(emailMessage);
    if (nameMessage || emailMessage) {
      form.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
      return;
    }
    setPending(true);
    try {
      setFormError(
        await onSubmit({
          name,
          company,
          email,
          phone,
          source,
          status,
          ownerId: ownerId || null,
          notes,
        }),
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
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField
          id="lead-name"
          name="name"
          label="Name"
          required
          autoComplete="off"
          value={name}
          error={nameError}
          onBlur={() => {
            if (name || nameError) setNameError(validateLeadName(name));
          }}
          onChange={(e) => {
            setName(e.target.value);
            if (nameError && !validateLeadName(e.target.value))
              setNameError(undefined);
          }}
        />
        <FormField
          id="lead-company"
          name="company"
          label="Company"
          autoComplete="off"
          value={company}
          onChange={(e) => setCompany(e.target.value)}
        />
        <FormField
          id="lead-email"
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
          id="lead-phone"
          name="phone"
          type="tel"
          label="Phone"
          autoComplete="off"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        <SelectField
          id="lead-source"
          name="source"
          label="Source"
          flush
          value={source}
          options={LEAD_SOURCES.map((x) => ({
            value: x,
            label: sourceLabel(x),
          }))}
          onValue={(s) => setSource(s as LeadSource)}
        />
        <SelectField
          id="lead-status"
          name="status"
          label="Status"
          flush
          value={status}
          options={LEAD_STATUSES.map((x) => ({
            value: x,
            label: statusLabel(x),
          }))}
          onValue={(s) => setStatus(s as LeadStatus)}
        />
        <SelectField
          id="lead-owner"
          name="ownerId"
          label="Owner"
          empty="Unassigned"
          flush
          className="sm:col-span-2"
          value={ownerId}
          options={owners.map((o) => ({ value: o.id, label: o.email }))}
          onValue={setOwnerId}
        />
      </div>
      <TextAreaField
        id="lead-notes"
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
