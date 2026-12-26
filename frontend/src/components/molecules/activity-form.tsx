"use client";

import { useState } from "react";

import { TextAreaField } from "@/components/molecules/text-area-field";
import { SelectField } from "@/components/molecules/select-field";
import { CustomerField } from "@/components/molecules/customer-field";
import type { CustomerSearch } from "@/components/molecules/customer-combobox";
import { FormFooter } from "@/components/molecules/form-footer";
import { useFormRequest } from "@/hooks/use-form-request";
import { Input } from "@/components/atoms/input";
import { Label } from "@/components/atoms/label";
import { DateField } from "@/components/molecules/date-field";
import { FormField } from "@/components/molecules/form-field";
import type { OwnerChoice } from "@/components/molecules/lead-form";
import {
  ACTIVITY_TYPES,
  activityTypeLabel,
  isCompletable,
  joinDueAt,
  splitDueAt,
  type Activity,
  type ActivityInput,
  type ActivityType,
} from "@/lib/api/activities";
import type { CustomerChoice } from "@/lib/api/contacts";
import { validateActivityNotes, validateActivityTitle } from "@/lib/validation";

type ActivityFormProps = {
  label: string;
  submitLabel: string;
  /** Finds the customers to choose from. */
  searchCustomers: CustomerSearch;
  /** The customer the record has now; it stays chosen even when archived. */
  initialCustomer?: CustomerChoice | null;
  assignees: OwnerChoice[];
  initial?: Activity;
  /** Type a new activity starts as (the tab it was logged from). */
  initialType?: ActivityType;
  /** Resolves to an error message to show, or undefined on success. */
  onSubmit: (input: ActivityInput) => Promise<string | undefined>;
  /** Present when editing: archives the activity. Resolves like `onSubmit`. */
  onArchive?: () => Promise<string | undefined>;
  onCancel: () => void;
};

/** Molecule: the fields of an activity. Keeps what was typed when the request fails; never fetches itself. */
export function ActivityForm({
  label,
  submitLabel,
  searchCustomers,
  initialCustomer = null,
  assignees,
  initial,
  initialType = "TASK",
  onSubmit,
  onArchive,
  onCancel,
}: ActivityFormProps) {
  const due = splitDueAt(initial?.dueAt);
  const [type, setType] = useState<ActivityType>(initial?.type ?? initialType);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [date, setDate] = useState(due.date);
  const [time, setTime] = useState(due.time);
  const [customer, setCustomer] = useState(initialCustomer);
  const customerId = customer?.id ?? "";
  // A current assignee who left the workspace is not offered; saving then clears the assignee.
  const [assigneeId, setAssigneeId] = useState(
    assignees.some((a) => a.id === initial?.assigneeId)
      ? initial!.assigneeId!
      : "",
  );
  const [titleError, setTitleError] = useState<string>();
  const [notesError, setNotesError] = useState<string>();
  const { formError, pending, run } = useFormRequest();
  const dated = isCompletable(type);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const titleMessage = validateActivityTitle(title);
    const notesMessage = validateActivityNotes(notes);
    setTitleError(titleMessage);
    setNotesError(notesMessage);
    if (titleMessage || notesMessage) {
      form.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
      return;
    }
    void run(() =>
      onSubmit({
        type,
        title,
        notes: notes.trim() ? notes : null,
        dueAt: dated ? joinDueAt(date, time) : null,
        customerId: customerId || null,
        // Keep the links this form does not edit.
        contactId:
          customerId === (initial?.customerId ?? "")
            ? (initial?.contactId ?? null)
            : null,
        leadId: initial?.leadId ?? null,
        dealId: initial?.dealId ?? null,
        assigneeId: assigneeId || null,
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
        <SelectField
          id="activity-type"
          name="type"
          label="Type"
          value={type}
          options={ACTIVITY_TYPES.map((x) => ({
            value: x,
            label: activityTypeLabel(x),
          }))}
          onValue={(t) => setType(t as ActivityType)}
        />
        <FormField
          id="activity-title"
          name="title"
          label="Title"
          required
          autoComplete="off"
          value={title}
          error={titleError}
          onBlur={() => {
            if (title || titleError)
              setTitleError(validateActivityTitle(title));
          }}
          onChange={(e) => {
            setTitle(e.target.value);
            if (titleError && !validateActivityTitle(e.target.value))
              setTitleError(undefined);
          }}
        />
        {dated ? (
          <>
            <DateField
              id="activity-due-date"
              label="Due date"
              value={date}
              onChange={setDate}
            />
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="activity-due-time">Time</Label>
              <Input
                id="activity-due-time"
                name="time"
                type="time"
                className="h-11"
                value={time}
                disabled={!date}
                onChange={(e) => setTime(e.target.value)}
              />
              <div className="min-h-5" />
            </div>
          </>
        ) : null}
        <CustomerField
          id="activity-customer"
          placeholder="No customer"
          search={searchCustomers}
          value={customer}
          onValue={setCustomer}
        />
        <SelectField
          id="activity-assignee"
          name="assigneeId"
          label="Assignee"
          empty="Unassigned"
          value={assigneeId}
          options={assignees.map((o) => ({ value: o.id, label: o.email }))}
          onValue={setAssigneeId}
        />
        <TextAreaField
          id="activity-notes"
          name="notes"
          label="Notes"
          className="sm:col-span-2"
          value={notes}
          error={notesError}
          onValue={(text) => {
            setNotes(text);
            if (notesError && !validateActivityNotes(text))
              setNotesError(undefined);
          }}
        />
      </div>
      <FormFooter
        error={formError}
        pending={pending}
        submitLabel={submitLabel}
        onCancel={onCancel}
        archiveLabel="Archive activity"
        onArchive={onArchive ? () => void run(onArchive) : undefined}
      />
    </form>
  );
}
