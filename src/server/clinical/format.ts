/** Pure display helpers shared by server pages and client components. */
import { ageFromDob } from "@/lib/utils";

export const doctorLabel = (d: { title: string; user: { name: string } }) =>
  d.user.name.toLowerCase().startsWith(d.title.toLowerCase()) ? d.user.name : `${d.title} ${d.user.name}`;

export const GENDER_LABEL: Record<string, string> = { MALE: "Male", FEMALE: "Female", OTHER: "Other" };

/** "34 y, Female" / "Female" / "Age unknown" */
export function ageGender(p: { dob?: Date | null; gender?: string | null }) {
  const age = ageFromDob(p.dob ?? null);
  const parts = [age !== null ? `${age} y` : null, p.gender ? GENDER_LABEL[p.gender] : null].filter(Boolean);
  return parts.length ? parts.join(", ") : "Age unknown";
}

export const SOURCE_LABEL: Record<string, string> = { WEB: "Website", PORTAL: "Patient portal", WALK_IN: "Walk-in", PHONE: "Phone" };

export const PLAN_STATUS: Record<string, { label: string; tone: "neutral" | "peacock" | "success" | "warning" | "danger" | "marigold" | "info" }> = {
  PROPOSED: { label: "Proposed", tone: "marigold" },
  ACCEPTED: { label: "Accepted", tone: "peacock" },
  IN_PROGRESS: { label: "In progress", tone: "warning" },
  COMPLETED: { label: "Completed", tone: "success" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
};

export const PLAN_ITEM_STATUS: Record<string, { label: string; tone: "neutral" | "peacock" | "success" | "warning" | "danger" | "marigold" | "info" }> = {
  PENDING: { label: "Pending", tone: "neutral" },
  SCHEDULED: { label: "Scheduled", tone: "info" },
  DONE: { label: "Done", tone: "success" },
  SKIPPED: { label: "Skipped", tone: "neutral" },
};

/** Plan progress: done items over billable (non-skipped) items. */
export function planProgress(items: { status: string; cost: number }[]) {
  const active = items.filter((i) => i.status !== "SKIPPED");
  const done = active.filter((i) => i.status === "DONE");
  return {
    done: done.length,
    total: active.length,
    pct: active.length ? Math.round((done.length / active.length) * 100) : 0,
    cost: active.reduce((s, i) => s + i.cost, 0),
    doneCost: done.reduce((s, i) => s + i.cost, 0),
  };
}

export const DOCUMENT_TYPES = ["XRAY", "OPG", "REPORT", "PHOTO", "CONSENT", "OTHER"] as const;
export const DOCUMENT_TYPE_LABEL: Record<(typeof DOCUMENT_TYPES)[number], string> = {
  XRAY: "X-ray (IOPA)",
  OPG: "OPG",
  REPORT: "Report",
  PHOTO: "Clinical photo",
  CONSENT: "Consent form",
  OTHER: "Other",
};
