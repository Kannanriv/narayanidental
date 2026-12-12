import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { ACTIVE_STATUSES, sendAppointmentNotice } from "@/server/appointments/service";
import { notifyPatient } from "@/server/notify";
import { siteUrl } from "@/server/settings";

/**
 * Scheduled patient messaging: appointment reminders, review requests and recall nudges.
 *
 * Run by GET/POST /api/cron/reminders (Bearer CRON_SECRET) every 15 minutes. Every section is
 * idempotent (flags / notification history) and bounded (BATCH rows per run), so overlapping or
 * repeated runs never double-send and a backlog drains over successive runs.
 */
const BATCH = 200;
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export type ReminderRunResult = {
  reminders24: number;
  reminders2: number;
  reviewRequests: number;
  recalls: number;
  errors: number;
};

export async function runReminders(now: Date = new Date()): Promise<ReminderRunResult> {
  const result: ReminderRunResult = { reminders24: 0, reminders2: 0, reviewRequests: 0, recalls: 0, errors: 0 };

  const sections: [keyof Omit<ReminderRunResult, "errors">, () => Promise<{ sent: number; errors: number }>][] = [
    ["reminders24", () => sendAppointmentReminders(now, "reminder24Sent", 20, 28)],
    ["reminders2", () => sendAppointmentReminders(now, "reminder2Sent", 1.5, 2.5)],
    ["reviewRequests", () => sendReviewRequests(now)],
    ["recalls", () => sendRecalls(now)],
  ];

  // Sections are independent: one failing must not stop the others.
  for (const [key, run] of sections) {
    try {
      const r = await run();
      result[key] = r.sent;
      result.errors += r.errors;
    } catch (e) {
      result.errors += 1;
      console.error(`[cron] reminders section ${key} failed:`, e instanceof Error ? e.message : e);
    }
  }
  return result;
}

/** Appointment reminders for REQUESTED/CONFIRMED appointments starting between now+fromH and now+toH. */
export async function sendAppointmentReminders(
  now: Date,
  flag: "reminder24Sent" | "reminder2Sent",
  fromHours: number,
  toHours: number,
) {
  const due = await db.appointment.findMany({
    where: {
      status: { in: ["REQUESTED", "CONFIRMED"] },
      [flag]: false,
      startAt: { gte: new Date(now.getTime() + fromHours * HOUR), lte: new Date(now.getTime() + toHours * HOUR) },
      patient: { deletedAt: null },
    },
    select: { id: true },
    orderBy: { startAt: "asc" },
    take: BATCH,
  });

  let sent = 0;
  let errors = 0;
  for (const { id } of due) {
    // Claim the flag first (conditional update) so concurrent runs can't both send.
    const claimed = await db.appointment.updateMany({ where: { id, [flag]: false }, data: { [flag]: true } });
    if (claimed.count !== 1) continue;
    try {
      await sendAppointmentNotice(id, "REMINDER");
      sent++;
    } catch (e) {
      errors++;
      console.error(`[cron] reminder failed for appointment ${id}:`, e instanceof Error ? e.message : e);
    }
  }
  return { sent, errors };
}

/** Completed between `from` and `to` (completedAt, falling back to endAt when completedAt is missing). */
function completedBetween(from: Date, to: Date): Prisma.AppointmentWhereInput {
  return {
    status: "COMPLETED",
    OR: [{ completedAt: { gte: from, lte: to } }, { completedAt: null, endAt: { gte: from, lte: to } }],
  };
}

function completedAfter(after: Date): Prisma.AppointmentWhereInput {
  return {
    status: "COMPLETED",
    OR: [{ completedAt: { gt: after } }, { completedAt: null, endAt: { gt: after } }],
  };
}

/** Patient ids (from `ids`) that already received `template` since `since`. */
async function recentlyNotified(ids: string[], template: string, since: Date) {
  if (ids.length === 0) return new Set<string>();
  const rows = await db.notification.findMany({
    where: { patientId: { in: ids }, template, createdAt: { gte: since } },
    select: { patientId: true },
    distinct: ["patientId"],
  });
  return new Set(rows.map((r) => r.patientId).filter((x): x is string => !!x));
}

/** Review request 2–26 hours after a completed visit, at most once per patient per 30 days. */
export async function sendReviewRequests(now: Date) {
  const patients = await db.patient.findMany({
    where: {
      deletedAt: null,
      appointments: { some: completedBetween(new Date(now.getTime() - 26 * HOUR), new Date(now.getTime() - 2 * HOUR)) },
    },
    include: { account: true },
    orderBy: { id: "asc" },
    take: BATCH,
  });
  const skip = await recentlyNotified(
    patients.map((p) => p.id),
    "REVIEW_REQUEST",
    new Date(now.getTime() - 30 * DAY),
  );

  let sent = 0;
  let errors = 0;
  const link = `${siteUrl()}/portal/review`;
  for (const p of patients) {
    if (skip.has(p.id)) continue;
    try {
      await notifyPatient(p, "REVIEW_REQUEST", { name: p.firstName, link });
      sent++;
    } catch (e) {
      errors++;
      console.error(`[cron] review request failed for patient ${p.id}:`, e instanceof Error ? e.message : e);
    }
  }
  return { sent, errors };
}

/**
 * Six-month recall: last completed visit 180–187 days ago, nothing booked ahead,
 * and no RECALL message in the last 60 days.
 */
export async function sendRecalls(now: Date) {
  const windowStart = new Date(now.getTime() - 187 * DAY);
  const windowEnd = new Date(now.getTime() - 180 * DAY);
  const patients = await db.patient.findMany({
    where: {
      deletedAt: null,
      appointments: {
        some: completedBetween(windowStart, windowEnd),
        none: {
          OR: [completedAfter(windowEnd), { status: { in: ACTIVE_STATUSES }, startAt: { gt: now } }],
        },
      },
    },
    include: { account: true },
    orderBy: { id: "asc" },
    take: BATCH,
  });
  const skip = await recentlyNotified(
    patients.map((p) => p.id),
    "RECALL",
    new Date(now.getTime() - 60 * DAY),
  );

  let sent = 0;
  let errors = 0;
  const link = `${siteUrl()}/book`;
  for (const p of patients) {
    if (skip.has(p.id)) continue;
    try {
      await notifyPatient(p, "RECALL", { name: p.firstName, link });
      sent++;
    } catch (e) {
      errors++;
      console.error(`[cron] recall failed for patient ${p.id}:`, e instanceof Error ? e.message : e);
    }
  }
  return { sent, errors };
}
