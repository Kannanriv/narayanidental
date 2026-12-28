import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const create = vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({ id: "f9", ...data }));
vi.mock("@/lib/db", () => ({ db: { storedFile: { create, findUnique: vi.fn(), delete: vi.fn() } } }));

const head = vi.fn();
const put = vi.fn(async (pathname: string) => ({ pathname }));
vi.mock("@vercel/blob", () => ({ put, get: vi.fn(), del: vi.fn(), head }));

const { directUploadRules, storedFromForm, DIRECT_MAX_BYTES } = await import("@/server/storage");

const saved = { ...process.env };
beforeEach(() => {
  vi.clearAllMocks();
  process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_test";
});
afterEach(() => {
  process.env = { ...saved };
});

describe("directUploadRules (who may upload straight to Blob)", () => {
  it("lets staff upload allowed types up to the direct limit, under uploads/direct/", () => {
    expect(directUploadRules("uploads/direct/scan.pdf", "DOCTOR")).toEqual({
      allowedContentTypes: expect.arrayContaining(["application/pdf", "video/mp4"]),
      maximumSizeInBytes: DIRECT_MAX_BYTES,
      addRandomSuffix: true,
    });
  });

  it("refuses anyone who is not signed in as staff", () => {
    expect(() => directUploadRules("uploads/direct/a.pdf", null)).toThrow(/sign in/i);
  });

  it("refuses paths outside uploads/direct/", () => {
    expect(() => directUploadRules("site/logo.png", "ADMIN")).toThrow(/path/i);
    expect(() => directUploadRules("uploads/direct/../x.png", "ADMIN")).toThrow(/path/i);
  });
});

describe("storedFromForm", () => {
  const form = (o: Record<string, string | File>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(o)) f.set(k, v);
    return f;
  };

  it("records a file the browser already uploaded to Blob", async () => {
    head.mockResolvedValueOnce({ pathname: "uploads/direct/scan-Ab12.pdf", contentType: "application/pdf", size: 25_000_000 });
    const ref = JSON.stringify({ pathname: "uploads/direct/scan-Ab12.pdf", name: "Scan.pdf" });
    const f = await storedFromForm(form({ fileBlob: ref }), "file", { public: false });
    expect(head).toHaveBeenCalledWith("uploads/direct/scan-Ab12.pdf");
    expect(f).toMatchObject({ key: "uploads/direct/scan-Ab12.pdf", originalName: "Scan.pdf", mimeType: "application/pdf", size: 25_000_000, public: false });
  });

  it("rejects a reference outside uploads/direct/", async () => {
    const ref = JSON.stringify({ pathname: "uploads/2026/12/someone-else.pdf", name: "x.pdf" });
    await expect(storedFromForm(form({ fileBlob: ref }), "file")).rejects.toThrow(/upload/i);
    expect(create).not.toHaveBeenCalled();
  });

  it("rejects an uploaded blob of a type that isn't allowed", async () => {
    head.mockResolvedValueOnce({ pathname: "uploads/direct/a.html", contentType: "text/html", size: 10 });
    const ref = JSON.stringify({ pathname: "uploads/direct/a.html", name: "a.html" });
    await expect(storedFromForm(form({ fileBlob: ref }), "file")).rejects.toThrow(/Only images/);
  });

  it("falls back to a normal file field", async () => {
    const f = await storedFromForm(form({ file: new File(["%PDF"], "a.pdf", { type: "application/pdf" }) }), "file");
    expect(put).toHaveBeenCalled();
    expect(f?.mimeType).toBe("application/pdf");
  });

  it("is null when nothing was chosen", async () => {
    expect(await storedFromForm(form({}), "file")).toBeNull();
  });
});
