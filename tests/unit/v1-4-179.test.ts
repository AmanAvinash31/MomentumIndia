/**
 * Patch v1.4.179 (on v1.4.178) — the /events page back to v1.4.171.
 * Aman, 5 Dec 2026 ~00:47-00:48 SGT: "I want events page from
 * v1.4.171 zip", then "Give me the final zip". Exactly three files
 * are replaced with their verbatim 171 versions (diff 0 against the
 * 171 zip): events-hub.css, events-hub-map.tsx, events-modal.tsx.
 * events.tsx is untouched — byte-identical between 171 and 178 — so
 * the 178-restored pre-173 filter UI stays exactly as it was.
 *
 * Reverted on /events only: the 176 contain photo + 168px tile, the
 * 177 stretch + 200px widening, the 175 pin drop/ripple/pulse, the
 * 172 modal lazy-loading, the 173 card-actions wrap fix. The 175
 * motion stays everywhere else; the 172 lazy-loading stays
 * everywhere else. No content, data, totals or menu changes.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");
const NOTES = () => fs.readFileSync(path.resolve(ROOT, "PATCH_NOTES.md"), "utf8");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");

const TSX = "client/src/pages/events.tsx";
const HUB_CSS = "client/src/pages/events-hub.css";
const MAP = "client/src/components/events/events-hub-map.tsx";
const MODAL = "client/src/components/events/events-modal.tsx";

function ruleBlock(css: string, selector: string): string {
  // Strip CSS comments first: the 171 file has no version comments,
  // but the helper is shared with the 176/177/178 tests.
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const idx = clean.indexOf(selector);
  expect(idx).toBeGreaterThanOrEqual(0);
  const open = clean.indexOf("{", idx);
  const close = clean.indexOf("}", open);
  return clean.slice(open + 1, close);
}

describe("v1.4.179 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.179 header and keeps the history", () => {
    const notes = NOTES();
    expect(notes).toContain("# PATCH_NOTES — v1.4.179 (on v1.4.178)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.178 (on v1.4.177)");
    expect(notes).toContain("## §179.0 What changed (summary)");
    expect(notes).toContain("## §179.1 What changed (files)");
    expect(notes).toContain("## §179.2 Tests");
    expect(notes).toContain("events page from v1.4.171");
  });
});

describe("v1.4.179 — the 171 card tile is back", () => {
  it(".eh-visual is the 171 168px column (no stretch, no 200px)", () => {
    const css = read(HUB_CSS);
    const block = ruleBlock(css, ".eh-visual {");
    expect(block).toContain("flex: 0 0 168px");
    expect(block).toContain("width: 168px");
    expect(block).toContain("min-height: 168px");
    expect(block).not.toContain("align-self: stretch");
    expect(block).not.toContain("200px");
  });

  it(".eh-visual img is the 171 cover crop (not contain)", () => {
    const css = read(HUB_CSS);
    const block = ruleBlock(css, ".eh-visual img {");
    expect(block).toContain("object-fit: cover");
    expect(block).not.toContain("object-fit: contain");
  });

  it(".eh-card-actions is back to the 171 flex-shrink row (no wrap fix)", () => {
    const css = read(HUB_CSS);
    const block = ruleBlock(css, ".eh-card-actions {");
    expect(block).toContain("flex-shrink: 0");
    expect(block).not.toContain("flex-wrap: wrap");
    expect(block).not.toContain("min-width: 0");
  });
});

describe("v1.4.179 — the 175 pin motion is gone from the events map", () => {
  it("the map has no drop/ripple/next-fixture pin code", () => {
    const map = read(MAP);
    expect(map).not.toContain("ehm-pin--drop");
    expect(map).not.toContain("ehm-pin--rip");
    expect(map).not.toContain("ehm-pin--next");
    expect(map).not.toContain("nextId");
    expect(map).not.toContain("droppedRef");
    expect(map).not.toContain("renderedRef");
  });

  it("the CSS has no pin drop/ripple/pulse rules", () => {
    const css = read(HUB_CSS);
    expect(css).not.toContain(".ehm-pin--drop");
    expect(css).not.toContain(".ehm-pin-ripple");
    expect(css).not.toContain(".ehm-pin--next::after");
  });

  it("the map still invalidates Leaflet size", () => {
    expect(read(MAP)).toContain("invalidateSize");
  });

  it("the modal carries no lazy-loading (171, before the 172 fix)", () => {
    const modal = read(MODAL);
    expect((modal.match(/loading="lazy"/g) ?? []).length).toBe(0);
    expect((modal.match(/<img/g) ?? []).length).toBe(3);
  });
});

describe("v1.4.179 — the 178 filter UI is kept (events.tsx untouched)", () => {
  it("the 'All filters' button is still there (not the gold Filters pill)", () => {
    const tsx = read(TSX);
    expect(tsx).toContain("All filters");
    expect(tsx).toContain("eh-filterbtn");
    expect(tsx).not.toContain("eh-filters-btn");
    expect(tsx).not.toContain("hub-filter-badge");
    expect(tsx).not.toContain("hub-filterbar");
    expect(tsx).not.toContain("SlidersIcon");
  });

  it("the month-grid calendar is still there and the week strip is gone", () => {
    const tsx = read(TSX);
    expect(tsx).toContain("hubMonthDayCounts");
    expect(tsx).toContain("calYear");
    expect(tsx).toContain("calMonth");
    expect(tsx).toContain("calDay");
    expect(tsx).not.toContain("hubWeekStartIso");
    expect(tsx).not.toContain("hubWeekDates");
  });

  it("the chips still carry the 'Label: ' prefix", () => {
    expect(read(TSX)).toContain("{chip.label}: {chip.display}");
  });
});
