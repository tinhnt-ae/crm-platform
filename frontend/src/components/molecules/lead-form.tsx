"use client";

import { useState } from "react";

import { Button } from "@/components/atoms/button";
import { Label } from "@/components/atoms/label";
import { Select } from "@/components/atoms/select";
import { Textarea } from "@/components/atoms/textarea";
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
          label="Company (optional)"
          autoComplete="off"
          value={company}
          onChange={(e) => setCompany(e.target.value)}
        />
        <FormField
          id="lead-email"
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
          id="lead-phone"
          name="phone"
          type="tel"
          label="Phone (optional)"
          autoComplete="off"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="lead-source">Source</Label>
          <Select
            id="lead-source"
            name="source"
            value={source}
            onChange={(e) => setSource(e.target.value as LeadSource)}
          >
            {LEAD_SOURCES.map((s) => (
              <option key={s} value={s}>
                {sourceLabel(s)}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="lead-status">Status</Label>
          <Select
            id="lead-status"
            name="status"
            value={status}
            onChange={(e) => setStatus(e.target.value as LeadStatus)}
          >
            {LEAD_STATUSES.map((s) => (
              <option key={s} value={s}>
                {statusLabel(s)}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="lead-owner">Owner (optional)</Label>
          <Select
            id="lead-owner"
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
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="lead-notes">Notes (optional)</Label>
        <Textarea
          id="lead-notes"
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
