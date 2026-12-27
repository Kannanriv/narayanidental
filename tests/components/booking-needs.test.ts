import { describe, expect, it } from "vitest";
import { buildNeeds } from "@/components/booking/needs";
import type { WizardService } from "@/components/booking/types";

const svc = (id: string, name: string): WizardService => ({ id, name, category: null, tagline: "", durationMins: 30, image: "" });

const sample = [
  svc("rct", "Root canal treatment (single sitting)"),
  svc("consult", "Consultation & check-up"),
  svc("implant", "Dental implants"),
  svc("allon4", "All-on-4 full-arch implants"),
  svc("crown", "Crowns & bridges"),
  svc("denture", "Dentures"),
  svc("braces", "Metal & ceramic braces"),
  svc("aligners", "Clear aligners"),
  svc("whiten", "Teeth whitening"),
  svc("veneers", "Smile design & veneers"),
  svc("scaling", "Scaling & polishing"),
  svc("filling", "Tooth-coloured fillings"),
  svc("wisdom", "Wisdom tooth removal"),
  svc("kids", "Kids dentistry"),
];

const ids = (list: WizardService[]) => list.map((s) => s.id);

describe("buildNeeds", () => {
  it("offers the needs in a fixed order", () => {
    expect(buildNeeds(sample).map((n) => n.key)).toEqual(["checkup", "pain", "cleaning", "missing", "straighten", "smile", "child", "other"]);
  });

  it("lists every way to replace a missing tooth", () => {
    const missing = buildNeeds(sample).find((n) => n.key === "missing")!;
    expect(ids(missing.services)).toEqual(["implant", "allon4", "crown", "denture"]);
  });

  it("recommends a consultation for tooth pain and notes the reason", () => {
    const pain = buildNeeds(sample).find((n) => n.key === "pain")!;
    expect(pain.recommendedId).toBe("consult");
    expect(pain.reason).toBe("Tooth pain");
    expect(ids(pain.services)[0]).toBe("consult");
    expect(ids(pain.services)).toEqual(expect.arrayContaining(["rct", "filling", "wisdom"]));
  });

  it("goes straight to the only match", () => {
    const cleaning = buildNeeds(sample).find((n) => n.key === "cleaning")!;
    expect(ids(cleaning.services)).toEqual(["scaling"]);
    expect(cleaning.recommendedId).toBe("scaling");
  });

  it("hides a need the clinic has no treatment for", () => {
    const keys = buildNeeds(sample.filter((s) => s.id !== "kids")).map((n) => n.key);
    expect(keys).not.toContain("child");
    expect(keys).toContain("other");
  });

  it("puts the consultation first under Something else", () => {
    const other = buildNeeds(sample).find((n) => n.key === "other")!;
    expect(other.services).toHaveLength(sample.length);
    expect(other.services[0].id).toBe("consult");
  });

  it("is empty when nothing can be booked", () => {
    expect(buildNeeds([])).toEqual([]);
  });
});
