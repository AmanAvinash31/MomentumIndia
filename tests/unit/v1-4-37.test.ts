/**
 * v1.4.37 — /legacy hero side padding (Aman approved, 18 Nov 2026).
 * The preview's `.hero-in` padding shorthand (`74px 0 150px`, and
 * `64px 0 120px` below 900px) zeroed the `.wrap`'s 18px side padding, so
 * the hero kicker, headline, lede and button sat flush against the screen
 * edge on phone (kicker measured at x=0) and on any viewport below
 * 1180px. Aman approved adding the padding. Both rules now carry 18px
 * sides (`74px 18px 150px` / `64px 18px 120px`), which also aligns the
 * hero text with the page's 18px gutters. The approved preview file
 * (entry-i-redesign-1-revised.html) was synced with the same change so
 * the reference stays the target.
 *
 * What is pinned:
 * - Both `.hero-in` rules carry 18px left/right padding.
 * - The `.wrap`'s own 18px side padding is untouched.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");

describe("v1.4.37 /legacy hero side padding", () => {
  it("gives .hero-in 18px side padding at both breakpoints", () => {
    const css = read("client/src/pages/legacy-hub.css");
    expect(css).toContain(".legacy-hub .hero-in{position:relative;z-index:1;padding:74px 18px 150px;}");
    expect(css).toContain("@media(max-width:900px){.legacy-hub .hero-in{padding:64px 18px 120px;}}");
    expect(css).not.toContain(".hero-in{position:relative;z-index:1;padding:74px 0 150px;}");
    expect(css).not.toContain(".hero-in{padding:64px 0 120px;}");
  });

  it("keeps the .wrap's own 18px side padding", () => {
    const css = read("client/src/pages/legacy-hub.css");
    expect(css).toContain(".legacy-hub .wrap{max-width:1180px;margin:0 auto;padding:0 18px;}");
  });
});
