"use client";

import { useId, useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Input, Label, Select, Textarea } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { formatPaise } from "@/lib/utils";
import { computeInvoice } from "@/server/billing/calc";
import { parseRupeesToPaise } from "@/server/admin/money";
import type { ActionState } from "@/lib/validators";
import { ActionForm, FormSubmit, useActionFormState } from "./action-form";
import { MoneyInput } from "./inputs";
import { PatientPicker, type PickedPatient } from "./patient-picker";

export type BuilderService = { id: string; name: string; price: number; gstPercent: number; category: string | null };
export type BuilderLine = { serviceId?: string | null; description: string; quantity: number | string; unitPriceRupees: string; gstPercent: number | string };

type Line = BuilderLine & { key: number };

let seq = 0;
const withKey = (l: BuilderLine): Line => ({ ...l, key: ++seq });

export function InvoiceBuilder({
  action,
  search,
  services,
  initialPatient,
  initialLines,
  appointmentId,
  appointmentLabel,
}: {
  action: (prev: ActionState, form: FormData) => Promise<ActionState>;
  search: (q: string) => Promise<PickedPatient[]>;
  services: BuilderService[];
  initialPatient: PickedPatient | null;
  initialLines: BuilderLine[];
  appointmentId: string | null;
  appointmentLabel: string | null;
}) {
  const [patient, setPatient] = useState<PickedPatient | null>(initialPatient);
  const [lines, setLines] = useState<Line[]>(() => (initialLines.length ? initialLines.map(withKey) : []));
  const [discount, setDiscount] = useState("");
  const [notes, setNotes] = useState("");
  const [dueDate, setDueDate] = useState("");

  const calc = useMemo(() => {
    const parsed = lines.map((l) => ({
      quantity: Math.max(0, Math.floor(Number(l.quantity) || 0)),
      unitPrice: parseRupeesToPaise(l.unitPriceRupees) ?? 0,
      gstPercent: Math.max(0, Number(l.gstPercent) || 0),
    }));
    return computeInvoice(parsed, parseRupeesToPaise(discount) ?? 0);
  }, [lines, discount]);

  const update = (key: number, patch: Partial<BuilderLine>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const addService = (id: string) => {
    const s = services.find((x) => x.id === id);
    if (s) setLines((ls) => [...ls, withKey({ serviceId: s.id, description: s.name, quantity: 1, unitPriceRupees: String(s.price), gstPercent: s.gstPercent })]);
  };

  const payload = JSON.stringify({
    patientId: patient?.id ?? "",
    appointmentId,
    lines: lines.map(({ serviceId, description, quantity, unitPriceRupees, gstPercent }) => ({ serviceId, description, quantity, unitPriceRupees, gstPercent })),
    discountRupees: discount,
    notes,
    dueDate,
  });

  const grouped = useMemo(() => {
    const m = new Map<string, BuilderService[]>();
    for (const s of services) m.set(s.category ?? "Other", [...(m.get(s.category ?? "Other") ?? []), s]);
    return [...m.entries()];
  }, [services]);

  const discountTooBig = (parseRupeesToPaise(discount) ?? 0) > calc.subtotal && calc.subtotal > 0;

  return (
    <ActionForm action={action} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]" aria-label="New invoice">
      <input type="hidden" name="payload" value={payload} />
      <div className="space-y-6">
        <section className="rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-soft">
          <h2 className="mb-3 text-base font-semibold">Patient</h2>
          <PatientPicker search={search} value={patient} onChange={setPatient} inputId="patient" />
          {appointmentLabel && <p className="mt-2 text-sm text-muted">Linked to appointment {appointmentLabel}.</p>}
          <PatientError />
        </section>

        <section className="rounded-[var(--radius-card)] border border-line bg-white shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
            <h2 className="text-base font-semibold">Items</h2>
            <div className="flex flex-wrap items-center gap-2">
              <label className="sr-only" htmlFor="add-service">
                Add a service
              </label>
              <Select
                id="add-service"
                value=""
                onChange={(e) => {
                  addService(e.target.value);
                  e.target.value = "";
                }}
                className="h-9 w-56 rounded-full text-sm"
              >
                <option value="">Add a service…</option>
                {grouped.map(([cat, list]) => (
                  <optgroup key={cat} label={cat}>
                    {list.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({formatPaise(s.price * 100)})
                      </option>
                    ))}
                  </optgroup>
                ))}
              </Select>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setLines((ls) => [...ls, withKey({ description: "", quantity: 1, unitPriceRupees: "", gstPercent: 0 })])}
              >
                <Plus className="size-4" aria-hidden />
                Custom line
              </Button>
            </div>
          </div>

          {lines.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted">Add a service from the list, or a custom line for anything else.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="bg-mist-2/60 text-left text-xs text-muted">
                  <tr>
                    <th scope="col" className="px-4 py-2 font-semibold">
                      Description
                    </th>
                    <th scope="col" className="w-20 px-2 py-2 font-semibold">
                      Qty
                    </th>
                    <th scope="col" className="w-36 px-2 py-2 font-semibold">
                      Unit price
                    </th>
                    <th scope="col" className="w-24 px-2 py-2 font-semibold">
                      GST %
                    </th>
                    <th scope="col" className="w-28 px-2 py-2 text-right font-semibold">
                      Amount
                    </th>
                    <th scope="col" className="w-12 px-2 py-2">
                      <span className="sr-only">Remove</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((l, i) => (
                    <LineRow key={l.key} line={l} index={i} amount={calc.items[i]?.amount ?? 0} update={update} remove={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="grid gap-4 rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-soft sm:grid-cols-2">
          <div>
            <Label htmlFor="dueDate">Due date</Label>
            <Input id="dueDate" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="tabular" />
            <p className="mt-1.5 text-sm text-muted">Leave empty if payable today.</p>
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="notes">Notes on the invoice</Label>
            <Textarea id="notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} placeholder="Shown to the patient, e.g. second sitting of RCT on 24 Nov" />
          </div>
        </section>
      </div>

      <aside className="lg:sticky lg:top-6 lg:self-start">
        <div className="rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-soft">
          <h2 className="text-base font-semibold">Summary</h2>
          <dl className="tabular mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">Subtotal</dt>
              <dd className="text-ink">{formatPaise(calc.subtotal, { decimals: true })}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>
                <label htmlFor="discount" className="text-muted">
                  Discount
                </label>
              </dt>
              <dd className="w-32">
                <MoneyInput id="discount" value={discount} onChange={(e) => setDiscount(e.target.value)} placeholder="0" className="h-9 text-right text-sm" aria-invalid={discountTooBig || undefined} />
              </dd>
            </div>
            {discountTooBig && <p className="text-xs text-warning">Discount is capped at the subtotal.</p>}
            <div className="flex justify-between">
              <dt className="text-muted">GST</dt>
              <dd className="text-ink">{formatPaise(calc.tax, { decimals: true })}</dd>
            </div>
            <div className="flex items-baseline justify-between border-t border-line pt-3">
              <dt className="font-semibold text-ink">Total</dt>
              <dd className="font-display text-2xl font-semibold text-ink">{formatPaise(calc.total, { decimals: true })}</dd>
            </div>
          </dl>
          <FormSubmit className="mt-5 w-full" pendingLabel="Creating invoice…" disabled={!patient || lines.length === 0}>
            Create invoice
          </FormSubmit>
          {(!patient || lines.length === 0) && (
            <p className="mt-2 text-center text-xs text-muted">{!patient ? "Choose a patient to continue." : "Add at least one item."}</p>
          )}
        </div>
      </aside>
    </ActionForm>
  );
}

function PatientError() {
  const { state } = useActionFormState();
  const msg = state?.fields?.patient;
  return msg ? <p className="mt-1.5 text-sm text-danger">{msg}</p> : null;
}

function LineRow({
  line,
  index,
  amount,
  update,
  remove,
}: {
  line: Line;
  index: number;
  amount: number;
  update: (key: number, patch: Partial<BuilderLine>) => void;
  remove: () => void;
}) {
  const { state } = useActionFormState();
  const err = state?.fields?.[`line-${index}`];
  const id = useId();
  const priceBad = line.unitPriceRupees !== "" && parseRupeesToPaise(line.unitPriceRupees) === null;
  const cell = "h-9 rounded-lg text-sm";
  return (
    <>
      <tr className="border-b border-line/70 align-top last:border-0">
        <td className="px-4 py-2">
          <label htmlFor={`${id}-d`} className="sr-only">
            Line {index + 1} description
          </label>
          <Input id={`${id}-d`} value={line.description} onChange={(e) => update(line.key, { description: e.target.value })} maxLength={200} className={cell} placeholder="e.g. Scaling and polishing" aria-invalid={!!err || undefined} />
        </td>
        <td className="px-2 py-2">
          <label htmlFor={`${id}-q`} className="sr-only">
            Quantity
          </label>
          <Input id={`${id}-q`} type="number" min={1} max={999} step={1} value={line.quantity} onChange={(e) => update(line.key, { quantity: e.target.value })} className={cell} />
        </td>
        <td className="px-2 py-2">
          <label htmlFor={`${id}-p`} className="sr-only">
            Unit price in rupees
          </label>
          <MoneyInput id={`${id}-p`} value={line.unitPriceRupees} onChange={(e) => update(line.key, { unitPriceRupees: e.target.value })} className={cell} aria-invalid={priceBad || undefined} placeholder="0" />
        </td>
        <td className="px-2 py-2">
          <label htmlFor={`${id}-g`} className="sr-only">
            GST percent
          </label>
          <Select id={`${id}-g`} value={String(line.gstPercent)} onChange={(e) => update(line.key, { gstPercent: e.target.value })} className={cell}>
            {[0, 5, 12, 18, 28].map((g) => (
              <option key={g} value={g}>
                {g}%
              </option>
            ))}
          </Select>
        </td>
        <td className="tabular px-2 py-2 pt-4 text-right text-ink">{formatPaise(amount, { decimals: amount % 100 !== 0 })}</td>
        <td className="px-2 py-2 pt-2.5">
          <button type="button" onClick={remove} className="rounded-lg p-1.5 text-muted hover:bg-danger/8 hover:text-danger" aria-label={`Remove line ${index + 1}`}>
            <Trash2 className="size-4" aria-hidden />
          </button>
        </td>
      </tr>
      {(err || priceBad) && (
        <tr>
          <td colSpan={6} className="px-4 pb-2 text-sm text-danger">
            {err ?? "Enter the price in rupees, like 1500 or 1500.50."}
          </td>
        </tr>
      )}
    </>
  );
}
