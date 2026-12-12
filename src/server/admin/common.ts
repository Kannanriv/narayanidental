import "server-only";
import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { fieldErrors, type ActionState } from "@/lib/validators";
import { fileUrl, saveUpload } from "@/server/storage";

/** Public pages read CMS/services/settings — refresh the whole site after those change. */
export function revalidateSite(...adminPaths: string[]) {
  revalidatePath("/", "layout");
  for (const p of adminPaths) revalidatePath(p);
}

export const ok = (message: string): ActionState => ({ ok: true, message });
export const fail = (error: string, fields?: Record<string, string>): ActionState => ({ ok: false, error, fields });

export function invalid(error: z.ZodError): ActionState {
  return { ok: false, error: "Check the highlighted fields.", fields: fieldErrors(error) };
}

/** User-safe message from an unknown error thrown by a service. */
export function errorMessage(e: unknown, fallback = "Something went wrong. Try again.") {
  if (e instanceof Error && e.message && e.message.length < 200 && !/prisma|invalid `|\n/i.test(e.message)) return e.message;
  return fallback;
}

/** Is this Prisma unique-constraint error? */
export function isUniqueError(e: unknown) {
  return typeof e === "object" && e !== null && "code" in e && (e as { code?: string }).code === "P2002";
}

/**
 * Resolves a media field: an uploaded file wins over a typed URL. Uploads are stored as public files.
 * Returns the URL (or null when both are empty).
 */
export async function mediaFromForm(form: FormData, urlKey: string, fileKey: string): Promise<string | null> {
  const file = form.get(fileKey);
  if (file instanceof File && file.size > 0) {
    const stored = await saveUpload(file, { public: true });
    return fileUrl(stored.id);
  }
  const url = String(form.get(urlKey) ?? "").trim();
  if (!url) return null;
  if (!/^(https:\/\/|\/api\/files\/)/.test(url)) throw new Error("Use an https:// link or upload a file");
  return url.slice(0, 1000);
}

/**
 * Moves one item up/down within an ordered list and rewrites `order` as 0..n-1.
 * `items` must already be sorted by display order.
 */
export async function moveInList(items: { id: string }[], id: string, dir: "up" | "down", save: (id: string, order: number) => Promise<unknown>) {
  const idx = items.findIndex((i) => i.id === id);
  const target = dir === "up" ? idx - 1 : idx + 1;
  if (idx < 0 || target < 0 || target >= items.length) return;
  const next = [...items];
  [next[idx], next[target]] = [next[target], next[idx]];
  await Promise.all(next.map((item, i) => save(item.id, i)));
}
