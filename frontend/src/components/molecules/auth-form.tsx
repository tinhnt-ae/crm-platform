"use client";

import { useState } from "react";

import { Button } from "@/components/atoms/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/atoms/card";
import { FormField } from "@/components/molecules/form-field";

export type AuthField = {
  name: string;
  label: string;
  type: "email" | "password";
  autoComplete: string;
  /** Returns an error message, or undefined when the value is valid. */
  validate?: (value: string) => string | undefined;
};

type AuthFormProps = {
  title: string;
  submitLabel: string;
  fields: AuthField[];
  /** Resolves to an error message to show, or undefined on success. */
  onSubmit: (values: Record<string, string>) => Promise<string | undefined>;
  footer?: React.ReactNode;
};

/** Molecule: a credentials form with client-side validation. Data access is injected via `onSubmit`. */
export function AuthForm({
  title,
  submitLabel,
  fields,
  onSubmit,
  footer,
}: AuthFormProps) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    for (const field of fields) {
      const message = field.validate?.(values[field.name] ?? "");
      if (message) nextErrors[field.name] = message;
    }
    setErrors(nextErrors);
    setFormError(undefined);
    if (Object.keys(nextErrors).length > 0) return;

    setPending(true);
    try {
      setFormError(await onSubmit(values));
    } catch {
      setFormError("Could not reach the server. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex flex-col gap-4"
        >
          {fields.map((field) => (
            <FormField
              key={field.name}
              id={field.name}
              name={field.name}
              label={field.label}
              type={field.type}
              autoComplete={field.autoComplete}
              value={values[field.name] ?? ""}
              error={errors[field.name]}
              onChange={(e) =>
                setValues((v) => ({ ...v, [field.name]: e.target.value }))
              }
            />
          ))}
          {formError ? (
            <p role="alert" className="text-sm text-destructive">
              {formError}
            </p>
          ) : null}
          <Button type="submit" disabled={pending}>
            {pending ? "Please wait…" : submitLabel}
          </Button>
          {footer}
        </form>
      </CardContent>
    </Card>
  );
}
