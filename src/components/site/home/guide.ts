import type { Concern } from "./guide-content";

/** The only service fields the home page's interactive parts may receive. Prices never leave the server. */
export type GuideService = { id: string; name: string; slug: string; durationMins: number };

export function toGuideService(s: { id: string; name: string; slug: string; durationMins: number }): GuideService {
  return { id: s.id, name: s.name, slug: s.slug, durationMins: s.durationMins };
}

export type ResolvedConcern = Concern & { options: GuideService[]; primary: GuideService | null; bookHref: string };

/** Attaches the clinic's matching services to a concern: one per hint group, primary first, no duplicates. */
export function resolveConcern(
  c: Concern,
  services: GuideService[],
  pick: (s: GuideService[], hints: string[]) => GuideService | null,
): ResolvedConcern {
  const primary = c.hints.length ? pick(services, c.hints[0]) : null;
  const options: GuideService[] = [];
  for (const group of c.hints) {
    const match = pick(services, group);
    if (match && !options.some((o) => o.id === match.id)) options.push(match);
  }
  return { ...c, options, primary, bookHref: primary ? `/book?service=${primary.id}` : "/book" };
}

export type AccentPart = { text: string; accent: boolean };

/** "Save it *today*" → plain + accent parts. Unbalanced asterisks stay as literal text. */
export function splitAccent(title: string): AccentPart[] {
  const parts: AccentPart[] = [];
  let rest = title;
  for (;;) {
    const open = rest.indexOf("*");
    const close = open >= 0 ? rest.indexOf("*", open + 1) : -1;
    if (open < 0 || close < 0) {
      if (rest) parts.push({ text: rest, accent: false });
      return parts;
    }
    if (open > 0) parts.push({ text: rest.slice(0, open), accent: false });
    const inner = rest.slice(open + 1, close);
    if (inner) parts.push({ text: inner, accent: true });
    rest = rest.slice(close + 1);
  }
}
