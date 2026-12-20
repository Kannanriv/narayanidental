import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const session = { getStaff: vi.fn(), getPatientAccount: vi.fn() };
vi.mock("@/server/auth/session", () => session);
vi.mock("@/lib/db", () => ({ db: {} }));

const { redirect } = await import("next/navigation");
const http = await import("@/server/mobile/http");
const { ApiError, handler, idFromRedirect, requireApiStaff, requireOwnApiPatient, runFormAction, runPlainAction, toFormData } = http;

const patient = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  relation: "Self",
  registrationComplete: true,
  deletedAt: null,
  createdAt: new Date("2026-01-01"),
  ...over,
});

beforeEach(() => {
  vi.resetAllMocks();
  session.getStaff.mockResolvedValue(null);
  session.getPatientAccount.mockResolvedValue(null);
});

describe("toFormData", () => {
  it("encodes like an HTML form: booleans as on, arrays repeated, objects as JSON, nulls dropped", () => {
    const f = toFormData({ a: "x", n: 5, yes: true, no: false, gone: null, list: ["Diabetes", "Asthma"], items: [{ medicine: "Amox" }], obj: { k: 1 } });
    expect(f.get("a")).toBe("x");
    expect(f.get("n")).toBe("5");
    expect(f.get("yes")).toBe("on");
    expect(f.has("no")).toBe(false);
    expect(f.has("gone")).toBe(false);
    expect(f.getAll("list")).toEqual(["Diabetes", "Asthma"]);
    expect(JSON.parse(String(f.get("items")))).toEqual([{ medicine: "Amox" }]);
    expect(JSON.parse(String(f.get("obj")))).toEqual({ k: 1 });
  });
});

describe("runFormAction (server-action bridge)", () => {
  it("passes JSON input to the action as FormData and returns its message", async () => {
    const action = vi.fn(async (_p: unknown, form: FormData) => ({ ok: true, message: `Saved ${form.get("name")}` }));
    await expect(runFormAction(action, { name: "Priya" })).resolves.toEqual({ ok: true, message: "Saved Priya" });
  });

  it("turns an action error into a 422 ApiError with field errors", async () => {
    const action = async () => ({ ok: false, error: "Check the highlighted fields.", fields: { phone: "Enter a valid number" } });
    const err = await runFormAction(action, {}).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.code).toBe("VALIDATION");
    expect(err.fields).toEqual({ phone: "Enter a valid number" });
  });

  it("treats portal-style `{ error }` (no ok flag) as a failure", async () => {
    const err = await runFormAction(async () => ({ error: "We couldn't find that appointment." }), {}).catch((e) => e);
    expect(err.code).toBe("VALIDATION");
  });

  it("returns the redirect target after a successful action that redirects", async () => {
    const action = async () => redirect("/admin/patients/pat_123?saved=1");
    const res = await runFormAction(action, {});
    expect(res).toEqual({ ok: true, redirect: "/admin/patients/pat_123?saved=1" });
    expect(idFromRedirect(res.redirect, "/admin/patients/")).toBe("pat_123");
  });

  it("maps a sign-in redirect to 401, never to success", async () => {
    const err = await runFormAction(async () => redirect("/auth/staff-login"), {}).catch((e) => e);
    expect(err.code).toBe("UNAUTHENTICATED");
  });

  it("maps a denied redirect to a not-found error, never to success", async () => {
    const err = await runFormAction(async () => redirect("/admin?denied=1"), {}).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.code).toBe("NOT_FOUND");
  });

  it("runs plain (form-only) actions", async () => {
    const action = vi.fn(async (form: FormData) => void form.get("id"));
    await expect(runPlainAction(action, { id: "x" })).resolves.toEqual({ ok: true });
    expect(action).toHaveBeenCalledOnce();
  });
});

describe("handler", () => {
  const req = new Request("http://localhost/api/mobile/v1/x");
  it("maps ApiError to its status and JSON shape", async () => {
    const res = await handler(async () => {
      throw new ApiError("VALIDATION", "Bad", { a: "b" });
    })(req, { params: Promise.resolve({}) });
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ error: { code: "VALIDATION", message: "Bad", fields: { a: "b" } } });
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });

  it("hides unexpected errors behind a generic 500", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await handler(async () => {
      throw new Error("prisma exploded with patient Priya");
    })(req, { params: Promise.resolve({}) });
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toMatch(/prisma|Priya/);
    spy.mockRestore();
  });
});

describe("guards", () => {
  it("401 without a staff session, 403 without the permission", async () => {
    await expect(requireApiStaff("billing")).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
    session.getStaff.mockResolvedValue({ id: "u", role: "DOCTOR" });
    await expect(requireApiStaff("billing")).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(requireApiStaff("clinical")).resolves.toMatchObject({ id: "u" });
  });

  it("a patient can only open patients on their own account", async () => {
    session.getPatientAccount.mockResolvedValue({ id: "acc", patients: [patient("mine"), patient("kid", { relation: "Son" })] });
    await expect(requireOwnApiPatient("kid")).resolves.toMatchObject({ patient: { id: "kid" } });
    await expect(requireOwnApiPatient("someone-else")).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("defaults to the account holder and skips deleted family members", async () => {
    session.getPatientAccount.mockResolvedValue({ id: "acc", patients: [patient("gone", { deletedAt: new Date() }), patient("me")] });
    await expect(requireOwnApiPatient(null)).resolves.toMatchObject({ patient: { id: "me" } });
    await expect(requireOwnApiPatient("gone")).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("requires a finished registration when asked", async () => {
    session.getPatientAccount.mockResolvedValue({ id: "acc", patients: [patient("me", { registrationComplete: false })] });
    await expect(requireOwnApiPatient("me", { registered: true })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
