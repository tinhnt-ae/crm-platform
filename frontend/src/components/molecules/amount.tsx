import { formatMoney, formatMoneyShort } from "@/lib/api/deals";

/** Molecule: money in a tight place. A large amount is shortened; hovering and screen readers give all of it. */
export function Amount({ value }: { value: number | null | undefined }) {
  const full = formatMoney(value);
  const short = formatMoneyShort(value);
  if (short === full) return full;
  return (
    <span title={full}>
      <span aria-hidden="true">{short}</span>
      <span className="sr-only">{full}</span>
    </span>
  );
}
