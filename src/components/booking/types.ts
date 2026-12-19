export type WizardService = {
  id: string;
  name: string;
  category: string | null;
  tagline: string;
  durationMins: number;
  /** Photo for the treatment tile (the service image, or a fallback by keyword). */
  image: string;
};

export type WizardDoctor = { id: string; name: string; specialization: string; photoUrl: string | null };

export type WizardPatient = { id: string; name: string; relation: string };

export type WizardClinic = { name: string; phone: string; tel: string; address: string };

/** "2026-10-26" → { weekday: "Mon", day: "26", month: "Oct" } without timezone drift. */
export function dateParts(dateStr: string) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return {
    weekday: dt.toLocaleDateString("en-IN", { weekday: "short", timeZone: "UTC" }),
    weekdayLong: dt.toLocaleDateString("en-IN", { weekday: "long", timeZone: "UTC" }),
    day: String(d),
    month: dt.toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" }),
    monthLong: dt.toLocaleDateString("en-IN", { month: "long", timeZone: "UTC" }),
  };
}

/** Google Calendar "add event" link. */
export function googleCalendarUrl(e: { title: string; start: Date; end: Date; location: string; details: string }) {
  const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const q = new URLSearchParams({ action: "TEMPLATE", text: e.title, dates: `${fmt(e.start)}/${fmt(e.end)}`, location: e.location, details: e.details });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}
