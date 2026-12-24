/**
 * v1.4.188 — merge file.
 *
 * Four workstreams merged onto the 187 tree (copy fixes A+C,
 * hero loading gates B, server APIs D+E+H, SSR F + legal G)
 * plus one merge-time fix (athletes "0 results" gate).
 *
 * This file pins the merge itself: the cumulative PATCH_NOTES
 * prepend, and that BOTH edits to the shared
 * client/src/lib/seo.ts survived the hand merge (W1's
 * /match-centre description rewrite AND W4's /about/privacy +
 * /about/terms P entries — disjoint lines, no conflict).
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");
const NOTES = () => read("PATCH_NOTES.md");
const SEO = () => read("client/src/lib/seo.ts");

describe("v1.4.188 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.188 header and keeps the history", () => {
    const notes = NOTES();
    expect(notes).toContain("# PATCH_NOTES — v1.4.188 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.187 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.186 (on v1.4.182)");
    expect(notes).toContain("## §188.1 What changed (files)");
    expect(notes).toContain("## §188.2 Tests");
    expect(notes).toContain("## §188.3 Verification");
    expect(notes).toContain("## §188.4 Held");
  });
});

describe("v1.4.188 — lib/seo.ts hand merge (W1 + W4, disjoint lines)", () => {
  it("keeps W1's /match-centre description rewrite (v1.4.194: Desk-verified board)", () => {
    // v1.4.194: the /match-centre description names the Desk-verified
    // board; the 188 RSS-feed description is gone. The "news agency RSS
    // feeds" wording stays gone.
    const seo = SEO();
    expect(seo).toContain(
      "Results and fixtures verified by the Momentum India Desk — what happened, and what is next, across Indian sport.",
    );
    expect(seo).not.toContain("news agency RSS feeds");
    expect(seo).not.toContain("gathered automatically from sports news RSS feeds.");
  });

  it("keeps W4's /about/privacy + /about/terms P entries", () => {
    const seo = SEO();
    expect(seo).toContain('"/about/privacy": { t: "Privacy policy"');
    expect(seo).toContain('"/about/terms": { t: "Terms of use"');
    expect(seo).toContain("being prepared — this page will carry them once they are ready");
  });
});
