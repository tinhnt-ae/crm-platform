"use client";

import { Popover } from "@base-ui/react/popover";
import { CalendarDays, X } from "lucide-react";
import { useState } from "react";

import { Calendar } from "@/components/atoms/calendar";
import { Label } from "@/components/atoms/label";
import { cn } from "cn";

const LONG_DATE = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

type DateFieldProps = {
  id: string;
  label: string;
  /** `YYYY-MM-DD`, or "" for none. */
  value: string;
  onChange: (date: string) => void;
};

/** Molecule: a labelled date. A large button shows the date and opens the calendar; a clear button resets it. */
export function DateField({ id, label, value, onChange }: DateFieldProps) {
  const [open, setOpen] = useState(false);
  const shown = value
    ? LONG_DATE.format(new Date(`${value}T00:00:00Z`))
    : "No date";
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Popover.Root open={open} onOpenChange={setOpen}>
          <Popover.Trigger
            id={id}
            aria-label={`${label}: ${shown}`}
            className={cn(
              "flex h-11 w-full items-center gap-2 rounded-lg border border-input bg-card px-3 text-left text-base outline-none transition-[border-color,box-shadow] duration-150 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30",
              !value && "text-muted-foreground",
            )}
          >
            <CalendarDays className="size-5 shrink-0" aria-hidden="true" />
            <span className="truncate">{shown}</span>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner sideOffset={6} className="z-[60]">
              <Popover.Popup className="rounded-2xl bg-card p-3 text-card-foreground shadow-lg ring-1 ring-foreground/10 outline-none origin-(--transform-origin) transition-[opacity,scale] duration-150 ease-(--motion-out) data-ending-style:scale-[0.97] data-ending-style:opacity-0 data-starting-style:scale-[0.97] data-starting-style:opacity-0">
                <Calendar
                  value={value}
                  onChange={(date) => {
                    onChange(date);
                    setOpen(false);
                  }}
                />
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
        {value ? (
          <button
            type="button"
            aria-label={`Clear ${label.toLowerCase()}`}
            onClick={() => onChange("")}
            className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>
      <div className="min-h-5" />
    </div>
  );
}
