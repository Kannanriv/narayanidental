import type { EnquiryStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { handler, json, query, requireApiStaff } from "@/server/mobile/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STATUSES: EnquiryStatus[] = ["NEW", "CONTACTED", "CONVERTED", "CLOSED"];

/** `?status=NEW|CONTACTED|CONVERTED|CLOSED` (default NEW) → website enquiries, newest first. */
export const GET = handler(async (req) => {
  await requireApiStaff("enquiries");
  const raw = query(req).get("status") as EnquiryStatus | null;
  const status = raw && STATUSES.includes(raw) ? raw : "NEW";
  const [items, counts] = await Promise.all([
    db.enquiry.findMany({ where: { status }, orderBy: { createdAt: "desc" }, take: 100 }),
    db.enquiry.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  return json({
    status,
    counts: Object.fromEntries(STATUSES.map((s) => [s, counts.find((c) => c.status === s)?._count._all ?? 0])),
    items: items.map((e) => ({
      id: e.id,
      name: e.name,
      phone: e.phone,
      email: e.email,
      subject: e.subject,
      message: e.message,
      source: e.source,
      status: e.status,
      notes: e.notes,
      createdAt: e.createdAt,
    })),
  });
});
