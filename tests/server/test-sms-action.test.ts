import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: {} }));
const requireStaff = vi.fn(async () => ({ id: "u1", role: "ADMIN" }));
vi.mock("@/server/auth/session", () => ({ requireStaff }));
const audit = vi.fn(async () => {});
vi.mock("@/server/audit", () => ({ audit }));
const sendNotification = vi.fn(async () => ({ status: "SENT" as string, error: undefined as string | undefined }));
vi.mock("@/server/notify", () => ({ sendNotification }));

const { sendTestSmsAction } = await import("@/server/admin/notification-actions");

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

beforeEach(() => vi.clearAllMocks());

describe("sendTestSmsAction", () => {
  it("is for staff who can change settings", async () => {
    await sendTestSmsAction(null, form({ phone: "9876543210", template: "OTP" }));
    expect(requireStaff).toHaveBeenCalledWith("settings");
  });

  it("rejects a bad number without sending", async () => {
    const res = await sendTestSmsAction(null, form({ phone: "123", template: "OTP" }));
    expect(res?.ok).toBe(false);
    expect(sendNotification).not.toHaveBeenCalled();
  });

  it("rejects an unknown message type", async () => {
    const res = await sendTestSmsAction(null, form({ phone: "9876543210", template: "NOPE" }));
    expect(res?.ok).toBe(false);
    expect(sendNotification).not.toHaveBeenCalled();
  });

  it("sends the chosen message with sample details by SMS", async () => {
    const res = await sendTestSmsAction(null, form({ phone: "98765 43210", template: "APPOINTMENT_CONFIRMED" }));
    expect(res?.ok).toBe(true);
    const call = (sendNotification.mock.calls[0] as unknown[])[0] as { to: string; template: string; channel: string; vars: Record<string, string> };
    expect(call).toMatchObject({ to: "9876543210", template: "APPOINTMENT_CONFIRMED", channel: "SMS" });
    expect(call.vars.name).toBeTruthy();
    expect(call.vars.code).toBeTruthy();
    expect(audit).toHaveBeenCalled();
  });

  it("can send on WhatsApp", async () => {
    await sendTestSmsAction(null, form({ phone: "9876543210", template: "OTP", channel: "WHATSAPP" }));
    expect((sendNotification.mock.calls[0] as unknown[])[0]).toMatchObject({ channel: "WHATSAPP" });
  });

  it("shows the provider's error when sending fails", async () => {
    sendNotification.mockResolvedValueOnce({ status: "FAILED", error: "MSG91 SMS 401: invalid authkey" });
    const res = await sendTestSmsAction(null, form({ phone: "9876543210", template: "OTP" }));
    expect(res).toMatchObject({ ok: false });
    expect(res && "error" in res ? res.error : "").toContain("invalid authkey");
  });

  it("says when it was only logged (development mode)", async () => {
    sendNotification.mockResolvedValueOnce({ status: "LOGGED", error: undefined });
    const res = await sendTestSmsAction(null, form({ phone: "9876543210", template: "OTP" }));
    expect(res).toMatchObject({ ok: true });
    expect(res && "message" in res ? res.message : "").toMatch(/log/i);
  });
});
