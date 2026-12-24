"use client";

import { cn } from "cn";

import { Label } from "@/components/atoms/label";
import { Select } from "@/components/atoms/select";
import { FieldMessage } from "@/components/molecules/field-message";

type SelectFieldProps = {
  id: string;
  name: string;
  label: string;
  value: string;
  options: { value: string; label: string }[];
  /** Text of the option with an empty value; left out when there is no such choice. */
  empty?: string;
  required?: boolean;
  disabled?: boolean;
  error?: string;
  /** A muted line under the control, shown while there is no error. */
  hint?: string;
  /** Do not keep room for a message below. */
  flush?: boolean;
  className?: string;
  onValue: (value: string) => void;
};

/** Molecule: a label, a native select and its message. */
export function SelectField({
  id,
  name,
  label,
  value,
  options,
  empty,
  required,
  disabled,
  error,
  hint,
  flush = false,
  className,
  onValue,
}: SelectFieldProps) {
  const messageId = `${id}-error`;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={id} required={required}>
        {label}
      </Label>
      <Select
        id={id}
        name={name}
        value={value}
        disabled={disabled}
        aria-required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? messageId : undefined}
        onChange={(e) => onValue(e.target.value)}
      >
        {empty === undefined ? null : <option value="">{empty}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
      {flush ? null : <FieldMessage id={messageId} error={error} hint={hint} />}
    </div>
  );
}
