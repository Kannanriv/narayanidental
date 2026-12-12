import { describe, expect, it } from "vitest";
import { admissionSchema, bookingSchema, fieldErrors, otpSchema, phoneSchema } from "@/lib/validators";

describe("phoneSchema", () => {
  it.each([
    ["9876543210", "9876543210"],
    ["+91 98765 43210", "9876543210"],
    ["09876543210", "9876543210"],
    ["919876543210", "9876543210"],
    ["  6000000000 ", "6000000000"],
  ])("accepts %s", (input, out) => {
    expect(phoneSchema.parse(input)).toBe(out);
  });

  it.each(["12345", "5876543210", "98765432101", "", "abcdefghij", "+1 98765 43210"])("rejects %s", (input) => {
    const r = phoneSchema.safeParse(input);
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].message).toMatch(/10-digit/);
  });
});

describe("otpSchema", () => {
  it("accepts exactly 6 digits", () => {
    expect(otpSchema.safeParse("012345").success).toBe(true);
    expect(otpSchema.safeParse("12345").success).toBe(false);
    expect(otpSchema.safeParse("12345a").success).toBe(false);
  });
});

const validAdmission = {
  firstName: "Priya",
  lastName: "Raman",
  dob: "1990-05-10",
  gender: "FEMALE",
  address: "12 Gandhi Road",
  pincode: "635109",
  consent: true,
  consentName: "Priya Raman",
};

describe("admissionSchema", () => {
  it("accepts a valid admission and applies defaults", () => {
    const r = admissionSchema.parse(validAdmission);
    expect(r.relation).toBe("Self");
    expect(r.city).toBe("Hosur");
    expect(r.conditions).toEqual([]);
    expect(r.email).toBeNull();
    expect(r.emergencyPhone).toBeNull();
  });

  it("requires consent to be true", () => {
    const missing = admissionSchema.safeParse({ ...validAdmission, consent: undefined });
    const falsy = admissionSchema.safeParse({ ...validAdmission, consent: false });
    expect(missing.success).toBe(false);
    expect(falsy.success).toBe(false);
    if (!falsy.success) expect(fieldErrors(falsy.error).consent).toMatch(/consent/i);
  });

  it("rejects future DOB, bad PIN code and bad emergency phone", () => {
    const r = admissionSchema.safeParse({ ...validAdmission, dob: "2999-01-01", pincode: "1234", emergencyPhone: "123" });
    expect(r.success).toBe(false);
    if (!r.success) expect(Object.keys(fieldErrors(r.error)).sort()).toEqual(["dob", "emergencyPhone", "pincode"]);
  });

  it("normalises the emergency phone", () => {
    expect(admissionSchema.parse({ ...validAdmission, emergencyPhone: "+91 98765 01234" }).emergencyPhone).toBe("9876501234");
  });
});

describe("bookingSchema", () => {
  const base = { serviceId: "svc_1", startAt: "2026-11-02T04:00:00.000Z" };
  it('maps doctorId "any" and missing to null', () => {
    expect(bookingSchema.parse({ ...base, doctorId: "any" }).doctorId).toBeNull();
    expect(bookingSchema.parse(base).doctorId).toBeNull();
    expect(bookingSchema.parse({ ...base, doctorId: "" }).doctorId).toBeNull();
  });
  it("keeps a concrete doctorId", () => {
    expect(bookingSchema.parse({ ...base, doctorId: "doc_1" }).doctorId).toBe("doc_1");
  });
  it("requires an ISO datetime and a service", () => {
    expect(bookingSchema.safeParse({ ...base, startAt: "tomorrow" }).success).toBe(false);
    expect(bookingSchema.safeParse({ ...base, serviceId: "" }).success).toBe(false);
  });
});
