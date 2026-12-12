import { z } from "zod";
import { normalizePhone } from "@/lib/utils";

export const phoneSchema = z
  .string()
  .trim()
  .transform((v, ctx) => {
    const p = normalizePhone(v);
    if (!p) {
      ctx.addIssue({ code: "custom", message: "Enter a valid 10-digit mobile number" });
      return z.NEVER;
    }
    return p;
  });

export const otpSchema = z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code");

const optionalText = (max = 500) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));

export const enquirySchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(100),
  phone: phoneSchema,
  email: z.union([z.literal(""), z.email("Enter a valid email")]).optional().transform((v) => v || null),
  subject: optionalText(150),
  message: z.string().trim().min(5, "Tell us a little more").max(2000),
});

export const admissionSchema = z.object({
  firstName: z.string().trim().min(1, "Enter first name").max(60),
  lastName: z.string().trim().max(60).default(""),
  relation: z.string().trim().max(30).default("Self"),
  dob: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter date of birth")
    .refine((s) => new Date(s) < new Date(), "Date of birth must be in the past"),
  gender: z.enum(["MALE", "FEMALE", "OTHER"], { message: "Select gender" }),
  email: z.union([z.literal(""), z.email("Enter a valid email")]).optional().transform((v) => v || null),
  bloodGroup: optionalText(5),
  address: z.string().trim().min(5, "Enter your address").max(300),
  city: z.string().trim().min(2).max(60).default("Hosur"),
  pincode: z.string().trim().regex(/^\d{6}$/, "Enter a 6-digit PIN code"),
  occupation: optionalText(80),
  emergencyName: optionalText(80),
  emergencyPhone: z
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
    }),
  referredBy: optionalText(80),
  // medical history
  conditions: z.array(z.string().max(60)).max(20).default([]),
  allergies: optionalText(500),
  medications: optionalText(500),
  pastDentalHistory: optionalText(1000),
  pregnant: z.boolean().default(false),
  smoker: z.boolean().default(false),
  alcohol: z.boolean().default(false),
  bleedingDisorder: z.boolean().default(false),
  consent: z.literal(true, { message: "Please accept the consent to continue" }),
  consentName: z.string().trim().min(2, "Type your full name as signature").max(100),
});

export type AdmissionInput = z.infer<typeof admissionSchema>;

export const bookingSchema = z.object({
  serviceId: z.string().min(1, "Choose a treatment"),
  doctorId: z
    .string()
    .optional()
    .transform((v) => (v && v !== "any" ? v : null)),
  startAt: z.iso.datetime({ message: "Choose a time slot" }),
  reason: optionalText(500),
});

export const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1, "Choose a rating").max(5),
  title: optionalText(120),
  text: z.string().trim().min(10, "Write at least a sentence about your experience").max(2000),
  serviceId: z
    .string()
    .optional()
    .transform((v) => v || null),
});

/** Flatten zod errors to { field: message } for forms. */
export function fieldErrors(error: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export type ActionState = { ok?: boolean; error?: string; message?: string; fields?: Record<string, string> } | null;
