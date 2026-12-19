import { describe, expect, it } from "vitest";
import { COMPARISONS, CONCERNS, GUIDE_COPY, IMPLANT_PARTS, TOOTH_LAYERS, VISIT_STEPS, type Concern } from "@/components/site/home/guide-content";
import { resolveConcern, splitAccent, toGuideService, type GuideService } from "@/components/site/home/guide";
import { revealInitialState } from "@/components/site/home/reveal";
import { proofItems } from "@/components/site/home/proof";

describe("proofItems", () => {
  const doctor = { name: "Dr. Narayani Shankar", qualifications: "BDS, MDS (Endodontics)", registrationNo: "TN-12345", photoUrl: null };

  it("orders doctor, rating, years, technology", () => {
    const items = proofItems({ doctor, average: 4.8, count: 21, years: { value: "15+", label: "Years caring for Hosur" }, techPoint: "Implants planned in 3D" });
    expect(items.map((i) => i.kind)).toEqual(["doctor", "rating", "years", "tech"]);
  });

  it("drops anything missing instead of showing an empty box", () => {
    expect(proofItems({ doctor: null, average: 0, count: 0, years: null, techPoint: "  " })).toEqual([]);
  });

  it("keeps a doctor without a registration number", () => {
    const [item] = proofItems({ doctor: { ...doctor, registrationNo: null }, average: 0, count: 0, years: null, techPoint: null });
    expect(item).toMatchObject({ kind: "doctor", registrationNo: null });
  });
});

describe("revealInitialState", () => {
  it("only hides content when it can be revealed again: observer present, motion allowed, below the fold", () => {
    expect(revealInitialState({ hasObserver: false, reducedMotion: false, inViewport: false })).toBe("shown");
    expect(revealInitialState({ hasObserver: true, reducedMotion: true, inViewport: false })).toBe("shown");
    expect(revealInitialState({ hasObserver: true, reducedMotion: false, inViewport: true })).toBe("shown");
    expect(revealInitialState({ hasObserver: true, reducedMotion: false, inViewport: false })).toBe("pending");
  });
});

/** Same matching rule as pickService in src/server/site/queries.ts (slug first, then name). */
function pickStub<T extends { slug: string; name: string }>(services: T[], hints: string[]): T | null {
  const lower = hints.map((h) => h.toLowerCase());
  return services.find((s) => lower.some((h) => s.slug.includes(h))) ?? services.find((s) => lower.some((h) => s.name.toLowerCase().includes(h))) ?? null;
}

const rct: GuideService = { id: "rct", name: "Root canal treatment", slug: "root-canal-treatment", durationMins: 90 };
const crown: GuideService = { id: "crown", name: "Crowns & bridges", slug: "crowns-bridges", durationMins: 60 };

describe("toGuideService", () => {
  it("keeps only id, name, slug and durationMins, so prices never reach the browser", () => {
    const row = { ...rct, price: 4500, priceFrom: 4500, gstPercent: 18, description: "long text" };
    expect(Object.keys(toGuideService(row)).sort()).toEqual(["durationMins", "id", "name", "slug"]);
  });
});

describe("resolveConcern", () => {
  it("matches one service per hint group, primary first, dropping groups with no match", () => {
    const r = resolveConcern(CONCERNS[0], [rct, crown], pickStub);
    expect(r.primary?.id).toBe("rct");
    expect(r.bookHref).toBe("/book?service=rct");
    expect(r.options.map((o) => o.id)).toEqual(["rct", "crown"]);
  });

  it("falls back to plain /book when the clinic has no matching service", () => {
    const r = resolveConcern(CONCERNS[1], [], pickStub);
    expect(r.primary).toBeNull();
    expect(r.options).toEqual([]);
    expect(r.bookHref).toBe("/book");
  });

  it("lists a service once even when two hint groups match it", () => {
    const c: Concern = { ...CONCERNS[0], hints: [["root-canal"], ["root canal"]] };
    expect(resolveConcern(c, [rct], pickStub).options.map((o) => o.id)).toEqual(["rct"]);
  });
});

