import { describe, expect, it, vi } from "vitest";
import { blobPathFor, prepareDirectUploads, SMALL_UPLOAD_BYTES } from "@/components/upload/direct-upload";

const MB = 1024 * 1024;
const fileOf = (name: string, bytes: number, type = "application/pdf") => {
  const f = new File(["x"], name, { type });
  Object.defineProperty(f, "size", { value: bytes });
  return f;
};

describe("blobPathFor", () => {
  it("keeps a safe file name under uploads/direct/", () => {
    expect(blobPathFor("OPG scan (final)..PDF")).toBe("uploads/direct/OPG-scan-final-.PDF");
    expect(blobPathFor("தமிழ்.png")).toBe("uploads/direct/file.png");
  });
});

describe("prepareDirectUploads", () => {
  it("sends large files straight to Blob and puts a reference in their place", async () => {
    const fd = new FormData();
    fd.set("title", "Scan");
    fd.set("file", fileOf("scan.pdf", 30 * MB));
    const upload = vi.fn(async (pathname: string) => ({ pathname: pathname.replace(".pdf", "-Ab12.pdf") }));
    expect(await prepareDirectUploads(fd, { enabled: true, upload })).toBeNull();
    expect(upload).toHaveBeenCalledWith("uploads/direct/scan.pdf", expect.any(File));
    expect(fd.get("file")).toBeNull();
    expect(JSON.parse(String(fd.get("fileBlob")))).toEqual({ pathname: "uploads/direct/scan-Ab12.pdf", name: "scan.pdf" });
    expect(fd.get("title")).toBe("Scan");
  });

  it("leaves small files in the form", async () => {
    const fd = new FormData();
    fd.set("file", fileOf("a.png", SMALL_UPLOAD_BYTES, "image/png"));
    const upload = vi.fn();
    expect(await prepareDirectUploads(fd, { enabled: true, upload })).toBeNull();
    expect(upload).not.toHaveBeenCalled();
    expect(fd.get("file")).toBeInstanceOf(File);
  });

  it("refuses files over 100 MB before uploading", async () => {
    const fd = new FormData();
    fd.set("videoFile", fileOf("tour.mp4", 101 * MB, "video/mp4"));
    const upload = vi.fn();
    expect(await prepareDirectUploads(fd, { enabled: true, upload })).toMatch(/tour\.mp4 is larger than 100 MB/);
    expect(upload).not.toHaveBeenCalled();
  });

  it("without Blob, keeps the 10 MB limit", async () => {
    const fd = new FormData();
    fd.set("file", fileOf("big.pdf", 12 * MB));
    expect(await prepareDirectUploads(fd, { enabled: false, upload: vi.fn() })).toMatch(/larger than 10 MB/);
    const ok = new FormData();
    ok.set("file", fileOf("mid.pdf", 8 * MB));
    expect(await prepareDirectUploads(ok, { enabled: false, upload: vi.fn() })).toBeNull();
    expect(ok.get("file")).toBeInstanceOf(File);
  });

  it("reports a failed upload", async () => {
    const fd = new FormData();
    fd.set("file", fileOf("scan.pdf", 30 * MB));
    const upload = vi.fn(async () => {
      throw new Error("network");
    });
    expect(await prepareDirectUploads(fd, { enabled: true, upload })).toMatch(/Couldn't upload scan\.pdf/);
  });
});
