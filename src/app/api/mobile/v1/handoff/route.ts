import { headers } from "next/headers";
import { verifyToken } from "@/server/auth/jwt";
import { getPatientAccount, getStaff } from "@/server/auth/session";
import { HANDOFF_TTL_SECONDS, handoffUrl, signHandoff } from "@/server/mobile/handoff";
import { ApiError, handler, json, readJson } from "@/server/mobile/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * `{ next }` → a 2-minute link that signs the phone's browser in as the same person and opens `next`
 * (staff: /admin…, patients: /portal… or /pay…). Used for online payment and the full web console.
 */
export const POST = handler(async (req) => {
  const body = await readJson(req);
  const auth = (await headers()).get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
  const token = await verifyToken(auth);
  if (!token) throw new ApiError("UNAUTHENTICATED", "Please sign in again.");
  // Validate the session against the DB, not just the signature.
  const live = token.kind === "STAFF" ? await getStaff() : await getPatientAccount();
  if (!live) throw new ApiError("UNAUTHENTICATED", "Please sign in again.");

  const signed = await signHandoff({ sid: token.sid, kind: token.kind, next: String(body.next ?? "") });
  return json({ url: handoffUrl(signed), expiresIn: HANDOFF_TTL_SECONDS });
});
