import type { Gender, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { nextPatientCode } from "@/server/codes";

/** Find the login account for a mobile number, creating it on first sign-in. */
export async function findOrCreateAccount(phone: string) {
  return db.patientAccount.upsert({ where: { phone }, create: { phone }, update: {} });
}

export type NewPatientInput = {
  accountId?: string | null;
  relation?: string;
  firstName: string;
  lastName?: string;
  phone: string;
  email?: string | null;
  dob?: Date | null;
  gender?: Gender | null;
  address?: string | null;
  city?: string | null;
  pincode?: string | null;
  bloodGroup?: string | null;
  occupation?: string | null;
  emergencyName?: string | null;
  emergencyPhone?: string | null;
  referredBy?: string | null;
  notes?: string | null;
  registrationComplete?: boolean;
};

export async function createPatient(input: NewPatientInput) {
  return db.patient.create({
    data: {
      patientCode: await nextPatientCode(),
      relation: input.relation ?? "Self",
      firstName: input.firstName,
      lastName: input.lastName ?? "",
      phone: input.phone,
      email: input.email,
      dob: input.dob,
      gender: input.gender,
      address: input.address,
      city: input.city ?? "Hosur",
      pincode: input.pincode,
      bloodGroup: input.bloodGroup,
      occupation: input.occupation,
      emergencyName: input.emergencyName,
      emergencyPhone: input.emergencyPhone,
      referredBy: input.referredBy,
      notes: input.notes,
      registrationComplete: input.registrationComplete ?? false,
      accountId: input.accountId ?? undefined,
    },
  });
}

/**
 * For guest web bookings: reuse the account's "Self" patient if one exists,
 * otherwise create a minimal patient record that is completed later via the portal admission form.
 */
export async function findOrCreateSelfPatient(accountId: string, phone: string, name: string) {
  const existing = await db.patient.findFirst({ where: { accountId, relation: "Self", deletedAt: null }, orderBy: { createdAt: "asc" } });
  if (existing) return existing;
  const [firstName, ...rest] = name.trim().split(/\s+/);
  return createPatient({ accountId, phone, firstName: firstName || "Patient", lastName: rest.join(" "), relation: "Self" });
}

export type MedicalHistoryInput = Omit<Prisma.MedicalHistoryUncheckedCreateInput, "id" | "patientId" | "updatedAt">;

export async function saveMedicalHistory(patientId: string, data: MedicalHistoryInput) {
  return db.medicalHistory.upsert({ where: { patientId }, create: { patientId, ...data }, update: data });
}

/** Search active patients by name, phone or patient code (staff use). */
export async function searchPatients(q: string, take = 20, skip = 0) {
  const term = q.trim();
  const where: Prisma.PatientWhereInput = {
    deletedAt: null,
    ...(term
      ? {
          OR: [
            { firstName: { contains: term, mode: "insensitive" } },
            { lastName: { contains: term, mode: "insensitive" } },
            { phone: { contains: term.replace(/\D/g, "") || term } },
            { patientCode: { contains: term, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const [items, total] = await Promise.all([
    db.patient.findMany({ where, orderBy: { createdAt: "desc" }, take, skip }),
    db.patient.count({ where }),
  ]);
  return { items, total };
}

export const CONDITIONS = [
  "Diabetes",
  "High blood pressure",
  "Heart condition",
  "Asthma",
  "Thyroid disorder",
  "Epilepsy",
  "Kidney disease",
  "Liver disease",
  "HIV / Hepatitis",
  "Cancer treatment",
] as const;

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;
export const RELATIONS = ["Self", "Spouse", "Son", "Daughter", "Father", "Mother", "Other"] as const;
