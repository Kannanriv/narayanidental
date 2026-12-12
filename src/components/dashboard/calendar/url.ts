export type CalendarView = "day" | "week" | "list";
export type CalendarGroup = "doctor" | "chair";

export type CalendarParams = {
  view: CalendarView;
  date: string;
  group: CalendarGroup;
  doctor?: string | null;
  status?: string | null;
  page?: number;
};

/** Build an /admin/appointments URL, omitting defaults to keep links short. */
export function calendarHref(p: CalendarParams, overrides: Partial<CalendarParams> = {}) {
  const v = { ...p, ...overrides };
  const sp = new URLSearchParams();
  if (v.view !== "day") sp.set("view", v.view);
  sp.set("date", v.date);
  if (v.group !== "doctor") sp.set("group", v.group);
  if (v.doctor) sp.set("doctor", v.doctor);
  if (v.status) sp.set("status", v.status);
  if (v.page && v.page > 1) sp.set("page", String(v.page));
  return `/admin/appointments?${sp.toString()}`;
}

/** Hex colour with alpha suffix; falls back to peacock for unexpected input. */
export function tint(hex: string | null | undefined, alpha: string) {
  const h = hex && /^#[0-9a-f]{6}$/i.test(hex) ? hex : "#0e5e6f";
  return `${h}${alpha}`;
}
