"use client";

import { useState } from "react";

import { Button } from "@/components/atoms/button";
import { Input } from "@/components/atoms/input";
import { Label } from "@/components/atoms/label";
import { Select } from "@/components/atoms/select";
import { Textarea } from "@/components/atoms/textarea";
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
import { validateActivityNotes, validateActivityTitle } from "@/lib/validation";

export type ActivityCustomerChoice = { id: string; name: string };

type ActivityFormProps = {
  label: string;
  submitLabel: string;
  customers: ActivityCustomerChoice[];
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
  customers,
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
  const [customerId, setCustomerId] = useState(initial?.customerId ?? "");
  // A current assignee who left the workspace is not offered; saving then clears the assignee.
  const [assigneeId, setAssigneeId] = useState(
    assignees.some((a) => a.id === initial?.assigneeId)
      ? initial!.assigneeId!
      : "",
  );
  const [titleError, setTitleError] = useState<string>();
  const [notesError, setNotesError] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [pending, setPending] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const dated = isCompletable(type);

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
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="activity-type">Type</Label>
          <Select
            id="activity-type"
            name="type"
            value={type}
            onChange={(e) => setType(e.target.value as ActivityType)}
          >
            {ACTIVITY_TYPES.map((t) => (
              <option key={t} value={t}>
                {activityTypeLabel(t)}
              </option>
            ))}
          </Select>
          <div className="min-h-5" />
        </div>
        <FormField
          id="activity-title"
          name="title"
          label="Title"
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
              label="Due date (optional)"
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
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="activity-customer">Customer (optional)</Label>
          <Select
            id="activity-customer"
            name="customerId"
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
          >
            <option value="">No customer</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <div className="min-h-5" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="activity-assignee">Assigned to (optional)</Label>
          <Select
            id="activity-assignee"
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
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="activity-notes">Notes (optional)</Label>
          <Textarea
            id="activity-notes"
            name="notes"
            value={notes}
            aria-invalid={notesError ? true : undefined}
            aria-describedby={notesError ? "activity-notes-error" : undefined}
            onChange={(e) => {
              setNotes(e.target.value);
              if (notesError && !validateActivityNotes(e.target.value))
                setNotesError(undefined);
            }}
          />
          <div aria-live="polite" className="min-h-5">
            {notesError ? (
              <p id="activity-notes-error" className="text-sm text-destructive">
                {notesError}
              </p>
            ) : null}
          </div>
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
            {confirmArchive ? "Confirm archive" : "Archive activity"}
          </Button>
        ) : null}
      </div>
    </form>
  );
}
