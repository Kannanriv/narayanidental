import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const create = vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({ id: "f1", ...data }));
const findUnique = vi.fn();
const remove = vi.fn(async () => ({}));
vi.mock("@/lib/db", () => ({ db: { storedFile: { create, findUnique, delete: remove } } }));

const put = vi.fn(async (pathname: string) => ({ pathname, url: `https://x.private.blob.vercel-storage.com/${pathname}` }));
const get = vi.fn();
const del = vi.fn(async () => {});
vi.mock("@vercel/blob", () => ({ put, get, del }));

const { saveUpload, readStored, deleteStored, storageDriver } = await import("@/server/storage");

const saved = { ...process.env };
beforeEach(() => {
  vi.clearAllMocks();
  process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_test";
});
afterEach(() => {
  process.env = { ...saved };
});

const pdf = () => new File([new Uint8Array([37, 80, 68, 70])], "X-ray report.PDF", { type: "application/pdf" });

describe("storageDriver", () => {
  it("uses Vercel Blob when a Blob token is set, the disk otherwise", () => {
    expect(storageDriver()).toBe("blob");
    delete process.env.BLOB_READ_WRITE_TOKEN;
    expect(storageDriver()).toBe("disk");
  });
});

describe("Vercel Blob storage", () => {
  it("uploads privately under a dated random key and records the file", async () => {
    const f = await saveUpload(pdf());
    const [pathname, body, opts] = put.mock.calls[0] as unknown as [string, Buffer, Record<string, unknown>];
    expect(pathname).toMatch(/^uploads\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.pdf$/);
    expect(Buffer.isBuffer(body)).toBe(true);
    expect(opts).toMatchObject({ access: "private", contentType: "application/pdf", addRandomSuffix: false });
    expect(f).toMatchObject({ key: pathname, originalName: "X-ray report.PDF", mimeType: "application/pdf", public: false });
  });

  it("still refuses disallowed files before uploading", async () => {
    await expect(saveUpload(new File(["x"], "a.exe", { type: "application/x-msdownload" }))).rejects.toThrow(/Only images/);
    expect(put).not.toHaveBeenCalled();
  });

  it("reads a file back as bytes", async () => {
    get.mockResolvedValueOnce({ stream: new Blob([new Uint8Array([1, 2, 3])]).stream() });
    const bytes = await readStored("uploads/2026/12/abc.pdf");
    expect(get).toHaveBeenCalledWith("uploads/2026/12/abc.pdf", { access: "private" });
    expect([...bytes]).toEqual([1, 2, 3]);
  });

  it("throws when the file is missing", async () => {
    get.mockResolvedValueOnce(null);
    await expect(readStored("uploads/2026/12/gone.pdf")).rejects.toThrow(/not found/i);
  });

  it("deletes the blob and the record", async () => {
    findUnique.mockResolvedValueOnce({ id: "f1", key: "uploads/2026/12/abc.pdf" });
    await deleteStored("f1");
    expect(del).toHaveBeenCalledWith("uploads/2026/12/abc.pdf");
    expect(remove).toHaveBeenCalledWith({ where: { id: "f1" } });
  });
});
