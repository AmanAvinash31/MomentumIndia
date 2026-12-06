/**
 * v1.4.140 — on v1.4.139. A style-only patch: the /events filter drawer
 * is ported to the APPROVED glass + glossy theme from the preview
 * (~/workspace/filter-glass-preview.html, Aman 27 Nov 2026 ~22:09 SGT,
 * "Loved it..Go for it"). The preview is the design authority: frosted
 * glass drawer/chips/rows (translucent fill + backdrop blur + light
 * border + inset top highlight) and glossy buttons (gold gradient +
 * top sheen on Apply / selected sport row / "N selected" bar, pale
 * gradient + sheen on More/Back). The preview's Current/Glass toggle
 * is preview chrome and is NOT ported — the drawer is glass
 * permanently. Nothing else changes: no counting, filter, icon or
 * data change; the facet counts are exactly as the live drawer shows
 * them. Text colours are unchanged (labels #ffffff, counts #d5dee9).
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "../..");
const read = (rel: string) => fs.readFileSync(path.resolve(ROOT, rel), "utf8");

const css = () => read("client/src/pages/events-hub.css");
const tsx = () => read("client/src/pages/events.tsx");

/** The CSS block for one selector (first match), or "" when absent.
 * Anchored to a line start so ".eh-sport-count {" does not match the
 * ".eh-sport-row.eh-sport-selected .eh-sport-count {" rule first. */
function rule(selector: string): string {
  const text = css();
  const at = text.indexOf(`\n${selector}`);
  if (at === -1) return "";
  const open = text.indexOf("{", at);
  const close = text.indexOf("}", open);
  return open === -1 || close === -1 ? "" : text.slice(open + 1, close);
}

describe("v1.4.140 — PATCH_NOTES stays cumulative", () => {
  const notes = fs.readFileSync(path.join(ROOT, "PATCH_NOTES.md"), "utf8");

  it("starts with the v1.4.140 header and holds the full history (134 skipped)", () => {
    // v1.4.141: the 140 header is history now (contains, not startsWith).
    expect(notes).toContain("# PATCH NOTES — v1.4.140 (on v1.4.139)");
    expect(notes).toContain("# PATCH NOTES — v1.4.139 (on v1.4.138)");
    expect(notes).toContain("# PATCH NOTES — v1.4.138 (on v1.4.137)");
    expect(notes).toContain("# PATCH NOTES — v1.4.137 (on v1.4.136)");
    expect(notes).toContain("# PATCH NOTES — v1.4.136 (on v1.4.135)");
    expect(notes).toContain("# PATCH NOTES — v1.4.135 (on v1.4.133)");
    expect(notes).toContain("# PATCH NOTES — v1.4.133 (on v1.4.132)");
    expect(notes).toContain("v1.4.134");
    expect(notes.split("\n").length).toBeGreaterThan(9000);
    expect(notes).toContain("046fdbe4cb30f8a083d4da69593ece47");
    expect(notes).toContain("25871c2ee91e6cbe1e058ad48e7784e2");
    expect(notes).toContain("98cc64a7391c62b659f0f4d6c4c7fed9");
    expect(notes).toContain("filter-glass-preview.html");
    expect(notes).toContain("glass");
  });
});

describe("v1.4.140 — glass drawer tokens", () => {
  it("the drawer is frosted glass: translucent fill + 20px blur + light border", () => {
    const r = rule(".eh-drawer {");
    expect(r).toContain("rgba(13, 20, 38, 0.55)");
    expect(r).toContain("backdrop-filter: blur(20px) saturate(1.5)");
    expect(r).toContain("-webkit-backdrop-filter: blur(20px) saturate(1.5)");
    expect(r).toContain("rgba(255, 255, 255, 0.16)");
    expect(r).toContain("inset 1px 0 0 rgba(255, 255, 255, 0.1)");
  });

  it("the drawer keeps the preview's rounded left corners on desktop", () => {
    const text = css();
    expect(text).toContain("@media (min-width: 1024px)");
    const at = text.indexOf("@media (min-width: 1024px)", text.indexOf("v1.4.140"));
    expect(at).toBeGreaterThan(-1);
    expect(text.slice(at, at + 200)).toContain("border-radius: 16px 0 0 16px");
  });

  it("chips and sport rows are glass: 0.07 fill + 12px blur + light border + inset highlight", () => {
    for (const sel of [".eh-opt {", ".eh-sport-row {"]) {
      const r = rule(sel);
      expect(r).toContain("rgba(255, 255, 255, 0.07)");
      expect(r).toContain("blur(12px)");
      expect(r).toContain("rgba(255, 255, 255, 0.14)");
      expect(r).toContain("inset 0 1px 0 rgba(255, 255, 255, 0.1)");
    }
    // The year toggle is glass too, but the preview gives it no inset
    // highlight (its rule has fill + blur + border only).
    const year = rule(".eh-month-year-btn {");
    expect(year).toContain("rgba(255, 255, 255, 0.07)");
    expect(year).toContain("blur(12px)");
    expect(year).toContain("rgba(255, 255, 255, 0.14)");
    const search = rule(".eh-sport-search {");
    expect(search).toContain("rgba(255, 255, 255, 0.08)");
    expect(search).toContain("blur(12px)");
    expect(search).toContain("rgba(255, 255, 255, 0.16)");
  });

  it("the close button and drawer selects are glass too", () => {
    const close = rule(".eh-close {");
    expect(close).toContain("rgba(255, 255, 255, 0.08)");
    expect(close).toContain("rgba(255, 255, 255, 0.16)");
    const sel = rule(".eh-drawer select {");
    expect(sel).toContain("rgba(255, 255, 255, 0.08)");
    expect(sel).toContain("blur(12px)");
  });

  it("selected chips stay a translucent gold tint, not a solid field", () => {
    const r = rule(".eh-opt.eh-selected {");
    expect(r).toContain("rgba(232, 168, 62, 0.18)");
    expect(r).not.toContain("#49371e");
  });
});

