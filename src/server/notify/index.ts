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

function provider(): NotificationProvider {
  return process.env.NOTIFY_PROVIDER === "msg91" ? msg91Provider : consoleProvider;
}

/** Sends a notification and records it. Never throws — failures are logged to the Notification table. */
export async function sendNotification(input: NotifyInput) {
  const channel = input.channel ?? "SMS";
  const body = renderTemplate(input.template, input.vars);
  let status = process.env.NOTIFY_PROVIDER === "msg91" ? "SENT" : "LOGGED";
  let error: string | undefined;
  try {
    await provider().send({ channel, to: input.to, template: input.template, body, vars: input.vars });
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
