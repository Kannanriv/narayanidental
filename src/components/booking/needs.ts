import type { WizardService } from "./types";

export type NeedKey = "checkup" | "pain" | "cleaning" | "missing" | "straighten" | "smile" | "child" | "other";

export type Need = {
  key: NeedKey;
  label: string;
  hint: string;
  services: WizardService[];
  /** Selected by default when the need opens a short list. */
  recommendedId: string | null;
  /** Pre-fills "Anything we should know?" when the patient leaves it empty. */
  reason?: string;
};

const CONSULT = /consult|check/i;

/**
 * Needs in patients' words. Treatments are matched by name, so tiles keep working when the clinic
 * adds or renames services in admin. `recommend` picks the safe default among the matches.
 */
const NEEDS: { key: NeedKey; label: string; hint: string; match: RegExp; recommend?: RegExp; reason?: string }[] = [
  { key: "checkup", label: "Check-up", hint: "Routine visit", match: CONSULT },
  { key: "pain", label: "Tooth pain", hint: "Ache or sensitivity", match: /consult|check|root canal|filling|wisdom/i, recommend: CONSULT, reason: "Tooth pain" },
  { key: "cleaning", label: "Cleaning", hint: "Scaling & polish", match: /scaling|clean|polish/i },
  { key: "missing", label: "Missing tooth", hint: "Implant, bridge, denture", match: /implant|bridge|denture|all-on/i },
  { key: "straighten", label: "Straighter teeth", hint: "Braces or aligners", match: /brace|aligner/i },
  { key: "smile", label: "Brighter smile", hint: "Whitening, veneers", match: /whiten|veneer|smile/i },
  { key: "child", label: "Child's visit", hint: "Gentle care for kids", match: /kid|child|paediatric|pediatric/i },
];

/** Recommended service first, the rest in the clinic's order. */
function withFirst(list: WizardService[], first: WizardService | undefined) {
  return first ? [first, ...list.filter((s) => s !== first)] : list;
}

export function buildNeeds(services: WizardService[]): Need[] {
  if (services.length === 0) return [];
  const needs: Need[] = [];
  for (const n of NEEDS) {
    const matches = services.filter((s) => n.match.test(s.name));
    if (matches.length === 0) continue;
    const rec = (n.recommend && matches.find((s) => n.recommend!.test(s.name))) || matches[0];
    needs.push({ key: n.key, label: n.label, hint: n.hint, services: withFirst(matches, rec), recommendedId: rec.id, reason: n.reason });
  }
  const consult = services.find((s) => CONSULT.test(s.name));
  needs.push({
    key: "other",
    label: "Something else",
    hint: "See all treatments",
    services: withFirst(services, consult),
    recommendedId: consult?.id ?? null,
  });
  return needs;
}
