import type { NotificationChannel } from "@prisma/client";
import { db } from "@/lib/db";
import { renderTemplate, templateValues, type TemplateKey } from "./templates";

export type { TemplateKey } from "./templates";

export type NotifyInput = {
  to: string; // 10-digit Indian mobile
  template: TemplateKey;
  vars: Record<string, string | number | undefined>;
  channel?: NotificationChannel; // default SMS
  patientId?: string;
};

interface NotificationProvider {
  send(msg: { channel: NotificationChannel; to: string; template: TemplateKey; body: string; vars: NotifyInput["vars"] }): Promise<void>;
}

/** Development provider: prints messages to the server console. */
const consoleProvider: NotificationProvider = {
  async send({ channel, to, body }) {
    console.log(`\n📨 [${channel}] → +91 ${to}\n   ${body}\n`);
  },
};

/** MSG91 provider: SMS via Flow API (DLT template per message type) and WhatsApp via outbound templates. */
const msg91Provider: NotificationProvider = {
  async send({ channel, to, template, body, vars }) {
    const authkey = process.env.MSG91_AUTH_KEY;
    if (!authkey) throw new Error("MSG91_AUTH_KEY not configured");
    const flowId = msg91TemplateId(template);

    if (channel === "WHATSAPP") {
      if (!process.env.MSG91_WHATSAPP_NUMBER) throw new Error("MSG91_WHATSAPP_NUMBER not configured");
      // Login codes use Meta's "Authentication" template: the code goes in the body and in the copy-code button.
      const otp = template === "OTP";
      const code = String(vars.otp ?? "");
      const components = otp
        ? { body_1: { type: "text", value: code }, button_1: { subtype: "url", type: "text", value: code } }
        : { body_1: { type: "text", value: body } };
      const name = (otp && process.env.MSG91_WHATSAPP_TEMPLATE_OTP?.trim()) || template.toLowerCase();
      const res = await fetch("https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/", {
        method: "POST",
        headers: { authkey, "content-type": "application/json" },
        body: JSON.stringify({
          integrated_number: process.env.MSG91_WHATSAPP_NUMBER,
          content_type: "template",
          payload: {
            messaging_product: "whatsapp",
            type: "template",
            template: {
              name,
              language: { code: "en", policy: "deterministic" },
              to_and_components: [{ to: [`91${to}`], components }],
            },
          },
        }),
      });
      if (!res.ok) throw new Error(`MSG91 WhatsApp ${res.status}: ${await res.text()}`);
      return;
    }

    if (!flowId) throw new Error(`MSG91 template id not configured: set MSG91_TEMPLATE_${template}`);
    const res = await fetch("https://control.msg91.com/api/v5/flow", {
      method: "POST",
      headers: { authkey, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        template_id: flowId,
        short_url: "0",
        // Named variables must match the ##name## markers in the MSG91 template (see docs/sms-setup.md).
        recipients: [{ mobiles: `91${to}`, ...templateValues(template, vars) }],
      }),
    });
    if (!res.ok) throw new Error(`MSG91 SMS ${res.status}: ${await res.text()}`);
  },
};

/**
 * Each message has its own approved DLT template, so its own MSG91 id: MSG91_TEMPLATE_<KEY>.
 * The older shared ids (MSG91_TEMPLATE_APPOINTMENT / _PAYMENT) still work as a fallback.
 */
export function msg91TemplateId(t: TemplateKey): string | undefined {
  const own = process.env[`MSG91_TEMPLATE_${t}`]?.trim();
  if (own) return own;
  const group = t.startsWith("APPOINTMENT") ? "APPOINTMENT" : t.startsWith("PAYMENT") ? "PAYMENT" : null;
  return (group && process.env[`MSG91_TEMPLATE_${group}`]?.trim()) || undefined;
}

/**
 * Meta WhatsApp Cloud API (direct, no reseller). Every message is an approved template:
 * the login code uses an "Authentication" template (code in the body and the copy-code button);
 * other messages use a template named after the message (or META_WA_TEMPLATE_<KEY>) with its values as {{1}}, {{2}}…
 */
