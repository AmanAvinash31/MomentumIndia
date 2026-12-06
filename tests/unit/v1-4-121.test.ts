/**
 * v1.4.121 — test-cleanup patch (Aman approved, 25 Nov 2026): fixes
 * the three known failing tests so the suite is fully green. No
 * redesign, no new features, no data changes.
 *
 * 1. routes.test.ts "handles email variations" — TEST FIX. The shipped
 *    seed DB already holds subscriber user.special+tag@example.com,
 *    and POST /api/subscribe (and /api/follow) deliberately withhold
 *    the manage token for an existing record (v1.4.53 takeover
 *    guard), so the test was state-dependent. It now uses a fresh
 *    address per run, preserving the + and mixed-case variations.
 * 2. sports-agent cleanText "strips HTML tags and decodes HTML
 *    entities" — CODE FIX. The tag-strip regex stripped ANY <...>
 *    sequence, including decoded literal text (<Day 3>). It now
 *    matches known HTML tags only, so <Day 3> survives while <p>,
 *    <b>, <li> etc. are still stripped.
 * 3. v1-4-26 "the bare-badge surfaces now go through the shared
 *    rule" — CODE FIX. The standalone detail page rendered its date
 *    window as a bare badge with no "(Tentative)" marker (lost in
 *    the v1.4.85 redesign). The Dates row and the hero pill now
 *    carry the marker like every other surface.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");

describe("v1.4.121 — PATCH_NOTES stays cumulative", () => {
  const notes = fs.readFileSync(path.join(ROOT, "PATCH_NOTES.md"), "utf8");

  it("starts with the v1.4.121 header and holds the full history", () => {
    // v1.4.122 prepends its own header, so the v1.4.121 header no
    // longer sits at the top of the file — it must still be present
    // (the top-header assertion lives in the newest version's test).
    expect(notes).toContain("# PATCH NOTES — v1.4.121 (on v1.4.120)");
    expect(notes.split("\n").length).toBeGreaterThan(5968);
    expect(notes).toContain("# PATCH NOTES — v1.4.120 (on v1.4.119)");
    expect(notes).toContain("v1.4.119");
    expect(notes).toContain("v1.4.98");
    // §98 assertions (v1-4-98): the Sunday 6am cron doc survives.
    expect(notes).toContain("sports-desk-qa-weekly");
    expect(notes).toContain("Sunday 6am IST");
    expect(notes).toContain("Asia/Kolkata");
    expect(notes).toContain("Sun 2026-11-29 06:00:00 IST");
    expect(notes).toContain("does NOT auto-publish");
  });
});
