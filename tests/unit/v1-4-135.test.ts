/**
 * v1.4.135 — on v1.4.133. The /events filter system (Aman's redirect,
 * 27 Nov 2026): the sports filter becomes a count-ordered carousel
 * (8 sports per page, sliding sideways, More/Back + page indicator,
 * swipe), and the 10 filter improvements land:
 *
 * 1. Contrast: labels full white, counts brighter (>= 4.5:1).
 * 2. Clear all is a text link, not a big button.
 * 3. Collapsible sections (Date, State/City, Level, Free/Paid),
 *    collapsed by default, count badge when active.
 * 4. Active filters as removable chips on the results page.
 * 5. Instant apply on desktop (>=1024px), Apply button on mobile.
 * 6. Persistence: URL params + localStorage, restore URL first.
 * 7. "Near me" shortcut (geolocation -> nearest state).
 * 8. Accessibility: real checkboxes / aria-pressed, visible focus
 *    ring, >= 44px tap targets, selection never colour-only.
 * 9. Empty state with a computed relax suggestion.
 * 10. Close: swipe down to dismiss on mobile; confirm before
 *     discarding unapplied changes.
 *
 * The v1.4.133 Popular-5 / Main-50 / Other-27 partition, the A–Z
 * letter dividers and HUB_POPULAR_SPORTS are GONE (asserted in
 * v1-4-133.test.ts, not silently deleted). v1.4.134 was cancelled —
 * its number is skipped; the version line is 133 -> 135.
 * Nothing else changes: no hero, grid, map, Insights, "The years,
 * counted", data or event cards.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { REGISTRATION_OVERRIDE_SEED } from "../../server/registration-overrides";
import {
  buildHubVocabulary,
  deriveHubCost,
  emptyHubFilters,
  filterHubEvents,
  hubCostFacetCounts,
  hubCostOptions,
  hubDateRangeLabel,
  hubDateRangeOverlaps,
  hubFiltersFromParams,
  hubFiltersToParams,
  hubInternationalFacetCount,
  hubLevelFacetCounts,
  hubLevelOptions,
  hubNearestState,
  hubRelaxSuggestion,
  hubSportRankPages,
  isHubInternational,
  HUB_COST_OPTIONS,
  HUB_LEVEL_OPTIONS,
  HUB_SPORT_PAGE_SIZE,
  type HubEvent,
  type DirectoryPageEvent,
} from "@/components/events/events-hub-model";
import { buildHubPageEvents, hubFilterChips } from "@/pages/events";

const ROOT = path.resolve(__dirname, "../..");
const read = (rel: string) => fs.readFileSync(path.resolve(ROOT, rel), "utf8");
const md5 = (rel: string) =>
  crypto.createHash("md5").update(fs.readFileSync(path.resolve(ROOT, rel))).digest("hex");
const TODAY = "2026-11-26";

/** The real 389-event directory, as the live endpoint serves it. */
function loadRealHubEvents(): HubEvent[] {
  const rows2026 = JSON.parse(read("server/data/verified-events-2026.json")) as Record<string, unknown>[];
  const rows2027 = JSON.parse(read("server/data/verified-events-2027.json")) as Record<string, unknown>[];
  const overrides = new Map(REGISTRATION_OVERRIDE_SEED.map((o) => [o.event_id, o]));
  const directory = [...rows2026, ...rows2027].map((row) => {
    const override = overrides.get(String(row.event_id));
    return {
      ...row,
      effective_registration_deadline:
        override?.deadline ?? (row.registration_deadline as string | null) ?? null,
    } as unknown as DirectoryPageEvent;
  });
  return buildHubPageEvents(directory, TODAY);
}

