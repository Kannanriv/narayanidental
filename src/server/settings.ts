import { cache } from "react";
import { db } from "@/lib/db";

export type OpeningHours = { day: string; time: string }[];

export const getSettings = cache(async () => {
  const s = await db.clinicSettings.findUnique({ where: { id: "clinic" } });
  if (!s) throw new Error("Clinic settings missing — run `npm run db:seed`");
  return { ...s, hours: (s.hours as OpeningHours) ?? [] };
});

export type ClinicSettingsData = Awaited<ReturnType<typeof getSettings>>;

export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

export function fullAddress(s: Pick<ClinicSettingsData, "addressLine" | "landmark" | "city" | "state" | "pincode">) {
  return `${s.addressLine}, ${s.landmark}, ${s.city}, ${s.state} ${s.pincode}`;
}
