import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const visit = {
  id: "v1",
  date: new Date("2026-12-01T06:00:00Z"),
  appointmentId: null,
  chiefComplaint: "Pain lower left",
  diagnosis: "Caries 36",
  treatmentDone: "Filling",
  clinicalNotes: "INTERNAL: patient anxious, consider sedation",
  bp: "150/95",
  pulse: "88",
  nextVisitNote: null,
  followUpDate: null,
  doctor: { title: "Dr.", user: { name: "Narayani" } },
  appointment: null,
  prescriptions: [],
  documents: [],
  toothRecords: [],
};

const db = {
  visit: { findMany: vi.fn() },
  toothRecord: { findMany: vi.fn() },
  treatmentPlan: { findMany: vi.fn() },
  patient: { findFirst: vi.fn() },
  appointment: { findMany: vi.fn() },
  prescription: { findMany: vi.fn() },
  document: { findMany: vi.fn() },
  invoice: { findMany: vi.fn() },
};
vi.mock("@/lib/db", () => ({ db }));

const session = { getStaff: vi.fn(), getPatientAccount: vi.fn() };
vi.mock("@/server/auth/session", () => session);

const { GET: patientHistory } = await import("@/app/api/mobile/v1/patient/history/route");
const { GET: staffPatient } = await import("@/app/api/mobile/v1/staff/patients/[id]/route");

const me = { id: "me", relation: "Self", registrationComplete: true, deletedAt: null, createdAt: new Date() };

beforeEach(() => {
  vi.resetAllMocks();
  for (const m of Object.values(db)) for (const fn of Object.values(m)) fn.mockResolvedValue([]);
  db.visit.findMany.mockResolvedValue([visit]);
  db.patient.findFirst.mockResolvedValue({
    id: "me",
    firstName: "Priya",
    lastName: "Raman",
    patientCode: "NDC-00001",
    phone: "9876543210",
    dob: null,
    gender: "FEMALE",
    medicalHistory: null,
    createdAt: new Date(),
    passwordHash: "should-never-leak",
  });
});

describe("patient-facing history", () => {
  it("never sends internal clinical notes or vitals to the patient", async () => {
    session.getPatientAccount.mockResolvedValue({ id: "acc", patients: [me] });
    const res = await patientHistory(new Request("http://x/api/mobile/v1/patient/history"), { params: Promise.resolve({}) });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.visits[0].diagnosis).toBe("Caries 36");
    const text = JSON.stringify(body);
    expect(text).not.toContain("INTERNAL");
    expect(text).not.toContain("150/95");
  });

  it("401 without a patient session", async () => {
    const res = await patientHistory(new Request("http://x/api/mobile/v1/patient/history"), { params: Promise.resolve({}) });
    expect(res.status).toBe(401);
  });

  it("404 for a family member id from another account", async () => {
    session.getPatientAccount.mockResolvedValue({ id: "acc", patients: [me] });
    const res = await patientHistory(new Request("http://x/api/mobile/v1/patient/history?p=not-mine"), { params: Promise.resolve({}) });
    expect(res.status).toBe(404);
    expect(db.visit.findMany).not.toHaveBeenCalled();
  });
});

describe("staff patient 360 follows the role", () => {
  const call = () => staffPatient(new Request("http://x/api/mobile/v1/staff/patients/me"), { params: Promise.resolve({ id: "me" }) });

  it("front desk gets no clinical records but does get billing", async () => {
    session.getStaff.mockResolvedValue({ id: "u", role: "RECEPTIONIST", doctor: null });
    const body = await (await call()).json();
    expect(db.visit.findMany).not.toHaveBeenCalled();
    expect(body.visits).toEqual([]);
    expect(body.balanceDue).toBe(0);
    expect(JSON.stringify(body)).not.toContain("should-never-leak");
  });

  it("doctors get clinical notes but no billing", async () => {
    session.getStaff.mockResolvedValue({ id: "u", role: "DOCTOR", doctor: { id: "d1" } });
    const body = await (await call()).json();
    expect(body.visits[0].clinicalNotes).toContain("INTERNAL");
    expect(body.balanceDue).toBeNull();
    expect(db.invoice.findMany).not.toHaveBeenCalled();
  });

  it("accounts staff can't open patient records", async () => {
    session.getStaff.mockResolvedValue({ id: "u", role: "ACCOUNTANT", doctor: null });
    expect((await call()).status).toBe(403);
  });
});
