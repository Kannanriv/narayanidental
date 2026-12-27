"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { addDays, istDateStr, isValidDateStr, minutesToLabel } from "@/lib/time";
import { otpSchema, phoneSchema } from "@/lib/validators";
import { requestOtp, verifyOtp, type OtpChannel } from "@/server/auth/otp";
import { createPatientSession, getPatientAccount, requirePatient } from "@/server/auth/session";
import { createInvoice } from "@/server/billing/service";
import { findOrCreateAccount, findOrCreateSelfPatient } from "@/server/patients/service";
import { fullAddress, getSettings } from "@/server/settings";
import { BookingError, bookAppointment, getAvailabilityStrip, getAvailableSlots } from "./service";

/*
 * Booking wizard server actions (public /book and portal /portal/book).
 * Every input is re-validated here; ids and times from the browser are never trusted.
 */

export type DayAvailability = { dateStr: string; count: number };
export type SlotOption = { startISO: string; label: string; doctorId: string; startMin: number };

export type BookingConfirmation = {
  code: string;
  status: string;
  startISO: string;
  endISO: string;
  serviceName: string;
  doctorName: string | null;
  patientName: string;
  clinicName: string;
  address: string;
  phone: string;
  advanceRupees: number;
  /** Set when a booking advance is due: where to pay it. */
  payUrl: string | null;
};

export type BookResult =
  | { ok: true; booking: BookingConfirmation }
  | { ok: false; error: string; field?: string; slotTaken?: boolean; needsCode?: boolean };

export type OtpResult = { ok: true; phone: string; channel: OtpChannel; devCode?: string } | { ok: false; error: string };

const BOOKING_WINDOW_DAYS = 14;
const idSchema = z.string().trim().min(1).max(40);

async function validService(serviceId: unknown) {
  const id = idSchema.safeParse(serviceId);
  if (!id.success) return null;
  return db.service.findFirst({ where: { id: id.data, active: true, bookable: true } });
}

/** Returns the validated doctor id, null for "any doctor", or false when the id is invalid. */
async function validDoctor(doctorId: unknown): Promise<string | null | false> {
  if (doctorId === null || doctorId === undefined || doctorId === "" || doctorId === "any") return null;
  const id = idSchema.safeParse(doctorId);
  if (!id.success) return false;
  const doctor = await db.doctor.findFirst({ where: { id: id.data, user: { active: true } }, select: { id: true } });
  return doctor ? doctor.id : false;
}

function inWindow(dateStr: string) {
  const today = istDateStr();
  return dateStr >= today && dateStr <= addDays(today, BOOKING_WINDOW_DAYS + 7);
}

/** 14-day date strip with the number of open slots per day. */
export async function getAvailabilityAction(serviceId: string, doctorId: string | null): Promise<DayAvailability[]> {
  const service = await validService(serviceId);
  const doctor = await validDoctor(doctorId);
  if (!service || doctor === false) return [];
  return getAvailabilityStrip(service.id, doctor, BOOKING_WINDOW_DAYS);
}

/** Open slots on one IST date. */
export async function getSlotsAction(serviceId: string, doctorId: string | null, dateStr: string): Promise<SlotOption[]> {
  const service = await validService(serviceId);
  const doctor = await validDoctor(doctorId);
  if (!service || doctor === false || typeof dateStr !== "string" || !isValidDateStr(dateStr) || !inWindow(dateStr)) return [];
  const slots = await getAvailableSlots({ serviceId: service.id, doctorId: doctor, dateStr });
  return slots.map((s) => ({ startISO: s.start.toISOString(), label: minutesToLabel(s.startMin), doctorId: s.doctorId, startMin: s.startMin }));
}

/** Sends a 6-digit code to verify a guest's mobile number before booking. */
export async function sendBookingOtpAction(phone: string): Promise<OtpResult> {
  const parsed = phoneSchema.safeParse(typeof phone === "string" ? phone : "");
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const res = await requestOtp(parsed.data);
  if (!res.ok) return { ok: false, error: res.error };
  return { ok: true, phone: parsed.data, channel: res.channel, devCode: res.devCode };
}

const slotInput = z.object({
  serviceId: idSchema,
  doctorId: z.string().trim().max(40).nullable().optional(),
  startISO: z.iso.datetime({ message: "Choose a time slot" }),
  reason: z
    .string()
    .trim()
    .max(500, "Keep the note under 500 characters")
    .optional()
    .nullable()
    .transform((v) => v || null),
});

const guestInput = slotInput.extend({
  name: z.string().trim().min(2, "Enter your full name").max(100, "Name is too long"),
  phone: phoneSchema,
  code: z.string().trim().optional(),
});

