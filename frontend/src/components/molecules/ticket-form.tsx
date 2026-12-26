"use client";

import { useState } from "react";

import { TextAreaField } from "@/components/molecules/text-area-field";
import { SelectField } from "@/components/molecules/select-field";
import { CustomerField } from "@/components/molecules/customer-field";
import type { CustomerSearch } from "@/components/molecules/customer-combobox";
import { FormFooter } from "@/components/molecules/form-footer";
import { useCustomerContacts } from "@/hooks/use-customer-contacts";
import { useFormRequest } from "@/hooks/use-form-request";
import { FormField } from "@/components/molecules/form-field";
import type { OwnerChoice } from "@/components/molecules/lead-form";
import {
  TICKET_PRIORITIES,
  ticketPriorityLabel,
  type TicketInput,
  type TicketPriority,
} from "@/lib/api/tickets";
import type { CustomerChoice } from "@/lib/api/contacts";
import {
  validateTicketCustomer,
  validateTicketDescription,
  validateTicketSubject,
} from "@/lib/validation";

export type TicketContactChoice = { id: string; name: string };

type TicketFormProps = {
  label: string;
  submitLabel: string;
  /** Finds the customers to choose from. */
  searchCustomers: CustomerSearch;
  /** The customer the record has now; it stays chosen even when archived. */
  initialCustomer?: CustomerChoice | null;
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
  searchCustomers,
  initialCustomer = null,
  assignees,
  loadContacts,
  initial,
  onSubmit,
  onArchive,
  onCancel,
}: TicketFormProps) {
  const [subject, setSubject] = useState(initial?.subject ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [customer, setCustomer] = useState(initialCustomer);
  const customerId = customer?.id ?? "";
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
  const { contacts, clearContacts } = useCustomerContacts(
    customerId,
    loadContacts,
  );
  const [subjectError, setSubjectError] = useState<string>();
  const [customerError, setCustomerError] = useState<string>();
  const [descriptionError, setDescriptionError] = useState<string>();
  const { formError, pending, run } = useFormRequest();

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
            required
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
        <TextAreaField
          id="ticket-description"
          name="description"
          label="Description"
          className="sm:col-span-2"
          value={description}
          error={descriptionError}
          onValue={(text) => {
            setDescription(text);
            if (descriptionError && !validateTicketDescription(text))
              setDescriptionError(undefined);
          }}
        />
        <CustomerField
          id="ticket-customer"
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
          id="ticket-contact"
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
        <SelectField
          id="ticket-priority"
          name="priority"
          label="Priority"
          value={priority}
          options={TICKET_PRIORITIES.map((x) => ({
            value: x,
            label: ticketPriorityLabel(x),
          }))}
          onValue={(p) => setPriority(p as TicketPriority)}
        />
        <SelectField
          id="ticket-assignee"
          name="assigneeId"
          label="Assignee"
          empty="Unassigned"
          value={assigneeId}
          options={assignees.map((o) => ({ value: o.id, label: o.email }))}
          onValue={setAssigneeId}
        />
      </div>
      <FormFooter
        error={formError}
        pending={pending}
        submitLabel={submitLabel}
        onCancel={onCancel}
        archiveLabel="Archive ticket"
        onArchive={onArchive ? () => void run(onArchive) : undefined}
      />
    </form>
  );
}
