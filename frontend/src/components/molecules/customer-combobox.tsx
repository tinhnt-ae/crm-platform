"use client";

import { Combobox } from "@base-ui/react/combobox";
import { ChevronDown, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "cn";

import { Avatar } from "@/components/atoms/avatar";
import type { CustomerChoice, CustomerMatches } from "@/lib/api/contacts";

/** Finds customers by text; "" gives the first ones. Resolves to null when they could not be read. */
export type CustomerSearch = (text: string) => Promise<CustomerMatches | null>;

const TYPING_PAUSE = 200;

const ICON_BUTTON =
  "grid h-full w-8 place-items-center text-muted-foreground outline-none hover:text-foreground";

type CustomerComboboxProps = {
  id?: string;
  value: CustomerChoice | null;
  onValue: (customer: CustomerChoice | null) => void;
  /** Runs the search; the caller owns the request. Keep it stable (`useCustomerSearch`). */
  search: CustomerSearch;
  /** Shown while no customer is chosen: what that means, e.g. "All customers". */
  placeholder: string;
  /** Offers a button that goes back to no customer. */
  clearable?: boolean;
  disabled?: boolean;
  required?: boolean;
  invalid?: boolean;
  describedBy?: string;
  "aria-label"?: string;
  className?: string;
};

/** Molecule: pick one customer by typing part of a name, email or phone. Works for any number of them. */
export function CustomerCombobox({
  id,
  value,
  onValue,
  search,
  placeholder,
  clearable = false,
  disabled,
  required,
  invalid,
  describedBy,
  "aria-label": ariaLabel,
  className,
}: CustomerComboboxProps) {
  // undefined while the first answer is on its way, null when it could not be read.
  const [matches, setMatches] = useState<CustomerMatches | null>();
  const latest = useRef(0);
  const listOpen = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  function find(text: string, pause = 0) {
    const request = ++latest.current;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      void search(text).then((found) => {
        if (request === latest.current) setMatches(found);
      });
    }, pause);
  }

  const noChoices =
    matches === undefined
      ? "Loading customers"
      : matches === null
        ? "Could not load the customers. Type to try again."
        : "No customer found";

  return (
    <Combobox.Root<CustomerChoice>
      items={matches?.choices ?? []}
      filter={null}
      autoHighlight
      value={value}
      onValueChange={onValue}
      itemToStringLabel={(customer) => customer.name}
      isItemEqualToValue={(a, b) => a.id === b.id}
      disabled={disabled}
      onOpenChange={(open, { reason }) => {
        listOpen.current = open;
        // Typing opens the list too; `onInput` searches for what was typed.
        if (open && reason !== "input-change") find("");
      }}
    >
      <Combobox.InputGroup
        className={cn(
          "relative h-11 w-full min-w-0 rounded-lg border border-input bg-card text-base transition-[border-color,box-shadow] duration-150 ease-(--motion-out) focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 has-disabled:bg-input/50 has-disabled:opacity-50 has-aria-invalid:border-destructive has-aria-invalid:ring-3 has-aria-invalid:ring-destructive/20 dark:bg-input/30",
          className,
        )}
      >
        <Combobox.Input
          id={id}
          placeholder={placeholder}
          // Not `onInputValueChange`: it waits for an accented letter to be finished (Telex, IME).
          onInput={(event) => find(event.currentTarget.value, TYPING_PAUSE)}
          onKeyDown={(event) => {
            // With the list closed, Escape would erase the choice; leave it to the dialog around it.
            if (event.key === "Escape" && !listOpen.current)
              event.preventBaseUIHandler();
          }}
          aria-label={ariaLabel}
          aria-required={required || undefined}
          aria-invalid={invalid ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            "size-full truncate rounded-[inherit] bg-transparent pl-3 outline-none disabled:cursor-not-allowed",
            // Where no customer is a choice of its own, it reads like one.
            clearable
              ? "placeholder:text-foreground"
              : "placeholder:text-muted-foreground",
            clearable && value ? "pr-16" : "pr-8",
          )}
        />
        <div className="absolute inset-y-0 right-0 flex">
          {clearable && value && !disabled ? (
            <Combobox.Clear aria-label="Clear customer" className={ICON_BUTTON}>
              <X className="size-4" aria-hidden="true" />
            </Combobox.Clear>
          ) : null}
          <Combobox.Trigger aria-label="Show customers" className={ICON_BUTTON}>
            <ChevronDown className="size-4" aria-hidden="true" />
          </Combobox.Trigger>
        </div>
      </Combobox.InputGroup>
      <Combobox.Portal>
        <Combobox.Positioner sideOffset={6} className="z-[60] outline-none">
          <Combobox.Popup className="flex max-h-[min(var(--available-height),20rem)] w-(--anchor-width) max-w-(--available-width) min-w-60 origin-(--transform-origin) flex-col rounded-xl bg-card p-1 text-card-foreground shadow-lg ring-1 ring-foreground/10 outline-none transition-[opacity,scale] duration-150 ease-(--motion-out) data-ending-style:scale-[0.97] data-ending-style:opacity-0 data-starting-style:scale-[0.97] data-starting-style:opacity-0">
            <Combobox.List className="min-h-0 overflow-y-auto overscroll-contain outline-none">
              {(customer: CustomerChoice) => (
                <Combobox.Item
                  key={customer.id}
                  value={customer}
                  className="flex min-h-11 cursor-default items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm outline-none select-none data-highlighted:bg-muted data-selected:font-medium"
                >
                  <Avatar name={customer.name} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{customer.name}</span>
                    {customer.archived || customer.detail ? (
                      <span className="block truncate text-xs font-normal text-muted-foreground">
                        {customer.archived ? "Archived" : customer.detail}
                      </span>
                    ) : null}
                  </span>
                </Combobox.Item>
              )}
            </Combobox.List>
            {/* `Empty` also keeps Escape from closing the dialog around the field. */}
            <Combobox.Empty className="text-sm text-muted-foreground">
              <p className="p-2">{noChoices}</p>
            </Combobox.Empty>
            <Combobox.Status className="text-sm text-muted-foreground">
              {matches?.more ? (
                <p className="p-2">Type to find more customers</p>
              ) : null}
            </Combobox.Status>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}
