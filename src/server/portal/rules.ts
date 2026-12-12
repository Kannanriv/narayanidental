/** Patient self-service rules shared by portal pages (to show/hide actions) and server actions (to enforce). */
export const CHANGE_CUTOFF_MS = 2 * 60 * 60 * 1000;
const CHANGEABLE = new Set(["REQUESTED", "CONFIRMED"]);

/** Why a patient can't cancel/reschedule this appointment online, or null if they can. */
export function changeBlockedReason(appt: { status: string; startAt: Date }, now = Date.now()) {
  if (!CHANGEABLE.has(appt.status)) return "This visit can no longer be changed online. Call the clinic and we'll help.";
  if (appt.startAt.getTime() - now < CHANGE_CUTOFF_MS) return "Visits within the next 2 hours can't be changed online. Call the clinic and we'll help.";
  return null;
}

export const canChangeAppointment = (appt: { status: string; startAt: Date }, now = Date.now()) => changeBlockedReason(appt, now) === null;

/** Balance in paise for open invoices. */
export const OPEN_INVOICE_STATUSES = ["ISSUED", "PARTIALLY_PAID"] as const;
