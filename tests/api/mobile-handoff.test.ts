import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: {} }));
process.env.AUTH_SECRET = "test-secret-at-least-16-chars";

const { allowedNext, signHandoff, verifyHandoff } = await import("@/server/mobile/handoff");
const { signToken, verifyToken } = await import("@/server/auth/jwt");

describe("app → browser handoff links", () => {
  it("round-trips the session id, kind and target", async () => {
    const t = await signHandoff({ sid: "s1", kind: "PATIENT", next: "/portal/invoices?pay=inv1" });
    await expect(verifyHandoff(t)).resolves.toEqual({ sid: "s1", kind: "PATIENT", next: "/portal/invoices?pay=inv1" });
  });

  it("keeps patients inside the portal and staff inside the console", () => {
    expect(allowedNext("PATIENT", "/admin/billing")).toBe("/portal");
    expect(allowedNext("PATIENT", "/pay/mock?order_id=1")).toBe("/pay/mock?order_id=1");
    expect(allowedNext("STAFF", "/admin/cms")).toBe("/admin/cms");
    expect(allowedNext("STAFF", "/portal")).toBe("/admin");
  });

  it("lets both kinds open a private file (the file route checks access per file)", () => {
    expect(allowedNext("STAFF", "/api/files/f1")).toBe("/api/files/f1");
    expect(allowedNext("PATIENT", "/api/files/f1")).toBe("/api/files/f1");
    expect(allowedNext("PATIENT", "/api/mobile/v1/staff/today")).toBe("/portal");
  });

  it("blocks open redirects", () => {
    expect(allowedNext("PATIENT", "//evil.example/portal")).toBe("/portal");
    expect(allowedNext("PATIENT", "https://evil.example")).toBe("/portal");
    expect(allowedNext("STAFF", "/admin\\@evil")).toBe("/admin");
  });

  it("a session token is not a handoff token, and a handoff token is not a session", async () => {
    const session = await signToken({ sid: "s1", sub: "u1", kind: "STAFF", role: "ADMIN" }, new Date(Date.now() + 60_000));
    await expect(verifyHandoff(session)).resolves.toBeNull();
    const handoff = await signHandoff({ sid: "s1", kind: "STAFF", next: "/admin" });
    const asSession = await verifyToken(handoff);
    // getStaff/getPatientAccount require kind STAFF/PATIENT and a sid: a handoff token has neither.
    expect(asSession?.kind).toBeUndefined();
    expect(asSession?.sid).toBeUndefined();
  });

  it("rejects garbage", async () => {
    await expect(verifyHandoff("abc")).resolves.toBeNull();
    await expect(verifyHandoff(null)).resolves.toBeNull();
  });
});
