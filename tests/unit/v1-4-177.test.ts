/**
 * Patch v1.4.177 (on v1.4.176) — realign the /events directory card.
 * Aman, 4 Dec 2026 ~19:36-19:38 SGT, looking at the 176 cards
 * screenshot: "I dont like event pill design.. realig the image and
 * text properly", then "Realign the card properly". He did not answer
 * which pill he meant, so NO pill is redesigned here — the actionable
 * instruction is the realignment:
 *  - the 176 tile (168x168, align-self: flex-start) left the photo a
 *    small stamp at the top-left while the text column runs ~400px
 *    tall beside it; the image column now stretches to the text
 *    column's full height (same top and bottom edges).
 *  - the photo stays WHOLE (contain on #0e1826 — no return to cover).
 *  - the image column widens 168 -> 200px so a contained landscape
 *    photo reads at a sensible size in the tall tile (220px was tried
 *    first and rendered-checked: the photo was barely bigger but the
 *    text column at 121px truncated the eyebrow and wrapped titles to
 *    4-5 lines; at 200px the text at 141px mostly fits).
 *  - phones keep the compact 120px tile (a full-height 120px strip
 *    would hold an ~80px photo in a ~380px tile).
 *
 * Hard rules pinned here: no content/data/totals changes; no LIVE
 * labels; no pill redesign; no revert built (Aman's fallback — revert
 * /events to the previous design if it still does not look good — is
 * a next step on his word, not this patch).
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");
const NOTES = () => fs.readFileSync(path.resolve(ROOT, "PATCH_NOTES.md"), "utf8");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");

const HUB_CSS = "client/src/pages/events-hub.css";

function ruleBlock(css: string, selector: string): string {
  // Strip CSS comments first: the v1.4.176/177 comments name old values
  // and quote rules with their own braces, which would trip assertions
  // and cut the block short at the first `}`.
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const idx = clean.indexOf(selector);
  expect(idx).toBeGreaterThanOrEqual(0);
  const open = clean.indexOf("{", idx);
  const close = clean.indexOf("}", open);
  return clean.slice(open + 1, close);
}

function mediaRuleBlock(css: string, media: string, selector: string): string {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const mIdx = clean.indexOf(media);
  expect(mIdx).toBeGreaterThanOrEqual(0);
  const idx = clean.indexOf(selector, mIdx);
  expect(idx).toBeGreaterThanOrEqual(0);
  const open = clean.indexOf("{", idx);
  const close = clean.indexOf("}", open);
  return clean.slice(open + 1, close);
}

describe("v1.4.177 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.177 header and keeps the history", () => {
    const notes = NOTES();
    expect(notes).toContain("# PATCH_NOTES — v1.4.177 (on v1.4.176)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.176 (on v1.4.175)");
    expect(notes).toContain("## §177.0 What changed (summary)");
    expect(notes).toContain("align-self: stretch");
    expect(notes).toContain("200px");
  });
});

describe("v1.4.177 — image column spans the text column", () => {
  // v1.4.179 supersedes this describe: Aman asked for the whole /events
  // page as it was in v1.4.171, so the 177 realignment is reverted to
  // the 171 168px cover-cropped tile. The 177 notes section is the
  // historical record.
  it(".eh-visual is the 171 168px column again", () => {
    const css = read(HUB_CSS);
    const block = ruleBlock(css, ".eh-visual {");
    expect(block).not.toContain("align-self: stretch");
    expect(block).not.toContain("align-self: flex-start");
    expect(block).toContain("flex: 0 0 168px");
    expect(block).toContain("width: 168px");
    expect(block).toContain("min-height: 168px");
  });

  it(".eh-card-main is still a stretch flex row", () => {
    const css = read(HUB_CSS);
    const block = ruleBlock(css, ".eh-card-main {");
    expect(block).toContain("display: flex");
    expect(block).toContain("align-items: stretch");
  });

  it(".eh-visual img is back to the 171 cover crop", () => {
    const css = read(HUB_CSS);
    const block = ruleBlock(css, ".eh-visual img {");
    expect(block).toContain("object-fit: cover");
    expect(block).not.toContain("object-fit: contain");
    expect(block).not.toContain("background:");
  });

  it("phones keep the 171 compact tile (120px, no flex-start re-assert)", () => {
    const css = read(HUB_CSS);
    const block = mediaRuleBlock(css, "@media (max-width: 680px)", ".eh-visual {");
    expect(block).not.toContain("align-self: flex-start");
    expect(block).toContain("width: 120px");
    expect(block).toContain("min-height: 132px");
  });
});

describe("v1.4.177 — no pill redesign", () => {
  it("the pill markup and rules are still present and unrenamed", () => {
    const css = read(HUB_CSS);
    expect(css).toContain(".eh-pill-level");
    expect(css).toContain(".eh-tag-neutral");
    expect(css).toContain(".eh-follow");
    expect(css).toContain(".eh-register");
    const events = read("client/src/pages/events.tsx");
    expect(events).toContain("eh-pill eh-pill-level");
    expect(events).toContain("eh-tag eh-tag-neutral");
    expect(events).toContain("eh-follow");
  });

  it("the card image source is still the per-sport round-robin", () => {
    const model = read("client/src/components/events/events-hub-model.ts");
    expect(model).toContain("hubEventSportImage");
  });
});
