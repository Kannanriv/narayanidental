/** All clinic times are India Standard Time (UTC+5:30, no DST). DB stores UTC. */
export const CLINIC_TZ = "Asia/Kolkata";
const IST_OFFSET_MIN = 330;

/** "YYYY-MM-DD" (IST calendar date) + minutes from IST midnight → UTC Date */
export function istToUtc(dateStr: string, minutes = 0): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d) + (minutes - IST_OFFSET_MIN) * 60_000);
}

/** UTC Date → IST calendar date "YYYY-MM-DD" */
export function istDateStr(date: Date = new Date()): string {
  return new Date(date.getTime() + IST_OFFSET_MIN * 60_000).toISOString().slice(0, 10);
}

/** UTC Date → minutes from IST midnight */
export function istMinutes(date: Date): number {
  const ist = new Date(date.getTime() + IST_OFFSET_MIN * 60_000);
  return ist.getUTCHours() * 60 + ist.getUTCMinutes();
}

/** IST weekday 0 = Sunday … 6 = Saturday for a "YYYY-MM-DD" date */
export function weekdayOf(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** Start/end (UTC) of an IST day */
export function istDayRange(dateStr: string) {
  return { start: istToUtc(dateStr, 0), end: istToUtc(addDays(dateStr, 1), 0) };
}

/** Value for a @db.Date column representing an IST calendar date */
export function dateOnly(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00.000Z`);
}

/** @db.Date column value → "YYYY-MM-DD" */
export function dateOnlyStr(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function isValidDateStr(s: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
}

export function minutesToLabel(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
}

/** "HH:MM" → minutes */
export function hhmmToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + (m || 0);
}

export function minutesToHHMM(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-IN", { timeZone: CLINIC_TZ, ...opts });

export const formatDate = (d: Date) => fmt({ day: "numeric", month: "short", year: "numeric" }).format(d);
export const formatDateLong = (d: Date) => fmt({ weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(d);
export const formatDay = (d: Date) => fmt({ weekday: "short", day: "numeric", month: "short" }).format(d);
export const formatMonthYear = (d: Date) => fmt({ month: "long", year: "numeric" }).format(d);
export const formatTime = (d: Date) => fmt({ hour: "numeric", minute: "2-digit", hour12: true }).format(d).toUpperCase();
export const formatDateTime = (d: Date) => `${formatDate(d)}, ${formatTime(d)}`;

/** Format a "YYYY-MM-DD" IST date string for display */
export const formatDateStr = (s: string, long = false) => (long ? formatDateLong : formatDay)(istToUtc(s, 12 * 60));

export function relativeDays(d: Date): string {
  const diff = Math.round((istToUtc(istDateStr(d)).getTime() - istToUtc(istDateStr()).getTime()) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  return diff > 0 ? `In ${diff} days` : `${-diff} days ago`;
}

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
