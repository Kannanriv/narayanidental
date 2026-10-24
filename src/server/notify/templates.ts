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

const CLINIC = "Narayani Dental Clinic";

const builders: Record<TemplateKey, (v: Vars) => string> = {
  OTP: (v) => `${v.otp} is your ${CLINIC} login OTP. Valid for 5 minutes. Do not share it with anyone.`,
  APPOINTMENT_REQUESTED: (v) =>
    `Hi ${v.name}, we received your appointment request (${v.code}) for ${v.when}${v.service ? ` – ${v.service}` : ""}. We'll confirm shortly. – ${CLINIC}`,
  APPOINTMENT_CONFIRMED: (v) =>
    `Hi ${v.name}, your appointment ${v.code} is confirmed for ${v.when}${v.doctor ? ` with ${v.doctor}` : ""}. Address: ${v.address ?? CLINIC}. – ${CLINIC}`,
  APPOINTMENT_RESCHEDULED: (v) => `Hi ${v.name}, your appointment ${v.code} has been moved to ${v.when}. – ${CLINIC}`,
  APPOINTMENT_CANCELLED: (v) => `Hi ${v.name}, your appointment ${v.code} on ${v.when} has been cancelled. Call us to rebook. – ${CLINIC}`,
  REMINDER: (v) => `Reminder: ${v.name}, your dental appointment is ${v.when}${v.doctor ? ` with ${v.doctor}` : ""}. Please arrive 10 mins early. – ${CLINIC}`,
  PAYMENT_RECEIVED: (v) => `Payment of ${v.amount} received for invoice ${v.invoice}. Receipt ${v.receipt}. Thank you! – ${CLINIC}`,
  PAYMENT_DUE: (v) => `Hi ${v.name}, a balance of ${v.amount} is due on invoice ${v.invoice}. Pay securely online: ${v.link} – ${CLINIC}`,
  REVIEW_REQUEST: (v) => `Hi ${v.name}, thank you for visiting ${CLINIC}! How was your experience? Share a quick review: ${v.link}`,
  RECALL: (v) => `Hi ${v.name}, it's time for your dental check-up at ${CLINIC}. Book in seconds: ${v.link}`,
  GENERAL: (v) => String(v.message ?? ""),
};

export function renderTemplate(key: TemplateKey, vars: Vars) {
  return builders[key](vars);
}
