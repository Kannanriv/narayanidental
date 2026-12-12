"use client";

import Link from "next/link";
import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Field, FormMessage, Input, Select, Textarea } from "@/components/ui/form";
import { createPrescriptionAction } from "@/server/clinical/actions";
import { RX_TEMPLATES, type RxRow } from "@/server/clinical/rx-templates";
import { PendingButton, useFormAction } from "./form-kit";

type Row = RxRow & { key: number };
let seq = 0;
const row = (r?: Partial<RxRow>): Row => ({ key: ++seq, medicine: "", dosage: "", duration: "", instructions: "", ...r });

export function PrescriptionForm({
  patientId,
  visits,
  doctors,
  cancelHref,
  allergyNote,
}: {
  patientId: string;
  visits: { id: string; label: string }[];
  doctors: { id: string; label: string }[] | null;
  cancelHref: string;
  allergyNote: string | null;
}) {
  const { state, onSubmit, pending } = useFormAction(createPrescriptionAction);
  const [rows, setRows] = useState<Row[]>(() => [row()]);
  const [advice, setAdvice] = useState("");
  const update = (key: number, patch: Partial<RxRow>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const applyTemplate = (key: string) => {
    const t = RX_TEMPLATES.find((x) => x.key === key);
    if (!t) return;
    setRows((rs) => {
      const kept = rs.filter((r) => r.medicine.trim());
      return [...kept, ...t.items.map((i) => row(i))];
    });
    setAdvice((a) => (a.trim() ? `${a.trim()}\n${t.advice}` : t.advice));
  };

  const items = rows.filter((r) => r.medicine.trim()).map(({ medicine, dosage, duration, instructions }) => ({ medicine, dosage, duration, instructions }));

  return (
    <form onSubmit={onSubmit} className="space-y-4 px-5 py-5">
      <input type="hidden" name="patientId" value={patientId} />
      <input type="hidden" name="items" value={JSON.stringify(items)} />
      {allergyNote && (
        <p role="note" className="rounded-xl border border-danger/25 bg-danger/5 px-3 py-2 text-sm font-medium text-danger">
          Allergy: {allergyNote}. Check every medicine before saving.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted">Quick templates</span>
        {RX_TEMPLATES.map((t) => (
          <button key={t.key} type="button" onClick={() => applyTemplate(t.key)} className="rounded-full px-3 py-1 text-sm font-medium text-peacock ring-1 ring-peacock/25 hover:bg-mist">
            {t.label}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="text-left text-xs text-muted">
              <th className="w-8 pb-1.5 font-medium">#</th>
              <th className="pb-1.5 font-medium">Medicine and strength</th>
              <th className="w-36 pb-1.5 font-medium">Dosage</th>
              <th className="w-28 pb-1.5 font-medium">Duration</th>
              <th className="pb-1.5 font-medium">Instructions</th>
              <th className="w-8" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.key}>
                <td className="py-1 text-muted tabular">{i + 1}</td>
                <td className="py-1 pr-2">
                  <Input aria-label={`Medicine ${i + 1}`} className="h-10" value={r.medicine} onChange={(e) => update(r.key, { medicine: e.target.value })} placeholder="Amoxicillin 500 mg" />
                </td>
                <td className="py-1 pr-2">
                  <Input aria-label={`Dosage ${i + 1}`} className="h-10 tabular" value={r.dosage} onChange={(e) => update(r.key, { dosage: e.target.value })} placeholder="1-0-1" />
                </td>
                <td className="py-1 pr-2">
                  <Input aria-label={`Duration ${i + 1}`} className="h-10" value={r.duration} onChange={(e) => update(r.key, { duration: e.target.value })} placeholder="5 days" />
                </td>
                <td className="py-1 pr-2">
                  <Input aria-label={`Instructions ${i + 1}`} className="h-10" value={r.instructions} onChange={(e) => update(r.key, { instructions: e.target.value })} placeholder="After food" />
                </td>
                <td className="py-1">
                  <button
                    type="button"
                    onClick={() => setRows((rs) => (rs.length > 1 ? rs.filter((x) => x.key !== r.key) : [row()]))}
                    className="mt-1.5 rounded-lg p-1.5 text-muted hover:bg-mist hover:text-danger"
                    aria-label={`Remove medicine ${i + 1}`}
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <button type="button" onClick={() => setRows((rs) => [...rs, row()])} className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-peacock hover:underline">
          <Plus className="size-4" aria-hidden />
          Add medicine
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Field label="Advice" htmlFor="rx-advice">
          <Textarea id="rx-advice" name="advice" rows={3} value={advice} onChange={(e) => setAdvice(e.target.value)} />
        </Field>
        <div className="space-y-4">
          {visits.length > 0 && (
            <Field label="Visit" htmlFor="rx-visit">
              <Select id="rx-visit" name="visitId" defaultValue={visits[0]?.id ?? ""}>
                <option value="">Not linked</option>
                {visits.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          {doctors && (
            <Field label="Prescribing doctor" htmlFor="rx-doctor">
              <Select id="rx-doctor" name="doctorId" defaultValue={doctors[0]?.id ?? ""}>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
              </Select>
            </Field>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line pt-4">
        <div className="mr-auto">
          <FormMessage state={state} />
        </div>
        <Link href={cancelHref} scroll={false} className="text-sm font-medium text-muted hover:text-ink">
          Cancel
        </Link>
        <PendingButton pending={pending} pendingLabel="Saving" disabled={!items.length}>
          Save prescription
        </PendingButton>
      </div>
    </form>
  );
}
