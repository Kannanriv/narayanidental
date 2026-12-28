import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { getStaff } from "@/server/auth/session";
import { directUploadRules, storageDriver } from "@/server/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Tells the browser whether large files can go straight to Vercel Blob. */
export function GET() {
  return Response.json({ enabled: storageDriver() === "blob" });
}

/** Issues a short-lived upload token for a browser upload to Vercel Blob (staff only). */
export async function POST(request: Request) {
  if (storageDriver() !== "blob") return Response.json({ error: "Direct uploads are off" }, { status: 404 });
  let body: HandleUploadBody;
  try {
    body = (await request.json()) as HandleUploadBody;
  } catch {
    return Response.json({ error: "Bad request" }, { status: 400 });
  }
  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        const staff = await getStaff();
        return directUploadRules(pathname, staff?.role ?? null);
      },
    });
    return Response.json(result);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Upload failed" }, { status: 400 });
  }
}
