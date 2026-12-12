import { NextResponse, type NextRequest } from "next/server";
import { fullName } from "@/lib/utils";
import { formatDateTime, istDateStr } from "@/lib/time";
import { getStaff } from "@/server/auth/session";
import { can } from "@/server/auth/permissions";
import { audit } from "@/server/audit";
import { paiseToDecimal, toCsv, type CsvCell } from "@/server/admin/csv";
import { resolveRange } from "@/server/admin/ranges";
import { exportRows } from "@/server/admin/reports";
import { METHOD_LABELS, PAYMENT_STATUS_LABELS } from "@/server/admin/billing";

/** GET /admin/reports/export?from=YYYY-MM-DD&to=YYYY-MM-DD[&type=payments|invoices|all] → CSV download. */
export async function GET(req: NextRequest) {
  const user = await getStaff();
  if (!user) return NextResponse.json({ error: "Sign in to export reports." }, { status: 401 });
  if (!can(user.role, "reports")) return NextResponse.json({ error: "You don't have access to reports." }, { status: 403 });

  const q = req.nextUrl.searchParams;
  const range = resolveRange({ preset: q.get("range") ?? "custom", from: q.get("from"), to: q.get("to") }, istDateStr());
  const type = q.get("type") ?? "all";
  const { payments, invoices } = await exportRows(range);

  const sections: string[] = [];
  if (type === "all" || type === "payments") {
    const rows: CsvCell[][] = payments.map((p) => [
      p.paidAt ? formatDateTime(p.paidAt) : "",
      p.receiptNo,
      p.invoice.number,
      p.patient.patientCode,
      fullName(p.patient),
      METHOD_LABELS[p.method],
      PAYMENT_STATUS_LABELS[p.status],
      paiseToDecimal(p.amount),
      paiseToDecimal(p.refundedAmount),
      paiseToDecimal(p.status === "SUCCESS" || p.status === "PARTIALLY_REFUNDED" || p.status === "REFUNDED" ? p.amount - p.refundedAmount : 0),
      p.reference,
    ]);
    const csv = toCsv(["Paid at (IST)", "Receipt", "Invoice", "Patient ID", "Patient", "Method", "Status", "Amount (INR)", "Refunded (INR)", "Net (INR)", "Reference"], rows);
    sections.push(type === "all" ? `Payments ${range.from} to ${range.to}\r\n${csv}` : csv);
  }
  if (type === "all" || type === "invoices") {
    const rows: CsvCell[][] = invoices.map((i) => [
      formatDateTime(i.issuedAt),
      i.number,
      i.patient.patientCode,
      fullName(i.patient),
      i.status,
      paiseToDecimal(i.subtotal),
      paiseToDecimal(i.discount),
      paiseToDecimal(i.tax),
      paiseToDecimal(i.total),
      paiseToDecimal(i.amountPaid),
      paiseToDecimal(Math.max(0, i.total - i.amountPaid)),
    ]);
    const csv = toCsv(["Issued (IST)", "Invoice", "Patient ID", "Patient", "Status", "Subtotal (INR)", "Discount (INR)", "GST (INR)", "Total (INR)", "Paid (INR)", "Balance (INR)"], rows);
    sections.push(type === "all" ? `Invoices ${range.from} to ${range.to}\r\n${csv}` : csv);
  }

  await audit({ user, action: "report.export", entity: "Report", details: { from: range.from, to: range.to, type, payments: payments.length, invoices: invoices.length } });

  // Byte-order mark so Excel reads the UTF-8 file correctly.
  const body = String.fromCharCode(0xfeff) + sections.join("\r\n");
  return new NextResponse(body, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="narayani-${type}-${range.from}-to-${range.to}.csv"`,
      "cache-control": "no-store",
    },
  });
}
