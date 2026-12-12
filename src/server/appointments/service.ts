import { Prisma, type AppointmentSource, type AppointmentStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { addDays, dateOnly, formatDateTime, istDateStr, istDayRange, weekdayOf } from "@/lib/time";
import { fullName } from "@/lib/utils";
import { nextAppointmentCode, nextToken } from "@/server/codes";
import { notifyPatient } from "@/server/notify";
import { getSettings, fullAddress } from "@/server/settings";
import { computeSlots, type Slot } from "./slots";

export const ACTIVE_STATUSES: AppointmentStatus[] = ["REQUESTED", "CONFIRMED", "CHECKED_IN", "IN_PROGRESS"];
const BLOCKING_STATUSES: AppointmentStatus[] = ["REQUESTED", "CONFIRMED", "CHECKED_IN", "IN_PROGRESS", "COMPLETED"];

export class BookingError extends Error {}

export const getBookableServices = () =>
  db.service.findMany({ where: { active: true, bookable: true }, orderBy: [{ order: "asc" }, { name: "asc" }], include: { category: true } });

export const getBookableDoctors = () =>
  db.doctor.findMany({ where: { user: { active: true } }, orderBy: { order: "asc" }, include: { user: { select: { name: true } } } });

export type DoctorSlot = Slot & { doctorId: string };

/** Available slots for a doctor (or any doctor when doctorId is null) on an IST date. */
export async function getAvailableSlots({
  serviceId,
  doctorId,
  dateStr,
  now = new Date(),
}: {
  serviceId: string;
  doctorId: string | null;
  dateStr: string;
  now?: Date;
}): Promise<DoctorSlot[]> {
  const service = await db.service.findUnique({ where: { id: serviceId } });
  if (!service) return [];
  const date = dateOnly(dateStr);
  const holiday = await db.holiday.findUnique({ where: { date } });
  if (holiday) return [];

  const doctors = await db.doctor.findMany({
    where: { ...(doctorId ? { id: doctorId } : {}), user: { active: true } },
    include: {
      schedules: { where: { weekday: weekdayOf(dateStr) } },
      leaves: { where: { fromDate: { lte: date }, toDate: { gte: date } } },
    },
    orderBy: { order: "asc" },
  });

  const { start, end } = istDayRange(dateStr);
  const busy = await db.appointment.findMany({
    where: { doctorId: { in: doctors.map((d) => d.id) }, status: { in: BLOCKING_STATUSES }, startAt: { lt: end }, endAt: { gt: start } },
    select: { doctorId: true, startAt: true, endAt: true },
  });

  const byStart = new Map<number, DoctorSlot>();
  for (const d of doctors) {
    const slots = computeSlots({
      dateStr,
      windows: d.schedules,
      busy: busy.filter((b) => b.doctorId === d.id).map((b) => ({ start: b.startAt, end: b.endAt })),
      durationMins: service.durationMins,
      now,
      blocked: d.leaves.length > 0,
    });
    // For "any doctor", keep the first (highest priority) doctor free at each time.
    for (const s of slots) if (!byStart.has(s.startMin)) byStart.set(s.startMin, { ...s, doctorId: d.id });
  }
  return [...byStart.values()].sort((a, b) => a.startMin - b.startMin);
}

/** Next `days` dates with at least one slot, for the booking date strip. */
export async function getAvailabilityStrip(serviceId: string, doctorId: string | null, days = 14) {
  const today = istDateStr();
  const out: { dateStr: string; count: number }[] = [];
  for (let i = 0; i < days; i++) {
    const dateStr = addDays(today, i);
    const slots = await getAvailableSlots({ serviceId, doctorId, dateStr });
    out.push({ dateStr, count: slots.length });
  }
  return out;
}

function isOverlapViolation(e: unknown) {
  return (
    (e instanceof Prisma.PrismaClientUnknownRequestError || e instanceof Prisma.PrismaClientKnownRequestError) &&
    /no_overlap|exclusion constraint|23P01/i.test(e.message)
  );
}

/**
 * Book an appointment. Re-validates the slot server-side (never trust the client) and relies on the
 * DB exclusion constraint as the final guard against double-booking.
 */
export async function bookAppointment(input: {
  patientId: string;
  serviceId: string;
  doctorId: string | null;
  startAt: Date;
  source: AppointmentSource;
  reason?: string | null;
  status?: AppointmentStatus;
  chairId?: string | null;
  notify?: boolean;
}) {
  const service = await db.service.findUnique({ where: { id: input.serviceId } });
  if (!service || !service.active) throw new BookingError("This treatment is not available for booking.");
  const dateStr = istDateStr(input.startAt);
  const slots = await getAvailableSlots({ serviceId: service.id, doctorId: input.doctorId, dateStr, now: input.source === "WALK_IN" ? new Date(0) : new Date() });
  const slot = slots.find((s) => s.start.getTime() === input.startAt.getTime());
  if (!slot) throw new BookingError("Sorry, that time was just taken. Please pick another slot.");

  try {
    const appt = await db.appointment.create({
      data: {
        code: await nextAppointmentCode(),
        patientId: input.patientId,
        serviceId: service.id,
        doctorId: slot.doctorId,
        chairId: input.chairId ?? null,
        startAt: slot.start,
        endAt: slot.end,
        source: input.source,
        reason: input.reason ?? null,
        status: input.status ?? "REQUESTED",
      },
      include: { patient: { include: { account: true } }, doctor: { include: { user: true } }, service: true },
    });
    if (input.notify !== false) await sendAppointmentNotice(appt.id, appt.status === "CONFIRMED" ? "APPOINTMENT_CONFIRMED" : "APPOINTMENT_REQUESTED");
    return appt;
  } catch (e) {
    if (isOverlapViolation(e)) throw new BookingError("Sorry, that time was just taken. Please pick another slot.");
    throw e;
  }
}

export async function sendAppointmentNotice(
  appointmentId: string,
  template: "APPOINTMENT_REQUESTED" | "APPOINTMENT_CONFIRMED" | "APPOINTMENT_RESCHEDULED" | "APPOINTMENT_CANCELLED" | "REMINDER",
) {
  const a = await db.appointment.findUnique({
    where: { id: appointmentId },
    include: { patient: { include: { account: true } }, doctor: { include: { user: true } }, service: true },
  });
  if (!a) return;
  const settings = await getSettings();
  await notifyPatient(a.patient, template, {
    name: a.patient.firstName,
    code: a.code,
    when: formatDateTime(a.startAt),
    service: a.service?.name,
    doctor: a.doctor ? `${a.doctor.title} ${a.doctor.user.name}` : undefined,
    address: fullAddress(settings),
  });
}

/** Staff: change status. Handles check-in token and completion timestamps. */
export async function setAppointmentStatus(id: string, status: AppointmentStatus, extra: { cancelReason?: string } = {}) {
  const appt = await db.appointment.findUniqueOrThrow({ where: { id } });
  const data: Prisma.AppointmentUpdateInput = { status };
  if (status === "CHECKED_IN" && !appt.tokenNumber) {
    data.tokenNumber = await nextToken(istDateStr(appt.startAt));
    data.checkedInAt = new Date();
  }
  if (status === "COMPLETED") data.completedAt = new Date();
  if (status === "CANCELLED") data.cancelReason = extra.cancelReason ?? null;
  const updated = await db.appointment.update({ where: { id }, data });
  if (status === "CONFIRMED" && appt.status !== "CONFIRMED") await sendAppointmentNotice(id, "APPOINTMENT_CONFIRMED");
  if (status === "CANCELLED" && appt.status !== "CANCELLED") await sendAppointmentNotice(id, "APPOINTMENT_CANCELLED");
  return updated;
}

/** Move an appointment to a new start time (and optionally doctor/chair). DB constraint guards overlaps. */
export async function rescheduleAppointment(id: string, input: { startAt: Date; doctorId?: string | null; chairId?: string | null; notify?: boolean }) {
  const appt = await db.appointment.findUniqueOrThrow({ where: { id }, include: { service: true } });
  const duration = appt.endAt.getTime() - appt.startAt.getTime();
  try {
    const updated = await db.appointment.update({
      where: { id },
      data: {
        startAt: input.startAt,
        endAt: new Date(input.startAt.getTime() + duration),
        ...(input.doctorId !== undefined ? { doctorId: input.doctorId } : {}),
        ...(input.chairId !== undefined ? { chairId: input.chairId } : {}),
        reminder24Sent: false,
        reminder2Sent: false,
      },
    });
    if (input.notify !== false && updated.startAt.getTime() !== appt.startAt.getTime()) await sendAppointmentNotice(id, "APPOINTMENT_RESCHEDULED");
    return updated;
  } catch (e) {
    if (isOverlapViolation(e)) throw new BookingError("That doctor or chair is already booked at this time.");
    throw e;
  }
}

/** Staff: allocate doctor and/or chair without changing time. */
export async function allocateAppointment(id: string, input: { doctorId?: string | null; chairId?: string | null }) {
  try {
    return await db.appointment.update({ where: { id }, data: input });
  } catch (e) {
    if (isOverlapViolation(e)) throw new BookingError("That doctor or chair is already booked at this time.");
    throw e;
  }
}

export function patientDisplayName(p: { firstName: string; lastName?: string | null }) {
  return fullName(p);
}
