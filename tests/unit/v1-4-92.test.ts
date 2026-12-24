/**
 * v1.4.92 — the redundant homepage medal tally is removed: the old
 * LegacySection totals block (1,506 / 41 / 863 / 602 + Para 60) duplicated
 * the F1 standings widget (MedalTallyWidget), which reads the same
 * dataset. (v1.4.158: the widget's COMPUTED sums are 863 / 1,506 after
 * the Hangzhou bronze correction; the published totals stay 864 / 1,507
 * — pinned in v1-4-158. v1.4.186 §11: the widget is bound to
 * /api/medals/overview with the canonical fallback, so it displays
 * the pinned 1,507 — the computed 1,506 no longer reaches the page.)
 * The near-miss "width of a medal" content in the same section
 * was unique and stayed at the time; it was removed in v1.4.99 at
 * Aman's instruction ("Remove", 23 Nov 2026).
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { OLY, ASIAN, CWG, sumEditions, total } from "@/data";

const home = fs.readFileSync(path.join(__dirname, "../../client/src/pages/home.tsx"), "utf8");
const widget = fs.readFileSync(path.join(__dirname, "../../client/src/components/medal-tally-widget.tsx"), "utf8");

describe("v1.4.92 — one medal tally on the homepage", () => {
  it("the F1 standings widget displays the pinned 1,507 via the medals API (v1.4.186 §11)", () => {
    expect(home).toContain("<MedalTallyWidget events={events} today={today} />");
    // The edition rows themselves still sum 863 / 1,506 — that data
    // fact is unchanged. What changed in 186 §11 is the widget: it
    // no longer computes from the edition rows (which would display
    // 1,506 against the pinned 1,507), it binds to
    // /api/medals/overview with the canonical fallback.
    expect(total(sumEditions(OLY))).toBe(41);
    expect(total(sumEditions(ASIAN))).toBe(863);
    expect(total(sumEditions(CWG))).toBe(602);
    expect(total(sumEditions(OLY)) + total(sumEditions(ASIAN)) + total(sumEditions(CWG))).toBe(1506);
    expect(widget).toContain('queryKey: ["/api/medals/overview"]');
    expect(widget).toContain("resolveTallySplits");
    expect(widget).not.toContain("sumEditions(OLY)");
    expect(widget).not.toContain("sumEditions(ASIAN)");
    expect(widget).not.toContain("sumEditions(CWG)");
  });

  it("the LegacySection totals block is gone from home.tsx", () => {
    expect(home).not.toContain('className="totals"');
    expect(home).not.toContain("Olympic · Asian · Commonwealth");
    expect(home).not.toContain("Para · counted separately");
    expect(home).not.toContain("LEGACY_TOTAL");
    expect(home).not.toContain("PARA_TOTAL");
    expect(home).not.toContain("OLY_TOTALS");
    expect(home).not.toContain("ASIAN_TOTALS");
    expect(home).not.toContain("CWG_TOTALS");
    expect(home).not.toContain("PARA_TOTALS");
  });

  it("the near-miss 'width of a medal' section is gone (removed in v1.4.99)", () => {
    expect(home).not.toContain("The width of a medal");
    expect(home).not.toContain("Fourth place, by the smallest margins");
    expect(home).not.toContain('id="width-grid"');
    expect(home).not.toContain("See every near miss");
    expect(home).not.toContain("const MARGINS = [");
    expect(home).not.toContain("What today is built on");
    expect(home).not.toContain("function LegacySection");
    expect(home).not.toContain("<LegacySection");
  });
});
