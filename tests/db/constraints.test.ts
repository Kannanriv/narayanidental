import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Exercises the Postgres exclusion constraints on "Appointment" against the real local DB.
 * Every row created here carries a random suffix and is removed in afterAll.
 */
const db = new PrismaClient();
const tag = `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
let n = 0;
const code = () => `APT-TEST-${tag}-${++n}`;

// Far-future window so tests never collide with seeded appointments.
const base = new Date(Date.UTC(2099, 0, 5, 4, 0));
const at = (min: number) => new Date(base.getTime() + min * 60_000);

let userIds: string[] = [];
let doctorA = "";
let doctorB = "";
let chairId = "";
let patientId = "";

beforeAll(async () => {
  const mkDoctor = async (k: string) => {
    const user = await db.user.create({
      data: { name: `Test ${k}`, email: `${tag}-${k}@test.invalid`, passwordHash: "x", role: "DOCTOR" },
    });
    userIds.push(user.id);
    const doc = await db.doctor.create({ data: { userId: user.id, slug: `${tag}-${k}`, specialization: "Test", qualifications: "BDS" } });
    return doc.id;
  };
  doctorA = await mkDoctor("a");
  doctorB = await mkDoctor("b");
  chairId = (await db.chair.create({ data: { name: `Test chair ${tag}` } })).id;
  patientId = (await db.patient.create({ data: { patientCode: `TEST-${tag}`, firstName: "Test", phone: "9000000000" } })).id;
});

afterAll(async () => {
  await db.appointment.deleteMany({ where: { code: { startsWith: `APT-TEST-${tag}` } } });
  await db.patient.deleteMany({ where: { id: patientId } });
  await db.chair.deleteMany({ where: { id: chairId } });
  await db.user.deleteMany({ where: { id: { in: userIds } } }); // cascades to Doctor
  userIds = [];
  await db.$disconnect();
});

const appt = (data: { doctorId?: string | null; chairId?: string | null; start: number; end: number; status?: "CONFIRMED" | "CANCELLED" | "NO_SHOW" }) =>
  db.appointment.create({
    data: {
      code: code(),
      patientId,
      doctorId: data.doctorId ?? null,
      chairId: data.chairId ?? null,
      startAt: at(data.start),
      endAt: at(data.end),
      status: data.status ?? "CONFIRMED",
    },
  });

describe("appointment double-booking constraints", () => {
  it("rejects two overlapping active appointments for the same doctor", async () => {
    await appt({ doctorId: doctorA, start: 0, end: 30 });
    await expect(appt({ doctorId: doctorA, start: 15, end: 45 })).rejects.toThrow(/appointment_doctor_no_overlap|exclusion/i);
  });

  it("allows back-to-back appointments and different doctors at the same time", async () => {
    await expect(appt({ doctorId: doctorA, start: 30, end: 60 })).resolves.toBeTruthy();
    await expect(appt({ doctorId: doctorB, start: 0, end: 30 })).resolves.toBeTruthy();
  });

  it("rejects two overlapping active appointments in the same chair", async () => {
    await appt({ chairId, start: 120, end: 180 });
    await expect(appt({ chairId, start: 150, end: 210 })).rejects.toThrow(/appointment_chair_no_overlap|exclusion/i);
  });

  it("allows an overlapping CANCELLED or NO_SHOW appointment", async () => {
    await appt({ doctorId: doctorB, chairId, start: 300, end: 360 });
    await expect(appt({ doctorId: doctorB, chairId, start: 300, end: 360, status: "CANCELLED" })).resolves.toBeTruthy();
    await expect(appt({ doctorId: doctorB, chairId, start: 320, end: 340, status: "NO_SHOW" })).resolves.toBeTruthy();
  });
});