async function confirmBooking(input: {
  patientId: string;
  serviceId: string;
  doctorId: string | null;
  startAt: Date;
  reason: string | null;
  source: "WEB" | "PORTAL";
}): Promise<BookResult> {
  try {
    const appt = await bookAppointment({ ...input, status: "REQUESTED" });
    const settings = await getSettings();
    let payUrl: string | null = null;
    if (settings.bookingAdvance > 0) {
      const invoice = await createInvoice({
        patientId: input.patientId,
        appointmentId: appt.id,
        isAdvance: true,
        notes: `Booking advance for ${appt.code}`,
        lines: [{ description: "Booking advance", quantity: 1, unitPrice: settings.bookingAdvance * 100, gstPercent: 0 }],
      });
      payUrl = `/portal/invoices?pay=${invoice.id}&p=${input.patientId}`;
    }
    return {
      ok: true,
      booking: {
        code: appt.code,
        status: appt.status,
        startISO: appt.startAt.toISOString(),
        endISO: appt.endAt.toISOString(),
        serviceName: appt.service?.name ?? "Dental visit",
        doctorName: appt.doctor ? `${appt.doctor.title} ${appt.doctor.user.name}`.replace(/^(Dr\.?)\s+Dr\.?\s+/i, "$1 ") : null,
        patientName: appt.patient.firstName,
        clinicName: settings.name,
        address: fullAddress(settings),
        phone: settings.phone,
        advanceRupees: settings.bookingAdvance,
        payUrl,
      },
    };
  } catch (e) {
    if (e instanceof BookingError) return { ok: false, error: e.message, slotTaken: true };
    console.error("[booking] failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: "We couldn't save your booking. Please try again, or call us to book." };
  }
}

/**
 * Guest booking: verify the OTP, sign the guest in (creating their account and a basic patient record),
 * then request the appointment. If this browser is already signed in with the same number (e.g. after
 * a slot clash on the first attempt), the code is not needed again.
 */
export async function guestBookAction(raw: {
  serviceId: string;
  doctorId: string | null;
  startISO: string;
  name: string;
  phone: string;
  code?: string;
  reason?: string | null;
}): Promise<BookResult> {
  const parsed = guestInput.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: issue.message, field: String(issue.path[0] ?? "") };
  }
  const input = parsed.data;
  const service = await validService(input.serviceId);
  if (!service) return { ok: false, error: "This treatment can't be booked online. Please choose another or call us." };
  const doctorId = await validDoctor(input.doctorId);
  if (doctorId === false) return { ok: false, error: "That doctor isn't taking online bookings. Choose another doctor." };

  const current = await getPatientAccount();
  let accountId: string;
  if (current && current.phone === input.phone) {
    accountId = current.id;
  } else {
    const code = otpSchema.safeParse(input.code ?? "");
    if (!code.success) return { ok: false, error: code.error.issues[0].message, field: "code", needsCode: true };
    const verified = await verifyOtp(input.phone, code.data);
    if (!verified.ok) return { ok: false, error: verified.error, field: "code", needsCode: true };
    const account = await findOrCreateAccount(input.phone);
    await createPatientSession(account.id);
    accountId = account.id;
  }

  const patient = await findOrCreateSelfPatient(accountId, input.phone, input.name);
  return confirmBooking({
    patientId: patient.id,
    serviceId: service.id,
    doctorId,
    startAt: new Date(input.startISO),
    reason: input.reason,
    source: "WEB",
  });
}

/** Portal booking for the signed-in account's own (or family member's) registered patient record. */
export async function portalBookAction(raw: {
  patientId: string;
  serviceId: string;
  doctorId: string | null;
  startISO: string;
  reason?: string | null;
}): Promise<BookResult> {
  const account = await requirePatient();
  const parsed = slotInput.extend({ patientId: idSchema }).safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: issue.message, field: String(issue.path[0] ?? "") };
  }
  const input = parsed.data;
  const patient = account.patients.find((p) => p.id === input.patientId && !p.deletedAt);
  if (!patient) return { ok: false, error: "Choose who the appointment is for.", field: "patientId" };
  if (!patient.registrationComplete)
    return { ok: false, error: "Finish this family member's registration before booking.", field: "patientId" };

  const service = await validService(input.serviceId);
  if (!service) return { ok: false, error: "This treatment can't be booked online. Please choose another or call us." };
  const doctorId = await validDoctor(input.doctorId);
  if (doctorId === false) return { ok: false, error: "That doctor isn't taking online bookings. Choose another doctor." };

  return confirmBooking({
    patientId: patient.id,
    serviceId: service.id,
    doctorId,
    startAt: new Date(input.startISO),
    reason: input.reason,
    source: "PORTAL",
  });
}
