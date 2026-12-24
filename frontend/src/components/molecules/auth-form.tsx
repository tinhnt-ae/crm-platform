"use client";

import { useRef, useState } from "react";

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
  const formRef = useRef<HTMLFormElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);

  function validateField(field: AuthField, value: string) {
    const message = field.validate?.(value);
    setErrors((current) => {
      const next = { ...current };
      if (message) next[field.name] = message;
      else delete next[field.name];
      return next;
    });
    return message;
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    for (const field of fields) {
      const message = field.validate?.(values[field.name] ?? "");
      if (message) nextErrors[field.name] = message;
    }
    setErrors(nextErrors);
    setFormError(undefined);
    const firstInvalid = fields.find((field) => nextErrors[field.name]);
    if (firstInvalid) {
      // Entered values are kept; move focus to the first problem.
      formRef.current
        ?.querySelector<HTMLInputElement>(`[name="${firstInvalid.name}"]`)
        ?.focus();
      return;
    }

    setPending(true);
    try {
      const message = await onSubmit(values);
      setFormError(message);
      if (message) requestAnimationFrame(() => errorRef.current?.focus());
    } catch {
      setFormError("Could not reach the server. Please try again.");
      requestAnimationFrame(() => errorRef.current?.focus());
    } finally {
      setPending(false);
    }
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>
          <h1>{title}</h1>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form
          ref={formRef}
          onSubmit={handleSubmit}
          noValidate
          className="flex flex-col gap-3"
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
              onBlur={(e) => {
                if (e.target.value || errors[field.name])
                  validateField(field, e.target.value);
              }}
              onChange={(e) => {
                const value = e.target.value;
                setValues((v) => ({ ...v, [field.name]: value }));
                // Clear an error as soon as the value becomes valid.
                if (errors[field.name] && !field.validate?.(value))
                  validateField(field, value);
              }}
            />
          ))}
          {formError ? (
            <p
              ref={errorRef}
              role="alert"
              tabIndex={-1}
              className="animate-fade-up rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive outline-none"
            >
              {formError}
            </p>
          ) : null}
          <Button type="submit" size="lg" loading={pending}>
            {submitLabel}
          </Button>
          {footer}
        </form>
      </CardContent>
    </Card>
  );
}
