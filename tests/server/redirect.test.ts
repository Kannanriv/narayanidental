import { describe, expect, it } from "vitest";
import { safeNext } from "@/server/auth/redirect";

const FALLBACK = "/portal";

describe("safeNext", () => {
  it.each(["/portal/invoices?x=1", "/portal", "/admin/patients/abc#tab", "/"])("allows in-app path %s", (p) => {
    expect(safeNext(p, FALLBACK)).toBe(p);
  });

  it.each([
    "//evil.com",
    "/\\evil.com",
    "https://x",
    "http://evil.com/portal",
    "javascript:alert(1)",
    "evil.com",
    "",
  ])("blocks %s", (p) => {
    expect(safeNext(p, FALLBACK)).toBe(FALLBACK);
  });

  it("falls back for non-strings", () => {
    expect(safeNext(undefined, FALLBACK)).toBe(FALLBACK);
    expect(safeNext(null, FALLBACK)).toBe(FALLBACK);
    expect(safeNext(["/portal"], FALLBACK)).toBe(FALLBACK);
  });

  // Browsers (WHATWG URL parser) strip ASCII tab/CR/LF, so "/\t/evil.com" would become "//evil.com".
  it.each(["/\t/evil.com", "/\n/evil.com", "/\t\\evil.com"])("blocks control-char bypass %j", (p) => {
    expect(safeNext(p, FALLBACK)).toBe(FALLBACK);
  });

  it("confirms the bypass resolves off-origin in a WHATWG URL parser", () => {
    expect(new URL("/\t/evil.com", "https://narayani.example").host).toBe("evil.com");
  });
});
