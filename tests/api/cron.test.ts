import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const runReminders = vi.fn();
vi.mock("@/server/reminders/service", () => ({ runReminders }));

const route = await import("@/app/api/cron/reminders/route");

const SECRET = "s3cret-cron-value";
const req = (auth?: string, method = "GET") =>
  new Request("http://localhost/api/cron/reminders", { method, headers: auth ? { authorization: auth } : {} });

describe("/api/cron/reminders", () => {
  const original = process.env.CRON_SECRET;
  beforeEach(() => {
    process.env.CRON_SECRET = SECRET;
    runReminders.mockReset();
    runReminders.mockResolvedValue({ reminders24: 2, reminders2: 1, reviewRequests: 3, recalls: 0, errors: 0 });
  });
  afterEach(() => {
    process.env.CRON_SECRET = original;
  });

  it("exports nodejs runtime, force-dynamic, GET and POST", () => {
    expect(route.runtime).toBe("nodejs");
    expect(route.dynamic).toBe("force-dynamic");
    expect(typeof route.GET).toBe("function");
    expect(typeof route.POST).toBe("function");
  });

  it("401 without a bearer token", async () => {
    const res = await route.GET(req());
    expect(res.status).toBe(401);
    expect(runReminders).not.toHaveBeenCalled();
  });

  it.each(["Bearer wrong", `Bearer ${SECRET}x`, `Basic ${SECRET}`, SECRET, "Bearer "])("401 with bad auth %j", async (auth) => {
    const res = await route.GET(req(auth));
    expect(res.status).toBe(401);
    expect(runReminders).not.toHaveBeenCalled();
  });

  it("401 when CRON_SECRET is not configured, even with an empty bearer", async () => {
    delete process.env.CRON_SECRET;
    expect((await route.GET(req("Bearer undefined"))).status).toBe(401);
    expect((await route.GET(req("Bearer "))).status).toBe(401);
  });

  it("200 with the right secret on GET and POST and returns counts", async () => {
    for (const method of ["GET", "POST"] as const) {
      const res = await route[method](req(`Bearer ${SECRET}`, method));
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true, reminders24: 2, reminders2: 1, reviewRequests: 3, recalls: 0, errors: 0 });
    }
    expect(runReminders).toHaveBeenCalledTimes(2);
  });

  it("500 with a generic error when the run throws", async () => {
    runReminders.mockRejectedValueOnce(new Error("db down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await route.POST(req(`Bearer ${SECRET}`, "POST"));
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("db down");
  });
});
