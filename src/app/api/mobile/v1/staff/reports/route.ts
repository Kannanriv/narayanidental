import { istDateStr } from "@/lib/time";
import { resolveRange } from "@/server/admin/ranges";
import { getReport } from "@/server/admin/reports";
import { handler, json, query, requireApiStaff } from "@/server/mobile/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** `?preset=7d|30d|90d|month` → the headline report numbers and series (money in paise). */
export const GET = handler(async (req) => {
  await requireApiStaff("reports");
  const range = resolveRange({ preset: query(req).get("preset") ?? "30d" }, istDateStr());
  const report = await getReport(range);
  return json({ range, ...report });
});