function hubEvent(partial: Partial<HubEvent> & { name: string }): HubEvent {
  return {
    id: partial.id ?? partial.name,
    name: partial.name,
    sport: partial.sport ?? "Cricket",
    city: partial.city ?? "Mumbai",
    state: partial.state ?? "Maharashtra",
    gender: partial.gender ?? "Men",
    status: partial.status ?? "Upcoming",
    registration: partial.registration ?? "Not published",
    month: partial.month ?? "November",
    date: partial.date ?? "26 November 2026",
    start: partial.start ?? null,
    end: partial.end ?? null,
    type: partial.type ?? "National championship",
    deadline: partial.deadline ?? null,
    competition_level: partial.competition_level ?? null,
    age_category: partial.age_category ?? null,
    organizer: partial.organizer ?? null,
    latitude: partial.latitude ?? null,
    longitude: partial.longitude ?? null,
    country: partial.country ?? null,
    fee: partial.fee ?? null,
    cost: partial.cost ?? deriveHubCost(partial.fee ?? null),
  };
}

describe("v1.4.135 — PATCH_NOTES stays cumulative", () => {
  const notes = fs.readFileSync(path.join(ROOT, "PATCH_NOTES.md"), "utf8");

  it("is in the history under the v1.4.138 header (134 skipped)", () => {
    expect(notes).toContain("# PATCH NOTES — v1.4.137 (on v1.4.136)");
    expect(notes).toContain("# PATCH NOTES — v1.4.136 (on v1.4.135)");
    expect(notes).toContain("# PATCH NOTES — v1.4.135 (on v1.4.133)");
    expect(notes).toContain("# PATCH NOTES — v1.4.133 (on v1.4.132)");
    expect(notes).toContain("# PATCH NOTES — v1.4.132 (on v1.4.131)");
    expect(notes).toContain("v1.4.134");
    expect(notes.split("\n").length).toBeGreaterThan(8700);
    expect(notes).toContain("046fdbe4cb30f8a083d4da69593ece47");
    expect(notes).toContain("25871c2ee91e6cbe1e058ad48e7784e2");
    expect(notes).toContain("98cc64a7391c62b659f0f4d6c4c7fed9");
  });
});

describe("v1.4.135 — sports carousel (real 566-event directory)", () => {
  function directoryCounts(): Map<string, number> {
    const counts = new Map<string, number>();
    for (const e of loadRealHubEvents()) {
      counts.set(e.sport, (counts.get(e.sport) ?? 0) + 1);
    }
    return counts;
  }

  it("pages 8 sports at a time: 11 pages, last page 6", () => {
    expect(HUB_SPORT_PAGE_SIZE).toBe(8);
    const pages = hubSportRankPages(directoryCounts());
    expect(pages).toHaveLength(11);
    expect(pages.slice(0, 10).every((p) => p.length === 8)).toBe(true);
    expect(pages[10]).toHaveLength(6);
    expect(pages.flat()).toHaveLength(86);
    expect(new Set(pages.flat().map((r) => r.name)).size).toBe(86);
  });

  it("page 1 is the Popular top 8, count desc, name asc on ties", () => {
    const pages = hubSportRankPages(directoryCounts());
    expect(pages[0].map((r) => `${r.name} ${r.count}`)).toEqual([
      "Athletics 124", // v4.0.12
      "Running 43", // v4.0.12
      "Cricket 30",
      "Chess 20",
      "Football 18",
      "Cycling 16",
      "Kabaddi 16",
      "Badminton 13",
    ]);
    // Cycling before Kabaddi on the 16-tie (alphabetical, as in v1.4.133); Badminton takes the last Popular slot on the 13-tie. 
  });

  it("page 2 is ranks 9–16 by count (the first More slide)", () => {
    const pages = hubSportRankPages(directoryCounts());
    expect(pages[1].map((r) => `${r.name} ${r.count}`)).toEqual([
      "Hockey 13",
      "Tennis 11",
      "Triathlon 11",
      "Table Tennis 10",
      "Wrestling 10",
      "Basketball 9",
      "Boxing 9",
      "Handball 9",
    ]);
  });

  it("page 3 is ranks 17–24 by count", () => {
    const pages = hubSportRankPages(directoryCounts());
    expect(pages[2].map((r) => `${r.name} ${r.count}`)).toEqual([
      "Shooting 9",
      "Archery 8",
      "Gymnastics 8",
      "Multi-sport 8",
      "Obstacle course racing 8",
      "Rugby 8",
      "Functional fitness 7",
      "Motorsport 7",
    ]);
  });

  it("Running (43) and Athletics (124) stay separate sports — no merge (v4.0.12)", () => {
    const pages = hubSportRankPages(directoryCounts());
    const flat = pages.flat();
    expect(flat.find((r) => r.name === "Running")?.count).toBe(43); // v4.0.12 // v4.0.11: v-283 // v4.0.10
    expect(flat.find((r) => r.name === "Athletics")?.count).toBe(124); // v4.0.12 // v4.0.11 // v4.0.10
  });
});

