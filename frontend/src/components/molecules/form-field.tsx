"use client";

import { AlertCircle, Eye, EyeOff } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/atoms/button";
import { Input } from "@/components/atoms/input";
import { Label } from "@/components/atoms/label";

type FormFieldProps = {
  id: string;
  label: string;
  error?: string;
} & React.ComponentProps<typeof Input>;

/**
 * Molecule: a label, an input and an optional error message. Password inputs get a
 * show/hide toggle. The error area keeps its height so nothing shifts when it appears.
 */
export function FormField({
  id,
  label,
  error,
  type,
  required,
  ...inputProps
}: FormFieldProps) {
  const errorId = `${id}-error`;
  const [revealed, setRevealed] = useState(false);
  const isPassword = type === "password";

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} required={required}>
        {label}
      </Label>
      <div className="relative">
        <Input
          {...inputProps}
          id={id}
          type={isPassword && revealed ? "text" : type}
          className={isPassword ? "pr-11" : undefined}
          aria-required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
        />
        {isPassword ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute inset-y-0 right-0 size-11 rounded-l-none text-muted-foreground"
            aria-label={revealed ? "Hide password" : "Show password"}
            aria-pressed={revealed}
            onClick={() => setRevealed((value) => !value)}
          >
            {revealed ? <EyeOff /> : <Eye />}
          </Button>
        ) : null}
      </div>
      <div aria-live="polite" className="min-h-5">
        {error ? (
          <p
            id={errorId}
            className="flex animate-fade-up items-center gap-1.5 text-sm text-destructive"
          >
            <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
