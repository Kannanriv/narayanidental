import { getPatientAccount, getStaff } from "@/server/auth/session";
import { ApiError, handler, json } from "@/server/mobile/http";
import { patientMeView, staffMeView } from "@/server/mobile/views";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Who the token belongs to: a staff profile with permissions, or a patient account with its family. */
export const GET = handler(async () => {
  const staff = await getStaff();
  if (staff) return json(staffMeView(staff));
  const account = await getPatientAccount();
  if (account) return json(patientMeView(account));
  throw new ApiError("UNAUTHENTICATED", "Please sign in again.");
});
