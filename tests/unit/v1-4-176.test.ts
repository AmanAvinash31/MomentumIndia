/**
 * Patch v1.4.176 (on v1.4.175) — three /events fixes from Aman's tablet
 * screenshots (4 Dec 2026 ~19:05 SGT, landscape):
 *  1. Map section must fill the content column (was 361px Leaflet vs
 *     812px column at 1440/1180 — the map view sat in one grid column).
 *  2. Filters sidebar flickers on scroll — the 173 sticky glass panel's
 *     backdrop-filter re-blurred the scrolling page every frame
 *     (diagnosed: 0 mutations / 0 animations during scroll, so no
 *     React re-render and no 175 motion was involved).
 *  3. Event card images cropped — cover on a tall portrait frame showed
 *     ~30% of each landscape photo's width; shipped as contain in a
 *     compact dark tile (contain alone looked broken: the global muted
 *     img background painted the letterbox light grey).
 *
 * Hard rules pinned here: no content/data/totals changes; no LIVE
 * labels; the 175 FLIP glide is kept; no revert is built in this patch
 * (Aman's fallback — revert /events to the previous design if it still
 * does not look good — is a next step on his word, not this patch).
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");
const NOTES = () => fs.readFileSync(path.resolve(ROOT, "PATCH_NOTES.md"), "utf8");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");

const HUB_CSS = "client/src/pages/events-hub.css";

function ruleBlock(css: string, selector: string): string {
  // Strip CSS comments first: the v1.4.176 comments name the old values
  // ("backdrop-filter", "cover") and one quotes a rule with its own
  // braces (`img { background: ... }`), which would both trip the
  // assertions and cut the block short at the first `}`.
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const idx = clean.indexOf(selector);
  expect(idx).toBeGreaterThanOrEqual(0);
  const open = clean.indexOf("{", idx);
  const close = clean.indexOf("}", open);
  return clean.slice(open + 1, close);
}

describe("v1.4.176 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.176 header and keeps the history", () => {
    const notes = NOTES();
    // v1.4.177 prepended its own header; 176 is now a contains, not
    // the file start.
    expect(notes).toContain("# PATCH_NOTES — v1.4.176 (on v1.4.175)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.175 (on v1.4.174)");
    expect(notes).toContain("## §176.0 What changed (summary)");
    expect(notes).toContain("grid-column: 1 / -1");
    expect(notes).toContain("backdrop-filter");
    expect(notes).toContain("object-fit: contain");
  });
});

describe("v1.4.176 — fix 1: map view spans the card grid", () => {
  it(".eh-map-wrap spans both columns of .eh-events", () => {
    const css = read(HUB_CSS);
    const block = ruleBlock(css, ".eh-map-wrap {");
    expect(block).toContain("grid-column: 1 / -1");
  });

  it("the events grid is still the two-column card grid", () => {
    const css = read(HUB_CSS);
    expect(css).toContain("grid-template-columns: repeat(2, minmax(0, 1fr))");
  });

  it("Leaflet still invalidates size on mount, activation and resize", () => {
    const map = read("client/src/components/events/events-hub-map.tsx");
    expect(map).toContain("invalidateSize");
  });
});

describe("v1.4.176 — fix 3: card photos show whole in a dark tile", () => {
  // v1.4.179 supersedes this: Aman asked for the whole /events page as
  // it was in v1.4.171, so the 176 contain tile is reverted to the 171
  // cover crop. The 176 notes section is the historical record.
  it(".eh-visual img is back to the 171 cover crop", () => {
    const css = read(HUB_CSS);
    const block = ruleBlock(css, ".eh-visual img {");
    expect(block).toContain("object-fit: cover");
    expect(block).not.toContain("object-fit: contain");
    expect(block).not.toContain("background:");
  });

  // v1.4.177 supersedes this: the 176 compact tile is replaced by a
  // full-height image column (see v1-4-177.test.ts). The tile
  // assertion below pins the 177 behaviour, not the 176 one — the
  // 176 notes section is the historical record.
  // v1.4.179 supersedes that in turn: the 177 column is reverted to
  // the 171 168px top-aligned tile. The 177 notes section is the
  // historical record.
  it(".eh-visual is the 171 168px top-aligned tile again", () => {
    const css = read(HUB_CSS);
    const block = ruleBlock(css, ".eh-visual {");
    expect(block).toContain("flex: 0 0 168px");
    expect(block).toContain("width: 168px");
    expect(block).not.toContain("align-self: stretch");
    expect(block).toContain("min-height: 168px");
  });

  it("the card image source is still the per-sport round-robin", () => {
    const model = read("client/src/components/events/events-hub-model.ts");
    expect(model).toContain("hubEventSportImage");
  });
});
