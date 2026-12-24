"use client";

import { Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/atoms/button";
import { Input } from "@/components/atoms/input";
import { ORDER_ITEMS_MAX } from "@/lib/validation";

/** One editable line. Quantity and price stay text while typing and are parsed on submit. */
export type ItemRow = {
  key: string;
  productName: string;
  quantity: string;
  unitPrice: string;
};

export type ItemRowErrors = {
  productName?: string;
  quantity?: string;
  unitPrice?: string;
};

type OrderItemsEditorProps = {
  rows: ItemRow[];
  errors: ItemRowErrors[];
  onChange: (rows: ItemRow[]) => void;
};

let nextKey = 0;
/** A blank line with a key that is stable for as long as the line exists. */
export const blankRow = (): ItemRow => ({
  key: `row-${nextKey++}`,
  productName: "",
  quantity: "1",
  unitPrice: "",
});

/**
 * Molecule: the line items of an order. Totals are not computed here: the server computes and returns
 * them. Never fetches.
 */
export function OrderItemsEditor({
  rows,
  errors,
  onChange,
}: OrderItemsEditorProps) {
  function patch(index: number, change: Partial<ItemRow>) {
    onChange(rows.map((row, i) => (i === index ? { ...row, ...change } : row)));
  }

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium">Items</legend>
      <ul className="flex flex-col gap-3">
        {rows.map((row, index) => {
          const position = index + 1;
          const rowErrors = errors[index] ?? {};
          const message =
            rowErrors.productName ?? rowErrors.quantity ?? rowErrors.unitPrice;
          return (
            <li key={row.key} className="flex animate-fade-up flex-col gap-1">
              <div className="grid grid-cols-[1fr_1fr_auto] items-center gap-2 sm:grid-cols-[1fr_5rem_7rem_auto]">
                <Input
                  aria-required
                  aria-label={`Product name, item ${position}`}
                  placeholder="Product or service"
                  autoComplete="off"
                  className="max-sm:col-span-full"
                  value={row.productName}
                  aria-invalid={rowErrors.productName ? true : undefined}
                  onChange={(e) =>
                    patch(index, { productName: e.target.value })
                  }
                />
                <Input
                  aria-required
                  aria-label={`Quantity, item ${position}`}
                  inputMode="numeric"
                  autoComplete="off"
                  className="text-right tabular-nums"
                  value={row.quantity}
                  aria-invalid={rowErrors.quantity ? true : undefined}
                  onChange={(e) => patch(index, { quantity: e.target.value })}
                />
                <Input
                  aria-required
                  aria-label={`Unit price, item ${position}`}
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0.00"
                  className="text-right tabular-nums"
                  value={row.unitPrice}
                  aria-invalid={rowErrors.unitPrice ? true : undefined}
                  onChange={(e) => patch(index, { unitPrice: e.target.value })}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove item ${position}`}
                  disabled={rows.length === 1}
                  onClick={() => onChange(rows.filter((_, i) => i !== index))}
                >
                  <Trash2 />
                </Button>
              </div>
              <div aria-live="polite" className="min-h-4">
                {message ? (
                  <p className="animate-fade-in text-sm text-destructive">
                    Item {position}: {message}
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
      <div>
        <Button
          type="button"
          variant="outline"
          disabled={rows.length >= ORDER_ITEMS_MAX}
          onClick={() => onChange([...rows, blankRow()])}
        >
          <Plus aria-hidden="true" />
          Add item
        </Button>
      </div>
    </fieldset>
  );
}
