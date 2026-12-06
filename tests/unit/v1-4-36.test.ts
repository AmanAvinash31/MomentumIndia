/**
 * v1.4.36 — /legacy fidelity fixes, found by a section-by-section browser
 * comparison of the built /legacy page against the approved Redesign 1
 * revised preview (entry-i-redesign-1-revised.html, 17 Nov 2026 22:42 SGT).
 * The comparison rendered the preview file and the built site side by side
 * in the same browser at 1440 and 390, with the four real Wikimedia photos
 * served locally (the sandbox proxy blocks thumb.wikimedia.org). Two real
 * differences, both caused by the site shell's CSS, not by the port:
 *
 * 1. Tailwind's `.ring` utility adds a blue 3px ring shadow
 *    (`rgba(59,130,246,.5) 0 0 0 3px`) to the moments dial — the preview's
 *    dial has no shadow. The ported `.ring` rule now carries
 *    `box-shadow:none`. (Measured: computed box-shadow was `none` in the
 *    preview and the Tailwind ring in the site.)
 * 2. Tailwind's preflight zeroes every heading/paragraph margin, but the
 *    preview relies on the browser's default margins for h4 (athlete names
 *    `.ath h4`, 1.33em = 22.61px top/bottom at 17px — 45px per athlete card,
 *    262px across the section) and for bare <p> (near-miss hero story,
 *    athlete-overlay tally). The ported CSS now restores them with
 *    `.legacy-hub h4,.legacy-hub p{margin:revert}`. The preview's own
 *    explicit margin rules are all class-based and more specific (and
 *    later in the file), so they still win where the preview sets a margin.
 *
 * What is pinned:
 * - The `.ring` rule sets box-shadow:none.
 * - The h4/p revert rule exists and sits before the preview's explicit
 *   margin rules, which are still present (.spcard h4, .sh p, .tile p).
 * - The `.ath h4` rule still sets no margin (the revert is what restores
 *   the preview's UA-default spacing for athlete names).
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");

describe("v1.4.36 /legacy shell-collision fixes", () => {
  it("neutralises Tailwind's .ring shadow on the moments dial", () => {
    const css = read("client/src/pages/legacy-hub.css");
    const m = css.match(/\.legacy-hub \.ring\{([^}]*)\}/);
    expect(m).not.toBeNull();
    expect(m![1]).toContain("box-shadow:none");
    expect(m![1]).toContain("position:absolute");
  });

  it("restores the preview's UA-default margins for h4 and bare <p>", () => {
    const css = read("client/src/pages/legacy-hub.css");
    const revert = css.match(/\.legacy-hub h4,\s*\.legacy-hub p\{margin:revert;?\}/);
    expect(revert).not.toBeNull();
    // The revert rule must come before the preview's explicit margin rules,
    // which are more specific and therefore still win where they set one.
    const revertAt = css.indexOf(revert![0]);
    for (const rule of [
      ".spcard h4{font:700 20px \"Barlow Condensed\";text-transform:uppercase;margin:0 0 6px;",
      ".sh p{color:var(--muted);margin:0;",
      ".tile p{margin:4px 0 14px",
    ])
      expect(css.indexOf(rule)).toBeGreaterThan(revertAt);
    // The athlete-name rule still sets no margin of its own: the revert is
    // what gives it the preview's 1.33em UA-default top/bottom margins.
    const ath = css.match(/\.legacy-hub \.ath h4\{([^}]*)\}/);
    expect(ath).not.toBeNull();
    expect(ath![1]).not.toContain("margin");
  });
});
