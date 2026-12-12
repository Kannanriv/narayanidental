/** The thin row of trust signals under the hero. Pure, so it is unit-tested. */
export type ProofItem =
  | { kind: "doctor"; name: string; qualification: string; registrationNo: string | null; photoUrl: string | null }
  | { kind: "rating"; average: number; count: number }
  | { kind: "years"; value: string; label: string }
  | { kind: "tech"; text: string };

export function proofItems(input: {
  doctor: { name: string; qualifications: string; registrationNo: string | null; photoUrl: string | null } | null;
  average: number;
  count: number;
  years: { value: string; label: string } | null;
  techPoint: string | null;
}): ProofItem[] {
  const items: ProofItem[] = [];
  const d = input.doctor;
  if (d) items.push({ kind: "doctor", name: d.name, qualification: d.qualifications, registrationNo: d.registrationNo, photoUrl: d.photoUrl });
  if (input.count > 0) items.push({ kind: "rating", average: input.average, count: input.count });
  if (input.years) items.push({ kind: "years", value: input.years.value, label: input.years.label });
  const tech = input.techPoint?.trim();
  if (tech) items.push({ kind: "tech", text: tech });
  return items;
}
