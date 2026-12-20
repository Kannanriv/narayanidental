import { destroyBearerSession } from "@/server/auth/session";
import { handler, json } from "@/server/mobile/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Ends the app's session on the server (the app also forgets the token). */
export const POST = handler(async () => {
  await destroyBearerSession();
  return json({ ok: true });
});
