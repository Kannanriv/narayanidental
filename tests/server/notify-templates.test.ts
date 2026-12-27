import { describe, expect, it } from "vitest";
import { TEMPLATE_KEYS, dltText, msg91Text, renderTemplate, templateVars } from "@/server/notify/templates";

describe("SMS templates (DLT-ready)", () => {
  it("renders the OTP message with the code first", () => {
    expect(renderTemplate("OTP", { otp: "123456" })).toBe(
      "123456 is your Narayani Dental Clinic login OTP. Valid for 5 minutes. Do not share it with anyone.",
    );
  });

  it("uses one fixed wording whatever optional details are missing", () => {
    const withDoctor = renderTemplate("APPOINTMENT_CONFIRMED", { name: "Priya", code: "A1", when: "2 Jan, 10:00 AM", doctor: "Dr. Arjun" });
    const without = renderTemplate("APPOINTMENT_CONFIRMED", { name: "Priya", code: "A1", when: "2 Jan, 10:00 AM" });
    expect(withDoctor).toContain("with Dr. Arjun");
    expect(without).toContain("with our dentist");
    expect(without.replace("our dentist", "Dr. Arjun")).toBe(withDoctor);
  });

  it("sends plain ASCII so a message stays one normal SMS", () => {
    const body = renderTemplate("PAYMENT_RECEIVED", { amount: "₹1,500", invoice: "INV-1", receipt: "R-1" });
    expect(body).toContain("Rs.1,500");
    for (const key of TEMPLATE_KEYS) {
      const vars = Object.fromEntries(templateVars(key).map((v) => [v, "x"]));
      expect(renderTemplate(key, vars)).toMatch(/^[\x20-\x7E]*$/);
    }
  });

  it("gives the DLT and MSG91 versions of the same wording", () => {
    expect(dltText("OTP")).toBe("{#var#} is your Narayani Dental Clinic login OTP. Valid for 5 minutes. Do not share it with anyone.");
    expect(msg91Text("OTP")).toBe("##otp## is your Narayani Dental Clinic login OTP. Valid for 5 minutes. Do not share it with anyone.");
    expect(templateVars("REMINDER")).toEqual(["name", "when", "doctor"]);
  });

  it("never leaves a placeholder unfilled", () => {
    for (const key of TEMPLATE_KEYS) expect(renderTemplate(key, {})).not.toMatch(/[{}#]/);
  });
});

describe("docs/sms-setup.md", () => {
  it("lists the exact DLT and MSG91 wording of every SMS template", async () => {
    const { readFileSync } = await import("node:fs");
    const doc = readFileSync("docs/sms-setup.md", "utf8");
    for (const key of TEMPLATE_KEYS.filter((k) => k !== "GENERAL")) {
      expect(doc, key).toContain(`MSG91_TEMPLATE_${key}\``);
      expect(doc, key).toContain(dltText(key));
      expect(doc, key).toContain(msg91Text(key));
    }
  });
});
