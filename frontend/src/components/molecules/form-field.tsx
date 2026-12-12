import { Input } from "@/components/atoms/input";
import { Label } from "@/components/atoms/label";

type FormFieldProps = {
  id: string;
  label: string;
  error?: string;
} & React.ComponentProps<typeof Input>;

/** Molecule: a label, an input and an optional error message. */
export function FormField({ id, label, error, ...inputProps }: FormFieldProps) {
  const errorId = `${id}-error`;
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        {...inputProps}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
      />
      {error ? (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
