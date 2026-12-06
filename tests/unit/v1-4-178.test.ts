/**
 * Patch v1.4.178 (on v1.4.177) — roll the /events filter UI back to
 * the Hub as it was in v1.4.172, before the v1.4.173 filter port.
 * Aman, 4 Dec 2026 ~20:07-20:12 SGT: "Not satisfied lets rollback to
 * prev events page design", then picked "Back to the Hub before the
 * filter changes". His fallback is invoked ONLY for the filter UI.
 *
 * Removed: gold Filters pill + count badge + removable chips,
 * bottom sheet with icon tiles, floating gold filter button, calendar
 * week strip, floating map filters, desktop sticky sidebar, and the
 * 175 FLIP glide on the /events filter chips. Restored verbatim from
 * 172: "☰ All filters" button, "Label: " chips, month-grid calendar,
 * pre-173 side drawer. Kept: the Hub, lane colours/buttons/?lane=,
 * 138 status pill, 177 card realignment, 176 contain photo, 175 map
 * pins + pulsing next-fixture dot, all data and totals.
 *
 * NOTE (v1.4.179): the card/pin keeps above are superseded — Aman
 * asked for the whole /events page as it was in v1.4.171, so the 177
 * realignment, the 176 contain photo and the 175 pin rules are
 * reverted. The filter restoration, map-wrap and FLIP keeps still
 * hold; see the updated "keeps" tests below.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");
const NOTES = () => fs.readFileSync(path.resolve(ROOT, "PATCH_NOTES.md"), "utf8");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");

const TSX = "client/src/pages/events.tsx";
const HUB_CSS = "client/src/pages/events-hub.css";

function ruleBlock(css: string, selector: string): string {
  // Strip CSS comments first: the kept 176/177 comments name old
  // values ("cover", "168px") and quote rules with their own braces.
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const idx = clean.indexOf(selector);
  expect(idx).toBeGreaterThanOrEqual(0);
  const open = clean.indexOf("{", idx);
  const close = clean.indexOf("}", open);
  return clean.slice(open + 1, close);
}

describe("v1.4.178 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.178 header and keeps the history", () => {
    const notes = NOTES();
    // v1.4.179 prepended its own header; 178 is now a contains, not
    // the file start.
    expect(notes).toContain("# PATCH_NOTES — v1.4.178 (on v1.4.177)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.177 (on v1.4.176)");
    expect(notes).toContain("## §178.0 What changed (summary)");
    expect(notes).toContain("Back to the Hub before the filter changes");
  });
});

describe("v1.4.178 — the pre-173 filter presentation is restored", () => {
  it("the 'All filters' button is back (not the gold Filters pill)", () => {
    const tsx = read(TSX);
    expect(tsx).toContain("All filters");
    expect(tsx).toContain("eh-filterbtn");
    // The gold pill's own markers are gone. (Note: the restored 172
    // button reuses the hub-filters-button testid, so the testid alone
    // does not distinguish the pill — the pill's classes do.)
    expect(tsx).not.toContain("eh-filters-btn");
    expect(tsx).not.toContain("hub-filter-badge");
    expect(tsx).not.toContain("hub-filterbar");
    expect(tsx).not.toContain("SlidersIcon");
  });

  it("no 173 filter UI survives in the events page or its CSS", () => {
    const tsx = read(TSX);
    const css = read(HUB_CSS);
    for (const marker of [
      ".eh-sidebar",
      ".eh-fab",
      "FilterTiles",
      "hub-week-day",
      "hub-map-filters",
      "hub-map-bar",
      "hub-sidebar",
      "hub-fab",
      "eh-weekstrip",
      "eh-day-dow",
    ]) {
      expect(tsx).not.toContain(marker);
      expect(css).not.toContain(marker);
    }
  });

  it("the month-grid calendar is back and the week strip is gone", () => {
    const tsx = read(TSX);
    expect(tsx).toContain("hubMonthDayCounts");
    expect(tsx).toContain("hubDayEvents");
    expect(tsx).toContain("calYear");
    expect(tsx).toContain("calMonth");
    expect(tsx).toContain("calDay");
    expect(tsx).not.toContain("hubWeekStartIso");
    expect(tsx).not.toContain("hubDayEventsIso");
    expect(tsx).not.toContain("hubWeekDates");
    expect(tsx).not.toContain("calWeekStart");
    expect(tsx).not.toContain("calDayIso");
  });

  it("the chips carry the 'Label: ' prefix again", () => {
    const tsx = read(TSX);
    expect(tsx).toContain("{chip.label}: {chip.display}");
  });
});

describe("v1.4.178 — the keeps", () => {
  // v1.4.179 supersedes the card/pin keeps below: Aman asked for the
  // whole /events page as it was in v1.4.171, so the 177 realignment,
  // the 176 contain photo and the 175 pin rules are reverted. The
  // map-wrap and FLIP keeps still hold. The 178 notes section is the
  // historical record.
  it(".eh-map-wrap spans both columns (the 176 fix is moot, the 172 rule already spans)", () => {
    const css = read(HUB_CSS);
    const block = ruleBlock(css, ".eh-map-wrap {");
    expect(block).toContain("grid-column: 1 / -1");
    expect(css).not.toContain(".eh-map-view {");
  });

  it(".eh-visual img is back to the 171 cover crop", () => {
    const css = read(HUB_CSS);
    const block = ruleBlock(css, ".eh-visual img {");
    expect(block).toContain("object-fit: cover");
    expect(block).not.toContain("object-fit: contain");
    expect(block).not.toContain("background:");
  });

  it(".eh-visual is the 171 168px column again", () => {
    const css = read(HUB_CSS);
    const block = ruleBlock(css, ".eh-visual {");
    expect(block).toContain("flex: 0 0 168px");
    expect(block).toContain("width: 168px");
    expect(block).not.toContain("align-self: stretch");
  });

  it("the 175 pin drop/ripple/pulse rules are gone from /events", () => {
    const css = read(HUB_CSS);
    expect(css).not.toContain(".ehm-pin--drop");
    expect(css).not.toContain(".ehm-pin-ripple");
    expect(css).not.toContain(".ehm-pin--next::after");
  });

  it("FLIP is gone from /events but stays on /athletes and /news", () => {
    expect(read(TSX)).not.toContain("useFlipList");
    expect(read(TSX)).not.toContain("data-flip-key");
    expect(read("client/src/pages/athletes.tsx")).toContain("useFlipList");
    expect(read("client/src/pages/news.tsx")).toContain("useFlipList");
  });
});
