"use client";

import { useState } from "react";

import { Button } from "@/components/atoms/button";
import { Label } from "@/components/atoms/label";
import { Select } from "@/components/atoms/select";
import { FormField } from "@/components/molecules/form-field";
import { roleLabel, type MemberRole } from "@/lib/api/members";
import { validateEmail } from "@/lib/validation";

type MemberAddFormProps = {
  /** Roles to offer, in order. The first of `VIEWER` or this list is preselected. */
  roles: MemberRole[];
  /** Resolves to an error message to show, or undefined on success (which clears the email). */
  onSubmit: (email: string, role: MemberRole) => Promise<string | undefined>;
};

/** Molecule: add an existing user to a workspace by email and role. */
export function MemberAddForm({ roles, onSubmit }: MemberAddFormProps) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<MemberRole>(
    roles.includes("VIEWER") ? "VIEWER" : roles[0],
  );
  const [error, setError] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setFormError(undefined);
    const message = validateEmail(email);
    setError(message);
    if (message) {
      form.querySelector("input")?.focus();
      return;
    }
    setPending(true);
    try {
      const failure = await onSubmit(email.trim(), role);
      setFormError(failure);
      if (!failure) setEmail("");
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
      aria-label="Add a member"
      className="flex flex-col gap-3"
    >
      <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
        <FormField
          id="member-email"
          name="email"
          type="email"
          label="Email of an existing user"
          autoComplete="off"
          value={email}
          error={error}
          onBlur={() => {
            if (email || error) setError(validateEmail(email));
          }}
          onChange={(e) => {
            setEmail(e.target.value);
            if (error && !validateEmail(e.target.value)) setError(undefined);
          }}
        />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="member-role">Role</Label>
          <Select
            id="member-role"
            value={role}
            onChange={(e) => setRole(e.target.value as MemberRole)}
          >
            {roles.map((r) => (
              <option key={r} value={r}>
                {roleLabel(r)}
              </option>
            ))}
          </Select>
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
      <Button type="submit" size="lg" loading={pending}>
        Add member
      </Button>
    </form>
  );
}
