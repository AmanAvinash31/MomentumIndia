/**
 * Patch v1.4.152 (on v1.4.150) — hide zero medal chips on the player
 * ID card. Aman approved this 30 Nov 2026 ~11:00 SGT ("Yes remove
 * zero chip") — the follow-up to the §150.3 flag 2 (Neeraj Chopra's
 * card showed a "BRONZE 0" chip because the ID card rendered all
 * four chips unconditionally).
 *
 * The rule: a MedalChip is not rendered when its count is 0. It lives
 * in the one shared `MedalChip` in
 * `client/src/components/athlete-profile.tsx`, so it applies uniformly
 * to Gold, Silver, Bronze and Total on every PEOPLE profile ID card.
 * Total is 0 only when Gold, Silver and Bronze are all 0, so a
 * profile with no medals at all shows no chips. The chip styling from
 * v1.4.150 (dark navy glass, rgba(8,12,28,.66), white text) is
 * untouched — this is purely about whether a zero chip renders. The
 * roster-profile side already never renders a zero medal number and
 * is untouched, as are MedalTriplet/StackBar and the homepage F1
 * chips.
 */

import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { PEOPLE, personMedals } from "@/data";

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const NOTES = () => read("PATCH_NOTES.md");
const PROFILE = () => read("client/src/components/athlete-profile.tsx");

describe("v1.4.152 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.152 header and keeps the history", () => {
    const notes = NOTES();
    expect(notes).toContain("# PATCH NOTES — v1.4.152 (on v1.4.150)");
    expect(notes).toContain("# PATCH NOTES — v1.4.150 (on v1.4.149)");
    expect(notes).toContain("# PATCH NOTES — v1.4.149 (on v1.4.148)");
  });

  it("records the zero-chip rule and that there is no v1.4.143", () => {
    const notes = NOTES();
    expect(notes).toContain("MedalChip");
    expect(notes).toContain("zero");
    expect(notes).toContain("Srihari Nataraj");
    expect(notes).toContain("v1.4.143");
  });
});

describe("v1.4.152 — MedalChip does not render a zero count", () => {
  it("returns null when the value is 0, inside the shared MedalChip", () => {
    const src = PROFILE();
    const guard = "if (value === 0) return null;";
    expect(src).toContain(guard);
    // Exactly one guard, in the one shared chip — the rule is uniform,
    // not per call site.
    expect(src.split(guard).length - 1).toBe(1);
    // The guard sits before the chip JSX, so no zero chip can render.
    expect(src.indexOf(guard)).toBeLessThan(src.indexOf("w-[74px]"));
  });

  it("keeps all four call sites — the rule hides, it does not delete", () => {
    const src = PROFILE();
    expect(src).toContain('<MedalChip label="Gold" value={m.G} dot="#f6c453" />');
    expect(src).toContain('<MedalChip label="Bronze" value={m.B} dot="#d97706" />');
    expect(src).toContain('<MedalChip label="Silver" value={m.S} dot="#e2e8f0" />');
    expect(src).toContain('<MedalChip label="Total" value={total} dot={null} />');
  });

  it("leaves the v1.4.150 dark navy glass styling untouched", () => {
    const src = PROFILE();
    expect(src).toContain('background: "rgba(8,12,28,.66)"');
    expect(src).toContain('border: "1px solid rgba(255,255,255,.35)"');
    expect(src).toContain(
      'boxShadow: "inset 0 1px 0 rgba(255,255,255,.28), 0 4px 14px rgba(0,0,0,.45)"',
    );
    expect(src).toContain("text-white/85");
    expect(src).toContain("w-[74px]");
    expect(src).toContain('transform: "skewX(-10deg)"');
  });

  it("scopes the change to athlete-profile.tsx — the roster side is untouched", () => {
    const roster = read("client/src/components/roster-athlete-profile.tsx");
    expect(roster).not.toContain("MedalChip");
    expect(roster).not.toContain("rgba(8,12,28,.66)");
    expect(roster).toContain("roster-profile-medals");
  });
});

describe("v1.4.152 — the data behind the three rendered cases", () => {
  it("Neeraj Chopra is 5 gold, 3 silver, 0 bronze — Bronze is the chip that goes", () => {
    const neeraj = PEOPLE.find((p) => p.slug === "neeraj-chopra");
    expect(neeraj).toBeDefined();
    const m = personMedals(neeraj!);
    expect([m.G, m.S, m.B]).toEqual([5, 3, 0]);
    expect(m.G + m.S + m.B).toBe(8);
  });

  it("Saina Nehwal has no zero medal type — all four chips stay", () => {
    const saina = PEOPLE.find((p) => p.slug === "saina-nehwal");
    expect(saina).toBeDefined();
    const m = personMedals(saina!);
    expect([m.G, m.S, m.B]).toEqual([3, 2, 5]);
    expect(m.G + m.S + m.B).toBe(10);
  });

  it("Srihari Nataraj is the only zero-total PEOPLE profile — no chips at all", () => {
    const zero = PEOPLE.filter((p) => {
      const m = personMedals(p);
      return m.G + m.S + m.B === 0;
    });
    expect(zero.map((p) => p.slug)).toEqual(["srihari-nataraj"]);
    const m = personMedals(zero[0]);
    expect([m.G, m.S, m.B]).toEqual([0, 0, 0]);
  });

  it("the uniform rule also applies to the other profiles with a zero medal type", () => {
    // 109 of the 138 PEOPLE profiles have a total above zero but a zero
    // in at least one medal type — each of them loses that zero chip.
    // This pins the measured scope of the change, not just the headline cases.
    // (111 at v1.4.152; v1.4.164's backfill gave two profiles their
    // missing medal type.)
    const partial = PEOPLE.filter((p) => {
      const m = personMedals(p);
      return m.G + m.S + m.B > 0 && (m.G === 0 || m.S === 0 || m.B === 0);
    });
    expect(PEOPLE.length).toBe(138);
    expect(partial.length).toBe(109);
  });
});
