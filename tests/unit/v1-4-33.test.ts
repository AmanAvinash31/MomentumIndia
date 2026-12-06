import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

// v1.4.33: /events "Explore by sport" becomes the Option B chip strip
// (as in the preview's latest build): a compact white card directly
// under the KPI band and above the map — kicker inline beside a wrapping
// row of pill chips (All sports + top 8 + "View all 49 →"), a live
// result line underneath, and NO search input in the strip (the hero
// search is the page's search).
//
// What is pinned:
// - The strip markup: section aria-label="Explore by sport", id="chipRow"
//   (role="group"), All sports chip first and active by default,
//   "View all 49 →" / "Hide full list ↑" toggle with aria-expanded and
//   aria-controls="allPanel", id="resultLine" with aria-live="polite".
// - The result-line rule (v1.4.75 Phase 5): the four live splits
//   (Directory / This Week / Map plotted / Calendar in <Month>) show
//   for every selection — the counts are filter-scoped, so they are
//   meaningful for any category or sport; the old SPLIT_CATEGORIES
//   restriction (All sports and Cricket only) is gone.
// - No search in the strip: no <input>, no onSearchChange/searchQuery.
// - The A–Z panel renders the site's real full 49-category list
//   (all.map), selected turns navy.
// - The preview's exact style values on the white card, kicker and chips.
// - The top-8 order (POPULAR_CATEGORIES, Cricket first).
// - The calendar month-count memos in events.tsx (opening year = year of
//   the earliest event still to begin; same month-overlap rule as the
//   calendar component) and the new props at the call site.
// - The hero search, On now and Next 3 wiring are unchanged.
//
// v1.4.128: the /events page was replaced by the Events Hub redesign, so
// the page-side pins above now pin the hub equivalents instead — the
// calendar counts derive from the same filtered set as Discover (via
// hubMonthDayCounts / hubDayEvents on the shared visible list), the
// category-grid call site is gone (the sport filter is the drawer's
// letter-badge tiles from the live vocabulary), and the hero search is
// the Momentum Intelligence AI search. The grid-component pins are
// unchanged: the component still exists, only the hub page no longer
// renders it.
describe("v1.4.33 — /events Explore by sport Option B chip strip", () => {
  const ROOT = path.resolve(__dirname, "../..");
  const read = (rel: string) => fs.readFileSync(path.resolve(ROOT, rel), "utf8");
  const grid = read("client/src/components/events/events-category-grid.tsx");
  const page = read("client/src/pages/events.tsx");
  const groups = read("shared/events-directory.ts");

  it("the strip markup: section, chip row, All sports first, toggle, result line", () => {
    expect(grid).toContain('<section aria-label="Explore by sport"');
    expect(grid).toContain('id="chipRow"');
    expect(grid).toContain('role="group" aria-label="Sport categories"');
    // All sports chip renders before the top-8 map and is active by default.
    expect(grid.indexOf("All sports")).toBeLessThan(grid.indexOf("{top8.map((c) => {"));
    expect(grid).toContain('aria-pressed={selectedCategory === null}');
    expect(grid).toContain('onClick={() => onSelectCategory(null)}');
    expect(grid).toContain('{showAll ? "Hide full list ↑" : `View all ${totalCategories} →`}');
    expect(grid).toContain('aria-expanded={showAll}');
    expect(grid).toContain('aria-controls="allPanel"');
    expect(grid).toContain('<p id="resultLine" aria-live="polite"');
    expect(grid).toContain('id="allPanel"');
  });

  it("the result-line rule: four live splits for every selection (v1.4.75 Phase 5)", () => {
    // Phase 5 (M10 sport chips): the split counts are filter-scoped
    // (directoryCount/weekCount/plottedCount/calendarCount all come
    // from the filtered set), so the four live splits are meaningful
    // for any category or sport — the v1.4.33 SPLIT_CATEGORIES
    // restriction (All sports and Cricket only) is gone, and the old
    // rule would be wrong for a sport selection (it would show the
    // group's count next to the sport's name).
    expect(grid).not.toContain("SPLIT_CATEGORIES");
    expect(grid).toContain("const showSplits = true;");
    expect(grid).toContain(
      " — Directory ${directoryCount} · This Week ${weekCount} · Map ${plottedCount} plotted · Calendar ${calendarCount} in ${calendarMonthName}",
    );
    // M10: with a sport selected the name reads "Sport · in Group".
    expect(grid).toContain("const resultName = selectedSport");
    expect(grid).toContain("`${selectedSport} · in ${selectedCategory}`");
    expect(grid).toContain(': selectedCategory ?? "All sports";');
  });

  it("no search input in the strip", () => {
    expect(grid).not.toContain("<input");
    expect(grid).not.toContain("onSearchChange");
    expect(grid).not.toContain("searchQuery");
    expect(grid).not.toContain("search={");
  });

  it("the A–Z panel renders the site's real full category list", () => {
    expect(grid).toContain("{all.map((c) => {");
    // v1.4.75 Phase 2: the selected A–Z entry is the --mi-navy token
    // (#0A1638, was the #0b1a2e literal).
    expect(grid).toContain("border-[var(--mi-navy)] bg-[var(--mi-navy)] text-white");
    expect(grid).toContain('className="grid grid-cols-1 gap-2 min-[900px]:grid-cols-3"');
  });

  it("the strip carries the preview's style values, via the v1.4.75 tokens", () => {
    // White card: preview #ffffff, 1px border, 12px radius, shadow —
    // the border and shadow colours are the Phase 2 tokens
    // --mi-events-line (#D8DFE8, was #dde3ea) and --mi-navy-rgb
    // (10, 22, 56, was 13, 22, 48).
    expect(grid).toContain("rounded-xl border border-[var(--mi-events-line)] bg-white");
    expect(grid).toContain(
      "shadow-[0_1px_3px_rgba(var(--mi-navy-rgb),0.08),0_6px_18px_rgba(var(--mi-navy-rgb),0.05)]",
    );
    // Kicker: 12px/600, .18em tracking, saffron text token
    // --mi-saffron-text (#C2410C, was #f96d00 — darkened for contrast).
    expect(grid).toContain("tracking-[0.18em] text-[var(--mi-saffron-text)]");
    // Chips: pill 999px (rounded-full), 1.5px border, count in the muted
    // token, active saffron fill with white text; "View all" dashed
    // in the saffron-text token. Tokens: --mi-muted #55607A (was
    // #7c8698), --mi-saffron-ui #E8590C (was #f96d00).
    // v1.4.116 (contrast): the active chip fill is --mi-saffron-text
    // (#C2410C) — white on --mi-saffron-ui was 3.58:1, on the text
    // token it is 5.18:1. Same pill, same white text, darker fill.
    expect(grid).toContain("rounded-full border-[1.5px]");
    expect(grid).toContain('const chipActive = "border-[var(--mi-saffron-text)] bg-[var(--mi-saffron-text)] text-white";');
    expect(grid).toContain("text-[var(--mi-muted)]");
    expect(grid).toContain("border-dashed border-[var(--mi-saffron-text)] bg-white font-bold text-[var(--mi-saffron-text)]");
  });

  it("the top-8 order is Cricket first, as in the preview", () => {
    const names = [
      "Cricket",
      "Racquet & Cue Sports",
      "Combat Sports",
      "Chess & Mind Sports",
      "Traditional Indian Sports",
      "Marathons & Running",
      "Athletics",
      "Para Sports",
    ];
    let prev = -1;
    for (const n of names) {
      const idx = groups.indexOf(`"${n}"`, groups.indexOf("POPULAR_CATEGORIES"));
      expect(idx).toBeGreaterThan(prev);
      prev = idx;
    }
    expect(groups).toContain("const top8 = POPULAR_CATEGORIES.map((name) => byName.get(name))");
  });

  it("the calendar counts in events.tsx derive from the same filtered set as Discover", () => {
    // v1.4.128 (hub): the calendar month grid, its day list and the Map
    // all read the one shared filtered + sorted list — day counts come
    // from hubMonthDayCounts on the filtered set, the day/month lists
    // from hubDayEvents / hubMonthEvents on the visible (filtered +
    // sorted) list, so the counts always agree with Discover. The old
    // calendarOpenYear / calendarMonthCount memos are gone with the old
    // page; the overlap rule itself (hubEventOverlaps) is unchanged.
    expect(page).toContain("hubMonthDayCounts(filtered, calYear, calMonth)");
    expect(page).toContain("hubDayEvents(visible, calYear, calMonth, calDay)");
    expect(page).toContain("hubMonthEvents(visible, calYear, calMonth)");
    expect(page).toContain("const visible = useMemo(");
    expect(page).not.toContain("calendarOpenYear");
    expect(page).not.toContain("calendarMonthCount");
  });

  it("the hub page does not render the old category grid; the sport filter is the drawer's row list", () => {
    // v1.4.128: the EventsCategoryGrid call site is gone — the hub's
    // sport filter lives in the filter drawer, driven by the live
    // vocabulary (buildHubVocabulary), with per-sport counts.
    // v1.4.133: the letter-badge chip tiles are GONE, replaced by the
    // scannable row list (Popular + A–Z + Other sports).
    expect(page).not.toContain("<EventsCategoryGrid");
    expect(page).not.toContain("vocab.sports.map");
    expect(page).not.toContain("eh-sport-tile");
    expect(page).toContain("buildHubVocabulary(hubEvents)");
    // v1.4.135: the sections helper is GONE, replaced by the
    // count-ordered carousel (8 sports per page, slide sideways).
    expect(page).not.toContain("hubSportFilterSections(sportCounts)");
    expect(page).toContain("hubSportRankPages(sportCounts)");
    expect(page).toContain("hub-sport-search");
  });

  it("the hero search is the Momentum Intelligence AI search; On now and Next 3 are gone with the old hero", () => {
    // v1.4.128: the hero is the gold-glow headline + AI search bar, not
    // the old stadium hero with its On-now panel and Next 3.
    expect(page).toContain('placeholder="Try: Women\'s badminton in Maharashtra next month"');
    expect(page).toContain('aria-label="Search events"');
    expect(page).toContain("Momentum Intelligence");
    expect(page).toContain("hubHeroMeta(hubEvents)");
    expect(page).not.toContain("On now · {onNow.length}");
    expect(page).not.toContain("next3Events");
    expect(page).not.toContain("const exploreEvents = useMemo(() => {");
  });
});