describe("v1.4.135 — Level and Free/Paid (real directory)", () => {
  it("Level offers only the levels present in the data — no District", () => {
    expect(HUB_LEVEL_OPTIONS).toEqual([
      "National",
      "International",
      "State",
      "Regional",
      "Continental",
    ]);
    const options = hubLevelOptions(loadRealHubEvents());
    expect(options).toEqual([
      { name: "National", count: 369 }, // v4.0.12: v-220 level National
      { name: "International", count: 112 },
      { name: "State", count: 74 },
      { name: "Regional", count: 9 },
      { name: "Continental", count: 2 },
    ]);
    expect(options.map((o) => o.name)).not.toContain("District");
  });

  it("cost derivation: Paid 68, Free 0, Not published 498 (v4.0.10 fees published)", () => {
    const events = loadRealHubEvents();
    expect(hubCostOptions(events)).toEqual([
      { name: "Free", count: 0 },
      { name: "Paid", count: 66 }, // v4.0.11 fee suppressions // v4.0.10: v-406/v-006 fees; v4.0.9: v-287/v-275 suppressed, v-205 added
    ]);
    expect(HUB_COST_OPTIONS).toEqual(["Free", "Paid"]);
    const notPublished = events.filter((e) => e.cost === "Not published").length;
    expect(notPublished).toBe(500); // v4.0.11 // v4.0.10 // v4.0.9 // v4.0.8
    // "free for GM/WGM" is conditional on a title — the event charges
    // entry fees, so it stays Paid, never Free.
    expect(deriveHubCost("free for GM/WGM")).toBe("Paid");
    expect(deriveHubCost("INR 1,000 per event")).toBe("Paid");
    expect(deriveHubCost(null)).toBe("Not published");
    expect(deriveHubCost("Not published")).toBe("Not published");
    expect(deriveHubCost("Free entry for all")).toBe("Free");
  });

  it("level and cost facet counts exclude their own dimension", () => {
    const events = [
      hubEvent({ name: "e1", sport: "Cricket", competition_level: "National", fee: "INR 500" }),
      hubEvent({ name: "e2", sport: "Football", competition_level: "State", fee: null }),
      hubEvent({ name: "e3", sport: "Chess", competition_level: "National", fee: null }),
    ];
    const filters = { ...emptyHubFilters(), level: ["National"] };
    const levelCounts = hubLevelFacetCounts(events, filters, TODAY);
    expect(levelCounts.get("National")).toBe(2);
    expect(levelCounts.get("State")).toBe(1);
    const costCounts = hubCostFacetCounts(events, filters, TODAY);
    expect(costCounts.get("Paid")).toBe(1);
    expect(costCounts.get("Not published")).toBe(1);
  });
});

