"use client";

import { useRef, useState } from "react";

import { Button } from "@/components/atoms/button";
import { FormField } from "@/components/molecules/form-field";
import { validateWorkspaceName } from "@/lib/validation";

type WorkspaceNameFormProps = {
  id: string;
  label: string;
  submitLabel: string;
  initialValue?: string;
  /** Resolves to an error message to show, or undefined on success. */
  onSubmit: (name: string) => Promise<string | undefined>;
};

/** Molecule: one workspace-name field with validation. Used to create and to rename. */
export function WorkspaceNameForm({
  id,
  label,
  submitLabel,
  initialValue = "",
  onSubmit,
}: WorkspaceNameFormProps) {
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [pending, setPending] = useState(false);
  const inputRef = useRef<HTMLDivElement>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(undefined);
    const message = validateWorkspaceName(value);
    setError(message);
    if (message) {
      inputRef.current?.querySelector("input")?.focus();
      return;
    }
    setPending(true);
    try {
      setFormError(await onSubmit(value.trim()));
    } catch {
      setFormError("Could not reach the server. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
      <div ref={inputRef}>
        <FormField
          id={id}
          name="name"
          label={label}
          autoComplete="off"
          value={value}
          error={error}
          onBlur={() => {
            if (value || error) setError(validateWorkspaceName(value));
          }}
          onChange={(e) => {
            setValue(e.target.value);
            if (error && !validateWorkspaceName(e.target.value))
              setError(undefined);
          }}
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
      <Button type="submit" size="lg" loading={pending}>
        {submitLabel}
      </Button>
    </form>
  );
}
