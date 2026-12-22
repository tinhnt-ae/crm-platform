"use client";

import { useState } from "react";

import { Button } from "@/components/atoms/button";
import { Label } from "@/components/atoms/label";
import { Select } from "@/components/atoms/select";
import { FormField } from "@/components/molecules/form-field";
import {
  API_KEY_NAME_MAX,
  API_KEY_ROLES,
  type ApiKeyRole,
} from "@/lib/api/api-keys";
import { roleLabel } from "@/lib/api/members";

type ApiKeyCreateFormProps = {
  /** Resolves to an error message to show, or undefined on success. */
  onSubmit: (name: string, role: ApiKeyRole) => Promise<string | undefined>;
};

function validateName(name: string): string | undefined {
  const clean = name.trim();
  if (!clean) return "Give the key a name, such as the app that will use it.";
  if (clean.length > API_KEY_NAME_MAX)
    return `Use at most ${API_KEY_NAME_MAX} characters.`;
  return undefined;
}

/** Molecule: name an integration key and pick the role it acts with. Sales is preselected. */
export function ApiKeyCreateForm({ onSubmit }: ApiKeyCreateFormProps) {
  const [name, setName] = useState("");
  const [role, setRole] = useState<ApiKeyRole>("SALES");
  const [error, setError] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setFormError(undefined);
    const message = validateName(name);
    setError(message);
    if (message) {
      form.querySelector("input")?.focus();
      return;
    }
    setPending(true);
    try {
      setFormError(await onSubmit(name.trim(), role));
    } catch {
      setFormError("Could not reach the server. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-label="Create an API key"
      className="flex flex-col gap-3"
    >
      <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
        <FormField
          id="api-key-name"
          name="name"
          label="Name"
          autoComplete="off"
          placeholder="Paper Piece studio"
          value={name}
          error={error}
          onBlur={() => {
            if (name || error) setError(validateName(name));
          }}
          onChange={(e) => {
            setName(e.target.value);
            if (error && !validateName(e.target.value)) setError(undefined);
          }}
        />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="api-key-role">Role</Label>
          <Select
            id="api-key-role"
            value={role}
            aria-describedby="api-key-role-help"
            onChange={(e) => setRole(e.target.value as ApiKeyRole)}
          >
            {API_KEY_ROLES.map((r) => (
              <option key={r} value={r}>
                {roleLabel(r)}
              </option>
            ))}
          </Select>
        </div>
      </div>
      <p id="api-key-role-help" className="text-sm text-muted-foreground">
        The key can do what a member with this role can, in this workspace only.
        Sales covers customers, orders, activities and tickets.
      </p>
      {formError ? (
        <p
          role="alert"
          className="animate-fade-up rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {formError}
        </p>
      ) : null}
      <Button type="submit" size="lg" loading={pending}>
        Create key
      </Button>
    </form>
  );
}