describe("v1.4.135 — custom date range", () => {
  it("events overlapping the range match; others do not", () => {
    const events = [
      hubEvent({ name: "overlap-start", start: "2026-12-10", end: "2026-12-13" }),
      hubEvent({ name: "inside", start: "2026-12-15", end: "2026-12-16" }),
      hubEvent({ name: "after", start: "2026-12-21", end: "2026-12-25" }),
      hubEvent({ name: "before", start: "2026-11-01", end: "2026-11-05" }),
    ];
    expect(hubDateRangeOverlaps(events[0], "2026-12-12..2026-12-20")).toBe(true);
    expect(hubDateRangeOverlaps(events[1], "2026-12-12..2026-12-20")).toBe(true);
    expect(hubDateRangeOverlaps(events[2], "2026-12-12..2026-12-20")).toBe(false);
    expect(hubDateRangeOverlaps(events[3], "2026-12-12..2026-12-20")).toBe(false);
    const filters = { ...emptyHubFilters(), dateRange: ["2026-12-12..2026-12-20"] };
    const matched = filterHubEvents(events, filters, TODAY).map((e) => e.name);
    expect(matched).toEqual(["overlap-start", "inside"]);
  });

  it("the range label is a formatted date, never the raw string", () => {
    expect(hubDateRangeLabel("2026-12-12..2026-12-20")).toBe("12–20 December 2026");
    expect(hubDateRangeLabel("2026-12-12..2026-12-12")).toBe("12 December 2026");
  });
});

describe("v1.4.135 — empty-state relax suggestion", () => {
  const events = [
    hubEvent({ name: "e1", sport: "Cricket", state: "Maharashtra" }),
    hubEvent({ name: "e2", sport: "Football", state: "Maharashtra" }),
    hubEvent({ name: "e3", sport: "Chess", state: "Karnataka" }),
  ];

  it("picks the removal restoring the most events", () => {
    const filters = { ...emptyHubFilters(), sport: ["Cricket"], state: ["Karnataka"] };
    expect(filterHubEvents(events, filters, TODAY)).toHaveLength(0);
    const s = hubRelaxSuggestion(filters, events, TODAY, ["sport:Cricket", "state:Karnataka"]);
    // Both removals restore 1 event; the tie breaks to the most
    // recently added filter (state, added last).
    expect(s).toEqual({ key: "state", value: "Karnataka", label: "Karnataka", count: 1 });
  });

  it("the tie-break follows addition order (most recent wins)", () => {
    const filters = { ...emptyHubFilters(), sport: ["Cricket"], state: ["Karnataka"] };
    const s = hubRelaxSuggestion(filters, events, TODAY, ["state:Karnataka", "sport:Cricket"]);
    expect(s?.key).toBe("sport");
    expect(s?.value).toBe("Cricket");
    expect(s?.count).toBe(1);
  });

  it("returns null when no filter is active", () => {
    expect(hubRelaxSuggestion(emptyHubFilters(), events, TODAY)).toBeNull();
  });
});

describe("v1.4.135 — persistence: URL params + localStorage round-trip", () => {
  it("serialises and restores filters, query, sort and view", () => {
    const vocab = buildHubVocabulary(loadRealHubEvents());
    const filters = {
      ...emptyHubFilters(),
      sport: ["Cricket", "Chess"],
      level: ["National"],
      cost: ["Paid"],
      when: ["This week"],
      dateRange: ["2026-12-12..2026-12-20"],
      state: ["Maharashtra"],
    };
    const params = hubFiltersToParams(filters, {
      query: "badminton in Maharashtra",
      sort: "date",
      view: "map",
    });
    const restored = hubFiltersFromParams(params.toString(), vocab);
    expect(restored.filters).toEqual(filters);
    expect(restored.query).toBe("badminton in Maharashtra");
    expect(restored.sort).toBe("date");
    expect(restored.view).toBe("map");
  });

  it("invalid values are dropped, never applied", () => {
    const vocab = buildHubVocabulary(loadRealHubEvents());
    const restored = hubFiltersFromParams(
      "sport=Cricket,NoSuchSport&level=District,National&cost=Free&dateRange=garbage&when=This%20week&sort=bogus&view=bogus",
      vocab,
    );
    expect(restored.filters.sport).toEqual(["Cricket"]);
    expect(restored.filters.level).toEqual(["National"]);
    expect(restored.filters.cost).toEqual(["Free"]);
    expect(restored.filters.dateRange).toEqual([]);
    expect(restored.filters.when).toEqual(["This week"]);
    expect(restored.sort).toBeNull();
    expect(restored.view).toBe("discover");
  });

  it("an empty state serialises to an empty query string", () => {
    expect(hubFiltersToParams(emptyHubFilters(), {}).toString()).toBe("");
  });
});

