import { headers } from "next/headers";
import { db } from "@/lib/db";
import { verifyToken } from "@/server/auth/jwt";
import { balanceDue } from "@/server/billing/calc";
import { HANDOFF_TTL_SECONDS, handoffUrl, signHandoff } from "@/server/mobile/handoff";
import { ApiError, handler, json, requireApiPatient } from "@/server/mobile/http";
import { activePatients } from "@/server/portal/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Online payment runs on the web checkout (Cashfree, or the mock checkout in development).
 * Returns a short-lived link that signs the phone's browser in and opens this bill's payment.
 */
export const POST = handler<{ id: string }>(async (_req, { id }) => {
  const account = await requireApiPatient();
  const ids = activePatients(account).map((p) => p.id);
  const invoice = await db.invoice.findFirst({ where: { id, patientId: { in: ids } } });
  if (!invoice) throw new ApiError("NOT_FOUND", "We couldn't find that bill on your account.");
  if (!["ISSUED", "PARTIALLY_PAID"].includes(invoice.status) || balanceDue(invoice) <= 0) throw new ApiError("CONFLICT", "Nothing is due on this bill.");

  const bearer = (await headers()).get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
  const token = await verifyToken(bearer);
  if (!token || token.kind !== "PATIENT") throw new ApiError("UNAUTHENTICATED", "Please sign in again.");
  const signed = await signHandoff({ sid: token.sid, kind: "PATIENT", next: `/portal/invoices?pay=${invoice.id}&p=${invoice.patientId}` });
  return json({ url: handoffUrl(signed), expiresIn: HANDOFF_TTL_SECONDS });
});
