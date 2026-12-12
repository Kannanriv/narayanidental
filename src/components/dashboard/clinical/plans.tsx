"use client";

import Link from "next/link";
import { useState } from "react";
import { Plus, ReceiptText, Trash2, X } from "lucide-react";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { Field, FormMessage, Input, Select, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { cn, formatINR, formatPaise } from "@/lib/utils";
import { createPlanAction, deletePlanAction, setPlanItemStatusAction, setPlanStatusAction } from "@/server/clinical/actions";
import { PLAN_ITEM_STATUS, PLAN_STATUS, planProgress } from "@/server/clinical/format";
import { ConfirmButton } from "./confirm-button";
import { PendingButton, useFormAction } from "./form-kit";

type ServiceOpt = { id: string; name: string; price: number /* rupees */ };
type Row = { key: number; serviceId: string; description: string; tooth: string; sitting: string; cost: string };

let seq = 0;
const blank = (sitting = 1): Row => ({ key: ++seq, serviceId: "", description: "", tooth: "", sitting: String(sitting), cost: "" });

export function PlanBuilder({ patientId, services, doctors, onCancelHref }: { patientId: string; services: ServiceOpt[]; doctors: { id: string; label: string }[] | null; onCancelHref: string }) {
  const { state, onSubmit, pending, fields } = useFormAction(createPlanAction);
  const [rows, setRows] = useState<Row[]>(() => [blank()]);
  const update = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const total = rows.reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const items = rows
    .filter((r) => r.description.trim() || r.serviceId)
    .map((r) => ({ serviceId: r.serviceId || null, description: r.description.trim(), tooth: r.tooth.trim() || null, sitting: Number(r.sitting) || 1, costRupees: Number(r.cost) || 0 }));

  return (
    <form onSubmit={onSubmit} className="space-y-4 px-5 py-5">
      <input type="hidden" name="patientId" value={patientId} />
      <input type="hidden" name="items" value={JSON.stringify(items)} />
      <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Field label="Plan title" htmlFor="plan-title" required error={fields.title}>
          <Input id="plan-title" name="title" placeholder="e.g. RCT and crown, 36" aria-invalid={!!fields.title} />
        </Field>
        {doctors && (
          <Field label="Doctor" htmlFor="plan-doctor">
            <Select id="plan-doctor" name="doctorId" defaultValue="">
              <option value="">Not recorded</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </Select>
          </Field>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="text-left text-xs text-muted">
              <th className="pb-1.5 font-medium">Treatment</th>
              <th className="pb-1.5 font-medium">Description</th>
              <th className="w-20 pb-1.5 font-medium">Tooth</th>
              <th className="w-20 pb-1.5 font-medium">Sitting</th>
              <th className="w-32 pb-1.5 text-right font-medium">Cost (₹)</th>
              <th className="w-8" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.key} className="align-top">
                <td className="py-1 pr-2">
                  <Select
                    aria-label={`Treatment for item ${i + 1}`}
                    className="h-10"
                    value={r.serviceId}
                    onChange={(e) => {
                      const s = services.find((x) => x.id === e.target.value);
                      update(r.key, { serviceId: e.target.value, ...(s ? { description: r.description || s.name, cost: String(s.price) } : {}) });
                    }}
                  >
                    <option value="">Custom item</option>
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </Select>
                </td>
                <td className="py-1 pr-2">
                  <Input aria-label={`Description for item ${i + 1}`} className="h-10" value={r.description} onChange={(e) => update(r.key, { description: e.target.value })} placeholder="e.g. Root canal treatment" />
                </td>
                <td className="py-1 pr-2">
                  <Input aria-label={`Tooth for item ${i + 1}`} className="h-10 tabular" value={r.tooth} onChange={(e) => update(r.key, { tooth: e.target.value })} placeholder="36" />
                </td>
                <td className="py-1 pr-2">
                  <Input aria-label={`Sitting for item ${i + 1}`} type="number" min={1} max={50} className="h-10" value={r.sitting} onChange={(e) => update(r.key, { sitting: e.target.value })} />
                </td>
                <td className="py-1 pr-2">
                  <Input aria-label={`Cost in rupees for item ${i + 1}`} type="number" min={0} step={1} inputMode="numeric" className="h-10 text-right" value={r.cost} onChange={(e) => update(r.key, { cost: e.target.value })} />
                </td>
                <td className="py-1">
                  <button
                    type="button"
                    onClick={() => setRows((rs) => (rs.length > 1 ? rs.filter((x) => x.key !== r.key) : rs))}
                    className="mt-1.5 rounded-lg p-1.5 text-muted hover:bg-mist hover:text-danger disabled:opacity-30"
                    disabled={rows.length === 1}
                    aria-label={`Remove item ${i + 1}`}
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={4} className="pt-2">
                <button type="button" onClick={() => setRows((rs) => [...rs, blank(Math.max(...rs.map((x) => Number(x.sitting) || 1)))])} className="inline-flex items-center gap-1.5 text-sm font-medium text-peacock hover:underline">
                  <Plus className="size-4" aria-hidden />
                  Add item
                </button>
              </td>
              <td className="pt-2 text-right font-semibold text-ink tabular">{formatINR(total)}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
      <Field label="Notes for the patient" htmlFor="plan-notes">
        <Textarea id="plan-notes" name="notes" rows={2} placeholder="Alternatives discussed, sequencing, warranty" />
      </Field>
      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line pt-4">
        <div className="mr-auto">
          <FormMessage state={state} />
        </div>
        <Link href={onCancelHref} scroll={false} className="text-sm font-medium text-muted hover:text-ink">
          Cancel
        </Link>
        <PendingButton pending={pending} pendingLabel="Saving">
          Save plan
        </PendingButton>
      </div>
    </form>
  );
}

export type PlanView = {
  id: string;
  title: string;
  notes: string | null;
  status: string;
  doctor: string | null;
  created: string;
  items: { id: string; description: string; service: string | null; tooth: string | null; sitting: number; cost: number; status: string }[];
};

const NEXT_PLAN: Record<string, { status: string; label: string }[]> = {
  PROPOSED: [{ status: "ACCEPTED", label: "Mark accepted" }],
  ACCEPTED: [{ status: "IN_PROGRESS", label: "Start plan" }],
  IN_PROGRESS: [{ status: "COMPLETED", label: "Mark completed" }],
  COMPLETED: [],
  CANCELLED: [{ status: "PROPOSED", label: "Reopen" }],
};

export function PlanCard({ plan, patientId, canBill }: { plan: PlanView; patientId: string; canBill: boolean }) {
  const [picked, setPicked] = useState<string[]>([]);
  const p = planProgress(plan.items);
  const billable = plan.items.filter((i) => i.status !== "SKIPPED");
  const toggle = (id: string) => setPicked((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const sittings = [...new Set(plan.items.map((i) => i.sitting))].sort((a, b) => a - b);

  return (
    <article className="rounded-[var(--radius-card)] border border-line bg-white shadow-soft">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
        <div className="min-w-0">
          <h3 className="flex flex-wrap items-center gap-2 font-sans text-base font-semibold text-ink">
            {plan.title}
            <StatusBadge map={PLAN_STATUS} status={plan.status} />
          </h3>
          <p className="mt-0.5 text-xs text-muted">
            {plan.doctor ? `${plan.doctor}, ` : ""}created {plan.created}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {NEXT_PLAN[plan.status]?.map((n) => (
            <form key={n.status} action={setPlanStatusAction}>
              <input type="hidden" name="patientId" value={patientId} />
              <input type="hidden" name="planId" value={plan.id} />
              <input type="hidden" name="status" value={n.status} />
              <SubmitButton size="sm" variant="secondary" className="h-8">
                {n.label}
              </SubmitButton>
            </form>
          ))}
          {plan.status !== "CANCELLED" && plan.status !== "COMPLETED" && (
            <form action={setPlanStatusAction}>
              <input type="hidden" name="patientId" value={patientId} />
              <input type="hidden" name="planId" value={plan.id} />
              <input type="hidden" name="status" value="CANCELLED" />
              <ConfirmButton label="Cancel plan" variant="ghost" title="Cancel this treatment plan?" body="Items stay on record; the plan is marked cancelled." confirmLabel="Cancel plan" className="h-8" />
            </form>
          )}
          <form action={deletePlanAction}>
            <input type="hidden" name="patientId" value={patientId} />
            <input type="hidden" name="planId" value={plan.id} />
            <ConfirmButton iconOnly label="Delete plan" icon={<Trash2 className="size-4" aria-hidden />} title="Delete this plan?" body="It is removed from the patient's record. The audit log keeps a trace." confirmLabel="Delete plan" />
          </form>
        </div>
      </header>

      <div className="px-5 pt-4">
        <div className="flex items-center justify-between text-xs text-muted">
          <span className="tabular">
            {p.done} of {p.total} done
          </span>
          <span className="tabular">
            {formatPaise(p.doneCost)} of {formatPaise(p.cost)}
          </span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-mist" role="progressbar" aria-valuenow={p.pct} aria-valuemin={0} aria-valuemax={100} aria-label="Plan progress">
          <div className="h-full rounded-full bg-success transition-[width]" style={{ width: `${p.pct}%` }} />
        </div>
      </div>

      <div className="overflow-x-auto px-2 py-3">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="text-left text-xs text-muted">
              {canBill && <th className="w-8 px-3 py-1.5"><span className="sr-only">Select for billing</span></th>}
              <th className="px-3 py-1.5 font-medium">Item</th>
              <th className="px-3 py-1.5 font-medium">Tooth</th>
              <th className="px-3 py-1.5 text-right font-medium">Cost</th>
              <th className="px-3 py-1.5 font-medium">Status</th>
              <th className="px-3 py-1.5" />
            </tr>
          </thead>
          {sittings.map((s) => (
            <tbody key={s} className="border-t border-line/70">
              {sittings.length > 1 && (
                <tr>
                  <td colSpan={canBill ? 6 : 5} className="px-3 pt-2.5 pb-1 text-xs font-semibold text-ink-soft">
                    Sitting {s}
                  </td>
                </tr>
              )}
              {plan.items
                .filter((i) => i.sitting === s)
                .map((i) => (
                  <tr key={i.id} className={cn(i.status === "SKIPPED" && "text-muted line-through")}>
                    {canBill && (
                      <td className="px-3 py-2">
                        {i.status !== "SKIPPED" && (
                          <input type="checkbox" className="size-4 accent-peacock" checked={picked.includes(i.id)} onChange={() => toggle(i.id)} aria-label={`Select ${i.description} for billing`} />
                        )}
                      </td>
                    )}
                    <td className="px-3 py-2">
                      <span className="font-medium text-ink">{i.description}</span>
                      {i.service && i.service !== i.description && <span className="block text-xs text-muted">{i.service}</span>}
                    </td>
                    <td className="px-3 py-2 tabular">{i.tooth ?? <span className="text-muted">None</span>}</td>
                    <td className="px-3 py-2 text-right tabular">{formatPaise(i.cost)}</td>
                    <td className="px-3 py-2">
                      <StatusBadge map={PLAN_ITEM_STATUS} status={i.status} />
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex justify-end gap-1">
                        {i.status !== "DONE" && (
                          <ItemStatus patientId={patientId} itemId={i.id} status="DONE" label="Mark done" primary />
                        )}
                        {i.status === "PENDING" && <ItemStatus patientId={patientId} itemId={i.id} status="SKIPPED" label="Skip" />}
                        {(i.status === "DONE" || i.status === "SKIPPED") && <ItemStatus patientId={patientId} itemId={i.id} status="PENDING" label="Undo" />}
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          ))}
        </table>
      </div>

      {(plan.notes || canBill) && (
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3">
          <p className="min-w-0 text-sm text-ink-soft">{plan.notes}</p>
          {canBill && billable.length > 0 && (
            <div className="flex items-center gap-2">
              <button type="button" className="text-xs font-medium text-muted hover:text-ink" onClick={() => setPicked(picked.length === billable.length ? [] : billable.map((i) => i.id))}>
                {picked.length === billable.length ? "Clear" : "Select all"}
              </button>
              {picked.length ? (
                <Link href={`/admin/billing/new?patientId=${patientId}&planItems=${picked.join(",")}`} className={buttonClass("primary", "sm")}>
                  <ReceiptText className="size-4" aria-hidden />
                  Bill {picked.length} selected
                </Link>
              ) : (
                <Badge>Select items to bill</Badge>
              )}
            </div>
          )}
        </footer>
      )}
    </article>
  );
}

function ItemStatus({ patientId, itemId, status, label, primary }: { patientId: string; itemId: string; status: string; label: string; primary?: boolean }) {
  return (
    <form action={setPlanItemStatusAction}>
      <input type="hidden" name="patientId" value={patientId} />
      <input type="hidden" name="itemId" value={itemId} />
      <input type="hidden" name="status" value={status} />
      <SubmitButton size="sm" variant={primary ? "secondary" : "ghost"} className="h-7 px-2.5 text-xs">
        {label}
      </SubmitButton>
    </form>
  );
}
