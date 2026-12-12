"use server";

import type { Role } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { bool, normalizePhone, slugify, str } from "@/lib/utils";
import type { ActionState } from "@/lib/validators";
import { requireStaff } from "@/server/auth/session";
import { hashPassword } from "@/server/auth/password";
import { audit } from "@/server/audit";
import { errorMessage, fail, invalid, isUniqueError, mediaFromForm, ok, revalidateSite } from "./common";
import { passwordStrength } from "./password-strength";

const ROLES = ["ADMIN", "DOCTOR", "RECEPTIONIST", "ACCOUNTANT"] as const;

const userSchema = z.object({
  name: z.string().trim().min(2, "Enter the full name").max(100),
  email: z.email("Enter a valid email").transform((v) => v.toLowerCase()),
  phone: z.string().trim().max(20),
  role: z.enum(ROLES, { message: "Choose a role" }),
});

const doctorSchema = z.object({
  title: z.string().trim().max(12).default("Dr."),
  slug: z.string().trim().max(120),
  specialization: z.string().trim().min(2, "Enter the specialisation").max(120),
  qualifications: z.string().trim().min(2, "Enter qualifications, e.g. BDS, MDS").max(200),
  experienceYears: z.coerce.number().int().min(0).max(70, "Check the years of experience"),
  bio: z.string().trim().max(3000),
  registrationNo: z.string().trim().max(60),
  consultationFee: z.coerce.number({ message: "Enter the fee in rupees" }).int("Whole rupees only").min(0).max(100000),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Pick a colour"),
  order: z.coerce.number().int().min(0).max(999),
});

export async function saveStaffAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const actor = await requireStaff("staff");
  const id = str(form, "id") || null;
  const parsed = userSchema.safeParse({ name: str(form, "name"), email: str(form, "email"), phone: str(form, "phone"), role: str(form, "role") });
  if (!parsed.success) return invalid(parsed.error);
  const u = parsed.data;

  let phone: string | null = null;
  if (u.phone) {
    phone = normalizePhone(u.phone);
    if (!phone) return fail("Check the highlighted fields.", { phone: "Enter a valid 10-digit mobile number" });
  }
  if (id === actor.id && u.role !== actor.role) return fail("You can't change your own role. Ask another administrator.", { role: "You can't change your own role" });

  const password = str(form, "password");
  if (!id || password) {
    const strength = passwordStrength(password);
    if (!strength.ok) return fail("Choose a stronger password.", { password: strength.hint });
  }

  let doctorData: z.infer<typeof doctorSchema> | null = null;
  if (u.role === "DOCTOR") {
    const d = doctorSchema.safeParse({
      title: str(form, "title") || "Dr.",
      slug: str(form, "doctorSlug"),
      specialization: str(form, "specialization"),
      qualifications: str(form, "qualifications"),
      experienceYears: str(form, "experienceYears") || "0",
      bio: str(form, "bio"),
      registrationNo: str(form, "registrationNo"),
      consultationFee: str(form, "consultationFee") || "0",
      color: str(form, "color") || "#0f766e",
      order: str(form, "order") || "0",
    });
    if (!d.success) return invalid(d.error);
    doctorData = d.data;
  }

  try {
    const photoUrl = u.role === "DOCTOR" ? await mediaFromForm(form, "photoUrl", "photoFile") : null;
    const passwordHash = password ? await hashPassword(password) : null;
    const userId = await db.$transaction(async (tx) => {
      const data = { name: u.name, email: u.email, phone, role: u.role as Role };
      const user = id
        ? await tx.user.update({ where: { id }, data: { ...data, ...(passwordHash ? { passwordHash } : {}) } })
        : await tx.user.create({ data: { ...data, passwordHash: passwordHash! } });
      const existing = await tx.doctor.findUnique({ where: { userId: user.id } });
      if (doctorData) {
        const slug = slugify(doctorData.slug || `${u.name.replace(/^dr\.?\s+/i, "")}`) || user.id;
        const doc = {
          title: doctorData.title,
          slug,
          specialization: doctorData.specialization,
          qualifications: doctorData.qualifications,
          experienceYears: doctorData.experienceYears,
          bio: doctorData.bio,
          registrationNo: doctorData.registrationNo || null,
          consultationFee: doctorData.consultationFee,
          color: doctorData.color,
          order: doctorData.order,
          photoUrl,
          showOnWebsite: bool(form, "showOnWebsite"),
        };
        if (existing) await tx.doctor.update({ where: { id: existing.id }, data: doc });
        else await tx.doctor.create({ data: { ...doc, userId: user.id } });
      } else if (existing && existing.showOnWebsite) {
        // Keep the profile (appointments and records point to it) but take it off the website.
        await tx.doctor.update({ where: { id: existing.id }, data: { showOnWebsite: false } });
      }
      return user.id;
    });
    await audit({
      user: actor,
      action: id ? "staff.update" : "staff.create",
      entity: "User",
      entityId: userId,
      details: { role: u.role, passwordChanged: Boolean(password), doctorProfile: Boolean(doctorData) },
    });
  } catch (e) {
    if (isUniqueError(e)) {
      const target = String((e as { meta?: { target?: unknown } }).meta?.target ?? "");
      return target.includes("slug")
        ? fail("Another doctor already uses this web address.", { doctorSlug: "Already in use" })
        : fail("A staff member with this email already exists.", { email: "Already in use" });
    }
    return fail(errorMessage(e));
  }
  revalidateSite("/admin/staff", "/admin/schedule");
  return ok(id ? "Staff member saved" : "Staff member added. Share the password with them securely.");
}

export async function setStaffActiveAction(id: string, active: boolean): Promise<ActionState> {
  const actor = await requireStaff("staff");
  if (id === actor.id && !active) return fail("You can't deactivate your own account.");
  if (!active) {
    const target = await db.user.findUnique({ where: { id }, select: { role: true } });
    if (target?.role === "ADMIN") {
      const admins = await db.user.count({ where: { role: "ADMIN", active: true } });
      if (admins <= 1) return fail("Keep at least one active administrator.");
    }
  }
  await db.$transaction([
    db.user.update({ where: { id }, data: { active } }),
    // Signing out a deactivated user immediately.
    ...(active ? [] : [db.session.deleteMany({ where: { userId: id } })]),
  ]);
  await audit({ user: actor, action: active ? "staff.activate" : "staff.deactivate", entity: "User", entityId: id });
  revalidateSite("/admin/staff");
  return ok(active ? "Account reactivated" : "Account deactivated and signed out");
}

export async function resetPasswordAction(id: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const actor = await requireStaff("staff");
  const password = str(form, "password");
  const strength = passwordStrength(password);
  if (!strength.ok) return fail("Choose a stronger password.", { password: strength.hint });
  await db.$transaction([
    db.user.update({ where: { id }, data: { passwordHash: await hashPassword(password) } }),
    // Other devices must sign in again with the new password.
    ...(id === actor.id ? [] : [db.session.deleteMany({ where: { userId: id } })]),
  ]);
  await audit({ user: actor, action: "staff.password_reset", entity: "User", entityId: id });
  return ok("Password updated");
}
