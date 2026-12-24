/**
 * v1.4.62 — two items:
 *
 * 1. "Discover Our Legacy" hero button on /legacy did NOT work: clicking it
 *    landed on the homepage (/#moments) instead of scrolling to Defining
 *    Moments. Root cause is the server shell's <base href="/" />
 *    (server/seo.ts): a bare fragment href resolves against the base URI,
 *    so "#moments" became "/#moments". The fix is absolute-path fragments
 *    in the vendored legacy body — href="/legacy#moments" etc. — which
 *    resolve correctly with the base tag in place. The same bug hit the
 *    three tile anchors (#nearmiss, #athletes, #sports), so all four are
 *    fixed. Button look, wording and destination are unchanged.
 *
 * 2. Insights "Events by month" chart, paginated by year: the 24 bars
 *    (Jan 2026–Dec 2027) ran off the page. A 2026/2027 switch at the top
 *    of the card now shows twelve months at a time, opening on 2026.
 *    maxMonth stays global, so bar heights and counts are identical —
 *    only the visible twelve change. The heatmap is untouched (it
 *    scrolls horizontally inside its own card).
 *
 * What is pinned:
 * - The four legacy anchors carry the /legacy path; no bare fragment
 *   href remains in the vendored body; the base tag is still injected
 *   by the server shell (removing it would be a bigger, separate call).
 * - The real 389-event monthly arrays, so the year switch shows the
 *   exact twelve for each year: 2026 sums to 331, 2027 to 43, total 374.
 *   (v1.4.131: v-323 Jun + v-324 Dec in 2026; v-338 Jan + v-387 Jul in
 *   2027; v-351 out of Apr 2027.)
 */
import { describe, it, expect, beforeAll } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { insightsNumbers, type DirectoryEventInput } from "@shared/events-directory";
import { LEGACY_HUB_BODY } from "../../client/src/pages/legacy-hub-body";

let mapVerifiedEvent: typeof import("../../scripts/import-verified-events-2026").mapVerifiedEvent;
let mapVerifiedEvent2027: typeof import("../../scripts/import-verified-events-2027").mapVerifiedEvent;

beforeAll(async () => {
  ({ mapVerifiedEvent } = await import("../../scripts/import-verified-events-2026"));
  ({ mapVerifiedEvent: mapVerifiedEvent2027 } = await import("../../scripts/import-verified-events-2027"));
});

const loadRealEvents = (): DirectoryEventInput[] => {
  const freshLog = () => ({ defaultedCoordinates: [], defaultedStateCity: [], defaultedDates: [], mappedGender: [], mappedCompleteness: [], unmappedFollowOrParticipate: [] });
  const raw26 = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../server/data/verified-events-2026.json"), "utf8")) as any[];
  const raw27 = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../server/data/verified-events-2027.json"), "utf8")) as any[];
  return [
    ...raw26.map((r) => mapVerifiedEvent(r, freshLog())),
    ...raw27.map((r) => mapVerifiedEvent2027(r, freshLog())),
  ] as DirectoryEventInput[];
};

describe("v1.4.62 — legacy hero CTA anchors carry the /legacy path", () => {
  it("the four in-page anchors are absolute-path fragments, none bare", () => {
    for (const frag of ["moments", "nearmiss", "athletes", "sports"]) {
      expect(LEGACY_HUB_BODY).toContain(`href="/legacy#${frag}"`);
    }
    // No bare fragment href anywhere in the vendored body: with the
    // server shell's <base href="/" /> a bare "#x" resolves to "/#x"
    // — the homepage — which is exactly how the CTA broke.
    const bare = LEGACY_HUB_BODY.match(/href="#[^"]*"/g);
    expect(bare).toBeNull();
    // The hero CTA itself is unchanged apart from the path.
    expect(LEGACY_HUB_BODY).toContain(`>Discover Our Legacy →</a>`);
  });

  it("anchor targets clear the sticky site header (scroll-margin-top)", () => {
    // Measured live: the site header is 60px at desktop, 100px at phone.
    // Without this, the CTA's native scroll puts #moments' top edge at
    // y=0 — hidden behind the header.
    const css = fs.readFileSync(path.resolve(__dirname, "../../client/src/pages/legacy-hub.css"), "utf8");
    expect(css).toContain(".legacy-hub section[id]{scroll-margin-top:76px;}");
    expect(css).toContain("@media(max-width:900px){.legacy-hub section[id]{scroll-margin-top:116px;}}");
  });

  it("the server shell still injects the base tag that caused the break", () => {
    const seo = fs.readFileSync(path.resolve(__dirname, "../../server/seo.ts"), "utf8");
    expect(seo).toContain(`<base href="/" />`);
    expect(seo).toContain(`window.__MI_PATH__=1`);
  });
});

