import { describe, expect, it } from "vitest";
import { extractCode, setDigit } from "@/components/booking/otp-code";

describe("extractCode", () => {
  it("pulls the 6 digits out of a pasted message", () => {
    expect(extractCode("Your code is 123 456")).toBe("123456");
    expect(extractCode("1234567890")).toBe("123456");
  });

  it("keeps a partial code", () => {
    expect(extractCode("12")).toBe("12");
    expect(extractCode("abc")).toBe("");
  });
});

describe("setDigit", () => {
  it("types into the next box", () => {
    expect(setDigit("12", 2, "3")).toBe("123");
  });

  it("replaces a digit in the middle", () => {
    expect(setDigit("123456", 2, "9")).toBe("129456");
  });

  it("clearing a box drops it and everything after", () => {
    expect(setDigit("123456", 1, "")).toBe("1");
  });

  it("ignores non-digits and typing past a gap", () => {
    expect(setDigit("12", 2, "a")).toBe("12");
    expect(setDigit("12", 4, "5")).toBe("125");
  });
});
