import { db } from "@/lib/db";
import { getPatientAccount, getStaff } from "@/server/auth/session";
import { can } from "@/server/auth/permissions";
import { ALLOWED_TYPES, readStored } from "@/server/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Serves an uploaded file.
 *  - public files: anyone (long-lived immutable cache)
 *  - private files: staff with `patients` or `clinical` permission, or the patient account that
 *    owns a non-deleted Document shared with the patient for this file.
 * Anything else is a 404 so the existence of private files isn't leaked.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!id || id.length > 64) return notFound();

  const file = await db.storedFile.findUnique({ where: { id } });
  if (!file) return notFound();

  if (!file.public && !(await canReadPrivate(file.id))) return notFound();

  let bytes: Buffer;
  try {
    bytes = await readStored(file.key);
  } catch {
    return notFound();
  }

  const known = ALLOWED_TYPES.includes(file.mimeType);
  const name = sanitizeFilename(file.originalName);
  return new Response(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "Content-Type": known ? file.mimeType : "application/octet-stream",
      "Content-Length": String(bytes.length),
      "Content-Disposition": `${known ? "inline" : "attachment"}; filename="${name}"; filename*=UTF-8''${encodeURIComponent(file.originalName.slice(0, 150))}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": file.public ? "public, max-age=31536000, immutable" : "private, no-store",
    },
  });
}

async function canReadPrivate(fileId: string) {
  const staff = await getStaff();
  if (staff && (can(staff.role, "patients") || can(staff.role, "clinical"))) return true;

  const account = await getPatientAccount();
  if (!account) return false;
  const patientIds = account.patients.filter((p) => !p.deletedAt).map((p) => p.id);
  if (patientIds.length === 0) return false;
  const doc = await db.document.findFirst({
    where: { fileId, deletedAt: null, sharedWithPatient: true, patientId: { in: patientIds } },
    select: { id: true },
  });
  return !!doc;
}

/** ASCII-only, quote/control-free filename for the Content-Disposition header. */
function sanitizeFilename(name: string) {
  const clean = name
    .normalize("NFKD")
    .replace(/[^\x20-\x7e]/g, "")
    .replace(/["\\/;:*?<>|%]/g, "_")
    .trim()
    .slice(0, 150);
  return clean || "file";
}

function notFound() {
  return new Response(JSON.stringify({ error: { code: "NOT_FOUND", message: "File not found" } }), {
    status: 404,
    headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}
