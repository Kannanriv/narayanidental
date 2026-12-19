import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
process.env.AUTH_SECRET = "test-secret-at-least-16-chars";

const jar = new Map<string, string>();
let authHeader: string | null = null;
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (n: string) => (jar.has(n) ? { value: jar.get(n) } : undefined), set: vi.fn(), delete: vi.fn() }),
  headers: async () => new Headers(authHeader ? { authorization: authHeader } : {}),
}));

const db = {
  session: { findUnique: vi.fn(), create: vi.fn(), deleteMany: vi.fn() },
  user: { update: vi.fn() },
};
vi.mock("@/lib/db", () => ({ db }));

const { signToken } = await import("@/server/auth/jwt");
const { getStaff, getPatientAccount, issueStaffToken, destroyBearerSession } = await import("@/server/auth/session");

const future = new Date(Date.now() + 3600_000);
const staffSession = { id: "s1", expiresAt: future, user: { id: "u1", role: "RECEPTIONIST", active: true, doctor: null } };

beforeEach(() => {
  vi.resetAllMocks();
  jar.clear();
  authHeader = null;
});

describe("bearer tokens (mobile app)", () => {
  it("a staff bearer token signs the request in when there is no cookie", async () => {
    authHeader = `Bearer ${await signToken({ sid: "s1", sub: "u1", kind: "STAFF", role: "RECEPTIONIST" }, future)}`;
    db.session.findUnique.mockResolvedValue(staffSession);
    await expect(getStaff()).resolves.toMatchObject({ id: "u1" });
    expect(db.session.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "s1" } }));
  });

  it("a patient token is never accepted as staff", async () => {
    authHeader = `Bearer ${await signToken({ sid: "p1", sub: "acc", kind: "PATIENT" }, future)}`;
    await expect(getStaff()).resolves.toBeNull();
    expect(db.session.findUnique).not.toHaveBeenCalled();
  });

  it("a staff token is never accepted as a patient", async () => {
    authHeader = `Bearer ${await signToken({ sid: "s1", sub: "u1", kind: "STAFF", role: "ADMIN" }, future)}`;
    await expect(getPatientAccount()).resolves.toBeNull();
  });

  it("rejects forged and malformed tokens", async () => {
    authHeader = "Bearer not-a-jwt";
    await expect(getStaff()).resolves.toBeNull();
    authHeader = "Basic abc";
    await expect(getStaff()).resolves.toBeNull();
  });

  it("rejects a signed token whose DB session was ended or has expired", async () => {
    authHeader = `Bearer ${await signToken({ sid: "s1", sub: "u1", kind: "STAFF", role: "ADMIN" }, future)}`;
    db.session.findUnique.mockResolvedValue(null);
    await expect(getStaff()).resolves.toBeNull();
    db.session.findUnique.mockResolvedValue({ ...staffSession, expiresAt: new Date(Date.now() - 1000) });
    await expect(getStaff()).resolves.toBeNull();
  });

  it("rejects deactivated staff", async () => {
    authHeader = `Bearer ${await signToken({ sid: "s1", sub: "u1", kind: "STAFF", role: "ADMIN" }, future)}`;
    db.session.findUnique.mockResolvedValue({ ...staffSession, user: { ...staffSession.user, active: false } });
    await expect(getStaff()).resolves.toBeNull();
  });

  it("issues a token for a new DB session and signs out by deleting it", async () => {
    db.session.create.mockResolvedValue({ id: "new-session" });
    const { token, sessionId } = await issueStaffToken("u1", "DOCTOR", { ttlMs: 60_000, client: "mobile-app" });
    expect(sessionId).toBe("new-session");
    expect(db.session.create).toHaveBeenCalledWith({ data: expect.objectContaining({ kind: "STAFF", userId: "u1", userAgent: "mobile-app" }) });
    authHeader = `Bearer ${token}`;
    await expect(destroyBearerSession()).resolves.toBe(true);
    expect(db.session.deleteMany).toHaveBeenCalledWith({ where: { id: "new-session" } });
  });
});
