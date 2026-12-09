import { discountPercent, formatBdt } from "@/lib/money";

type PriceProps = {
  priceMinor: number;
  compareAtMinor?: number | null;
  size?: "sm" | "md" | "lg";
};

const SIZE_CLASSES = {
  sm: "text-sm",
  md: "text-base",
  lg: "text-xl",
} as const;

export function Price({ priceMinor, compareAtMinor = null, size = "md" }: PriceProps) {
  const percentOff = discountPercent(priceMinor, compareAtMinor);

  return (
    <span className={`flex items-baseline gap-2 ${SIZE_CLASSES[size]}`}>
      <span className="font-medium tabular-nums">{formatBdt(priceMinor)}</span>

      {percentOff !== null && compareAtMinor !== null ? (
        <>
          <span className="text-ink-faint line-through tabular-nums text-[0.85em]">
            {formatBdt(compareAtMinor)}
          </span>
          {/* Discount is stated in text, not colour alone. */}
          <span className="text-[0.7em] font-medium uppercase tracking-wider text-clay-deep">
            {percentOff}% off
          </span>
        </>
      ) : null}
    </span>
  );
}
