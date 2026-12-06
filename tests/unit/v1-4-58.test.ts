import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const css = readFileSync(join(__dirname, "../../client/src/pages/next-major.css"), "utf8");

describe("v1.4.58 — hero LA28 / UPCOMING gap", () => {
  it("the gradient span carries padding that gives the italic overhang back", () => {
    // The h1 is italic (line-height .98); the "8" overhangs its advance box by
    // ~0.14-0.155em, which ate the badge's 12px margin and left a ~1px visual gap
    // at desktop/iPad widths (measured 0.6px at 1440, 1.8px at 1180). The padding
    // is in h1 em units so it scales with the font that overhangs; a badge margin
    // in em would resolve against the badge's own .7rem font-size (~1px) and
    // would not fix it.
    const m = css.match(/\.nm\s+\.hero\s+h1\s+\.grad\s*\{[^}]*\}/);
    expect(m, "hero h1 .grad rule must exist").not.toBeNull();
    expect(m![0]).toContain("padding-right: .15em");
  });

  it("the base badge margin is untouched (12px)", () => {
    const m = css.match(/\.nm\s+\.status-badge\s*\{[^}]*\}/);
    expect(m).not.toBeNull();
    expect(m![0]).toContain("margin-left: 12px");
  });

  it("the nm-page body class (white-stripe fix) is still wired", () => {
    const tsx = readFileSync(join(__dirname, "../../client/src/pages/next-major.tsx"), "utf8");
    expect(tsx).toContain("nm-page");
    expect(css).toContain("nm-page");
  });
});
