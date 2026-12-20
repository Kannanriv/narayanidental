import { INVOICE_TABS, listInvoices, type InvoiceTab } from "@/server/admin/billing";
import { createInvoiceAction } from "@/server/admin/billing-actions";
import { handler, idFromRedirect, intParam, json, query, readJson, requireApiStaff, runFormAction } from "@/server/mobile/http";
import { invoiceSummary } from "@/server/mobile/views";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** `?tab=due|part|paid|cancelled|all&q=&page=` → invoices with tab counts and totals (paise). */
export const GET = handler(async (req) => {
  await requireApiStaff("billing");
  const q = query(req);
  const tab = (INVOICE_TABS.find((t) => t.key === q.get("tab"))?.key ?? "due") as InvoiceTab;
  const page = intParam(q.get("page"), 1, 1, 500);
  const res = await listInvoices({ tab, q: (q.get("q") ?? "").slice(0, 60), page, pageSize: 25 });
  return json({
    tab,
    page,
    total: res.total,
    counts: res.counts,
    totals: res.totals,
    items: res.items.map((i) => ({ ...invoiceSummary(i), patient: { id: i.patient.id, name: i.patientName, code: i.patient.patientCode } })),
  });
});

/**
 * New invoice: `{ patientId, appointmentId?, lines: [{ serviceId?, description, quantity, unitPriceRupees, gstPercent }],
 * discountRupees?, notes?, dueDate? }`. Amounts are typed in rupees, stored in paise (same rules as the web builder).
 */
export const POST = handler(async (req) => {
  await requireApiStaff("billing");
  const body = await readJson(req);
  const res = await runFormAction(createInvoiceAction, { payload: JSON.stringify(body) });
  return json({ ok: true, id: idFromRedirect(res.redirect, "/admin/billing/") }, 201);
});
