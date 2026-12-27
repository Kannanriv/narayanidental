export type TemplateKey =
  | "OTP"
  | "APPOINTMENT_REQUESTED"
  | "APPOINTMENT_CONFIRMED"
  | "APPOINTMENT_RESCHEDULED"
  | "APPOINTMENT_CANCELLED"
  | "REMINDER"
  | "PAYMENT_RECEIVED"
  | "PAYMENT_DUE"
  | "REVIEW_REQUEST"
  | "RECALL"
  | "GENERAL";

type Vars = Record<string, string | number | undefined>;

/**
 * One fixed wording per message. India's DLT rules only deliver an SMS whose text matches an approved
 * template exactly, so nothing here is optional: a missing detail gets a default, never a different sentence.
 * `{name}` marks a variable (DLT shows it as {#var#}, MSG91 as ##name##). Keep each variable under 30 characters.
 */
const TEXT: Record<TemplateKey, string> = {
  OTP: "{otp} is your Narayani Dental Clinic login OTP. Valid for 5 minutes. Do not share it with anyone.",
  APPOINTMENT_REQUESTED:
    "Hi {name}, we received your appointment request {code} for {when}. We will confirm shortly. - Narayani Dental Clinic",
  APPOINTMENT_CONFIRMED: "Hi {name}, your appointment {code} is confirmed for {when} with {doctor}. - Narayani Dental Clinic",
  APPOINTMENT_RESCHEDULED: "Hi {name}, your appointment {code} has been moved to {when}. - Narayani Dental Clinic",
  APPOINTMENT_CANCELLED: "Hi {name}, your appointment {code} on {when} has been cancelled. Call us to rebook. - Narayani Dental Clinic",
  REMINDER: "Reminder: {name}, your dental appointment is on {when} with {doctor}. Please arrive 10 mins early. - Narayani Dental Clinic",
  PAYMENT_RECEIVED: "Payment of {amount} received for invoice {invoice}. Receipt {receipt}. Thank you. - Narayani Dental Clinic",
  PAYMENT_DUE: "Hi {name}, a balance of {amount} is due on invoice {invoice}. Pay securely online: {link} - Narayani Dental Clinic",
  REVIEW_REQUEST: "Hi {name}, thank you for visiting Narayani Dental Clinic. How was your experience? Share a quick review: {link}",
  RECALL: "Hi {name}, it is time for your dental check-up at Narayani Dental Clinic. Book in seconds: {link}",
  GENERAL: "{message}",
};

const DEFAULTS: Vars = { doctor: "our dentist" };

export const TEMPLATE_KEYS = Object.keys(TEXT) as TemplateKey[];

const VAR = /\{(\w+)\}/g;

/** Variable names in the order they appear in the message. */
export function templateVars(key: TemplateKey): string[] {
  return [...TEXT[key].matchAll(VAR)].map((m) => m[1]);
}

/** Wording to submit on the DLT portal. */
export const dltText = (key: TemplateKey) => TEXT[key].replace(VAR, "{#var#}");

/** Wording to paste into the MSG91 SMS template (its variables are named). */
export const msg91Text = (key: TemplateKey) => TEXT[key].replace(VAR, (_, v: string) => `##${v}##`);

/** Plain ASCII keeps a message one normal 160-character SMS (₹ or curly quotes would switch it to Unicode). */
export function smsSafe(value: unknown): string {
  return String(value ?? "")
    .replace(/₹\s?/g, "Rs.")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[^\x20-\x7E]/g, "")
    .replace(/[{}#]/g, "");
}

/** The values a message is sent with, defaults filled in and made SMS-safe. */
export function templateValues(key: TemplateKey, vars: Vars): Record<string, string> {
  return Object.fromEntries(templateVars(key).map((v) => [v, smsSafe(vars[v] || DEFAULTS[v] || "")]));
}

export function renderTemplate(key: TemplateKey, vars: Vars) {
  const values = templateValues(key, vars);
  return TEXT[key].replace(VAR, (_, v: string) => values[v]);
}
