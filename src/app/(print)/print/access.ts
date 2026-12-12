import "server-only";
import { can, type Permission } from "@/server/auth/permissions";
import { getPatientAccount, getStaff } from "@/server/auth/session";

/** Staff with the permission, or the patient account that owns this (non-deleted) patient. */
export async function documentViewer(patientId: string, perm: Permission): Promise<"staff" | "patient" | null> {
  const staff = await getStaff();
  if (staff && can(staff.role, perm)) return "staff";
  const account = await getPatientAccount();
  return account?.patients.some((p) => p.id === patientId && !p.deletedAt) ? "patient" : null;
}

const ONES = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

function below1000(n: number): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  const rest = r < 20 ? ONES[r] : `${TENS[Math.floor(r / 10)]}${r % 10 ? `-${ONES[r % 10]}` : ""}`;
  return [h ? `${ONES[h]} hundred` : "", rest].filter(Boolean).join(" ");
}

/** Whole rupees in words, Indian numbering (lakh, crore). */
export function rupeesInWords(paise: number) {
  let n = Math.floor(Math.max(0, paise) / 100);
  if (n === 0) return "Zero rupees only";
  const parts: string[] = [];
  const crore = Math.floor(n / 1e7);
  n %= 1e7;
  const lakh = Math.floor(n / 1e5);
  n %= 1e5;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  if (crore) parts.push(`${below1000(crore)} crore`);
  if (lakh) parts.push(`${below1000(lakh)} lakh`);
  if (thousand) parts.push(`${below1000(thousand)} thousand`);
  if (n) parts.push(below1000(n));
  const s = `${parts.join(" ")} rupees only`;
  return s[0].toUpperCase() + s.slice(1);
}
