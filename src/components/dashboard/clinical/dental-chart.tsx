"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Trash2 } from "lucide-react";
import { Field, FormMessage, Input, Select, Textarea } from "@/components/ui/form";
import { cn } from "@/lib/utils";
import { addToothRecordAction, deleteToothRecordAction } from "@/server/clinical/actions";
import {
  CONDITION_STYLE,
  FDI_LAYOUT,
  TOOTH_CONDITIONS,
  conditionSummary,
  dentitionOf,
  historyByTooth,
  isToothCondition,
  latestConditionByTooth,
  toothKind,
  toothName,
  type Dentition,
  type ToothCondition,
} from "@/server/clinical/dental-chart";
import { ConfirmButton } from "./confirm-button";
import { PendingButton, useFormAction } from "./form-kit";

export type ChartRecord = {
  id: string;
  tooth: number;
  condition: string;
  procedure: string | null;
  notes: string | null;
  createdAt: string;
  dateLabel: string;
};

const WIDTH: Record<ReturnType<typeof toothKind>, number> = { molar: 46, premolar: 38, canine: 35, incisor: 33 };

/** One tooth glyph. Drawn crown-up (lower arch); the upper arch is mirrored vertically. */
function ToothGlyph({ tooth, condition, upper }: { tooth: number; condition: ToothCondition | null; upper: boolean }) {
  const kind = toothKind(tooth);
  const st = condition ? CONDITION_STYLE[condition] : { fill: "#ffffff", stroke: "#b9cbc7" };
  const twoRoots = kind === "molar";
  const missing = condition === "Missing";
  const crown = "M5 22 Q5 5 20 5 Q35 5 35 22 L33 34 Q20 38 7 34 Z"; // arch-topped crown
  const roots = twoRoots ? "M8 34 Q9 58 13 64 Q17 56 20 42 Q23 56 27 64 Q31 58 32 34" : "M12 34 Q14 60 20 66 Q26 60 28 34";
  const pid = `hatch-${tooth}`;
  return (
    <svg viewBox="0 0 40 70" width={WIDTH[kind]} height={62} preserveAspectRatio="none" aria-hidden className="block">
      <defs>
        <pattern id={pid} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="5" stroke={st.stroke} strokeWidth="1.4" />
        </pattern>
      </defs>
      <g transform={upper ? "matrix(1 0 0 -1 0 70)" : undefined}>
        <path d={roots} fill={missing ? "none" : condition === "Implant" ? "#e7efed" : "#fbfcfb"} stroke={st.stroke} strokeWidth="1.4" strokeDasharray={missing ? "3 3" : undefined} />
        {condition === "RCT" && <path d={twoRoots ? "M13 36 L13 60 M27 36 L27 60" : "M20 36 L20 62"} stroke={st.stroke} strokeWidth="2.6" strokeLinecap="round" />}
        {condition === "Implant" && (
          <g stroke={st.stroke} strokeWidth="1.6">
            <path d="M15 38 H25 M14.5 44 H25.5 M15 50 H25 M16 56 H24 M17.5 62 H22.5" />
          </g>
        )}
        <path
          d={crown}
          fill={condition === "Fractured" ? `url(#${pid})` : missing ? "none" : st.fill}
          stroke={st.stroke}
          strokeWidth={condition === "Crown" ? 3 : 1.6}
          strokeDasharray={missing ? "3 3" : undefined}
        />
        {condition === "Caries" && <circle cx="20" cy="17" r="5" fill={st.stroke} opacity="0.85" />}
        {condition === "Filled" && <rect x="13" y="12" width="14" height="11" rx="3" fill={st.stroke} opacity="0.8" />}
        {condition === "Bridge" && <path d="M0 28 H40" stroke={st.stroke} strokeWidth="3" />}
        {condition === "Mobile" && <path d="M1 12 Q-1 20 1 28 M39 12 Q41 20 39 28" stroke={st.stroke} strokeWidth="1.8" fill="none" />}
        {missing && <path d="M9 9 L31 33 M31 9 L9 33" stroke={st.stroke} strokeWidth="2" strokeLinecap="round" />}
      </g>
    </svg>
  );
}

function Swatch({ c }: { c: ToothCondition }) {
  const st = CONDITION_STYLE[c];
  return <span aria-hidden className="inline-block size-3 rounded-[999px_999px_3px_3px] border-[1.5px]" style={{ background: c === "Missing" ? "transparent" : st.fill, borderColor: st.stroke, borderStyle: c === "Missing" ? "dashed" : "solid" }} />;
}

