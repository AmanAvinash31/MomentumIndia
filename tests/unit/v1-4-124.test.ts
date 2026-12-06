/**
 * v1.4.124 — Full profile page for every athlete (Aman approved 26 Nov
 * 2026 ~03:03 SGT): the athletes directory now covers every Indian who
 * represented India at the Olympics, Paralympics, Asian Games, Asian
 * Para Games or Commonwealth Games, plus senior national-team players
 * (all-time) and chess grandmasters — 3,635 merged profile pages, with
 * the athletes index rebuilt as the full directory, every profile URL
 * in the sitemap, server-side slug validation (200 for valid roster
 * slugs, 404 for unknown), and the athletes counts updated everywhere.
 *
 * Data corrections (main-agent calls, 26 Nov 2026): Maharaja Rajinder
 * Singh of Patiala REMOVED (died 1900, never represented India);
 * Pranab Bardhan + Shibhnath Sarkar verified 1/0/0 with clean slugs,
 * duplicate stubs dropped; Ankush Panghal merged on canonical slug
 * 'ankush' with /athletes/ankush-panghal redirecting; Vipraj Nigam
 * verified 1/0/0. Photos are a follow-up, NOT in this patch.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");

describe("v1.4.124 — PATCH_NOTES stays cumulative", () => {
  const notes = fs.readFileSync(path.join(ROOT, "PATCH_NOTES.md"), "utf8");

  // v1.4.125: the startsWith assertion moved to tests/unit/v1-4-125.test.ts
  // (PATCH_NOTES now starts with the v1.4.125 header). This file keeps the
  // contains-check: the v1.4.124 section and the full history must survive.
  it("contains the v1.4.124 header and holds the full history", () => {
    expect(notes).toContain("# PATCH NOTES — v1.4.124 (on v1.4.123)");
    expect(notes.split("\n").length).toBeGreaterThan(6290);
    expect(notes).toContain("# PATCH NOTES — v1.4.123 (on v1.4.122)");
    expect(notes).toContain("v1.4.122");
    expect(notes).toContain("v1.4.98");
    // §98 assertions (v1-4-98): the Sunday 6am cron doc survives.
    expect(notes).toContain("sports-desk-qa-weekly");
    expect(notes).toContain("Sunday 6am IST");
    expect(notes).toContain("Asia/Kolkata");
    expect(notes).toContain("Sun 2026-11-29 06:00:00 IST");
    expect(notes).toContain("does NOT auto-publish");
    // §123 assertions: the IndexNow setup is documented with the
    // correct key (never the example key from the Bing page).
    expect(notes).toContain("IndexNow");
    expect(notes).toContain("b8f0f8db2cf1406594504f3626ed8c47");
    expect(notes).toContain("indexnow-submit");
    // §124 assertions: the all-athletes expansion is documented —
    // the canonical numbers, the data corrections, the counts update
    // and the slug-validation approach.
    expect(notes).toContain("3,635");
    expect(notes).toContain("Maharaja");
    expect(notes).toContain("Bardhan");
    expect(notes).toContain("ankush");
    expect(notes).toContain("Vipraj");
    expect(notes).toContain("displayMedals");
    expect(notes).toContain("slug validation");
  });
});
