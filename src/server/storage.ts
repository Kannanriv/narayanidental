import "server-only";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";

/** Local-disk storage for development. Swap for an S3/R2 driver by implementing the same 3 functions. */
const ROOT = path.resolve(process.cwd(), "uploads");

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf", "video/mp4"];

export async function saveUpload(file: File, opts: { public?: boolean } = {}) {
  if (!file || file.size === 0) throw new Error("No file selected");
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("File is larger than 10 MB");
  if (!ALLOWED_TYPES.includes(file.type)) throw new Error("Only images, PDF and MP4 files are allowed");

  const ext = path.extname(file.name).toLowerCase().replace(/[^.a-z0-9]/g, "") || "";
  const now = new Date();
  const key = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}/${randomUUID()}${ext}`;
  const full = path.join(ROOT, key);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, Buffer.from(await file.arrayBuffer()));

  return db.storedFile.create({
    data: { key, originalName: file.name.slice(0, 200), mimeType: file.type, size: file.size, public: !!opts.public },
  });
}

export async function readStored(key: string) {
  const full = path.join(ROOT, key);
  if (!full.startsWith(ROOT + path.sep)) throw new Error("Invalid key");
  return readFile(full);
}

export async function deleteStored(fileId: string) {
  const f = await db.storedFile.findUnique({ where: { id: fileId } });
  if (!f) return;
  await unlink(path.join(ROOT, f.key)).catch(() => {});
  await db.storedFile.delete({ where: { id: fileId } });
}

/** URL that serves a stored file (access checked in /api/files/[id]). */
export const fileUrl = (fileId: string) => `/api/files/${fileId}`;
