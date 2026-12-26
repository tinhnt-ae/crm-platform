"use client";

import { Label } from "@/components/atoms/label";
import {
  CustomerCombobox,
  type CustomerSearch,
} from "@/components/molecules/customer-combobox";
import { FieldMessage } from "@/components/molecules/field-message";
import type { CustomerChoice } from "@/lib/api/contacts";

/** Molecule: the customer of a record in a form, with its label and message. */
export function CustomerField({
  id,
  value,
  search,
  placeholder = "Choose a customer",
  required = false,
  disabled,
  error,
  hint,
  onValue,
}: {
  id: string;
  value: CustomerChoice | null;
  search: CustomerSearch;
  placeholder?: string;
  /** A customer that is not required can be cleared. */
  required?: boolean;
  disabled?: boolean;
  error?: string;
  hint?: string;
  onValue: (customer: CustomerChoice | null) => void;
}) {
  const messageId = `${id}-error`;
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id} required={required}>
        Customer
      </Label>
      <CustomerCombobox
        id={id}
        value={value}
        onValue={onValue}
        search={search}
        placeholder={placeholder}
        clearable={!required}
        required={required}
        disabled={disabled}
        invalid={!!error}
        describedBy={error ? messageId : undefined}
      />
      <FieldMessage id={messageId} error={error} hint={hint} />
    </div>
  );
}
