import type { InvoiceStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { balanceDue } from "@/server/billing/calc";
import { handler, json, query, requireOwnApiPatient } from "@/server/mobile/http";
import { invoiceDetail } from "@/server/mobile/views";
import { OPEN_INVOICE_STATUSES } from "@/server/portal/rules";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VISIBLE: InvoiceStatus[] = ["ISSUED", "PARTIALLY_PAID", "PAID", "REFUNDED", "CANCELLED"];

/** `?p=` → bills (drafts are never shown), with lines and receipts, plus the total still due. */
export const GET = handler(async (req) => {
  const { patient } = await requireOwnApiPatient(query(req).get("p"), { registered: true });
  const invoices = await db.invoice.findMany({
    where: { patientId: patient.id, status: { in: VISIBLE } },
    orderBy: { issuedAt: "desc" },
    take: 50,
    include: { items: { orderBy: { id: "asc" } }, payments: { orderBy: { createdAt: "desc" } }, patient: true },
  });
  const open = new Set<string>(OPEN_INVOICE_STATUSES);
  return json({
    totalDue: invoices.filter((i) => open.has(i.status)).reduce((s, i) => s + balanceDue(i), 0),
    items: invoices.map((i) => ({ ...invoiceDetail(i, { staff: false }), canPay: open.has(i.status) && balanceDue(i) > 0 })),
  });
});
