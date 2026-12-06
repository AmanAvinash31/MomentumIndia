/**
 * Patch v1.4.150 (on v1.4.149) — medal chips on player ID cards:
 * dark navy glass (option B). Aman approved this 30 Nov 2026 ~08:52
 * SGT after a preview (~/workspace/medal-chip-preview/ — option B,
 * the middle card, chosen over A current and C medal colours).
 *
 * The problem: the `MedalChip` in `client/src/components/athlete-profile.tsx`
 * (the frosted-glass Gold/Silver/Bronze/Total chips over the photo on
 * the F1-style athlete ID card) was white text on a near-transparent
 * white chip (rgba(255,255,255,.14)) — unreadable on bright photos
 * (Saina Nehwal's Delhi 2010 backdrop), fine on dark ones. Option B
 * makes the chip dark navy frosted glass (rgba(8,12,28,.66)) with the
 * same white text, so it reads on any photo, bright or dark. Only the
 * chip background, border and shadow changed; width, skew, padding,
 * dots and text sizes are untouched. It is the one shared `MedalChip`,
 * so the fix applies to every PEOPLE profile ID card. The roster
 * medal section, MedalTriplet/StackBar and the homepage F1 chips are
 * out of scope (they sit on dark bases and read fine) and are pinned
 * untouched below.
 */

import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const NOTES = () => read("PATCH_NOTES.md");
const PROFILE = () => read("client/src/components/athlete-profile.tsx");

describe("v1.4.150 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.150 header and keeps the history", () => {
    const notes = NOTES();
    expect(notes).toContain("# PATCH NOTES — v1.4.150 (on v1.4.149)");
    expect(notes).toContain("# PATCH NOTES — v1.4.149 (on v1.4.148)");
    expect(notes).toContain("# PATCH NOTES — v1.4.148 (on v1.4.147)");
  });

  it("records the chip fix and that there is no v1.4.143", () => {
    const notes = NOTES();
    expect(notes).toContain("MedalChip");
    expect(notes).toContain("rgba(8,12,28,.66)");
    expect(notes).toContain("Saina");
    expect(notes).toContain("v1.4.143");
  });
});

describe("v1.4.150 — MedalChip is option B (dark navy glass)", () => {
  it("uses the dark navy frosted background, border and shadow from the approved preview", () => {
    const src = PROFILE();
    expect(src).toContain('background: "rgba(8,12,28,.66)"');
    expect(src).toContain('border: "1px solid rgba(255,255,255,.35)"');
    expect(src).toContain(
      'boxShadow: "inset 0 1px 0 rgba(255,255,255,.28), 0 4px 14px rgba(0,0,0,.45)"',
    );
    // Same backdrop blur/saturate as the preview's option B.
    expect(src).toContain('backdropFilter: "blur(10px) saturate(1.3)"');
  });

  it("keeps the white text — only the chip behind it darkened", () => {
    const src = PROFILE();
    expect(src).toContain("text-white/85");
    expect(src).toContain('text-[22px] font-black leading-none text-white');
  });

  it("drops the old unreadable white-on-white chip", () => {
    const src = PROFILE();
    expect(src).not.toContain('background: "rgba(255,255,255,.14)"');
    expect(src).not.toContain('border: "1px solid rgba(255,255,255,.38)"');
    expect(src).not.toContain(
      'boxShadow: "inset 0 1px 0 rgba(255,255,255,.55), 0 4px 14px rgba(0,0,0,.35)"',
    );
    expect(src).not.toContain("text-white/80");
  });

  it("keeps the chip geometry, dots and sizes identical", () => {
    const src = PROFILE();
    expect(src).toContain("w-[74px]");
    expect(src).toContain('transform: "skewX(-10deg)"');
    expect(src).toContain('transform: "skewX(10deg)"');
    expect(src).toContain('dot="#f6c453"');
    expect(src).toContain('dot="#e2e8f0"');
    expect(src).toContain('dot="#d97706"');
    expect(src).toContain('label="Gold"');
    expect(src).toContain('label="Silver"');
    expect(src).toContain('label="Bronze"');
    expect(src).toContain('label="Total"');
  });

  it("scopes the change to athlete-profile.tsx — the roster medal section is untouched", () => {
    const roster = read("client/src/components/roster-athlete-profile.tsx");
    expect(roster).not.toContain("rgba(8,12,28,.66)");
    expect(roster).toContain("roster-profile-medals");
    // The homepage F1 chips still use their own dark-base styling.
    const home = read("client/src/mi-home-v20.css");
    expect(home).toContain(".f1-ath-chip");
  });
});
