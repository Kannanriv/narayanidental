import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const db = {
  storedFile: { findUnique: vi.fn() },
  document: { findFirst: vi.fn() },
};
vi.mock("@/lib/db", () => ({ db }));

const session = { getStaff: vi.fn(), getPatientAccount: vi.fn() };
vi.mock("@/server/auth/session", () => session);

const storage = {
  readStored: vi.fn(),
  ALLOWED_TYPES: ["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf", "video/mp4"],
};
vi.mock("@/server/storage", () => storage);

const { GET } = await import("@/app/api/files/[id]/route");

const BYTES = Buffer.from("hello-file");
const file = (over: Partial<Record<string, unknown>> = {}) => ({
  id: "file_1",
  key: "2026/10/abc.pdf",
  originalName: "x-ray report.pdf",
  mimeType: "application/pdf",
  size: BYTES.length,
  public: false,
  createdAt: new Date(),
  ...over,
});
const call = (id = "file_1") => GET(new Request(`http://localhost/api/files/${id}`), { params: Promise.resolve({ id }) });

beforeEach(() => {
  vi.resetAllMocks();
  storage.readStored.mockResolvedValue(BYTES);
  session.getStaff.mockResolvedValue(null);
  session.getPatientAccount.mockResolvedValue(null);
  db.document.findFirst.mockResolvedValue(null);
});

describe("/api/files/[id]", () => {
  it("404 for unknown files", async () => {
    db.storedFile.findUnique.mockResolvedValue(null);
    const res = await call("nope");
    expect(res.status).toBe(404);
    expect(storage.readStored).not.toHaveBeenCalled();
  });

  it("200 for public files without a session, with immutable public caching", async () => {
    db.storedFile.findUnique.mockResolvedValue(file({ public: true, mimeType: "image/png", originalName: "smile.png" }));
    const res = await call();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("content-disposition")).toMatch(/^inline; filename="smile.png"/);
    expect(Buffer.from(await res.arrayBuffer()).toString()).toBe("hello-file");
    expect(session.getStaff).not.toHaveBeenCalled();
  });

  it("404 for private files without a session (no existence leak)", async () => {
    db.storedFile.findUnique.mockResolvedValue(file());
    const res = await call();
    expect(res.status).toBe(404);
    expect(storage.readStored).not.toHaveBeenCalled();
  });

  it.each(["DOCTOR", "RECEPTIONIST", "ADMIN"])("200 for private files to %s (patients/clinical permission)", async (role) => {
    db.storedFile.findUnique.mockResolvedValue(file());
    session.getStaff.mockResolvedValue({ id: "u1", role });
    const res = await call();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("content-type")).toBe("application/pdf");
  });

  it("404 for staff without patients/clinical permission (ACCOUNTANT)", async () => {
    db.storedFile.findUnique.mockResolvedValue(file());
    session.getStaff.mockResolvedValue({ id: "u2", role: "ACCOUNTANT" });
    expect((await call()).status).toBe(404);
  });

  it("200 for the patient account owning a shared, non-deleted document", async () => {
    db.storedFile.findUnique.mockResolvedValue(file());
    session.getPatientAccount.mockResolvedValue({ id: "acc1", patients: [{ id: "p1", deletedAt: null }, { id: "p2", deletedAt: new Date() }] });
    db.document.findFirst.mockResolvedValue({ id: "doc1" });
    const res = await call();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    const where = db.document.findFirst.mock.calls[0][0].where;
    expect(where).toMatchObject({ fileId: "file_1", deletedAt: null, sharedWithPatient: true, patientId: { in: ["p1"] } });
  });

  it("404 for a patient account without a matching shared document", async () => {
    db.storedFile.findUnique.mockResolvedValue(file());
    session.getPatientAccount.mockResolvedValue({ id: "acc1", patients: [{ id: "p9", deletedAt: null }] });
    db.document.findFirst.mockResolvedValue(null);
    expect((await call()).status).toBe(404);
  });

  it("404 when the bytes are missing on disk", async () => {
    db.storedFile.findUnique.mockResolvedValue(file({ public: true }));
    storage.readStored.mockRejectedValue(Object.assign(new Error("ENOENT"), { code: "ENOENT" }));
    expect((await call()).status).toBe(404);
  });

  it("sanitises the filename and serves unknown types as attachment octet-stream", async () => {
    db.storedFile.findUnique.mockResolvedValue(
      file({ public: true, mimeType: "text/html", originalName: 'evil"\r\nSet-Cookie: x=1;.html' }),
    );
    const res = await call();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/octet-stream");
    const cd = res.headers.get("content-disposition")!;
    expect(cd.startsWith("attachment; filename=\"")).toBe(true);
    const ascii = /filename="([^"]*)"/.exec(cd)![1];
    expect(ascii).not.toMatch(/["\r\n;]/);
  });
});
