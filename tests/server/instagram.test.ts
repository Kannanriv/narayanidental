import { describe, expect, it } from "vitest";
import { instagramCode, instagramHandle, parseReelList, reelEmbedUrl, reelUrl } from "@/lib/instagram";

describe("instagramCode", () => {
  it("reads the code from reel, post and profile-scoped links", () => {
    expect(instagramCode("https://www.instagram.com/reel/Dg7kLKVp_iT/")).toBe("Dg7kLKVp_iT");
    expect(instagramCode("https://www.instagram.com/narayanidental/reel/Dg2R9F7prQ3/?igsh=abc")).toBe("Dg2R9F7prQ3");
    expect(instagramCode("instagram.com/p/DgPtrMBH2VS")).toBe("DgPtrMBH2VS");
    expect(instagramCode("https://instagram.com/reels/Dg0BsrFJLX6/")).toBe("Dg0BsrFJLX6");
  });

  it("accepts a bare code", () => {
    expect(instagramCode("  Dghn3LDpwCc ")).toBe("Dghn3LDpwCc");
  });

  it("rejects other sites, profile links and junk", () => {
    expect(instagramCode("https://www.youtube.com/watch?v=abc123")).toBeNull();
    expect(instagramCode("https://www.instagram.com/narayanidental/")).toBeNull();
    expect(instagramCode("https://evil.example/reel/Dg7kLKVp_iT/")).toBeNull();
    expect(instagramCode("not a link at all")).toBeNull();
    expect(instagramCode("")).toBeNull();
  });
});

describe("parseReelList", () => {
  it("takes one link per line, drops blanks and duplicates, keeps order", () => {
    const text = "https://www.instagram.com/reel/Dg7kLKVp_iT/\n\n https://www.instagram.com/reel/Dg2R9F7prQ3/ \r\nhttps://www.instagram.com/reel/Dg7kLKVp_iT/";
    expect(parseReelList(text)).toEqual({ codes: ["Dg7kLKVp_iT", "Dg2R9F7prQ3"], bad: [] });
  });

  it("reports lines that are not Instagram posts", () => {
    expect(parseReelList("https://youtu.be/x\nDgmHDTXJ-HZ").bad).toEqual(["https://youtu.be/x"]);
  });

  it("keeps at most 12", () => {
    const text = Array.from({ length: 15 }, (_, i) => `Code${String(i).padStart(4, "0")}xx`).join("\n");
    expect(parseReelList(text).codes).toHaveLength(12);
  });
});

describe("reel links", () => {
  it("builds the public and embed URLs", () => {
    expect(reelUrl("Dg7kLKVp_iT")).toBe("https://www.instagram.com/reel/Dg7kLKVp_iT/");
    expect(reelEmbedUrl("Dg7kLKVp_iT")).toBe("https://www.instagram.com/reel/Dg7kLKVp_iT/embed/");
  });
});

describe("instagramHandle", () => {
  it("reads the account name from a profile link", () => {
    expect(instagramHandle("https://www.instagram.com/narayanidental/?hl=en")).toBe("narayanidental");
    expect(instagramHandle("https://instagram.com/narayani.dental_hosur")).toBe("narayani.dental_hosur");
  });

  it("is null for missing or non-profile links", () => {
    expect(instagramHandle(null)).toBeNull();
    expect(instagramHandle("https://www.instagram.com/reel/Dg7kLKVp_iT/")).toBeNull();
    expect(instagramHandle("https://facebook.com/narayanidental")).toBeNull();
  });
});
