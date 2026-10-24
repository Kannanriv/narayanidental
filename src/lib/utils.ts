import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Format paise as ₹ amount, e.g. 150000 → "₹1,500" */
export function formatPaise(paise: number, opts: { decimals?: boolean } = {}) {
  return formatINR(paise / 100, opts);
}

/** Format rupees as ₹ amount, e.g. 1500 → "₹1,500" */
export function formatINR(rupees: number, { decimals = false }: { decimals?: boolean } = {}) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: decimals ? 2 : 0,
    maximumFractionDigits: decimals ? 2 : 0,
  }).format(rupees);
}

export const rupeesToPaise = (r: number) => Math.round(r * 100);

export function slugify(s: string) {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Normalise an Indian mobile number to 10 digits, or null if invalid. */
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  let ten = digits;
  if (digits.length === 12 && digits.startsWith("91")) ten = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) ten = digits.slice(1);
  return /^[6-9]\d{9}$/.test(ten) ? ten : null;
}

export function maskPhone(phone: string) {
  return phone.length === 10 ? `${phone.slice(0, 2)}******${phone.slice(-2)}` : phone;
}

export function fullName(p: { firstName: string; lastName?: string | null }) {
  return [p.firstName, p.lastName].filter(Boolean).join(" ");
}

export function initials(name: string) {
  return name
    .replace(/^Dr\.?\s+/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

export function ageFromDob(dob: Date | null | undefined) {
  if (!dob) return null;
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) age--;
  return age;
}

// ── FormData helpers for server actions ──

export function str(form: FormData, key: string) {
  const v = form.get(key);
  return typeof v === "string" ? v.trim() : "";
}

export function optStr(form: FormData, key: string) {
  const v = str(form, key);
  return v === "" ? null : v;
}

export function num(form: FormData, key: string, fallback = 0) {
  const raw = str(form, key);
  if (raw === "") return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

export function bool(form: FormData, key: string) {
  const v = form.get(key);
  return v === "on" || v === "true" || v === "1";
}

/** Split a textarea into trimmed non-empty lines. */
export function lines(form: FormData, key: string) {
  return str(form, key)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
}
