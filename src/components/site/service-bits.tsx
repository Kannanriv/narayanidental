import { formatINR } from "@/lib/utils";

/** "from ₹1,500" or null when the clinic hasn't published a price. */
export function priceFromLabel(priceFrom: number) {
  return priceFrom > 0 ? `from ${formatINR(priceFrom)}` : null;
}

/** "45 min" / "1 hr 30 min" */
export function durationLabel(mins: number) {
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h} hr ${m} min` : `${h} hr`;
}

/** Splits a long description into paragraphs on blank lines. */
export function Paragraphs({ text, className }: { text: string; className?: string }) {
  const paras = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  return (
    <>
      {paras.map((p, i) => (
        <p key={i} className={className}>
          {p}
        </p>
      ))}
    </>
  );
}