export function DentalChart({
  patientId,
  records,
  visits,
  defaultDentition,
}: {
  patientId: string;
  records: ChartRecord[];
  visits: { id: string; label: string }[];
  defaultDentition: Dentition;
}) {
  const [dentition, setDentition] = useState<Dentition>(defaultDentition);
  const [selected, setSelected] = useState<number | null>(null);
  const [condition, setCondition] = useState<ToothCondition>("Caries");
  const { state, onSubmit, pending, fields } = useFormAction(addToothRecordAction);
  const formRef = useRef<HTMLFormElement>(null);

  const latest = useMemo(() => latestConditionByTooth(records), [records]);
  const history = useMemo(() => historyByTooth(records), [records]);
  const summary = useMemo(() => conditionSummary(latest), [latest]);
  const layout = FDI_LAYOUT[dentition];

  // Clear the text inputs after a successful save (selection and condition stay for quick charting).
  useEffect(() => {
    if (state?.ok && formRef.current) {
      for (const n of ["procedure", "notes"]) {
        const el = formRef.current.elements.namedItem(n) as HTMLInputElement | null;
        if (el) el.value = "";
      }
    }
  }, [state]);

  const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    const all = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-tooth-btn]"));
    const i = all.indexOf(e.currentTarget);
    const perRow = all.length / 2;
    const next =
      e.key === "ArrowRight" ? all[i + 1] : e.key === "ArrowLeft" ? all[i - 1] : e.key === "ArrowDown" ? all[i + perRow] : all[i - perRow];
    next?.focus();
  };

  const toothBtn = (t: number, upper: boolean) => {
    const rec = latest.get(t);
    const cond = rec && isToothCondition(rec.condition) ? rec.condition : null;
    const isSel = selected === t;
    return (
      <button
        key={t}
        type="button"
        data-tooth-btn
        onClick={() => setSelected(t)}
        onKeyDown={onKey}
        aria-pressed={isSel}
        aria-label={`${t}, ${toothName(t)}${cond ? `, ${CONDITION_STYLE[cond].label}` : ""}`}
        title={`${t} ${toothName(t)}${cond ? `: ${CONDITION_STYLE[cond].label}` : ""}`}
        className={cn(
          "group flex flex-col items-center gap-1 rounded-xl px-0.5 py-1.5 transition-[background-color,transform] duration-150 hover:bg-mist-2",
          upper ? "flex-col" : "flex-col-reverse",
          isSel && "bg-mist ring-2 ring-peacock",
        )}
      >
        <span className={cn("text-[0.7rem] font-semibold tabular", isSel ? "text-peacock" : "text-muted group-hover:text-ink")}>{t}</span>
        <ToothGlyph tooth={t} condition={cond} upper={upper} />
      </button>
    );
  };

  const selHistory = selected ? (history.get(selected) ?? []) : [];

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="rounded-[var(--radius-card)] border border-line bg-white shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
          <div role="radiogroup" aria-label="Dentition" className="inline-flex overflow-hidden rounded-full ring-1 ring-line">
            {(["adult", "primary"] as const).map((d) => (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={dentition === d}
                onClick={() => {
                  setDentition(d);
                  if (selected && dentitionOf(selected) !== d) setSelected(null);
                }}
                className={cn("px-3.5 py-1.5 text-sm font-medium", dentition === d ? "bg-ink text-white" : "bg-white text-ink-soft hover:bg-mist-2")}
              >
                {d === "adult" ? "Permanent (11–48)" : "Primary (51–85)"}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted">Viewed facing the patient. Select a tooth to chart it.</p>
        </div>

        <div className="overflow-x-auto px-3 py-5">
          <div className="mx-auto w-max">
            {/* Upper arch */}
            <div className="flex items-end justify-center">
              <div className="flex items-end gap-0.5 pr-2">{layout.upper.right.map((t) => toothBtn(t, true))}</div>
              <div aria-hidden className="w-px self-stretch bg-line" />
              <div className="flex items-end gap-0.5 pl-2">{layout.upper.left.map((t) => toothBtn(t, true))}</div>
            </div>
            <div className="relative my-2 flex items-center justify-between px-1 text-[0.7rem] font-medium text-muted">
              <span>Patient&apos;s right</span>
              <span aria-hidden className="absolute inset-x-16 top-1/2 h-px bg-line" />
              <span className="relative bg-white px-2">Upper / Lower</span>
              <span>Patient&apos;s left</span>
            </div>
            {/* Lower arch */}
            <div className="flex items-start justify-center">
              <div className="flex items-start gap-0.5 pr-2">{layout.lower.right.map((t) => toothBtn(t, false))}</div>
              <div aria-hidden className="w-px self-stretch bg-line" />
              <div className="flex items-start gap-0.5 pl-2">{layout.lower.left.map((t) => toothBtn(t, false))}</div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line px-5 py-3 text-xs text-ink-soft">
          {TOOTH_CONDITIONS.map((c) => (
            <span key={c} className="inline-flex items-center gap-1.5">
              <Swatch c={c} />
              {CONDITION_STYLE[c].label}
            </span>
          ))}
        </div>
        {summary.length > 0 && (
          <p className="border-t border-line px-5 py-3 text-sm text-ink-soft">
            <span className="font-medium text-ink">Current findings: </span>
            {summary.map((s, i) => (
              <span key={s.condition}>
                {i > 0 && ", "}
                {s.count} {CONDITION_STYLE[s.condition].label.toLowerCase()}
              </span>
            ))}
          </p>
        )}
      </div>

      <aside className="rounded-[var(--radius-card)] border border-line bg-white shadow-soft" aria-live="polite">
        {selected === null ? (
          <div className="px-5 py-10 text-center">
            <p className="font-medium text-ink">Select a tooth</p>
            <p className="mt-1 text-sm text-muted">Click a tooth, or tab to the chart and use the arrow keys.</p>
          </div>
        ) : (
          <>
            <div className="border-b border-line px-5 py-4">
              <p className="font-display text-3xl font-semibold text-ink tabular">{selected}</p>
              <p className="text-sm text-muted">{toothName(selected)}</p>
            </div>
            <form ref={formRef} onSubmit={onSubmit} className="space-y-3 px-5 py-4">
              <input type="hidden" name="patientId" value={patientId} />
              <input type="hidden" name="tooth" value={selected} />
              <fieldset>
                <legend className="mb-1.5 text-sm font-medium text-ink">Condition</legend>
                <div className="flex flex-wrap gap-1.5">
                  {TOOTH_CONDITIONS.map((c) => (
                    <label
                      key={c}
                      className={cn(
                        "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-peacock",
                        condition === c ? "bg-ink text-white ring-ink" : "bg-white text-ink-soft ring-line hover:bg-mist-2",
                      )}
                    >
                      <input type="radio" name="condition" value={c} checked={condition === c} onChange={() => setCondition(c)} className="sr-only" />
                      <Swatch c={c} />
                      {CONDITION_STYLE[c].label}
                    </label>
                  ))}
                </div>
              </fieldset>
              <Field label="Procedure" htmlFor="tr-proc" error={fields.procedure}>
                <Input id="tr-proc" name="procedure" placeholder="e.g. Composite restoration (MO)" maxLength={200} />
              </Field>
              <Field label="Notes" htmlFor="tr-notes">
                <Textarea id="tr-notes" name="notes" rows={2} maxLength={1000} />
              </Field>
              {visits.length > 0 && (
                <Field label="Visit" htmlFor="tr-visit">
                  <Select id="tr-visit" name="visitId" defaultValue={visits[0]?.id ?? ""}>
                    <option value="">Not linked</option>
                    {visits.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label}
                      </option>
                    ))}
                  </Select>
                </Field>
              )}
              <FormMessage state={state} />
              <PendingButton pending={pending} size="sm" pendingLabel="Saving">
                Save to tooth {selected}
              </PendingButton>
            </form>
            <div className="border-t border-line px-5 py-4">
              <h3 className="mb-2 font-sans text-sm font-semibold text-ink">History</h3>
              {selHistory.length === 0 ? (
                <p className="text-sm text-muted">Nothing charted for this tooth yet.</p>
              ) : (
                <ol className="space-y-2.5">
                  {selHistory.map((r, i) => {
                    const c = isToothCondition(r.condition) ? r.condition : null;
                    return (
                      <li key={r.id} className="flex items-start gap-2.5 text-sm">
                        {c && <span className="mt-1"><Swatch c={c} /></span>}
                        <div className="min-w-0 flex-1">
                          <p className="text-ink">
                            <span className="font-medium">{c ? CONDITION_STYLE[c].label : r.condition}</span>
                            {i === 0 && <span className="ml-1.5 text-xs text-peacock">current</span>}
                          </p>
                          {r.procedure && <p className="text-ink-soft">{r.procedure}</p>}
                          {r.notes && <p className="text-muted">{r.notes}</p>}
                          <p className="text-xs text-muted tabular">{r.dateLabel}</p>
                        </div>
                        <form action={deleteToothRecordAction}>
                          <input type="hidden" name="patientId" value={patientId} />
                          <input type="hidden" name="recordId" value={r.id} />
                          <ConfirmButton iconOnly label="Remove entry" icon={<Trash2 className="size-4" aria-hidden />} title={`Remove this entry from tooth ${r.tooth}?`} body="It stays in the audit trail but no longer shows on the chart." confirmLabel="Remove entry" />
                        </form>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
