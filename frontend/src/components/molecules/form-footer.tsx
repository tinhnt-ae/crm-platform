"use client";

import { useState } from "react";

import { Button } from "@/components/atoms/button";

/** Molecule: the end of a record form: what went wrong, then submit, cancel and archive. */
export function FormFooter({
  error,
  pending,
  submitLabel,
  onCancel,
  archiveLabel,
  onArchive,
}: {
  error?: string;
  pending: boolean;
  submitLabel: string;
  onCancel: () => void;
  archiveLabel?: string;
  /** Present when the record can be archived from here; asks once more first. */
  onArchive?: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      {error ? (
        <p
          role="alert"
          className="animate-fade-up rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {error}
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
              if (confirming) onArchive();
              else setConfirming(true);
            }}
          >
            {confirming ? "Confirm archive" : archiveLabel}
          </Button>
        ) : null}
      </div>
    </>
  );
}
