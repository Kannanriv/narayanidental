import { beforeEach, describe, expect, it, vi } from "vitest";

const db = { $queryRaw: vi.fn() };
vi.mock("@/lib/db", () => ({ db }));

const { GET } = await import("@/app/api/health/route");

describe("/api/health", () => {
  beforeEach(() => {
    db.$queryRaw.mockReset();
  });

  it("200 with db up", async () => {
    db.$queryRaw.mockResolvedValue([{ "?column?": 1 }]);
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ ok: true, db: "up" });
    expect(Number.isNaN(Date.parse(body.time))).toBe(false);
  });

  it("503 with db down", async () => {
    db.$queryRaw.mockRejectedValue(new Error("connection refused"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await GET();
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ ok: false, db: "down" });
  });
});
