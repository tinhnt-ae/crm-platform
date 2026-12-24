"use client";

import { cn } from "cn";

import { Label } from "@/components/atoms/label";
import { Textarea } from "@/components/atoms/textarea";
import { FieldMessage } from "@/components/molecules/field-message";

/** Molecule: a label, a text area and its message. */
export function TextAreaField({
  id,
  name,
  label,
  value,
  error,
  flush = false,
  className,
  onValue,
}: {
  id: string;
  name: string;
  label: string;
  value: string;
  error?: string;
  /** Do not keep room for a message below. */
  flush?: boolean;
  className?: string;
  onValue: (value: string) => void;
}) {
  const messageId = `${id}-error`;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      <Textarea
        id={id}
        name={name}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? messageId : undefined}
        onChange={(e) => onValue(e.target.value)}
      />
      {flush ? null : <FieldMessage id={messageId} error={error} />}
    </div>
  );
}
