import "server-only";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { del, get, put } from "@vercel/blob";
import { db } from "@/lib/db";

/**
 * Uploaded files (photos, patient documents, x-rays).
 * - With BLOB_READ_WRITE_TOKEN set (Vercel → Storage → Blob), files go to Vercel Blob as **private** blobs:
 *   they have no public URL and are only served through /api/files/[id], which checks who is asking.
 * - Without it (local development), files are written to ./uploads on disk.
 */
const ROOT = path.resolve(process.cwd(), "uploads");

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf", "video/mp4"];

export const storageDriver = (): "blob" | "disk" => (process.env.BLOB_READ_WRITE_TOKEN?.trim() ? "blob" : "disk");

export async function saveUpload(file: File, opts: { public?: boolean } = {}) {
  if (!file || file.size === 0) throw new Error("No file selected");
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("File is larger than 10 MB");
  if (!ALLOWED_TYPES.includes(file.type)) throw new Error("Only images, PDF and MP4 files are allowed");

  const ext = path.extname(file.name).toLowerCase().replace(/[^.a-z0-9]/g, "") || "";
  const now = new Date();
  const dated = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}/${randomUUID()}${ext}`;
  const bytes = Buffer.from(await file.arrayBuffer());

  let key: string;
  if (storageDriver() === "blob") {
    key = `uploads/${dated}`;
    await put(key, bytes, { access: "private", contentType: file.type, addRandomSuffix: false });
  } else {
    key = dated;
    const full = path.join(ROOT, key);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, bytes);
  }

  return db.storedFile.create({
    data: { key, originalName: file.name.slice(0, 200), mimeType: file.type, size: file.size, public: !!opts.public },
  });
}

export async function readStored(key: string): Promise<Buffer> {
  if (storageDriver() === "blob") {
    const res = await get(key, { access: "private" });
    if (!res?.stream) throw new Error("File not found");
    return Buffer.from(await new Response(res.stream).arrayBuffer());
  }
  const full = path.join(ROOT, key);
  if (!full.startsWith(ROOT + path.sep)) throw new Error("Invalid key");
  return readFile(full);
}

export async function deleteStored(fileId: string) {
  const f = await db.storedFile.findUnique({ where: { id: fileId } });
  if (!f) return;
  if (storageDriver() === "blob") await del(f.key).catch(() => {});
  else await unlink(path.join(ROOT, f.key)).catch(() => {});
  await db.storedFile.delete({ where: { id: fileId } });
}

/** URL that serves a stored file (access checked in /api/files/[id]). */
export const fileUrl = (fileId: string) => `/api/files/${fileId}`;
