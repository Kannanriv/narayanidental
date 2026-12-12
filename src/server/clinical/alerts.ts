/** Pure: turns a medical history into the safety alerts shown on every patient/appointment header. */

export type MedicalHistoryLike = {
  allergies?: string | null;
  conditions?: string[] | null;
  medications?: string | null;
  pregnant?: boolean;
  smoker?: boolean;
  alcohol?: boolean;
  bleedingDisorder?: boolean;
} | null;

export type MedicalAlert = { label: string; detail?: string; severity: "high" | "medium" };

const NONE = /^(nil|none|no|na|n\/a|-|nkda|no known (drug )?allergies)\.?$/i;

export function medicalAlerts(mh: MedicalHistoryLike): MedicalAlert[] {
  if (!mh) return [];
  const out: MedicalAlert[] = [];
  const allergies = mh.allergies?.trim();
  if (allergies && !NONE.test(allergies)) out.push({ label: "Allergy", detail: allergies, severity: "high" });
  if (mh.bleedingDisorder) out.push({ label: "Bleeding disorder", severity: "high" });
  if (mh.pregnant) out.push({ label: "Pregnant", severity: "high" });
  for (const c of mh.conditions ?? []) out.push({ label: c, severity: /heart|cancer|hiv|hepatitis|kidney|liver|epilep/i.test(c) ? "high" : "medium" });
  const meds = mh.medications?.trim();
  if (meds && !NONE.test(meds) && /warfarin|aspirin|clopidogrel|heparin|apixaban|rivaroxaban|dabigatran|bisphosphon|alendron|zoledron/i.test(meds))
    out.push({ label: "Blood thinner / bisphosphonate", detail: meds, severity: "high" });
  if (mh.smoker) out.push({ label: "Smoker", severity: "medium" });
  return out;
}
