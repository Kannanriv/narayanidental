import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Liveness + database check for uptime monitors. 200 when the DB answers, 503 otherwise. */
export async function GET() {
  let up = false;
  try {
    await db.$queryRaw`SELECT 1`;
    up = true;
  } catch (e) {
    console.error("[health] db check failed:", e instanceof Error ? e.message : e);
  }
  return NextResponse.json(
    { ok: up, db: up ? "up" : "down", time: new Date().toISOString() },
    { status: up ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
