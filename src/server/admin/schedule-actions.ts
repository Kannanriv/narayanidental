"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { str } from "@/lib/utils";
import { addDays, dateOnly, hhmmToMinutes, istToUtc, isValidDateStr, minutesToLabel, WEEKDAYS } from "@/lib/time";
import type { ActionState } from "@/lib/validators";
import { requireStaff } from "@/server/auth/session";
import { audit } from "@/server/audit";
import { fail, isUniqueError, ok, revalidateSite } from "./common";

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

const weeklySchema = z.object({
  slotMinutes: z.coerce.number().int().refine((v) => [10, 15, 20, 30, 45, 60].includes(v), "Choose a slot length"),
  days: z
    .array(
      z.object({
        weekday: z.number().int().min(0).max(6),
        windows: z.array(z.object({ start: z.string().regex(HHMM, "Use HH:MM"), end: z.string().regex(HHMM, "Use HH:MM") })).max(6),
      }),
    )
    .max(7),
});

function refresh() {
  revalidatePath("/admin/schedule");
  revalidatePath("/admin/appointments");
  revalidateSite();
}

export async function saveWeeklyScheduleAction(doctorId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireStaff("staff");
  let raw: unknown;
  try {
    raw = JSON.parse(str(form, "payload"));
  } catch {
    return fail("The schedule couldn't be read. Reload and try again.");
  }
  const parsed = weeklySchema.safeParse(raw);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the times.");
  const { slotMinutes, days } = parsed.data;

  const rows: { weekday: number; startMin: number; endMin: number }[] = [];
  for (const d of days) {
    const ws = d.windows.map((w) => ({ start: hhmmToMinutes(w.start), end: hhmmToMinutes(w.end) })).sort((a, b) => a.start - b.start);
    for (let i = 0; i < ws.length; i++) {
      const w = ws[i];
      if (w.end <= w.start) return fail(`${WEEKDAYS[d.weekday]}: each session must end after it starts.`, { [`day-${d.weekday}`]: "End must be after start" });
      if (w.end - w.start < slotMinutes) return fail(`${WEEKDAYS[d.weekday]}: a session is shorter than one ${slotMinutes}-minute slot.`, { [`day-${d.weekday}`]: "Too short" });
      if (i > 0 && w.start < ws[i - 1].end)
        return fail(`${WEEKDAYS[d.weekday]}: sessions overlap at ${minutesToLabel(w.start)}.`, { [`day-${d.weekday}`]: "Sessions overlap" });
      rows.push({ weekday: d.weekday, startMin: w.start, endMin: w.end });
    }
  }

  const doctor = await db.doctor.findUnique({ where: { id: doctorId }, select: { id: true } });
  if (!doctor) return fail("Doctor not found.");
  await db.$transaction([
    db.doctorSchedule.deleteMany({ where: { doctorId } }),
    db.doctorSchedule.createMany({ data: rows.map((r) => ({ ...r, doctorId, slotMinutes })) }),
  ]);
  await audit({ user, action: "schedule.update", entity: "Doctor", entityId: doctorId, details: { sessions: rows.length, slotMinutes } });
  refresh();
  return ok("Weekly hours saved");
}

export async function addLeaveAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireStaff("staff");
  const doctorId = str(form, "doctorId");
  const from = str(form, "fromDate");
  const to = str(form, "toDate") || from;
  const reason = str(form, "reason").slice(0, 200) || null;
  if (!doctorId) return fail("Choose a doctor.", { doctorId: "Choose a doctor" });
  if (!isValidDateStr(from)) return fail("Enter the first day of leave.", { fromDate: "Enter a date" });
  if (!isValidDateStr(to) || to < from) return fail("The last day must be on or after the first day.", { toDate: "Must be on or after the first day" });
  const leave = await db.doctorLeave.create({ data: { doctorId, fromDate: dateOnly(from), toDate: dateOnly(to), reason } });
  const clashes = await db.appointment.count({
    where: {
      doctorId,
      status: { in: ["REQUESTED", "CONFIRMED"] },
      startAt: { gte: istToUtc(from), lt: istToUtc(addDays(to, 1)) },
    },
  });
  await audit({ user, action: "leave.create", entity: "DoctorLeave", entityId: leave.id, details: { doctorId, from, to } });
  refresh();
  return ok(clashes ? `Leave added. ${clashes} booked appointment${clashes === 1 ? "" : "s"} fall in this period; reschedule them from Appointments.` : "Leave added");
}

export async function deleteLeaveAction(id: string): Promise<ActionState> {
  const user = await requireStaff("staff");
  await db.doctorLeave.delete({ where: { id } }).catch(() => null);
  await audit({ user, action: "leave.delete", entity: "DoctorLeave", entityId: id });
  refresh();
  return ok("Leave removed");
}

export async function addHolidayAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireStaff("staff");
  const date = str(form, "date");
  const name = str(form, "name").slice(0, 80);
  if (!isValidDateStr(date)) return fail("Enter the holiday date.", { date: "Enter a date" });
  if (name.length < 2) return fail("Name the holiday.", { name: "e.g. Pongal" });
  try {
    const h = await db.holiday.create({ data: { date: dateOnly(date), name } });
    await audit({ user, action: "holiday.create", entity: "Holiday", entityId: h.id, details: { date, name } });
  } catch (e) {
    if (isUniqueError(e)) return fail("That date is already a holiday.", { date: "Already a holiday" });
    throw e;
  }
  refresh();
  return ok("Holiday added");
}

export async function deleteHolidayAction(id: string): Promise<ActionState> {
  const user = await requireStaff("staff");
  await db.holiday.delete({ where: { id } }).catch(() => null);
  await audit({ user, action: "holiday.delete", entity: "Holiday", entityId: id });
  refresh();
  return ok("Holiday removed");
}

export async function saveChairAction(id: string | null, _prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireStaff("staff");
  const name = str(form, "name").slice(0, 40);
  if (name.length < 1) return fail("Name the chair.", { name: "e.g. Chair 3" });
  try {
    const chair = id ? await db.chair.update({ where: { id }, data: { name } }) : await db.chair.create({ data: { name } });
    await audit({ user, action: id ? "chair.update" : "chair.create", entity: "Chair", entityId: chair.id, details: { name } });
  } catch (e) {
    if (isUniqueError(e)) return fail("Another chair already has this name.", { name: "Already in use" });
    throw e;
  }
  refresh();
  return ok(id ? "Chair renamed" : "Chair added");
}

export async function setChairActiveAction(id: string, active: boolean): Promise<ActionState> {
  const user = await requireStaff("staff");
  await db.chair.update({ where: { id }, data: { active } });
  await audit({ user, action: active ? "chair.activate" : "chair.deactivate", entity: "Chair", entityId: id });
  refresh();
  return ok(active ? "Chair in use" : "Chair taken out of use");
}