describe("splitAccent", () => {
  it("turns a *word* into an accent part", () => {
    expect(splitAccent("Save the tooth if we *can*.")).toEqual([
      { text: "Save the tooth if we ", accent: false },
      { text: "can", accent: true },
      { text: ".", accent: false },
    ]);
  });

  it("leaves a plain title untouched", () => {
    expect(splitAccent("Plain title")).toEqual([{ text: "Plain title", accent: false }]);
  });

  it("handles several accents, including one at the very start", () => {
    const parts = splitAccent("*Gentle* care, *lasting* smiles");
    expect(parts).toHaveLength(4);
    expect(parts.filter((p) => p.accent).map((p) => p.text)).toEqual(["Gentle", "lasting"]);
  });

  it("keeps an unbalanced asterisk as literal text", () => {
    expect(splitAccent("Half *open")).toEqual([{ text: "Half *open", accent: false }]);
  });
});

describe("guide content", () => {
  it("has four complete concerns", () => {
    expect(CONCERNS.map((c) => c.id)).toEqual(["pain", "missing", "crooked", "checkup"]);
    for (const c of CONCERNS) {
      expect(c.happening.trim()).not.toBe("");
      expect(c.sittings.trim()).not.toBe("");
      expect(c.hurts.trim()).not.toBe("");
      expect(c.hints.length).toBeGreaterThan(0);
    }
  });

  it("has the six tooth layers in order and three implant parts", () => {
    expect(TOOTH_LAYERS.map((l) => l.id)).toEqual(["enamel", "dentine", "pulp", "canals", "gum", "bone"]);
    expect(IMPLANT_PARTS.map((p) => p.id)).toEqual(["crown", "abutment", "post"]);
  });

  it("gives every comparison row one value per option", () => {
    expect(COMPARISONS.map((c) => c.id)).toEqual(["missing", "infected", "crooked", "stained"]);
    for (const c of COMPARISONS) for (const row of c.rows) expect(row.values).toHaveLength(c.options.length);
  });

  it("gives every comparison a hook and every option a pitch and who it suits", () => {
    for (const c of COMPARISONS) {
      expect(c.hook.trim()).not.toBe("");
      expect(c.options.length).toBeGreaterThanOrEqual(2);
      for (const o of c.options) {
        expect(o.tagline.trim()).not.toBe("");
        expect(o.bestFor.trim()).not.toBe("");
      }
      // At most one option per situation wears a badge, so the highlight means something.
      expect(c.options.filter((o) => o.badge).length).toBeLessThanOrEqual(1);
    }
    expect(GUIDE_COPY.compare.trust).toHaveLength(3);
  });

  it("has five visit steps", () => {
    expect(VISIT_STEPS).toHaveLength(5);
  });

  it("never mentions money, offers or finance", () => {
    const all = JSON.stringify({ CONCERNS, TOOTH_LAYERS, IMPLANT_PARTS, COMPARISONS, VISIT_STEPS, GUIDE_COPY });
    expect(all).not.toMatch(/₹|\brs\.?\s?\d|rupee|\bfree\b|\bemi\b|discount|offer/i);
  });
});

import { parseCount } from "@/components/site/home/count";

describe("parseCount", () => {
  it("splits a stat into prefix, whole number and suffix", () => {
    expect(parseCount("15+")).toEqual({ prefix: "", number: 15, suffix: "+" });
    expect(parseCount("12,000+")).toEqual({ prefix: "", number: 12000, suffix: "+" });
    expect(parseCount("Since 2011")).toEqual({ prefix: "Since ", number: 2011, suffix: "" });
  });

  it("leaves decimals and words alone so they render as plain text", () => {
    expect(parseCount("4.8")).toBeNull();
    expect(parseCount("Hosur")).toBeNull();
  });
});
