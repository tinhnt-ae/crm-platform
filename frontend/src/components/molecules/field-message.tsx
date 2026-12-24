/** Molecule: the line under a control. It keeps its height, so nothing shifts when a message appears. */
export function FieldMessage({
  id,
  error,
  hint,
}: {
  /** Id of the error, for `aria-describedby`. */
  id: string;
  error?: string;
  hint?: string;
}) {
  return (
    <div aria-live="polite" className="min-h-5">
      {error ? (
        <p id={id} className="animate-fade-in text-sm text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p className="text-sm text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}
