import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: { notification: { create: vi.fn(() => Promise.resolve()) } } }));

const { msg91TemplateId, sendNotification } = await import("@/server/notify");

const saved = { ...process.env };
afterEach(() => {
  process.env = { ...saved };
  vi.unstubAllGlobals();
});

describe("msg91TemplateId", () => {
  it("uses the message's own template id", () => {
    process.env.MSG91_TEMPLATE_APPOINTMENT_CONFIRMED = "conf-1";
    process.env.MSG91_TEMPLATE_APPOINTMENT = "group-1";
    expect(msg91TemplateId("APPOINTMENT_CONFIRMED")).toBe("conf-1");
  });

  it("falls back to the older shared id", () => {
    delete process.env.MSG91_TEMPLATE_APPOINTMENT_CANCELLED;
    process.env.MSG91_TEMPLATE_APPOINTMENT = "group-1";
    expect(msg91TemplateId("APPOINTMENT_CANCELLED")).toBe("group-1");
  });

  it("is undefined when nothing is set", () => {
    delete process.env.MSG91_TEMPLATE_RECALL;
    delete process.env.MSG91_TEMPLATE_GENERAL;
    expect(msg91TemplateId("RECALL")).toBeUndefined();
  });
});

describe("sendNotification via MSG91", () => {
  it("sends the template id and SMS-safe named variables", async () => {
    process.env.NOTIFY_PROVIDER = "msg91";
    process.env.MSG91_AUTH_KEY = "key";
    process.env.MSG91_TEMPLATE_PAYMENT_RECEIVED = "pay-1";
    const fetchMock = vi.fn(() => Promise.resolve(new Response("{}", { status: 200 })));
    vi.stubGlobal("fetch", fetchMock);

    const res = await sendNotification({ to: "9876543210", template: "PAYMENT_RECEIVED", vars: { amount: "₹1,500", invoice: "INV-1", receipt: "R-1" } });

    expect(res.status).toBe("SENT");
    const body = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body.template_id).toBe("pay-1");
    expect(body.recipients[0]).toEqual({ mobiles: "919876543210", amount: "Rs.1,500", invoice: "INV-1", receipt: "R-1" });
  });

  it("reports FAILED when the template id is missing", async () => {
    process.env.NOTIFY_PROVIDER = "msg91";
    process.env.MSG91_AUTH_KEY = "key";
    delete process.env.MSG91_TEMPLATE_OTP;
    vi.stubGlobal("fetch", vi.fn());
    const res = await sendNotification({ to: "9876543210", template: "OTP", vars: { otp: "123456" } });
    expect(res.status).toBe("FAILED");
    expect(res.error).toContain("MSG91_TEMPLATE_OTP");
  });
});

describe("WhatsApp OTP via MSG91", () => {
  it("sends the code as an authentication template with a copy-code button", async () => {
    process.env.NOTIFY_PROVIDER = "msg91";
    process.env.MSG91_AUTH_KEY = "key";
    process.env.MSG91_WHATSAPP_NUMBER = "919000000000";
    process.env.MSG91_WHATSAPP_TEMPLATE_OTP = "narayani_login_code";
    const fetchMock = vi.fn(() => Promise.resolve(new Response("{}", { status: 200 })));
    vi.stubGlobal("fetch", fetchMock);

    const res = await sendNotification({ to: "9876543210", template: "OTP", vars: { otp: "123456" }, channel: "WHATSAPP" });

    expect(res.status).toBe("SENT");
    const body = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    const t = body.payload.template;
    expect(t.name).toBe("narayani_login_code");
    expect(t.to_and_components[0].to).toEqual(["919876543210"]);
    expect(t.to_and_components[0].components).toEqual({
      body_1: { type: "text", value: "123456" },
      button_1: { subtype: "url", type: "text", value: "123456" },
    });
  });
});
