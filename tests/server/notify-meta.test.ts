import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: { notification: { create: vi.fn(() => Promise.resolve()) } } }));

const { sendNotification, whatsappProvider } = await import("@/server/notify");

const saved = { ...process.env };
afterEach(() => {
  process.env = { ...saved };
  vi.unstubAllGlobals();
});

function meta() {
  process.env.WHATSAPP_PROVIDER = "meta";
  process.env.META_WA_TOKEN = "tok";
  process.env.META_WA_PHONE_NUMBER_ID = "1234567890";
  delete process.env.META_WA_API_VERSION;
  delete process.env.META_WA_TEMPLATE_OTP;
  delete process.env.NOTIFY_PROVIDER;
}

const call = (f: ReturnType<typeof vi.fn>) => {
  const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
  return { url, init, body: JSON.parse(init.body as string), headers: init.headers as Record<string, string> };
};

describe("whatsappProvider", () => {
  it("is Meta when WHATSAPP_PROVIDER=meta", () => {
    meta();
    expect(whatsappProvider()).toBe("meta");
  });

  it("follows NOTIFY_PROVIDER otherwise", () => {
    delete process.env.WHATSAPP_PROVIDER;
    process.env.NOTIFY_PROVIDER = "msg91";
    expect(whatsappProvider()).toBe("msg91");
    delete process.env.NOTIFY_PROVIDER;
    expect(whatsappProvider()).toBe("console");
  });
});

describe("WhatsApp OTP via Meta Cloud API", () => {
  it("sends the authentication template with the code in body and copy-code button", async () => {
    meta();
    const fetchMock = vi.fn(() => Promise.resolve(new Response(JSON.stringify({ messages: [{ id: "wamid.1" }] }), { status: 200 })));
    vi.stubGlobal("fetch", fetchMock);

    const res = await sendNotification({ to: "9876543210", template: "OTP", vars: { otp: "123456" }, channel: "WHATSAPP" });

    expect(res.status).toBe("SENT");
    const { url, body, headers } = call(fetchMock);
    expect(url).toBe("https://graph.facebook.com/v23.0/1234567890/messages");
    expect(headers.authorization).toBe("Bearer tok");
    expect(body).toEqual({
      messaging_product: "whatsapp",
      to: "919876543210",
      type: "template",
      template: {
        name: "narayani_login_code",
        language: { code: "en" },
        components: [
          { type: "body", parameters: [{ type: "text", text: "123456" }] },
          { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: "123456" }] },
        ],
      },
    });
  });

  it("uses the configured template name and API version", async () => {
    meta();
    process.env.META_WA_TEMPLATE_OTP = "clinic_code";
    process.env.META_WA_API_VERSION = "v24.0";
    const fetchMock = vi.fn(() => Promise.resolve(new Response("{}", { status: 200 })));
    vi.stubGlobal("fetch", fetchMock);
    await sendNotification({ to: "9876543210", template: "OTP", vars: { otp: "111111" }, channel: "WHATSAPP" });
    const { url, body } = call(fetchMock);
    expect(url).toContain("/v24.0/");
    expect(body.template.name).toBe("clinic_code");
  });

  it("sends other messages as their own template with the values in order", async () => {
    meta();
    const fetchMock = vi.fn(() => Promise.resolve(new Response("{}", { status: 200 })));
    vi.stubGlobal("fetch", fetchMock);
    await sendNotification({ to: "9876543210", template: "REMINDER", vars: { name: "Priya", when: "Mon 5 Jan, 10:30 AM" }, channel: "WHATSAPP" });
    const { body } = call(fetchMock);
    expect(body.template.name).toBe("reminder");
    expect(body.template.components).toEqual([
      { type: "body", parameters: ["Priya", "Mon 5 Jan, 10:30 AM", "our dentist"].map((text) => ({ type: "text", text })) },
    ]);
  });

  it("reports Meta's error message when sending fails", async () => {
    meta();
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response(JSON.stringify({ error: { message: "Template name does not exist" } }), { status: 400 }))));
    const res = await sendNotification({ to: "9876543210", template: "OTP", vars: { otp: "123456" }, channel: "WHATSAPP" });
    expect(res.status).toBe("FAILED");
    expect(res.error).toContain("Template name does not exist");
  });

  it("fails clearly when the token or number id is missing", async () => {
    meta();
    delete process.env.META_WA_TOKEN;
    vi.stubGlobal("fetch", vi.fn());
    const res = await sendNotification({ to: "9876543210", template: "OTP", vars: { otp: "123456" }, channel: "WHATSAPP" });
    expect(res.status).toBe("FAILED");
    expect(res.error).toContain("META_WA_TOKEN");
  });

  it("leaves SMS on the SMS provider", async () => {
    meta();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const res = await sendNotification({ to: "9876543210", template: "OTP", vars: { otp: "123456" }, channel: "SMS" });
    expect(res.status).toBe("LOGGED");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
