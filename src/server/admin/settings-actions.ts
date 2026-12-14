"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { parseReelList } from "@/lib/instagram";
import { normalizePhone, str } from "@/lib/utils";
import type { ActionState } from "@/lib/validators";
import { requireStaff } from "@/server/auth/session";
import { audit } from "@/server/audit";
import { errorMessage, fail, invalid, mediaFromForm, ok, revalidateSite } from "./common";

const httpsUrl = (msg = "Use a full https:// link") =>
  z
    .string()
    .trim()
    .max(1000)
    .refine((v) => !v || /^https:\/\/[^\s]+$/.test(v), msg)
    .transform((v) => v || null);

const phone = (label: string, required = true) =>
  z
    .string()
    .trim()
    .transform((v, ctx) => {
      if (!v && !required) return null;
      // Keep the clinic's preferred display format, but it must contain a valid Indian number.
      if (!normalizePhone(v) && !/^\+?[\d\s-]{8,16}$/.test(v)) {
        ctx.addIssue({ code: "custom", message: `Enter a valid ${label}` });
        return z.NEVER;
      }
      return v;
    });

/** Accepts either the embed URL or the whole <iframe> snippet Google Maps gives you. */
function embedSrc(raw: string) {
  const m = raw.match(/src=["']([^"']+)["']/i);
  return (m ? m[1] : raw).trim();
}

const SECTIONS = {
  profile: z.object({
    name: z.string().trim().min(3, "Enter the clinic name").max(100),
    tagline: z.string().trim().max(160),
    phone: phone("phone number"),
    altPhone: phone("alternate number", false),
    whatsapp: phone("WhatsApp number"),
    email: z.email("Enter a valid email"),
    addressLine: z.string().trim().min(3, "Enter the street address").max(200),
    landmark: z.string().trim().max(120),
    city: z.string().trim().min(2, "Enter the city").max(60),
    state: z.string().trim().min(2, "Enter the state").max(60),
    pincode: z.string().trim().regex(/^\d{6}$/, "Enter a 6-digit PIN code"),
    mapEmbedUrl: httpsUrl("Paste the embed link from Google Maps (Share, Embed a map)"),
    mapLink: httpsUrl(),
    latitude: z
      .string()
      .trim()
      .refine((v) => !v || (Number(v) >= -90 && Number(v) <= 90), "Latitude is between -90 and 90")
      .transform((v) => (v ? Number(v) : null)),
    longitude: z
      .string()
      .trim()
      .refine((v) => !v || (Number(v) >= -180 && Number(v) <= 180), "Longitude is between -180 and 180")
      .transform((v) => (v ? Number(v) : null)),
  }),
  homepage: z.object({
    heroTitle: z.string().trim().min(5, "Enter a headline").max(140),
    heroSubtitle: z.string().trim().max(400),
    aboutTitle: z.string().trim().min(3, "Enter a heading").max(140),
    aboutText: z.string().trim().max(5000),
  }),
  social: z.object({
    googleReviewUrl: httpsUrl(),
    facebookUrl: httpsUrl(),
    instagramUrl: httpsUrl(),
    youtubeUrl: httpsUrl(),
    instagramReels: z
      .string()
      .max(4000)
      .superRefine((v, ctx) => {
        const { bad } = parseReelList(v);
        if (bad.length) ctx.addIssue({ code: "custom", message: `Not an Instagram reel link: ${bad[0].slice(0, 60)}` });
      })
      .transform((v) => parseReelList(v).codes),
  }),
  billing: z.object({
    gstin: z
      .string()
      .trim()
      .toUpperCase()
      .refine((v) => !v || /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(v), "Enter a valid 15-character GSTIN")
      .transform((v) => v || null),
    invoicePrefix: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{2,8}$/, "2 to 8 letters or numbers"),
    bookingAdvance: z.coerce.number({ message: "Enter an amount in rupees" }).int("Whole rupees only").min(0).max(50000),
  }),
} as const;

export type SettingsSection = keyof typeof SECTIONS | "hours";

export async function saveSettingsAction(section: SettingsSection, _prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireStaff("settings");
  let data: Record<string, unknown>;

  if (section === "hours") {
    let rows: unknown;
    try {
      rows = JSON.parse(str(form, "payload"));
    } catch {
      return fail("The hours couldn't be read. Reload and try again.");
    }
    const parsed = z
      .array(z.object({ day: z.string().trim().min(1, "Enter the day").max(40), time: z.string().trim().min(1, "Enter the time").max(80) }))
      .max(10)
      .safeParse(rows);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the opening hours.");
    data = { hours: parsed.data };
  } else {
    const schema = SECTIONS[section];
    if (!schema) return fail("Unknown settings section.");
    const raw = Object.fromEntries(Object.keys(schema.shape).map((k) => [k, k === "mapEmbedUrl" ? embedSrc(str(form, k)) : str(form, k)]));
    const parsed = schema.safeParse(raw);
    if (!parsed.success) return invalid(parsed.error);
    data = parsed.data;
    if (section === "homepage") {
      try {
        data.heroImageUrl = await mediaFromForm(form, "heroImageUrl", "heroImageFile");
        data.aboutImageUrl = await mediaFromForm(form, "aboutImageUrl", "aboutImageFile");
      } catch (e) {
        return fail(errorMessage(e));
      }
    }
  }

  await db.clinicSettings.update({ where: { id: "clinic" }, data });
  await audit({ user, action: "settings.update", entity: "ClinicSettings", entityId: "clinic", details: { section, fields: Object.keys(data) } });
  revalidateSite("/admin/settings");
  return ok("Settings saved. The website is updated.");
}
