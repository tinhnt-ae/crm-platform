import { cn } from "cn";

type SegmentedControlProps<T extends string> = {
  /** Accessible name of the group. */
  label: string;
  value: T;
  options: { value: T; label: string; count?: number }[];
  onChange: (value: T) => void;
  /** `underline` is the status filter of a page; `segmented` is a small switch inside a card. */
  variant?: "segmented" | "underline";
  className?: string;
};

/** A compact switch between a few views of the same list, e.g. Active and Archived. */
function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
  variant = "segmented",
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      data-slot="segmented-control"
      className={cn(
        variant === "underline"
          ? "flex gap-5 overflow-x-auto [scrollbar-width:none]"
          : "inline-flex rounded-lg bg-muted p-0.5",
        className,
      )}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 text-sm font-medium outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
            variant === "underline"
              ? "h-11 border-b-2 focus-visible:ring-inset md:h-10"
              : "h-7 rounded-md px-3",
            value !== option.value
              ? "border-transparent text-muted-foreground hover:text-foreground"
              : variant === "underline"
                ? "border-primary text-foreground"
                : "bg-card text-foreground shadow-sm",
          )}
        >
          {option.label}
          {option.count === undefined ? null : (
            <small
              className={cn(
                "tabular-nums",
                variant === "underline"
                  ? "text-sm font-normal text-muted-foreground"
                  : "text-xs opacity-80",
              )}
            >
              {option.count}
            </small>
          )}
        </button>
      ))}
    </div>
  );
}

export { SegmentedControl };
