"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import * as React from "react";
import { cn } from "cn";

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const MONTH_NAME = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const DAY_NAME = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

const pad = (n: number) => String(n).padStart(2, "0");
/** `YYYY-MM-DD` of a UTC date. */
export const toIsoDate = (d: Date) =>
  `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const fromIso = (iso: string) => new Date(`${iso}T00:00:00Z`);
const addDays = (iso: string, days: number) => {
  const d = fromIso(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return toIsoDate(d);
};
const addMonths = (iso: string, months: number) => {
  const d = fromIso(iso);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0),
  ).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return toIsoDate(d);
};

type CalendarProps = {
  /** Selected date as `YYYY-MM-DD`, or "" for none. */
  value: string;
  onChange: (date: string) => void;
  /** Today as `YYYY-MM-DD`; defaults to the current UTC date. Mainly for tests. */
  today?: string;
  className?: string;
};

/**
 * A month grid with large (44 px) day buttons. Arrow keys move by a day or a week, Page Up and
 * Page Down by a month, Home and End to the start and end of the week; Enter or Space picks.
 */
function Calendar({ value, onChange, today, className }: CalendarProps) {
  const now = today ?? toIsoDate(new Date());
  const [focused, setFocused] = React.useState(value || now);
  const grid = React.useRef<HTMLDivElement>(null);

  const first = fromIso(focused.slice(0, 8) + "01");
  const offset = (first.getUTCDay() + 6) % 7; // Monday first
  const start = addDays(toIsoDate(first), -offset);
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const month = focused.slice(0, 7);

  function move(target: string) {
    setFocused(target);
    requestAnimationFrame(() =>
      grid.current
        ?.querySelector<HTMLElement>(`[data-date="${target}"]`)
        ?.focus(),
    );
  }

  function onKeyDown(event: React.KeyboardEvent) {
    const weekday = (fromIso(focused).getUTCDay() + 6) % 7;
    const steps: Record<string, string> = {
      ArrowLeft: addDays(focused, -1),
      ArrowRight: addDays(focused, 1),
      ArrowUp: addDays(focused, -7),
      ArrowDown: addDays(focused, 7),
      Home: addDays(focused, -weekday),
      End: addDays(focused, 6 - weekday),
      PageUp: addMonths(focused, -1),
      PageDown: addMonths(focused, 1),
    };
    const target = steps[event.key];
    if (!target) return;
    event.preventDefault();
    move(target);
  }

  const nav = (label: string, months: number, Icon: typeof ChevronLeft) => (
    <button
      type="button"
      aria-label={label}
      onClick={() => setFocused(addMonths(focused, months))}
      className="grid size-11 place-items-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <Icon className="size-5" aria-hidden="true" />
    </button>
  );

  return (
    <div
      data-slot="calendar"
      className={cn("flex w-[19.5rem] flex-col gap-2", className)}
    >
      <div className="flex items-center justify-between">
        {nav("Previous month", -1, ChevronLeft)}
        <p aria-live="polite" className="text-base font-semibold">
          {MONTH_NAME.format(fromIso(`${month}-01`))}
        </p>
        {nav("Next month", 1, ChevronRight)}
      </div>
      <div
        ref={grid}
        role="grid"
        aria-label={MONTH_NAME.format(fromIso(`${month}-01`))}
        onKeyDown={onKeyDown}
        className="grid grid-cols-7"
      >
        {WEEKDAYS.map((d) => (
          <span
            key={d}
            aria-hidden="true"
            className="grid h-9 place-items-center text-xs font-medium text-muted-foreground"
          >
            {d}
          </span>
        ))}
        {days.map((day) => {
          const inMonth = day.startsWith(month);
          const selected = day === value;
          return (
            <button
              key={day}
              type="button"
              role="gridcell"
              data-date={day}
              aria-selected={selected}
              aria-current={day === now ? "date" : undefined}
              aria-label={DAY_NAME.format(fromIso(day))}
              tabIndex={day === focused ? 0 : -1}
              onClick={() => onChange(day)}
              className={cn(
                "grid size-11 place-items-center rounded-full text-base outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
                selected
                  ? "bg-primary font-semibold text-primary-foreground shadow-sm"
                  : "hover:bg-muted",
                !selected && !inMonth && "text-muted-foreground/50",
                !selected && day === now && "font-semibold ring-1 ring-primary",
              )}
            >
              {Number(day.slice(8))}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export { Calendar };