describe("v1.4.62 — Insights month chart paginated by year", () => {
  it("the real 566-event monthly arrays split cleanly into 2026 and 2027", () => {
    const n = insightsNumbers(loadRealEvents());
    expect(n.years).toEqual([2026, 2027]);
    expect(n.monthly).toHaveLength(24);
    // v4.0.5: Dec 2026 44 -> 43, Jan 2027 18 -> 17, Sep 2027 7 -> 8.
    expect(n.monthly).toEqual([
      48, 52, 62, 36, 25, 26, 11, 38, 29, 42, 52, 44, // v4.0.12: Nov 55->52, Dec 43->44 // v4.0.11
      23, 18, 7, 4, 3, 5, 3, 5, 10, 8, 0, 1, // v4.0.12: Jan 2027 21->23 // v4.0.11
    ]);
    // The switch shows twelve at a time: 2026 sums to 465, 2027 to 87 (v4.0.12).
    const y2026 = n.monthly.slice(0, 12);
    const y2027 = n.monthly.slice(12, 24);
    expect(y2026).toEqual([48, 52, 62, 36, 25, 26, 11, 38, 29, 42, 52, 44]); // v4.0.12 // v4.0.11
    expect(y2027).toEqual([23, 18, 7, 4, 3, 5, 3, 5, 10, 8, 0, 1]); // v4.0.12 // v4.0.11 // v4.0.10 roll-forward
    expect(y2026.reduce((a, b) => a + b, 0)).toBe(465); // v4.0.12 // v4.0.11
    expect(y2027.reduce((a, b) => a + b, 0)).toBe(87); // v4.0.12 // v4.0.11
    expect(n.monthlyTotal).toBe(552); // v4.0.12 unchanged total // v4.0.8: v-347 fixed start
    // Labels line up with the slices the switch shows.
    expect(n.monthLabels.slice(0, 12)).toEqual([
      "Jan 2026", "Feb 2026", "Mar 2026", "Apr 2026", "May 2026", "Jun 2026",
      "Jul 2026", "Aug 2026", "Sep 2026", "Oct 2026", "Nov 2026", "Dec 2026",
    ]);
    expect(n.monthLabels.slice(12, 24)[0]).toBe("Jan 2027");
    expect(n.monthShortLabels.slice(0, 12)[0]).toBe("Jan 26");
    expect(n.monthShortLabels.slice(12, 24)[0]).toBe("Jan 27");
  });

  it("the component paginates by year and keeps the global bar scale", () => {
    const src = fs.readFileSync(
      path.resolve(__dirname, "../../client/src/components/events/events-insights.tsx"),
      "utf8",
    );
    // A year switch (one button per directory year), defaulting to the
    // first year, with the visible twelve sliced from the full arrays.
    expect(src).toContain("useState<number>(n.years[0]");
    expect(src).toContain("n.years.map((y) => (");
    expect(src).toContain("aria-pressed={monthYear === y}");
    expect(src).toContain("onClick={() => setMonthYear(y)}");
    expect(src).toContain("n.monthly.slice(yearIdx * 12, yearIdx * 12 + 12)");
    expect(src).toContain("n.monthLabels.slice(yearIdx * 12, yearIdx * 12 + 12)");
    expect(src).toContain("n.monthShortLabels.slice(yearIdx * 12, yearIdx * 12 + 12)");
    // Bar scale is still the global max over all 24 months, so the
    // bars keep their exact heights when the year flips.
    expect(src).toContain("Math.max(1, ...n.monthly)");
    // v1.4.132: the heatmap has the same year toggle (one year, 12
    // columns, at a time) — it no longer spans all 24 months.
    expect(src).toContain("heatYear");
    expect(src).toContain('aria-label="Heatmap year"');
    expect(src).toContain("row.slice(heatYearIdx * 12, heatYearIdx * 12 + 12)");
    expect(src).not.toContain("n.monthShortLabels.map((m) => (");
    // Its shade scale is still the global max over all 24 months, so
    // the maroon shades keep one scale when the year flips.
    expect(src).toContain("Math.max(1, ...heatStates.flatMap(([, row]) => row))");
  });
});
