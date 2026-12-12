import { cn } from "@/lib/utils";

type Rec = { tooth: number; condition: string; procedure: string | null; createdAt: Date };

const TONES: Record<string, { fill: string; label: string }> = {
  Caries: { fill: "bg-danger text-white", label: "Decay" },
  Filled: { fill: "bg-sky-600 text-white", label: "Filling" },
  RCT: { fill: "bg-peacock text-white", label: "Root canal" },
  Crown: { fill: "bg-marigold text-ink", label: "Crown" },
  Implant: { fill: "bg-lagoon text-white", label: "Implant" },
  Fractured: { fill: "bg-warning text-white", label: "Fractured" },
  Mobile: { fill: "bg-warning/70 text-white", label: "Loose" },
  Missing: { fill: "border border-dashed border-muted bg-transparent", label: "Missing" },
};

const UPPER = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
const LOWER = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];
const UPPER_PRIMARY = [55, 54, 53, 52, 51, 61, 62, 63, 64, 65];
const LOWER_PRIMARY = [85, 84, 83, 82, 81, 71, 72, 73, 74, 75];

/** Latest charted condition per tooth (Healthy entries clear highlights). */
export function latestByTooth(records: Rec[]) {
  const map = new Map<number, Rec>();
  for (const r of [...records].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())) if (!map.has(r.tooth)) map.set(r.tooth, r);
  for (const [k, v] of map) if (v.condition === "Healthy") map.delete(k);
  return map;
}

function Row({ teeth, map, jaw }: { teeth: number[]; map: Map<number, Rec>; jaw: "upper" | "lower" }) {
  return (
    <div className="grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${teeth.length}, minmax(0, 1fr))` }}>
      {teeth.map((t, i) => {
        const r = map.get(t);
        const tone = r ? (TONES[r.condition] ?? { fill: "bg-ink-soft text-white", label: r.condition }) : null;
        const midline = i === teeth.length / 2;
        return (
          <div key={t} className={cn("flex flex-col items-center gap-1", midline && "ml-1.5", jaw === "lower" && "flex-col-reverse")}>
            <div
              title={r ? `Tooth ${t}: ${tone?.label}` : `Tooth ${t}`}
              className={cn(
                "aspect-[3/4] w-full max-w-7",
                jaw === "upper" ? "rounded-t-full rounded-b-md" : "rounded-b-full rounded-t-md",
                tone ? tone.fill : "bg-white ring-1 ring-line",
              )}
            />
            <span className={cn("tabular text-[0.6rem] leading-none sm:text-[0.68rem]", r ? "font-semibold text-ink" : "text-muted")}>{t}</span>
          </div>
        );
      })}
    </div>
  );
}

/** Small FDI dental chart summary. The visual map is decorative; the list below is the accessible version. */
export function ToothMap({ records }: { records: Rec[] }) {
  const map = latestByTooth(records);
  const hasPrimary = [...map.keys()].some((t) => t >= 51);
  const present = [...new Set([...map.values()].map((r) => r.condition))];
  const charted = [...map.values()].sort((a, b) => a.tooth - b.tooth);

  return (
    <div>
      <div aria-hidden className="mx-auto max-w-xl rounded-2xl bg-mist-2 px-3 py-5 sm:px-6">
        <p className="mb-2 text-center text-xs text-muted">Upper</p>
        <Row teeth={UPPER} map={map} jaw="upper" />
        {hasPrimary && (
          <div className="mx-auto mt-3 w-[70%]">
            <Row teeth={UPPER_PRIMARY} map={map} jaw="upper" />
          </div>
        )}
        <div className="my-4 border-t border-dashed border-line" />
        {hasPrimary && (
          <div className="mx-auto mb-3 w-[70%]">
            <Row teeth={LOWER_PRIMARY} map={map} jaw="lower" />
          </div>
        )}
        <Row teeth={LOWER} map={map} jaw="lower" />
        <p className="mt-2 text-center text-xs text-muted">Lower</p>
      </div>

      {present.length > 0 && (
        <ul aria-hidden className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-2 text-xs text-ink-soft">
          {present.map((c) => (
            <li key={c} className="flex items-center gap-1.5">
              <span className={cn("size-3 rounded-full", TONES[c]?.fill ?? "bg-ink-soft")} />
              {TONES[c]?.label ?? c}
            </li>
          ))}
        </ul>
      )}

      {charted.length > 0 ? (
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer font-medium text-peacock">List of charted teeth ({charted.length})</summary>
          <dl className="mt-2 divide-y divide-line">
            {charted.map((r) => (
              <div key={r.tooth} className="flex justify-between gap-4 py-2">
                <dt className="tabular text-muted">Tooth {r.tooth}</dt>
                <dd className="text-right text-ink">
                  {TONES[r.condition]?.label ?? r.condition}
                  {r.procedure ? `, ${r.procedure}` : ""}
                </dd>
              </div>
            ))}
          </dl>
        </details>
      ) : (
        <p className="mt-4 text-center text-sm text-muted">No teeth charted yet. Your dentist records each tooth&apos;s condition during your visit.</p>
      )}
    </div>
  );
}