const metaProvider: NotificationProvider = {
  async send({ to, template, vars }) {
    const token = process.env.META_WA_TOKEN?.trim();
    const phoneId = process.env.META_WA_PHONE_NUMBER_ID?.trim();
    if (!token) throw new Error("META_WA_TOKEN not configured");
    if (!phoneId) throw new Error("META_WA_PHONE_NUMBER_ID not configured");
    const version = process.env.META_WA_API_VERSION?.trim() || "v23.0";
    const otp = template === "OTP";
    const name = process.env[`META_WA_TEMPLATE_${template}`]?.trim() || (otp ? "narayani_login_code" : template.toLowerCase());
    const text = (t: string) => ({ type: "text", text: t });
    const code = String(vars.otp ?? "");
    const components = otp
      ? [
          { type: "body", parameters: [text(code)] },
          { type: "button", sub_type: "url", index: "0", parameters: [text(code)] },
        ]
      : [{ type: "body", parameters: Object.values(templateValues(template, vars)).map(text) }];

    const res = await fetch(`https://graph.facebook.com/${version}/${phoneId}/messages`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: `91${to}`,
        type: "template",
        template: { name, language: { code: process.env.META_WA_TEMPLATE_LANG?.trim() || "en" }, components },
      }),
    });
    if (!res.ok) {
      const raw = await res.text();
      let reason = raw;
      try {
        reason = (JSON.parse(raw) as { error?: { message?: string } }).error?.message ?? raw;
      } catch {
        // not JSON: keep the raw text
      }
      throw new Error(`WhatsApp (Meta) ${res.status}: ${reason}`);
    }
  },
};

/** Who sends WhatsApp: WHATSAPP_PROVIDER=meta (Cloud API direct) or =msg91; otherwise it follows NOTIFY_PROVIDER. */
export function whatsappProvider(): "meta" | "msg91" | "console" {
  const wa = process.env.WHATSAPP_PROVIDER?.trim().toLowerCase();
  if (wa === "meta") return "meta";
  if (wa === "msg91" || process.env.NOTIFY_PROVIDER === "msg91") return "msg91";
  return "console";
}

function provider(channel: NotificationChannel): { send: NotificationProvider["send"]; live: boolean } {
  if (channel === "WHATSAPP") {
    const wa = whatsappProvider();
    return wa === "meta" ? { ...metaProvider, live: true } : wa === "msg91" ? { ...msg91Provider, live: true } : { ...consoleProvider, live: false };
  }
  return process.env.NOTIFY_PROVIDER === "msg91" ? { ...msg91Provider, live: true } : { ...consoleProvider, live: false };
}

/** Sends a notification and records it. Never throws — failures are logged to the Notification table. */
export async function sendNotification(input: NotifyInput) {
  const channel = input.channel ?? "SMS";
  const body = renderTemplate(input.template, input.vars);
  const p = provider(channel);
  let status = p.live ? "SENT" : "LOGGED";
  let error: string | undefined;
  try {
    await p.send({ channel, to: input.to, template: input.template, body, vars: input.vars });
  } catch (e) {
    status = "FAILED";
    error = e instanceof Error ? e.message : String(e);
    console.error("Notification failed:", error);
  }
  // Never store OTP codes in plain text.
  const storedBody = input.template === "OTP" ? body.replace(/^\d{6}/, "******") : body;
  await db.notification
    .create({ data: { channel, to: input.to, template: input.template, body: storedBody, status, error, patientId: input.patientId } })
    .catch((e) => console.error("Failed to log notification", e));
  return { status, error };
}

/** Send on SMS and, if opted in, WhatsApp too. */
export async function notifyPatient(
  patient: { id: string; phone: string; account?: { smsOptIn: boolean; whatsappOptIn: boolean } | null },
  template: TemplateKey,
  vars: NotifyInput["vars"],
) {
  const smsOk = patient.account?.smsOptIn ?? true;
  const waOk = patient.account?.whatsappOptIn ?? true;
  if (smsOk) await sendNotification({ to: patient.phone, template, vars, channel: "SMS", patientId: patient.id });
  if (waOk) await sendNotification({ to: patient.phone, template, vars, channel: "WHATSAPP", patientId: patient.id });
}
