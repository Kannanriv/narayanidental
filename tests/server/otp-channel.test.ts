import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({
  db: {
    otpCode: {
      findMany: vi.fn(async () => []),
      updateMany: vi.fn(async () => ({})),
      create: vi.fn(async () => ({})),
    },
  },
}));
const sendNotification = vi.fn(async (msg: { channel: string }) => msg && ({ status: "SENT" as string, error: undefined as string | undefined }));
vi.mock("@/server/notify", () => ({
  sendNotification,
  whatsappProvider: () => (process.env.WHATSAPP_PROVIDER === "meta" ? "meta" : "console"),
}));

const { requestOtp, otpChannel, showDevOtp } = await import("@/server/auth/otp");

const saved = { ...process.env };
beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  process.env = { ...saved };
});

const channels = () => sendNotification.mock.calls.map((c) => c[0].channel);

describe("OTP channel", () => {
  it("defaults to SMS", () => {
    delete process.env.OTP_CHANNEL;
    expect(otpChannel()).toBe("SMS");
  });

  it("uses WhatsApp when OTP_CHANNEL=whatsapp", async () => {
    process.env.OTP_CHANNEL = "whatsapp";
    const res = await requestOtp("9876543210");
    expect(res).toMatchObject({ ok: true, channel: "WHATSAPP" });
    expect(channels()).toEqual(["WHATSAPP"]);
  });

  it("falls back to SMS when WhatsApp fails and an SMS template is set", async () => {
    process.env.OTP_CHANNEL = "whatsapp";
    process.env.NOTIFY_PROVIDER = "msg91";
    process.env.MSG91_TEMPLATE_OTP = "otp-sms";
    sendNotification.mockResolvedValueOnce({ status: "FAILED", error: "not on WhatsApp" });
    const res = await requestOtp("9876543210");
    expect(channels()).toEqual(["WHATSAPP", "SMS"]);
    expect(res).toMatchObject({ ok: true, channel: "SMS" });
  });

  it("does not try SMS when no SMS template is set", async () => {
    process.env.OTP_CHANNEL = "whatsapp";
    process.env.NOTIFY_PROVIDER = "msg91";
    delete process.env.MSG91_TEMPLATE_OTP;
    sendNotification.mockResolvedValueOnce({ status: "FAILED", error: "not on WhatsApp" });
    await requestOtp("9876543210");
    expect(channels()).toEqual(["WHATSAPP"]);
  });
});

describe("showDevOtp", () => {
  it("shows the code on screen only while WhatsApp is not really sending", () => {
    process.env.OTP_CHANNEL = "whatsapp";
    delete process.env.NOTIFY_PROVIDER;
    delete process.env.WHATSAPP_PROVIDER;
    expect(showDevOtp()).toBe(true);
    process.env.WHATSAPP_PROVIDER = "meta";
    expect(showDevOtp()).toBe(false);
  });
  it("on a live server, shows the code only when DEMO_SHOW_OTP is on and nothing really sends", () => {
    const env = process.env as Record<string, string | undefined>;
    env.NODE_ENV = "production";
    delete process.env.OTP_CHANNEL;
    delete process.env.NOTIFY_PROVIDER;
    delete process.env.WHATSAPP_PROVIDER;
    delete process.env.DEMO_SHOW_OTP;
    expect(showDevOtp()).toBe(false);
    process.env.DEMO_SHOW_OTP = "1";
    expect(showDevOtp()).toBe(true);
    process.env.NOTIFY_PROVIDER = "msg91";
    expect(showDevOtp()).toBe(false);
  });
});
