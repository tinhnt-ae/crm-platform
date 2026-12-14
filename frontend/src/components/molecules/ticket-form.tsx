"use client";

import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/atoms/button";
import { Label } from "@/components/atoms/label";
import { Select } from "@/components/atoms/select";
import { Textarea } from "@/components/atoms/textarea";
import { FormField } from "@/components/molecules/form-field";
import type { OwnerChoice } from "@/components/molecules/lead-form";
import {
  TICKET_PRIORITIES,
  ticketPriorityLabel,
  type TicketInput,
  type TicketPriority,
} from "@/lib/api/tickets";
import {
  validateTicketCustomer,
  validateTicketDescription,
  validateTicketSubject,
} from "@/lib/validation";

export type TicketCustomerChoice = { id: string; name: string };
export type TicketContactChoice = { id: string; name: string };

type TicketFormProps = {
  label: string;
  submitLabel: string;
  customers: TicketCustomerChoice[];
  assignees: OwnerChoice[];
  /** Contacts of one customer, loaded by the caller. Resolves to null when they could not be read. */
  loadContacts: (customerId: string) => Promise<TicketContactChoice[] | null>;
  initial?: TicketInput;
  /** Resolves to an error message to show, or undefined on success. */
  onSubmit: (input: TicketInput) => Promise<string | undefined>;
  /** Present when editing: archives the ticket. Resolves like `onSubmit`. */
  onArchive?: () => Promise<string | undefined>;
  onCancel: () => void;
};

/** Molecule: the fields of a ticket. Keeps what was typed when the request fails; never fetches itself. */
export function TicketForm({
  label,
  submitLabel,
  customers,
  assignees,
  loadContacts,
  initial,
  onSubmit,
  onArchive,
  onCancel,
}: TicketFormProps) {
  const [subject, setSubject] = useState(initial?.subject ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [customerId, setCustomerId] = useState(initial?.customerId ?? "");
  const [contactId, setContactId] = useState(initial?.contactId ?? "");
  // A current assignee who left the workspace is not offered; saving then clears the assignee.
  const [assigneeId, setAssigneeId] = useState(
    assignees.some((a) => a.id === initial?.assigneeId)
      ? initial!.assigneeId!
      : "",
  );
  const [priority, setPriority] = useState<TicketPriority>(
    initial?.priority ?? "MEDIUM",
  );
  const [contacts, setContacts] = useState<TicketContactChoice[] | null>([]);
  const [subjectError, setSubjectError] = useState<string>();
  const [customerError, setCustomerError] = useState<string>();
  const [descriptionError, setDescriptionError] = useState<string>();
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
    const subjectMessage = validateTicketSubject(subject);
    const customerMessage = validateTicketCustomer(customerId);
    const descriptionMessage = validateTicketDescription(description);
    setSubjectError(subjectMessage);
    setCustomerError(customerMessage);
    setDescriptionError(descriptionMessage);
    if (subjectMessage || customerMessage || descriptionMessage) {
      form.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
      return;
    }
    void run(() =>
      onSubmit({
        subject,
        description: description.trim() || null,
        customerId,
        contactId: contactId || null,
        assigneeId: assigneeId || null,
        priority,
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
            id="ticket-subject"
            name="subject"
            label="Subject"
            autoComplete="off"
            value={subject}
            error={subjectError}
            onBlur={() => {
              if (subject || subjectError)
                setSubjectError(validateTicketSubject(subject));
            }}
            onChange={(e) => {
              setSubject(e.target.value);
              if (subjectError && !validateTicketSubject(e.target.value))
                setSubjectError(undefined);
            }}
          />
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="ticket-description">Description (optional)</Label>
          <Textarea
            id="ticket-description"
            name="description"
            value={description}
            aria-invalid={descriptionError ? true : undefined}
            aria-describedby={
              descriptionError ? "ticket-description-error" : undefined
            }
            onChange={(e) => {
              setDescription(e.target.value);
              if (
                descriptionError &&
                !validateTicketDescription(e.target.value)
              )
                setDescriptionError(undefined);
            }}
          />
          <div aria-live="polite" className="min-h-5">
            {descriptionError ? (
              <p
                id="ticket-description-error"
                className="text-sm text-destructive"
              >
                {descriptionError}
              </p>
            ) : null}
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ticket-customer">Customer</Label>
          <Select
            id="ticket-customer"
            name="customerId"
            value={customerId}
            aria-invalid={customerError ? true : undefined}
            aria-describedby={
              customerError ? "ticket-customer-error" : undefined
            }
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
              <p
                id="ticket-customer-error"
                className="text-sm text-destructive"
              >
                {customerError}
              </p>
            ) : null}
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ticket-contact">Contact (optional)</Label>
          <Select
            id="ticket-contact"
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
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ticket-priority">Priority</Label>
          <Select
            id="ticket-priority"
            name="priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value as TicketPriority)}
          >
            {TICKET_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {ticketPriorityLabel(p)}
              </option>
            ))}
          </Select>
          <div className="min-h-5" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ticket-assignee">Assignee (optional)</Label>
          <Select
            id="ticket-assignee"
            name="assigneeId"
            value={assigneeId}
            onChange={(e) => setAssigneeId(e.target.value)}
          >
            <option value="">Unassigned</option>
            {assignees.map((a) => (
              <option key={a.id} value={a.id}>
                {a.email}
              </option>
            ))}
          </Select>
          <div className="min-h-5" />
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
            {confirmArchive ? "Confirm archive" : "Archive ticket"}
          </Button>
        ) : null}
      </div>
    </form>
  );
}
