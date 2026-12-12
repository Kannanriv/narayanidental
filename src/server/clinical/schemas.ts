import { z } from "zod";
import { normalizePhone } from "@/lib/utils";
import { phoneSchema } from "@/lib/validators";
import { TOOTH_CONDITIONS, isValidTooth } from "./dental-chart";
import { DOCUMENT_TYPES } from "./format";

const text = (max = 500) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters`)
    .optional()
    .transform((v) => (v ? v : null));

const dateStr = (msg = "Enter a valid date") =>
  z
    .string()
    .trim()
    .optional()
    .transform((v, ctx) => {
      if (!v) return null;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(`${v}T00:00:00Z`))) {
        ctx.addIssue({ code: "custom", message: msg });
        return z.NEVER;
      }
      return v;
    });

const optPhone = z
  .string()
  .trim()
  .optional()
  .transform((v, ctx) => {
    if (!v) return null;
    const p = normalizePhone(v);
    if (!p) {
      ctx.addIssue({ code: "custom", message: "Enter a valid 10-digit mobile number" });
      return z.NEVER;
    }
    return p;
  });

/** Staff admission / profile edit. Lighter than the portal admission: the desk often only has name, phone and age. */
export const staffPatientSchema = z.object({
  firstName: z.string().trim().min(1, "Enter the first name").max(60),
  lastName: z.string().trim().max(60).default(""),
  phone: phoneSchema,
  relation: z.string().trim().max(30).default("Self"),
  gender: z
    .enum(["MALE", "FEMALE", "OTHER", ""])
    .optional()
    .transform((v) => (v ? v : null)),
  dob: dateStr("Enter a valid date of birth").refine((v) => !v || v < new Date().toISOString().slice(0, 10), "Date of birth must be in the past"),
  age: z
    .string()
    .trim()
    .optional()
    .transform((v, ctx) => {
      if (!v) return null;
      const n = Number(v);
      if (!Number.isInteger(n) || n < 0 || n > 120) {
        ctx.addIssue({ code: "custom", message: "Enter age in years (0–120)" });
        return z.NEVER;
      }
      return n;
    }),
  email: z.union([z.literal(""), z.email("Enter a valid email")]).optional().transform((v) => v || null),
  bloodGroup: text(5),
  address: text(300),
  city: text(60),
  pincode: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || /^\d{6}$/.test(v), "Enter a 6-digit PIN code")
    .transform((v) => v || null),
  occupation: text(80),
  emergencyName: text(80),
  emergencyPhone: optPhone,
  referredBy: text(80),
  notes: text(2000),
});

export const medicalHistorySchema = z.object({
  conditions: z.array(z.string().trim().max(60)).max(20).default([]),
  allergies: text(500),
  medications: text(500),
  pastDentalHistory: text(1000),
  pregnant: z.boolean().default(false),
  smoker: z.boolean().default(false),
  alcohol: z.boolean().default(false),
  bleedingDisorder: z.boolean().default(false),
  consentSigned: z.boolean().default(false),
  consentName: text(100),
});

export const visitSchema = z.object({
  date: dateStr("Enter the visit date"),
  chiefComplaint: text(500),
  diagnosis: text(1000),
  treatmentDone: text(2000),
  clinicalNotes: text(4000),
  bp: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || /^\d{2,3}\s*\/\s*\d{2,3}$/.test(v), "Enter BP like 120/80")
    .transform((v) => (v ? v.replace(/\s+/g, "") : null)),
  pulse: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || /^\d{2,3}$/.test(v), "Enter pulse in beats per minute")
    .transform((v) => v || null),
  nextVisitNote: text(500),
  followUpDate: dateStr("Enter a valid follow-up date"),
  appointmentId: text(40),
  doctorId: text(40),
});

export const toothRecordSchema = z.object({
  tooth: z.coerce.number().int().refine(isValidTooth, "Select a tooth on the chart"),
  condition: z.enum(TOOTH_CONDITIONS, { message: "Choose a condition" }),
  procedure: text(200),
  notes: text(1000),
  visitId: text(40),
});

export const planItemSchema = z.object({
  serviceId: z.string().max(40).nullish().transform((v) => v || null),
  description: z.string().trim().min(1, "Describe each item").max(300),
  tooth: z.string().trim().max(40).nullish().transform((v) => v || null),
  sitting: z.coerce.number().int().min(1).max(50).default(1),
  /** Rupees as typed by staff; stored as paise. */
  costRupees: z.coerce.number().min(0, "Cost can't be negative").max(10_000_000),
});

export const planSchema = z.object({
  title: z.string().trim().min(2, "Give the plan a title").max(150),
  notes: text(2000),
  doctorId: text(40),
  items: z.array(planItemSchema).min(1, "Add at least one item").max(40),
});

export const rxItemSchema = z.object({
  medicine: z.string().trim().min(1, "Enter the medicine").max(150),
  dosage: z.string().trim().min(1, "Enter the dosage, e.g. 1-0-1").max(60),
  duration: z.string().trim().min(1, "Enter the duration").max(60),
  instructions: z.string().trim().max(200).nullish().transform((v) => v || null),
});

export const prescriptionSchema = z.object({
  advice: text(2000),
  visitId: text(40),
  doctorId: text(40),
  items: z.array(rxItemSchema).min(1, "Add at least one medicine").max(25),
});

export const documentSchema = z.object({
  type: z.enum(DOCUMENT_TYPES, { message: "Choose a document type" }),
  title: z.string().trim().min(2, "Give the document a title").max(150),
  sharedWithPatient: z.boolean().default(false),
  visitId: text(40),
});
