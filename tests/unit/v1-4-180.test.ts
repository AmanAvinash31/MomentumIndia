/**
 * Patch v1.4.180 (on v1.4.179) — the "See the split" overlap on the
 * homepage medal tally at phone width. Aman, 5 Dec 2026 ~09:59 SGT,
 * from his phone: with the split panel open, the "SEE THE SPLIT"
 * button sat on top of the "Commonwealth Games" row label.
 *
 * Root cause: `.mi-tally-split` is `position: absolute; bottom:
 * 12px` inside `.mi-bento-tally`, hidden by opacity until
 * hover/focus-within/`.show-split`. At desktop width the grid
 * stretches the tally tile over two rows, so the panel sits in
 * empty space below the button. At ≤900px the bento puts the tally
 * alone in its row (single-column at ≤520px), so the tile is only
 * as tall as its content and the open panel covered the button,
 * which stays visible (position: relative, z-index: 2) on top of
 * the third row.
 *
 * Fix (CSS only, `client/src/mi-home-v20.css`): at ≤900px the
 * panel is `position: static` in normal flow below the button
 * (`display: none` closed, `display: flex` open), so the tile
 * grows with it. Desktop behaviour is unchanged. The 900px
 * breakpoint is deliberate, not the 520px single-column one: at
 * 521–900px the tally is already alone in its row, so the
 * overlap existed there too. No numbers, copy or other files
 * touched; the #310 crash Aman saw on the same tap was not
 * reproducible (see PATCH_NOTES §180.0) and is not chased here.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");
const NOTES = () => fs.readFileSync(path.resolve(ROOT, "PATCH_NOTES.md"), "utf8");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");

const CSS = "client/src/mi-home-v20.css";
const WIDGET = "client/src/components/medal-tally-widget.tsx";

function ruleBlock(css: string, selector: string): string {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const idx = clean.indexOf(selector);
  expect(idx).toBeGreaterThanOrEqual(0);
  const open = clean.indexOf("{", idx);
  const close = clean.indexOf("}", open);
  return clean.slice(open + 1, close);
}

function mediaBlocks(css: string, query: string): string[] {
  // Every balanced-brace block for the given @media query.
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const out: string[] = [];
  let from = 0;
  for (;;) {
    const idx = clean.indexOf(query, from);
    if (idx < 0) break;
    const open = clean.indexOf("{", idx);
    let depth = 0;
    let i = open;
    for (; i < clean.length; i++) {
      if (clean[i] === "{") depth++;
      else if (clean[i] === "}") {
        depth--;
        if (depth === 0) break;
      }
    }
    out.push(clean.slice(open + 1, i));
    from = i + 1;
  }
  return out;
}

describe("v1.4.180 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.180 header and keeps the history", () => {
    const notes = NOTES();
    expect(notes).toContain("# PATCH_NOTES — v1.4.180 (on v1.4.179)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.179 (on v1.4.178)");
    expect(notes).toContain("## §180.0 What changed (summary)");
    expect(notes).toContain("## §180.1 What changed (files)");
    expect(notes).toContain("## §180.2 Tests");
    expect(notes).toContain("## §180.3 Verification");
    expect(notes).toContain("## §180.4 Left open");
    expect(notes).toContain("See the split");
  });
});

describe("v1.4.180 — the desktop split overlay is unchanged", () => {
  it(".mi-tally-split is still the absolute bottom-anchored overlay", () => {
    const css = read(CSS);
    const block = ruleBlock(css, ".mi-tally-split {");
    expect(block).toContain("position: absolute");
    expect(block).toContain("left: 12px");
    expect(block).toContain("right: 12px");
    expect(block).toContain("bottom: 12px");
    expect(block).toContain("opacity: 0");
  });

  it("the tile is still the positioned anchor for the overlay", () => {
    const block = ruleBlock(read(CSS), ".mi-bento-tile {");
    expect(block).toContain("position: relative");
  });

  it("the bento grid breakpoints are unchanged (900px two-col, 520px single-col)", () => {
    const css = read(CSS);
    expect(css).toContain(
      '@media (max-width: 900px) { .mi-home-v20 .mi-bento { grid-template-columns: 1fr 1fr; grid-template-areas: "tally tally" "leaders leaders" "count dir" "whatif whatif"; } }',
    );
    expect(css).toContain(
      '@media (max-width: 520px) { .mi-home-v20 .mi-bento { grid-template-columns: 1fr; grid-template-areas: "tally" "leaders" "count" "dir" "whatif"; } }',
    );
  });
});

describe("v1.4.180 — the split panel flows below the button at ≤900px", () => {
  it("a ≤900px media query makes the panel static and hidden when closed", () => {
    const blocks = mediaBlocks(read(CSS), "@media (max-width: 900px)");
    const split = blocks.find((b) => b.includes(".mi-tally-split"));
    expect(split).toBeDefined();
    expect(split).toContain(".mi-tally-split { position: static; display: none; }");
  });

  it("the same ≤900px query shows the panel in flow on hover / focus / .show-split", () => {
    const blocks = mediaBlocks(read(CSS), "@media (max-width: 900px)");
    const split = blocks.find((b) => b.includes(".mi-tally-split"));
    expect(split).toBeDefined();
    expect(split).toContain(".mi-bento-tally:hover .mi-tally-split");
    expect(split).toContain(".mi-bento-tally:focus-within .mi-tally-split");
    expect(split).toContain(".mi-tally-split.show-split");
    expect(split).toContain("display: flex;");
  });

  it("no ≤520px-only split rule: the fix covers 521–900px too", () => {
    const blocks = mediaBlocks(read(CSS), "@media (max-width: 520px)");
    expect(blocks.some((b) => b.includes(".mi-tally-split"))).toBe(false);
  });
});

describe("v1.4.180 — the widget itself is untouched", () => {
  it("the toggle, the three rows and the show-split toggle are all still there", () => {
    const tsx = read(WIDGET);
    expect(tsx).toContain("See the split");
    expect(tsx).toContain("mi-split-toggle");
    expect(tsx).toContain("mi-tally-split");
    expect(tsx).toContain("show-split");
    expect(tsx).toContain('"Olympic Games"');
    expect(tsx).toContain('"Asian Games"');
    expect(tsx).toContain('"Commonwealth Games"');
  });

  it("the rows render plain names and numbers (no object children)", () => {
    const tsx = read(WIDGET);
    expect(tsx).toContain('<span className="mi-split-name">{r.name}</span>');
    expect(tsx).toContain("<strong>{r.n}</strong>");
  });
});