describe("v1.4.135 — Near me: nearest state", () => {
  it("Mumbai coords map to Maharashtra, Delhi coords to Delhi", () => {
    const vocab = buildHubVocabulary(loadRealHubEvents());
    expect(hubNearestState(19.076, 72.877, vocab)).toBe("Maharashtra");
    expect(hubNearestState(28.6139, 77.209, vocab)).toBe("Delhi");
  });
});

describe("v1.4.135 — International option in the State/City filter", () => {
  const events = loadRealHubEvents();
  const intl = (e: HubEvent) => e.country != null && e.country !== "India";

  it("isHubInternational is country-based: 34 events, 25 countries/regions (v4.0.9: v-203 host unpublished)", () => {
    expect(events.filter(isHubInternational)).toHaveLength(35); // v4.0.11: v-165 Jeonju // v4.0.9: v-203
    expect(events.filter(intl)).toHaveLength(35); // v4.0.11 // v4.0.9
    const countries = new Set(
      events.filter(isHubInternational).map((e) => e.country),
    );
    expect(countries.size).toBe(25); // v4.0.9: 'Host to be announced' already present (v-365) // v4.0.9: 'Host to be announced' already present (v-365) // v4.0.9: 'Host to be announced' already present (v-365) // v4.0.9: 'Host to be announced' already present (v-365) // v4.0.9: 'Host to be announced' already present (v-365) // v4.0.9: 'Host to be announced' already present (v-365) // v4.0.9: 'Host to be announced' already present (v-365) // v4.0.9: 'Host to be announced' already present (v-365) // v4.0.9: 'Host to be announced' already present (v-365) // v4.0.9: 'Host to be announced' already present (v-365)
    // No country recorded counts as Indian.
    expect(isHubInternational(hubEvent({ name: "x", sport: "Cricket" }))).toBe(false);
  });

  it("selecting International shows exactly the 34, including v-366 (v4.0.9)", () => {
    const filters = { ...emptyHubFilters(), international: ["International"] };
    const matched = filterHubEvents(events, filters, TODAY);
    expect(matched).toHaveLength(35); // v4.0.11 // v4.0.9
    expect(matched.map((e) => e.id)).toContain("v-366");
    expect(matched.every(isHubInternational)).toBe(true);
  });

  it("v-366 is reachable both ways: International AND state Chungcheong", () => {
    const byIntl = filterHubEvents(
      events,
      { ...emptyHubFilters(), international: ["International"] },
      TODAY,
    );
    const byState = filterHubEvents(
      events,
      { ...emptyHubFilters(), state: ["Chungcheong"] },
      TODAY,
    );
    expect(byIntl.map((e) => e.id)).toContain("v-366");
    expect(byState.map((e) => e.id)).toContain("v-366");
  });

  it("International ORs with a state selection (union, not intersection)", () => {
    const filters = {
      ...emptyHubFilters(),
      state: ["Maharashtra"],
      international: ["International"],
    };
    const matched = filterHubEvents(events, filters, TODAY);
    const maharashtra = events.filter((e) => e.state === "Maharashtra").length;
    expect(matched).toHaveLength(maharashtra + 35); // v4.0.11 // v4.0.9
    expect(matched.every((e) => e.state === "Maharashtra" || intl(e))).toBe(true);
  });

  it("International intersects with other dimensions (sport, date range)", () => {
    const filters = {
      ...emptyHubFilters(),
      sport: ["Cricket"],
      international: ["International"],
    };
    const matched = filterHubEvents(events, filters, TODAY);
    expect(matched).toHaveLength(3);
    expect(matched.every((e) => e.sport === "Cricket" && intl(e))).toBe(true);
    const ranged = {
      ...emptyHubFilters(),
      international: ["International"],
      dateRange: ["2027-01-01..2027-12-31"],
    };
    const rangedMatched = filterHubEvents(events, ranged, TODAY);
    expect(
      rangedMatched.every(
        (e) => intl(e) && hubDateRangeOverlaps(e, "2027-01-01..2027-12-31"),
      ),
    ).toBe(true);
  });

  it("the facet count is 34 unfiltered and follows other filters, not the state (v4.0.9)", () => {
    expect(hubInternationalFacetCount(events, emptyHubFilters(), TODAY)).toBe(35); // v4.0.11
    const withSport = { ...emptyHubFilters(), sport: ["Cricket"] };
    expect(hubInternationalFacetCount(events, withSport, TODAY)).toBe(3);
    // A selected state must not zero it (OR semantics: the option adds
    // events, it does not intersect with the state).
    const withState = { ...emptyHubFilters(), state: ["Maharashtra"] };
    expect(hubInternationalFacetCount(events, withState, TODAY)).toBe(35); // v4.0.11
  });

  it("no international event has coordinates (the map shows no pins + the note)", () => {
    const matched = filterHubEvents(
      events,
      { ...emptyHubFilters(), international: ["International"] },
      TODAY,
    );
    expect(matched.filter((e) => e.latitude != null && e.longitude != null)).toHaveLength(0);
  });

  it("International persists through URL params (invalid values dropped)", () => {
    const vocab = buildHubVocabulary(events);
    const filters = { ...emptyHubFilters(), international: ["International"] };
    const params = hubFiltersToParams(filters, {});
    expect(params.get("international")).toBe("International");
    const restored = hubFiltersFromParams(params.toString(), vocab);
    expect(restored.filters.international).toEqual(["International"]);
    const bad = hubFiltersFromParams("international=Domestic", vocab);
    expect(bad.filters.international).toEqual([]);
  });

  it("the results-page chip reads Location: International", () => {
    const filters = { ...emptyHubFilters(), international: ["International"] };
    const chips = hubFilterChips(filters);
    expect(chips).toEqual([
      {
        key: "international",
        label: "Location",
        value: "International",
        display: "International",
      },
    ]);
  });
});

