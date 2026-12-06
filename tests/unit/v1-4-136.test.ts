/**
 * v1.4.136 — on v1.4.135. A small, filter-scoped patch: the CALENDAR
 * MONTH filter section gains a year toggle [2026 | 2027] that
 * QUALIFIES the month selection (a month + year together filter to
 * events starting in that month IN that year). The year alone applies
 * no filter; the default is 2026. The toggle is NOT a separate filter
 * dimension — it adds no field to HubFilterState; the year is a
 * qualifier parameter threaded through filterHubEvents, the facet
 * counts and the relax suggestion, held in page state.
 *
 * Nothing else changes: no hero, grid, map, Insights, "The years,
 * counted", data or event cards. The Calendar view's own year
 * navigation and the Date section are untouched.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { REGISTRATION_OVERRIDE_SEED } from "../../server/registration-overrides";
import {
  buildHubVocabulary,
  deriveHubCost,
  emptyHubFilters,
  filterHubEvents,
  hubFiltersFromParams,
  hubFiltersToParams,
  hubMonthFacetCounts,
  hubMonthYearCounts,
  hubRelaxSuggestion,
  hubStartYearOf,
  HUB_DEFAULT_MONTH_YEAR,
  HUB_MONTHS,
  HUB_MONTH_YEARS,
  type HubEvent,
  type DirectoryPageEvent,
} from "@/components/events/events-hub-model";
import { buildHubPageEvents, hubFilterChips } from "@/pages/events";

const ROOT = path.resolve(__dirname, "../..");
const read = (rel: string) => fs.readFileSync(path.resolve(ROOT, rel), "utf8");
const TODAY = "2026-11-26";

/** The real 389-event directory, as the live endpoint serves it. The
 * loader mirrors the import scripts' documented month windows
 * (scripts/import-verified-events-2026.ts + -2027.ts, NO_DATE_WINDOWS)
 * for the 6 events with no published dates: the live DB serves those
 * defaulted dates, so the tests pin what the site actually shows.
 * v-324 and v-387 have real dates now, so their windows are unused. */
const NO_DATE_WINDOWS: Record<string, { start: string; end: string }> = {
  "v-322": { start: "2026-12-01", end: "2027-01-31" },
  "v-384": { start: "2027-01-01", end: "2027-12-31" },
  "v-385": { start: "2027-01-01", end: "2027-12-31" },
  "v-386": { start: "2027-01-01", end: "2027-12-31" },
  "v-387": { start: "2027-01-01", end: "2027-12-31" },
  "v-388": { start: "2027-01-01", end: "2027-12-31" },
  "v-389": { start: "2027-01-01", end: "2027-12-31" },
};

