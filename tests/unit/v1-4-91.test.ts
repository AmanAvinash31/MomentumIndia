/**
 * v1.4.91 — homepage hero headline size (Aman, 23 Nov 2026, iPad landscape).
 * The hero headline was too big: it rendered at 76.8px on iPad landscape
 * (1180px) and desktop (1440px), 51.6px on phone (390px). One CSS line,
 * client/src/mi-home-v20.css line 166 (.f1-hero-h1 font-size clamp),
 * was reduced from clamp(2.6rem, 2.2rem + 4.2vw, 4.8rem) to
 * clamp(2.1rem, 1.8rem + 3vw, 3.6rem) — ~57.6px at 1180/1440, ~40.5px
 * at 390. Nothing else on the hero changed (dek, scorecard, other rules).
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const CSS_PATH = "client/src/mi-home-v20.css";

function heroH1Rule(): string {
  const css = readFileSync(CSS_PATH, "utf8");
  const m = css.match(/\.mi-home-v20\s+\.f1-hero-h1\s*\{[^}]*\}/);
  expect(m, ".f1-hero-h1 rule must exist in mi-home-v20.css").not.toBeNull();
  return m![0];
}

function clampParts(rule: string): { min: number; preferred: string; max: number } {
  const m = rule.match(/font-size:\s*clamp\(\s*([\d.]+)rem\s*,\s*([^,]+),\s*([\d.]+)rem\s*\)/);
  expect(m, ".f1-hero-h1 must carry a rem clamp font-size").not.toBeNull();
  return { min: parseFloat(m![1]), preferred: m![2].trim(), max: parseFloat(m![3]) };
}

describe("v1.4.91 homepage hero headline size", () => {
  it("the hero headline max is 3.6rem, not the old 4.8rem", () => {
    const { max } = clampParts(heroH1Rule());
    expect(max).toBe(3.6);
  });

  it("the hero headline min is at most 2.1rem", () => {
    const { min } = clampParts(heroH1Rule());
    expect(min).toBeLessThanOrEqual(2.1);
  });

  it("the preferred size scales at 3vw, not the old 4.2vw", () => {
    const { preferred } = clampParts(heroH1Rule());
    expect(preferred).toContain("3vw");
    expect(preferred).not.toContain("4.2vw");
  });
});
