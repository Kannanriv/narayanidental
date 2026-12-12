import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/server/notify", () => ({ sendNotification: vi.fn() }));

const { hashOtp, otpMatches } = await import("@/server/auth/otp");

describe("hashOtp", () => {
  const original = process.env.AUTH_SECRET;
  beforeEach(() => {
    process.env.AUTH_SECRET = "test-secret";
  });
  afterEach(() => {
    process.env.AUTH_SECRET = original;
  });

  it("is deterministic and hex sha256", () => {
    const h = hashOtp("9876543210", "123456");
    expect(h).toBe(hashOtp("9876543210", "123456"));
    expect(h).toMatch(/^[0-9a-f]{64}$/);
  });

  it("depends on phone, code and secret", () => {
    const h = hashOtp("9876543210", "123456");
    expect(hashOtp("9876543211", "123456")).not.toBe(h);
    expect(hashOtp("9876543210", "123457")).not.toBe(h);
    process.env.AUTH_SECRET = "other";
    expect(hashOtp("9876543210", "123456")).not.toBe(h);
  });

  it("never contains the plain code", () => {
    expect(hashOtp("9876543210", "123456")).not.toContain("123456");
  });
});

describe("otpMatches", () => {
  it("matches the right code", () => {
    const h = hashOtp("9876543210", "654321");
    expect(otpMatches("9876543210", "654321", h)).toBe(true);
  });
  it("rejects a wrong code or another phone", () => {
    const h = hashOtp("9876543210", "654321");
    expect(otpMatches("9876543210", "654320", h)).toBe(false);
    expect(otpMatches("9876500000", "654321", h)).toBe(false);
  });
  it("returns false (no throw) on hash length mismatch", () => {
    expect(otpMatches("9876543210", "654321", "abc")).toBe(false);
    expect(otpMatches("9876543210", "654321", "")).toBe(false);
  });
});