describe("v1.4.140 — glossy gold and glossy dark", () => {
  const GOLD =
    "linear-gradient(180deg, #f6c453 0%, #e8a83e 45%, #d18f1f 100%)";
  const SHEEN =
    "linear-gradient(\n    180deg,\n    rgba(255, 255, 255, 0.55) 0%,\n    rgba(255, 255, 255, 0.14) 55%,\n    rgba(255, 255, 255, 0) 62%\n  )";

  it("the drawer-foot Apply button is glossy gold with a sheen", () => {
    const r = rule(".eh-drawerfoot .eh-primary {");
    expect(r).toContain(GOLD);
    expect(r).toContain("color: #171717");
    expect(r).toContain("0 6px 18px rgba(232, 168, 62, 0.35)");
    expect(r).toContain("inset 0 1px 0 rgba(255, 255, 255, 0.65)");
    const text = css();
    expect(text).toContain(".eh-drawerfoot .eh-primary::before");
    expect(text).toContain(SHEEN);
  });

  it("the selected sport row is glossy gold with a sheen", () => {
    const r = rule(".eh-sport-row.eh-sport-selected {");
    expect(r).toContain(GOLD);
    expect(r).toContain("color: #171717");
    expect(r).toContain("rgba(255, 255, 255, 0.35)");
    expect(r).toContain("0 4px 14px rgba(232, 168, 62, 0.35)");
    const text = css();
    expect(text).toContain(".eh-sport-row.eh-sport-selected::before");
  });

  it("the 'N selected' bar is glossy gold with a sheen", () => {
    const r = rule(".eh-sport-summary {");
    expect(r).toContain(
      "linear-gradient(180deg, rgba(246, 196, 83, 0.92), rgba(232, 168, 62, 0.82))",
    );
    expect(r).toContain("color: #171717");
    const text = css();
    expect(text).toContain(".eh-sport-summary::before");
  });

  it("More/Back are glossy dark with a sheen", () => {
    const r = rule(".eh-sport-pager-btn {");
    expect(r).toContain(
      "linear-gradient(180deg, rgba(255, 255, 255, 0.14), rgba(255, 255, 255, 0.04))",
    );
    expect(r).toContain("rgba(255, 255, 255, 0.2)");
    const text = css();
    expect(text).toContain(".eh-sport-pager-btn::before");
  });

  it("sheen children sit above the sheen (z-index 1), and the hidden checkbox input is excluded", () => {
    const text = css();
    expect(text).toContain(".eh-drawerfoot .eh-primary > span,");
    expect(text).toContain(".eh-sport-pager-btn > span,");
    expect(text).toContain(
      ".eh-sport-row.eh-sport-selected > *:not(.eh-sport-input),",
    );
    expect(text).toContain(".eh-sport-summary > * {");
  });

  it("the global .eh-primary (hero search, empty state, discard) is NOT glossy", () => {
    // The flat gold gradient stays on the global rule; the glossy
    // three-stop gradient appears only in the drawer-foot rule.
    const text = css();
    const globalAt = text.indexOf(".eh-searchrow button,\n.eh-primary {");
    expect(globalAt).toBeGreaterThan(-1);
    const globalBlock = text.slice(globalAt, globalAt + 300);
    expect(globalBlock).toContain(
      "linear-gradient(180deg, #f2bd5c, #e8a83e)",
    );
    expect(globalBlock).not.toContain("#f6c453");
  });

  it("the Apply and pager button labels are wrapped in spans (above the sheen)", () => {
    const x = tsx();
    expect(x).toContain("<span>← Back</span>");
    expect(x).toContain("<span>More →</span>");
    expect(x).toContain("<span>\n                Show {draftFilteredCount}");
  });
});

describe("v1.4.140 — text colours and the un-ported toggle", () => {
  it("labels stay white and counts stay #d5dee9", () => {
    expect(rule(".eh-filtergroup > label {")).toContain("color: #ffffff");
    expect(rule(".eh-sport-row {")).toContain("color: #ffffff");
    expect(rule(".eh-opt {")).toContain("color: #ffffff");
    expect(rule(".eh-sport-count {")).toContain("color: #d5dee9");
    expect(rule(".eh-sport-page-indicator {")).toContain("color: #d5dee9");
  });

  it("the selected year button is solid gold with a dark count (preview)", () => {
    const r = rule(".eh-month-year-btn.eh-selected {");
    expect(r).toContain("background: #e8a83e");
    expect(r).toContain("color: #171717");
    expect(
      rule(".eh-month-year-btn.eh-selected .eh-month-year-count {"),
    ).toContain("color: #3d2c05");
  });

  it("no Current/Glass toggle exists in the site (preview chrome only)", () => {
    const x = tsx();
    const c = css();
    expect(x).not.toContain("Glass + Glossy");
    expect(x).not.toContain("data-style");
    expect(x).not.toContain("hub-glass-toggle");
    expect(c).not.toContain("[data-style");
    expect(c).not.toContain("style-glass");
    expect(c).not.toContain("style-solid");
  });

  it("no solid drawer field colours remain in the drawer rules", () => {
    // The old solid fills must be gone from the drawer elements.
    for (const sel of [".eh-opt {", ".eh-sport-row {", ".eh-sport-search {"]) {
      expect(rule(sel)).not.toContain("#19283a");
    }
    expect(rule(".eh-drawer {")).not.toContain("#101a28");
    expect(rule(".eh-close {")).not.toContain("#243246");
    expect(rule(".eh-sport-summary {")).not.toContain("#49371e");
  });
});
