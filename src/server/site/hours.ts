/** Pure helpers for free-text opening hours like [{ day: "Mon – Sat", time: "9:30 AM – 1:30 PM" }]. */

const DAY_INDEX: Record<string, number> = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };

/** Expand a label such as "Mon – Sat", "Monday to Friday", "Sun", "Tue, Thu" or "Daily" into weekday numbers. */
export function daysInLabel(label: string): number[] {
  const l = label.toLowerCase();
  if (/\b(daily|every ?day|all days|7 days)\b/.test(l)) return [0, 1, 2, 3, 4, 5, 6];
  const tokens = [...l.matchAll(/\b(sun|mon|tue|wed|thu|fri|sat)[a-z]*\.?/g)].map((m) => ({ day: DAY_INDEX[m[1]], end: (m.index ?? 0) + m[0].length, start: m.index ?? 0 }));
  const out = new Set<number>();
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const next = tokens[i + 1];
    const between = next ? l.slice(t.end, next.start) : "";
    if (next && /^\s*(–|—|-|to|till|through)\s*$/.test(between)) {
      for (let d = t.day; ; d = (d + 1) % 7) {
        out.add(d);
        if (d === next.day) break;
      }
      i++;
    } else out.add(t.day);
  }
  return [...out].sort((a, b) => a - b);
}

/** Hours that apply to a weekday (0 = Sunday), joining multiple matching rows; null if none match. */
export function hoursForWeekday(hours: { day: string; time: string }[], weekday: number): string | null {
  const matches = hours.filter((h) => daysInLabel(h.day).includes(weekday)).map((h) => h.time.trim());
  return matches.length ? matches.join(", ") : null;
}

function to24h(t: string): string | null {
  const m = t.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  const ap = m[3]?.toLowerCase();
  if (ap === "pm" && h < 12) h += 12;
  if (ap === "am" && h === 12) h = 0;
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

/** "9:30 AM – 1:30 PM" → { opens: "09:30", closes: "13:30" } (null if unparseable, e.g. "Closed"). */
export function parseTimeRange(time: string): { opens: string; closes: string } | null {
  const parts = time.split(/\s*(?:–|—|-|to)\s*/i);
  if (parts.length !== 2) return null;
  const opens = to24h(parts[0]);
  const closes = to24h(parts[1]);
  return opens && closes ? { opens, closes } : null;
}

const SCHEMA_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** schema.org OpeningHoursSpecification entries from the free-text hours. */
export function openingHoursSpec(hours: { day: string; time: string }[]) {
  return hours.flatMap((h) => {
    const days = daysInLabel(h.day);
    // A single row may hold two sessions: "9:30 AM – 1:30 PM, 4:30 PM – 8:30 PM"
    return h.time
      .split(/\s*[,&]\s*/)
      .map(parseTimeRange)
      .filter((r): r is { opens: string; closes: string } => !!r && days.length > 0)
      .map((r) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: days.map((d) => SCHEMA_DAYS[d]), opens: r.opens, closes: r.closes }));
  });
}

/** Digits-only phone with country code for tel:/wa.me links ("+91 98765 43210" → "919876543210"). */
export function intlDigits(phone: string) {
  const d = phone.replace(/\D/g, "");
  if (d.length === 10) return `91${d}`;
  if (d.length === 11 && d.startsWith("0")) return `91${d.slice(1)}`;
  return d;
}
