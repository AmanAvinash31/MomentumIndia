/**
 * Patch v1.4.151 (on v1.4.147) — homepage hero switch to the India vs
 * New Zealand 2nd Test, Christchurch. Aman asked 30 Nov 2026 ~08:58 SGT,
 * twice. TIME-SENSITIVE queue-jump: the match is live now (day 4 of 5,
 * ends 1 Dec 2026), so it builds in parallel on the 147 tree while
 * v1.4.148 builds on the same tree — 148 does NOT contain this change,
 * and the 149 build MUST port it forward (home-f1.tsx + this test +
 * PATCH_NOTES section) so it isn't lost from the line.
 *
 * Mechanism mirrors the Wellington Test window exactly: a Christchurch
 * window 27 Nov-1 Dec 2026 (Hagley Oval), day number computed from the
 * date, scorecard only from 30 Nov when the lunch day-4 score is
 * verified. After 1 Dec the hero rolls to the next major automatically.
 *
 * Verified score snapshot (re-verified at build time, 30 Nov ~09:00 SGT,
 * from Reuters + AFP + IANS + Cricbuzz + myKhel, all agreeing):
 * lunch, day 4 · 30 Nov 2026 — New Zealand 356 & 257/4 (71.3 overs),
 * India 246 (86.1 overs); Ravindra 120 (174 balls, 14 fours, 2 sixes),
 * Mitchell 51 not out (103 balls); New Zealand lead by 367 runs.
 * Post-lunch live figures (e.g. 276/5 per News18) are mid-session and
 * are NOT used — only the timestamped lunch snapshot. No live or
 * unverified number anywhere. The unapproved run-62 day-3 draft is NOT
 * linked; both Christchurch branches link /news and /next-major only.
 * Hero background stays /img/crowd.webp, as the Wellington hero used.
 * There is no v1.4.143.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { heroLead, CHCH_TEST_START, CHCH_TEST_END, CHCH_TEST_SCORE_FROM } from "../../client/src/components/home-f1";
import type { DirectoryPageEvent } from "../../client/src/components/events/events-types";

const ROOT = path.resolve(__dirname, "../..");
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const NOTES = () => read("PATCH_NOTES.md");
const HERO_SRC = () => read("client/src/components/home-f1.tsx");

/** Minimal event for the rollover branch — heroLead reads the dates,
 *  the name, and (since v1.4.192) the eligibility fields: a major
 *  must be verified, EXACT-dated and non-null-dated to qualify for
 *  step 2, so the helper supplies those. */
const majorEvent = (start_date: string, end_date: string, event_name: string) =>
  ({ start_date, end_date, event_name, event_type: "Championship", competition_level: "National", age_category: "Senior", date_precision: "EXACT", verification_status: "CONFIRMED" }) as unknown as DirectoryPageEvent;

describe("v1.4.151 — PATCH_NOTES stays cumulative", () => {
  it("keeps the v1.4.151 header in history", () => {
    const notes = NOTES();
    expect(notes).toContain("# PATCH NOTES — v1.4.151 (on v1.4.147)");
    expect(notes).toContain("# PATCH NOTES — v1.4.147 (on v1.4.146)");
    expect(notes).toContain("# PATCH NOTES — v1.4.146 (on v1.4.145)");
  });

  it("records the verified lunch day-4 snapshot and its timestamp", () => {
    const notes = NOTES();
    expect(notes).toContain("257/4");
    expect(notes).toContain("lunch, day 4");
    expect(notes).toContain("30 Nov 2026");
    expect(notes).toContain("Ravindra 120");
    expect(notes).toContain("lead by 367");
  });
});

describe("v1.4.151 — Christchurch window", () => {
  it("pins the window and the score-from date", () => {
    expect(CHCH_TEST_START).toBe("2026-11-27");
    expect(CHCH_TEST_END).toBe("2026-12-01");
    expect(CHCH_TEST_SCORE_FROM).toBe("2026-11-30");
  });

  it("is the fixture branch on days 1-3 (27-29 Nov), score hidden until verified", () => {
    expect(heroLead(undefined, "2026-11-27")).toEqual({ kind: "chch-fixture", day: 1 });
    expect(heroLead(undefined, "2026-11-28")).toEqual({ kind: "chch-fixture", day: 2 });
    expect(heroLead(undefined, "2026-11-29")).toEqual({ kind: "chch-fixture", day: 3 });
  });

  it("is the score branch on days 4-5 (30 Nov-1 Dec)", () => {
    expect(heroLead(undefined, "2026-11-30")).toEqual({ kind: "chch-score", day: 4 });
    expect(heroLead(undefined, "2026-12-01")).toEqual({ kind: "chch-score", day: 5 });
  });

  it("rolls to the next major after 1 Dec, exactly as after 23 Nov", () => {
    const next = majorEvent("2026-12-20", "2026-12-20", "Tata Steel World 25K Kolkata");
    expect(heroLead([next], "2026-12-02")).toEqual({ kind: "major", event: next });
    // And with no events at all it falls through to the latest Desk story.
    expect(heroLead([], "2026-12-02").kind).toBe("story");
    expect(heroLead(undefined, "2026-12-02").kind).toBe("story");
  });

  it("leaves the Wellington window untouched", () => {
    expect(heroLead(undefined, "2026-11-19")).toEqual({ kind: "test-fixture", day: 1 });
    expect(heroLead(undefined, "2026-11-22")).toEqual({ kind: "test-score", day: 4 });
    expect(heroLead(undefined, "2026-11-23")).toEqual({ kind: "test-score", day: 5 });
    // The gap days between the Tests roll to the next major, not to a Test.
    const next = majorEvent("2026-12-20", "2026-12-20", "Tata Steel World 25K Kolkata");
    expect(heroLead([next], "2026-11-24")).toEqual({ kind: "major", event: next });
    expect(heroLead([next], "2026-11-26")).toEqual({ kind: "major", event: next });
  });
});

describe("v1.4.151 — Christchurch hero copy carries only the verified snapshot", () => {
  it("renders the lunch day-4 scorecard figures and the Hagley Oval venue", () => {
    const src = HERO_SRC();
    expect(src).toContain("Christchurch Test");
    expect(src).toContain("Hagley Oval");
    expect(src).toContain("356 &amp; 257/4");
    expect(src).toContain("Ravindra 120 · Mitchell 51*");
    expect(src).toContain("New Zealand lead by 367 runs");
    expect(src).toContain("Lunch, day 4 · 30 Nov 2026");
    expect(src).toContain("India tour of New Zealand · Christchurch");
  });

  it("links only /news and /next-major from the Christchurch branches — never an unapproved draft", () => {
    const src = HERO_SRC();
    const start = src.indexOf('lead.kind === "chch-score"');
    const end = src.indexOf('lead.kind === "major"', start);
    const chchBlock = src.slice(start, end);
    expect(chchBlock).toContain('href="/news"');
    expect(chchBlock).toContain('href="/next-major"');
    expect(chchBlock).not.toContain("/news/india-");
    expect(chchBlock).not.toContain("christchurch-day-3");
  });

  it("leaves the Wellington scorecard untouched", () => {
    const src = HERO_SRC();
    expect(src).toContain("720/9");
    expect(src).toContain("Basin Reserve");
    expect(src).toContain("Stumps, day 4 · 22 Nov 2026");
    expect(src).toContain("/news/india-declare-720-9-wellington-day-4-pant-sena-2026");
  });
});