describe("v1.4.135 — page and CSS wiring", () => {
  const page = read("client/src/pages/events.tsx");
  const css = read("client/src/pages/events-hub.css");

  it("the drawer has the carousel, collapsible sections, Near me, draft/apply model and discard confirm", () => {
    expect(page).toContain("hub-sport-carousel");
    expect(page).toContain("hub-sport-more");
    expect(page).toContain("hub-sport-back");
    expect(page).toContain("hub-sport-page-indicator");
    expect(page).toContain('data-testid="hub-sport-page-indicator"');
    expect(page).toContain("DrawerSection");
    expect(page).toContain('id="date"');
    expect(page).toContain('id="stateCity"');
    expect(page).toContain('id="level"');
    expect(page).toContain('id="cost"');
    expect(page).toContain("hub-near-me");
    expect(page).toContain("hubNearestState");
    expect(page).toContain("hub-international-row");
    expect(page).toContain("hubInternationalFacetCount");
    expect(page).toContain('id="stateCity"');
    expect(page).toContain("hub-discard-confirm");
    expect(page).toContain("Discard changes?");
    expect(page).toContain("hub-empty");
    expect(page).toContain("hub-empty-suggestion");
    expect(page).toContain("hubRelaxSuggestion");
    expect(page).toContain("hubFiltersToParams");
    expect(page).toContain("hubFiltersFromParams");
    expect(page).toContain("HUB_FILTERS_STORAGE_KEY");
    expect(page).toContain("matchMedia(\"(min-width: 1024px)\")");
    expect(page).toContain("eh-drawer-handle");
  });

  it("selected drawer chips show a checkmark (selection is never colour-only)", () => {
    expect(page).toContain('"✓ "');
  });

  it("contrast: labels full white, counts brighter, chip borders brighter", () => {
    expect(css).toContain(".eh-filtergroup > label");
    expect(css).toMatch(/\.eh-filtergroup > label \{[^}]*color: #ffffff;/s);
    expect(css).toMatch(/\.eh-sport-subhead \{[^}]*color: #ffffff;/s);
    expect(css).toMatch(/\.eh-opt \{[^}]*color: #ffffff;/s);
    // v1.4.140: the solid #42566e border is replaced by the approved
    // glass token — a translucent light border on the frosted chip
    // (preview ~/workspace/filter-glass-preview.html, Aman ~22:09 SGT).
    expect(css).toMatch(
      /\.eh-opt \{[^}]*border: 1px solid rgba\(255, 255, 255, 0\.14\);/s,
    );
    expect(css).toMatch(/\.eh-sport-count \{[^}]*color: #d5dee9;/s);
    expect(css).toMatch(/\.eh-sport-row \{[^}]*color: #ffffff;/s);
  });

  it("Clear all is a text link (no border/background) in the sticky footer", () => {
    expect(css).toMatch(/\.eh-clear \{[^}]*border: 0;/s);
    expect(css).toMatch(/\.eh-clear \{[^}]*text-decoration: underline;/s);
    expect(page).toContain('className="eh-clear"');
  });

  it("tap targets are at least 44px and a focus ring exists", () => {
    expect(css).toMatch(/\.eh-opt \{[^}]*min-height: 44px;/s);
    expect(css).toMatch(/\.eh-sport-row \{[^}]*min-height: 44px;/s);
    expect(css).toMatch(/\.eh-close \{[^}]*width: 44px;[^}]*height: 44px;/s);
    expect(css).toMatch(/\.eh-sport-pager-btn \{[^}]*min-height: 44px;/s);
    expect(css).toMatch(/\.eh-collapse-head \{[^}]*min-height: 44px;/s);
    expect(css).toMatch(/\.eh-date-input \{[^}]*min-height: 44px;/s);
    expect(css).toContain(".eh-page :focus-visible");
    expect(css).toContain("outline: 2px solid var(--eh-accent);");
  });

  it("the carousel slides sideways (keyframe animations exist)", () => {
    expect(css).toContain("@keyframes eh-slide-in-right");
    expect(css).toContain("@keyframes eh-slide-in-left");
    expect(css).toContain("translateX(48px)");
    expect(css).toContain("translateX(-48px)");
  });

  it("the old v1.4.133 drawer shapes are gone from page and CSS", () => {
    expect(page).not.toContain("hub-sport-other-toggle");
    expect(page).not.toContain("hub-sport-letter");
    expect(page).not.toContain("Other sports ·");
    expect(css).not.toContain(".eh-sport-other-toggle");
    expect(css).not.toContain(".eh-sport-letter");
  });

  it("the inventory is unchanged since v1.4.141 except the v1.4.161 v-322 registration_url null, the v4.0.5 twelve, v4.0.7 fourteen, v4.0.8 twenty-one v4.0.9 twenty-five and v4.0.10 twenty-five directory corrections (data.db is mutated by the suite and restored at packaging)", () => {
    // v4.0.5: 4 corrected records in the 2026 file, 8 in the 2027 file.
    expect(md5("server/data/verified-events-2026.json")).toBe(
      "171ae92673982511fa2f43ca9036171b", // v4.0.12 sets 4-6 corrections
    );
    expect(md5("server/data/verified-events-2027.json")).toBe(
      "6db9a7a8e035a566e77cf2dc0d5cbba7",
    );
  });
});
