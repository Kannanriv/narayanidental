/**
 * Large files skip the form request: the browser uploads them straight to Vercel Blob
 * (Vercel caps a request at 4.5 MB) and the form carries `<field>Blob` = {"pathname","name"} instead.
 * Without Blob (local development), files stay in the form and the 10 MB limit applies.
 */
const MB = 1024 * 1024;
export const SMALL_UPLOAD_BYTES = 4 * MB;
export const DIRECT_MAX_BYTES = 100 * MB;
export const FORM_MAX_BYTES = 10 * MB;
const ROUTE = "/api/uploads/blob";

type Uploader = (pathname: string, file: File) => Promise<{ pathname: string }>;

export function blobPathFor(name: string) {
  const dot = name.lastIndexOf(".");
  const ext = dot > 0 ? name.slice(dot).replace(/[^A-Za-z0-9.]/g, "") : "";
  const base = (dot > 0 ? name.slice(0, dot) : name)
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/\.{2,}/g, ".")
    .replace(/^[-.]+|\.+$/g, "")
    .slice(0, 80);
  return `uploads/direct/${base || "file"}${ext}`;
}

/** Uploads large files in `fd` to Blob in place. Returns an error message, or null when the form can be sent. */
export async function prepareDirectUploads(fd: FormData, opts: { enabled: boolean; upload: Uploader }): Promise<string | null> {
  for (const [field, value] of [...fd.entries()]) {
    if (!(value instanceof File) || value.size === 0) continue;
    if (!opts.enabled) {
      if (value.size > FORM_MAX_BYTES) return `${value.name} is larger than 10 MB.`;
      continue;
    }
    if (value.size > DIRECT_MAX_BYTES) return `${value.name} is larger than 100 MB.`;
    if (value.size <= SMALL_UPLOAD_BYTES) continue;
    try {
      const { pathname } = await opts.upload(blobPathFor(value.name), value);
      fd.delete(field);
      fd.set(`${field}Blob`, JSON.stringify({ pathname, name: value.name }));
    } catch {
      return `Couldn't upload ${value.name}. Check your connection and try again.`;
    }
  }
  return null;
}

let enabled: Promise<boolean> | null = null;
const directEnabled = () =>
  (enabled ??= fetch(ROUTE)
    .then((r) => (r.ok ? r.json() : { enabled: false }))
    .then((j: { enabled?: boolean }) => !!j.enabled)
    .catch(() => false));

/** Browser entry point used by the admin forms before they submit. */
export async function uploadLargeFiles(fd: FormData): Promise<string | null> {
  const hasFile = [...fd.values()].some((v) => v instanceof File && v.size > 0);
  if (!hasFile) return null;
  const on = await directEnabled();
  return prepareDirectUploads(fd, {
    enabled: on,
    upload: async (pathname, file) => {
      const { upload } = await import("@vercel/blob/client");
      return upload(pathname, file, { access: "private", handleUploadUrl: ROUTE, contentType: file.type, multipart: file.size > 20 * MB });
    },
  });
}
