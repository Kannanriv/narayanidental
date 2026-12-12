import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { runReminders } from "@/server/reminders/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Appointment reminders, review requests and recalls.
 *
 * Schedule every 15 minutes with `Authorization: Bearer $CRON_SECRET`, e.g.:
 *  - cron-job.org: URL https://<site>/api/cron/reminders, header Authorization: Bearer <CRON_SECRET>, every 15 min.
 *  - Vercel Cron: vercel.json `{ "crons": [{ "path": "/api/cron/reminders", "schedule": "*\/15 * * * *" }] }`
 *    (Vercel sends `Authorization: Bearer $CRON_SECRET` automatically when CRON_SECRET is set).
 *  - Windows Task Scheduler (repeat every 15 minutes):
 *      curl.exe -fsS -X POST -H "Authorization: Bearer <CRON_SECRET>" https://<site>/api/cron/reminders
 *
 * Every section is idempotent, so running more often (or twice concurrently) never double-sends.
 */
function authorized(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = req.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  if (!match) return false;
  // Hash both sides so the comparison is constant-time regardless of length.
  const a = createHash("sha256").update(match[1]).digest();
  const b = createHash("sha256").update(secret).digest();
  return timingSafeEqual(a, b);
}

async function handle(req: Request) {
  if (!authorized(req)) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Invalid or missing cron secret" } }, { status: 401 });
  }
  try {
    const result = await runReminders();
    return NextResponse.json({ ok: true, ...result }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[cron] reminders failed:", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: { code: "INTERNAL", message: "Reminder run failed" } }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
