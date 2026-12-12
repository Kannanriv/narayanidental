import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const db = {
  appointment: { findMany: vi.fn(), updateMany: vi.fn() },
  patient: { findMany: vi.fn() },
  notification: { findMany: vi.fn() },
};
vi.mock("@/lib/db", () => ({ db }));
const sendAppointmentNotice = vi.fn();
vi.mock("@/server/appointments/service", () => ({
  sendAppointmentNotice,
  ACTIVE_STATUSES: ["REQUESTED", "CONFIRMED", "CHECKED_IN", "IN_PROGRESS"],
}));
const notifyPatient = vi.fn();
vi.mock("@/server/notify", () => ({ notifyPatient }));
vi.mock("@/server/settings", () => ({ siteUrl: () => "https://clinic.test" }));

const svc = await import("@/server/reminders/service");

const NOW = new Date("2026-10-25T06:00:00Z");
const H = 3600_000;
const D = 24 * H;

beforeEach(() => {
  vi.resetAllMocks();
  db.appointment.findMany.mockResolvedValue([]);
  db.appointment.updateMany.mockResolvedValue({ count: 1 });
  db.patient.findMany.mockResolvedValue([]);
  db.notification.findMany.mockResolvedValue([]);
});

describe("sendAppointmentReminders", () => {
  it("queries the 20–28h window for unflagged REQUESTED/CONFIRMED appointments, bounded", async () => {
    await svc.sendAppointmentReminders(NOW, "reminder24Sent", 20, 28);
    const args = db.appointment.findMany.mock.calls[0][0];
    expect(args.where.status).toEqual({ in: ["REQUESTED", "CONFIRMED"] });
    expect(args.where.reminder24Sent).toBe(false);
    expect(args.where.startAt.gte).toEqual(new Date(NOW.getTime() + 20 * H));
    expect(args.where.startAt.lte).toEqual(new Date(NOW.getTime() + 28 * H));
    expect(args.take).toBe(200);
  });

  it("claims the flag before sending and skips appointments claimed by a concurrent run", async () => {
    db.appointment.findMany.mockResolvedValue([{ id: "a1" }, { id: "a2" }]);
    db.appointment.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
    const r = await svc.sendAppointmentReminders(NOW, "reminder2Sent", 1.5, 2.5);
    expect(db.appointment.updateMany).toHaveBeenCalledWith({ where: { id: "a1", reminder2Sent: false }, data: { reminder2Sent: true } });
    expect(sendAppointmentNotice).toHaveBeenCalledTimes(1);
    expect(sendAppointmentNotice).toHaveBeenCalledWith("a1", "REMINDER");
    expect(r).toEqual({ sent: 1, errors: 0 });
  });

  it("counts send failures without throwing", async () => {
    db.appointment.findMany.mockResolvedValue([{ id: "a1" }]);
    sendAppointmentNotice.mockRejectedValue(new Error("boom"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await svc.sendAppointmentReminders(NOW, "reminder24Sent", 20, 28)).toEqual({ sent: 0, errors: 1 });
  });
});

describe("sendReviewRequests", () => {
  it("skips patients with a REVIEW_REQUEST in the last 30 days and sends the review link", async () => {
    const p1 = { id: "p1", firstName: "Priya", phone: "9876543210", account: null };
    const p2 = { id: "p2", firstName: "Raj", phone: "9876501234", account: null };
    db.patient.findMany.mockResolvedValue([p1, p2]);
    db.notification.findMany.mockResolvedValue([{ patientId: "p2" }]);

    const r = await svc.sendReviewRequests(NOW);
    expect(r).toEqual({ sent: 1, errors: 0 });
    expect(notifyPatient).toHaveBeenCalledWith(p1, "REVIEW_REQUEST", { name: "Priya", link: "https://clinic.test/portal/review" });

    const nWhere = db.notification.findMany.mock.calls[0][0].where;
    expect(nWhere).toMatchObject({ template: "REVIEW_REQUEST", patientId: { in: ["p1", "p2"] } });
    expect(nWhere.createdAt.gte).toEqual(new Date(NOW.getTime() - 30 * D));

    const pArgs = db.patient.findMany.mock.calls[0][0];
    const some = pArgs.where.appointments.some;
    expect(some.status).toBe("COMPLETED");
    expect(some.OR[0].completedAt).toEqual({ gte: new Date(NOW.getTime() - 26 * H), lte: new Date(NOW.getTime() - 2 * H) });
    expect(some.OR[1]).toMatchObject({ completedAt: null, endAt: { gte: new Date(NOW.getTime() - 26 * H) } });
    expect(pArgs.where.deletedAt).toBeNull();
    expect(pArgs.take).toBe(200);
  });
});

describe("sendRecalls", () => {
  it("targets 180–187 days since last completed visit, excludes later visits / future bookings, 60-day dedupe", async () => {
    const p1 = { id: "p1", firstName: "Priya", phone: "9876543210", account: { smsOptIn: true, whatsappOptIn: false } };
    db.patient.findMany.mockResolvedValue([p1]);

    const r = await svc.sendRecalls(NOW);
    expect(r).toEqual({ sent: 1, errors: 0 });
    expect(notifyPatient).toHaveBeenCalledWith(p1, "RECALL", { name: "Priya", link: "https://clinic.test/book" });

    const appts = db.patient.findMany.mock.calls[0][0].where.appointments;
    expect(appts.some.OR[0].completedAt).toEqual({ gte: new Date(NOW.getTime() - 187 * D), lte: new Date(NOW.getTime() - 180 * D) });
    const [later, future] = appts.none.OR;
    expect(later.status).toBe("COMPLETED");
    expect(later.OR[0].completedAt).toEqual({ gt: new Date(NOW.getTime() - 180 * D) });
    expect(future).toEqual({ status: { in: ["REQUESTED", "CONFIRMED", "CHECKED_IN", "IN_PROGRESS"] }, startAt: { gt: NOW } });

    const nWhere = db.notification.findMany.mock.calls[0][0].where;
    expect(nWhere.template).toBe("RECALL");
    expect(nWhere.createdAt.gte).toEqual(new Date(NOW.getTime() - 60 * D));
  });
});

describe("runReminders", () => {
  it("returns per-section counts and isolates a failing section", async () => {
    db.appointment.findMany.mockRejectedValueOnce(new Error("db hiccup")).mockResolvedValueOnce([{ id: "a9" }]);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await svc.runReminders(NOW);
    expect(r).toEqual({ reminders24: 0, reminders2: 1, reviewRequests: 0, recalls: 0, errors: 1 });
  });
});