function loadRealHubEvents(): HubEvent[] {
  const rows2026 = JSON.parse(read("server/data/verified-events-2026.json")) as Record<string, unknown>[];
  const rows2027 = JSON.parse(read("server/data/verified-events-2027.json")) as Record<string, unknown>[];
  const overrides = new Map(REGISTRATION_OVERRIDE_SEED.map((o) => [o.event_id, o]));
  const directory = [...rows2026, ...rows2027].map((row) => {
    const override = overrides.get(String(row.event_id));
    const out = {
      ...row,
      effective_registration_deadline:
        override?.deadline ?? (row.registration_deadline as string | null) ?? null,
    } as Record<string, unknown>;
    // Same date defaulting as the import: a dateless event serves its
    // documented month window.
    if (!out.start_date && !out.end_date) {
      const w = NO_DATE_WINDOWS[String(row.event_id)];
      if (w) {
        out.start_date = w.start;
        out.end_date = w.end;
      }
    }
    return out as unknown as DirectoryPageEvent;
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

describe("v1.4.136 — PATCH_NOTES stays cumulative", () => {
  const notes = fs.readFileSync(path.join(ROOT, "PATCH_NOTES.md"), "utf8");

  it("is in the history under the v1.4.138 header (134 skipped)", () => {
    expect(notes).toContain("# PATCH NOTES — v1.4.137 (on v1.4.136)");
    expect(notes).toContain("# PATCH NOTES — v1.4.136 (on v1.4.135)");
    expect(notes).toContain("# PATCH NOTES — v1.4.133 (on v1.4.132)");
    expect(notes).toContain("v1.4.134");
    expect(notes.split("\n").length).toBeGreaterThan(8700);
    expect(notes).toContain("046fdbe4cb30f8a083d4da69593ece47");
    expect(notes).toContain("25871c2ee91e6cbe1e058ad48e7784e2");
    expect(notes).toContain("98cc64a7391c62b659f0f4d6c4c7fed9");
    expect(notes).toContain("monthYear=2026");
  });
});

describe("v1.4.136 — year toggle defaults and hubStartYearOf", () => {
  it("offers exactly 2026 and 2027, defaulting to 2026", () => {
    expect(HUB_MONTH_YEARS).toEqual([2026, 2027]);
    expect(HUB_DEFAULT_MONTH_YEAR).toBe(2026);
  });

  it("hubStartYearOf reads the start year, or null with no start date", () => {
    expect(hubStartYearOf("2026-11-24")).toBe(2026);
    expect(hubStartYearOf("2027-01-15")).toBe(2027);
    expect(hubStartYearOf("2025-10-15")).toBe(2025);
    expect(hubStartYearOf(null)).toBeNull();
  });

  it("the toggle adds no HubFilterState dimension", () => {
    // v1.4.159 adds the lane dimension (the Follow/Participate filter)
    // — the year toggle itself adds none.
    expect(Object.keys(emptyHubFilters()).sort()).toEqual([
      "city",
      "cost",
      "dateRange",
      "gender",
      "international",
      "lane",
      "level",
      "month",
      "registration",
      "sport",
      "state",
      "status",
      "type",
      "when",
    ]);
  });
});

describe("v1.4.136 — month + year filtering (real 566-event directory)", () => {
  const events = loadRealHubEvents();

  it("January + 2026 is 51 events, January + 2027 is 24", () => {
    const jan = { ...emptyHubFilters(), month: ["January"] };
    expect(filterHubEvents(events, jan, TODAY, 2026)).toHaveLength(51);
    expect(filterHubEvents(events, jan, TODAY, 2027)).toHaveLength(24);
    // The default (no year passed) is 2026.
    expect(filterHubEvents(events, jan, TODAY)).toHaveLength(51);
  });

  it("the year alone applies no filter — 566 events either way", () => {
    expect(filterHubEvents(events, emptyHubFilters(), TODAY, 2026)).toHaveLength(566);
    expect(filterHubEvents(events, emptyHubFilters(), TODAY, 2027)).toHaveLength(566);
    expect(filterHubEvents(events, emptyHubFilters(), TODAY)).toHaveLength(566);
  });

  it("October 2026 is 43 — the Ranji Trophy (starts Oct 2025) does not match", () => {
    const oct = { ...emptyHubFilters(), month: ["October"] };
    const matched = filterHubEvents(events, oct, TODAY, 2026);
    expect(matched).toHaveLength(43);
    expect(matched.map((e) => e.id)).not.toContain("v-001");
    expect(filterHubEvents(events, oct, TODAY, 2027)).toHaveLength(7);
  });

  it("November 2027 is 0 events; December 2027 is 1", () => {
    const nov = { ...emptyHubFilters(), month: ["November"] };
    expect(filterHubEvents(events, nov, TODAY, 2027)).toHaveLength(0);
    expect(filterHubEvents(events, nov, TODAY, 2026)).toHaveLength(55);
    const dec = { ...emptyHubFilters(), month: ["December"] };
    expect(filterHubEvents(events, dec, TODAY, 2027)).toHaveLength(1);
    // December 2026 is 45: 44 dated events plus v-322 (Khelo India
    // Para Games), whose served start is the documented Dec 2026 window.
    expect(filterHubEvents(events, dec, TODAY, 2026)).toHaveLength(45);
  });

  it("multiple months combine within the same year", () => {
    const janFeb = { ...emptyHubFilters(), month: ["January", "February"] };
    expect(filterHubEvents(events, janFeb, TODAY, 2026)).toHaveLength(51 + 53);
    expect(filterHubEvents(events, janFeb, TODAY, 2027)).toHaveLength(24 + 16);
  });

  it("a month + year narrows other dimensions too (Cricket in Jan 2026 is 2)", () => {
    const f = { ...emptyHubFilters(), month: ["January"], sport: ["Cricket"] };
    expect(filterHubEvents(events, f, TODAY, 2026)).toHaveLength(2);
  });
});

describe("v1.4.136 — month facet counts follow the selected year", () => {
  const events = loadRealHubEvents();

  it("2026 counts are Jan 51 … Nov 55, Dec 45 (478 total)", () => {
    const counts = hubMonthFacetCounts(events, emptyHubFilters(), TODAY, 2026);
    expect(HUB_MONTHS.map((m) => counts.get(m) ?? 0)).toEqual([
      51, 53, 63, 36, 26, 26, 11, 38, 31, 43, 55, 45,
    ]);
  });

  it("2027 counts are Jan 24 … Nov 0, Dec 1 (83 total)", () => {
    const counts = hubMonthFacetCounts(events, emptyHubFilters(), TODAY, 2027);
    expect(HUB_MONTHS.map((m) => counts.get(m) ?? 0)).toEqual([
      24, 16, 7, 4, 4, 6, 3, 4, 7, 7, 0, 1,
    ]);
    // November 2027 is the zero-count month: absent from the map.
    expect(counts.has("November")).toBe(false);
  });

  it("counts follow the other active filters (Cricket in Jan 2026 is 2)", () => {
    const f = { ...emptyHubFilters(), sport: ["Cricket"] };
    const counts = hubMonthFacetCounts(events, f, TODAY, 2026);
    expect(counts.get("January")).toBe(2);
    expect(counts.get("November")).toBe(5);
  });

  it("the toggle counts are the live start-year totals: 2026 · 478, 2027 · 83", () => {
    const counts = hubMonthYearCounts(events);
    expect(counts.get(2026)).toBe(478);
    expect(counts.get(2027)).toBe(83);
    // The 5 events starting in 2025 fall in neither toggle year;
    // 478 + 83 + 5 = 566, so every event has a served start year.
    expect(counts.get(2025)).toBe(5);
  });
});

describe("v1.4.136 — chips, suggestion and persistence carry the year", () => {
  const events = loadRealHubEvents();

  it("a selected month chip reads with its year", () => {
    const f = { ...emptyHubFilters(), month: ["January"] };
    expect(hubFilterChips(f, 2026)[0].display).toBe("January 2026");
    expect(hubFilterChips(f, 2027)[0].display).toBe("January 2027");
    // Default (no year passed) is 2026.
    expect(hubFilterChips(f)[0].display).toBe("January 2026");
    expect(hubFilterChips(f, 2026)[0]).toMatchObject({
      key: "month",
      label: "Month",
      value: "January",
    });
  });

  it("the empty-state suggestion names the month+year combo", () => {
    const f = { ...emptyHubFilters(), month: ["November"] };
    const suggestion = hubRelaxSuggestion(f, events, TODAY, [], 2027);
    expect(suggestion).toMatchObject({
      key: "month",
      value: "November",
      label: "November 2027",
      count: 566,
    });
  });

  it("URL round-trip: monthYear persists with a month, and alone when off-default", () => {
    const vocab = buildHubVocabulary(events);
    const f = { ...emptyHubFilters(), month: ["January"] };
    const params = hubFiltersToParams(f, { monthYear: 2027 });
    expect(params.toString()).toBe("month=January&monthYear=2027");
    const restored = hubFiltersFromParams(params.toString(), vocab);
    expect(restored.filters.month).toEqual(["January"]);
    expect(restored.monthYear).toBe(2027);

    // The default year is written when a month is selected (a shared
    // link must carry the year qualifying the month).
    expect(hubFiltersToParams(f, { monthYear: 2026 }).toString()).toBe(
      "month=January&monthYear=2026",
    );
    // An off-default year with no month still persists (toggle position).
    expect(hubFiltersToParams(emptyHubFilters(), { monthYear: 2027 }).toString()).toBe(
      "monthYear=2027",
    );
    // The default, unfiltered state writes nothing.
    expect(hubFiltersToParams(emptyHubFilters(), {}).toString()).toBe("");
    expect(hubFiltersToParams(emptyHubFilters(), { monthYear: 2026 }).toString()).toBe("");
  });

  it("invalid monthYear values fall back to the default (2026)", () => {
    const vocab = buildHubVocabulary(events);
    for (const bad of ["2025", "2030", "bogus", "2026.5", ""]) {
      const restored = hubFiltersFromParams(`month=January&monthYear=${bad}`, vocab);
      expect(restored.monthYear).toBe(2026);
      expect(restored.filters.month).toEqual(["January"]);
    }
    // No monthYear param at all restores the default.
    expect(hubFiltersFromParams("month=January", vocab).monthYear).toBe(2026);
  });
});

describe("v1.4.136 — page wiring (toggle, counts, zero-count chip)", () => {
  const page = read("client/src/pages/events.tsx");
  const css = read("client/src/pages/events-hub.css");

  it("the toggle sits under CALENDAR MONTH with a radiogroup and per-year counts", () => {
    expect(page).toContain('role="radiogroup"');
    expect(page).toContain('aria-label="Calendar month year"');
    // The testid is built from the year at runtime: hub-month-year-${y}.
    expect(page).toContain("hub-month-year-${y}");
    expect(page).toContain("HUB_MONTH_YEARS.map");
    expect(page).toContain("monthYearCounts.get(y)");
  });

  it("month chips show the year-qualified facet count and grey out at 0", () => {
    expect(page).toContain("facetMonthCounts.get(m) ?? 0");
    expect(page).toContain("{m} · {count}");
    expect(page).toContain("eh-zero");
    expect(page).toContain("disabled={zero}");
    // A selected month narrowed to 0 stays tappable (the guard).
    expect(page).toContain("const zero = count === 0 && !selected;");
  });

  it("Clear all resets the year to the default in both paths", () => {
    expect(page).toContain("setManualMonthYear(HUB_DEFAULT_MONTH_YEAR)");
    expect(page).toContain("writeMonthYear(HUB_DEFAULT_MONTH_YEAR)");
  });

  it("the toggle styles exist: segmented control + zero chip", () => {
    expect(css).toContain(".eh-month-year");
    expect(css).toContain(".eh-month-year-btn");
    expect(css).toContain(".eh-month-year-btn.eh-selected");
    expect(css).toContain(".eh-month-year-count");
    expect(css).toContain(".eh-opt.eh-zero");
    // ≥44px tap targets on the toggle buttons.
    expect(css).toContain("min-height: 44px;");
  });
});
