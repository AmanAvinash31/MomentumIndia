/**
 * Year-aware directory tests (v1.4.20). The 2026–27 directory must
 * present 2027 rows instead of dropping them:
 *  - server list() month filter takes a year (2027-01 returns 2027
 *    rows; a bare month still defaults to 2026 for old callers);
 *  - getMonthlyBreakdown() is per-year; getStateSummaries() buckets
 *    by year-month so Jan 2026 and Jan 2027 never merge;
 *  - insightsNumbers() / buildStateSummaries() include 2027 rows
 *    (the old `startYear > 2026` skip-guard / `y <= 2026` gate dropped
 *    them) and span one slot per month per directory year.
 *
 * Storage tests run against a throwaway database: DATA_DIR is pointed
 * at a fresh temp dir BEFORE any server module is imported (dynamic
 * imports), so the work tree's data.db is never touched. The
 * shared-function tests need no DB at all.
 */
import { describe, it, expect, beforeAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "year-aware-test-"));
process.env.DATA_DIR = tmpDir;

import {
  insightsNumbers,
  buildStateSummaries,
  type DirectoryEventInput,
} from "../../shared/events-directory";

let storage: typeof import("../../server/events-storage");
let mapVerifiedEvent: typeof import("../../scripts/import-verified-events-2026").mapVerifiedEvent;
let mapVerifiedEvent2027: typeof import("../../scripts/import-verified-events-2027").mapVerifiedEvent;

const ev = (over: Partial<DirectoryEventInput> = {}): DirectoryEventInput => ({
  event_id: "v-900",
  event_name: "Test Event",
  sport: "Athletics",
  sport_category: "Marathon & Endurance",
  para_sport: 0,
  gender_category: "Open",
  start_date: "2026-11-15",
  end_date: "2026-11-15",
  date_status: "CONFIRMED",
  date_precision: "EXACT",
  event_status: "UPCOMING",
  city: "Pune",
  state_or_union_territory: "Maharashtra",
  venue: null,
  organizer: null,
  registration_url: null,
  official_event_url: null,
  registration_deadline: null,
  follow_or_participate: "participate",
  verification_status: "CROSS-VERIFIED",
  competition_level: "National",
  latitude: 0,
  longitude: 0,
  price_or_registration_fee: null,
  ...over,
});

/** A full DB row (storage needs every column the upsert binds). */
const row = (over: Record<string, unknown> = {}) => ({
  event_id: "v-900",
  event_name: "Test Event",
  official_event_name: null,
  sport: "Athletics",
  discipline: null,
  sport_category: "Marathon & Endurance",
  event_type: null,
  competition_level: "National",
  gender_category: "Open",
  age_category: "Senior",
  para_sport: 0,
  international_or_domestic: "Domestic",
  start_date: "2026-01-10",
  end_date: "2026-01-10",
  date_precision: "EXACT",
  date_status: "CONFIRMED",
  country: "India",
  state_or_union_territory: "Delhi",
  city: "New Delhi",
  district: null,
  venue: null,
  venue_address: null,
  latitude: 28.6,
  longitude: 77.2,
  organizer: null,
  governing_federation: null,
  event_description: null,
  competition_format: null,
  registration_url: null,
  official_event_url: null,
  source_urls: "[]",
  verification_status: "CROSS-VERIFIED",
  last_verified_at: "2026-11-07T00:00:00.000Z",
  event_status: "UPCOMING",
  price_or_registration_fee: null,
  registration_deadline: null,
  follow_or_participate: "follow",
  recurring_event: 1,
  expected_participants: null,
  national_or_international_significance: null,
  data_completeness: 1.0,
  last_updated_at: "2026-11-07T00:00:00.000Z",
  ...over,
});

beforeAll(async () => {
  storage = await import("../../server/events-storage");
  ({ mapVerifiedEvent } = await import("../../scripts/import-verified-events-2026"));
  ({ mapVerifiedEvent: mapVerifiedEvent2027 } = await import("../../scripts/import-verified-events-2027"));
  // One 2026 January event and one 2027 January event, same state.
  storage.eventsStorage.upsert(row({ event_id: "v-901", start_date: "2026-01-10", end_date: "2026-01-10" }) as any);
  storage.eventsStorage.upsert(row({ event_id: "v-902", event_name: "Test Event 2027", start_date: "2027-01-17", end_date: "2027-01-17" }) as any);
});

describe("server list() month filter takes a year", () => {
  it("a bare month still means 2026 (old callers unchanged)", () => {
    const r = storage.eventsStorage.list({ month: 1 });
    expect(r.items.map((e) => e.event_id)).toEqual(["v-901"]);
  });

  it("month + year 2027 returns the 2027 rows", () => {
    const r = storage.eventsStorage.list({ month: 1, year: 2027 });
    expect(r.items.map((e) => e.event_id)).toEqual(["v-902"]);
  });

  it("month + year 2026 returns the 2026 rows", () => {
    const r = storage.eventsStorage.list({ month: 1, year: 2026 });
    expect(r.items.map((e) => e.event_id)).toEqual(["v-901"]);
  });
});

describe("server monthly breakdown + state summaries are per-year", () => {
  it("getMonthlyBreakdown() covers both years, labelled per year", () => {
    const m = storage.eventsStorage.getMonthlyBreakdown();
    expect(m).toHaveLength(24);
    expect(m[0]).toMatchObject({ month: "Jan 2026", monthIndex: 1, year: 2026, total: 1 });
    expect(m[12]).toMatchObject({ month: "Jan 2027", monthIndex: 1, year: 2027, total: 1 });
    expect(m[1].total).toBe(0);
  });

  it("getMonthlyBreakdown(2027) returns that year's 12 months only", () => {
    const m = storage.eventsStorage.getMonthlyBreakdown(2027);
    expect(m).toHaveLength(12);
    expect(m[0]).toMatchObject({ month: "Jan 2027", year: 2027, total: 1 });
  });

  it("getStateSummaries() keeps Jan 2026 and Jan 2027 in separate buckets", () => {
    const s = storage.eventsStorage.getStateSummaries().find((x) => x.state === "Delhi")!;
    expect(s.count).toBe(2);
    expect(s.monthly["2026-01"]).toBe(1);
    expect(s.monthly["2027-01"]).toBe(1);
    expect(s.monthly["2026-02"]).toBe(0);
  });
});

describe("insightsNumbers() includes 2027 rows", () => {
  const events = [
    ev({ event_id: "a", start_date: "2026-01-10", end_date: "2026-01-10", state_or_union_territory: "Delhi", city: "New Delhi" }),
    ev({ event_id: "b", start_date: "2026-01-20", end_date: "2026-01-20", state_or_union_territory: "Delhi", city: "New Delhi" }),
    ev({ event_id: "c", start_date: "2027-01-17", end_date: "2027-01-17", state_or_union_territory: "Delhi", city: "New Delhi" }),
    ev({ event_id: "d", start_date: "2027-02-02", end_date: "2027-02-07", state_or_union_territory: "Delhi", city: "New Delhi" }),
    ev({ event_id: "e", start_date: "2027-03-01", end_date: "2027-03-31", state_or_union_territory: "Multiple", city: "Multiple" }),
    ev({ event_id: "f", start_date: "2027-01-01", end_date: "2027-01-31", date_status: "TBA", date_precision: "MONTH", state_or_union_territory: "Delhi", city: "New Delhi" }),
  ];

  it("spans one slot per month per directory year, 2027 rows counted", () => {
    const n = insightsNumbers(events);
    expect(n.years).toEqual([2026, 2027]);
    expect(n.monthly).toHaveLength(24);
    expect(n.monthLabels[0]).toBe("Jan 2026");
    expect(n.monthLabels[12]).toBe("Jan 2027");
    expect(n.monthLabels[13]).toBe("Feb 2027");
    expect(n.monthly[0]).toBe(2); // Jan 2026
    expect(n.monthly[12]).toBe(1); // Jan 2027
    expect(n.monthly[13]).toBe(1); // Feb 2027
    expect(n.monthly[14]).toBe(1); // Mar 2027 (nationwide event still counts by month)
    expect(n.monthlyTotal).toBe(5);
    expect(n.noFixedStart).toBe(1);
    expect(n.nationwide).toBe(1);
    expect(n.stateTotal).toBe(5);
    expect(n.heatmapTotal).toBe(4); // the nationwide event has no host state
    expect(n.heatmap.get("Delhi")).toHaveLength(24);
    expect(n.heatmap.get("Delhi")![12]).toBe(1); // Jan 2027 in the heatmap
  });

  it("the 2026-file dataset still reconciles: monthly 471, state 468, heatmap 466 (v4.0.12)", () => {
    // Mapped exactly as the one-time import maps them. (Pre-v1.4.141
    // the raw JSON carried one case-only placeholder the import
    // corrected — v-252's lowercase "exact" precision read as
    // no-fixed-start until the import uppercased it, so raw rows alone
    // summed to 326, not 327. Since v1.4.141 the JSON is canonical, so
    // the raw and mapped sums agree.)
    // v1.4.131: v-323's start is now explicit (6 Jun 2026) and v-324
    // is dated (30 Dec 2026-3 Jan 2027), so both now count: monthly
    // 325 -> 327, no-fixed-start 3 -> 1 (only v-322), heatmap 327 -> 329.
    const log = { defaultedCoordinates: [], defaultedStateCity: [], defaultedDates: [], mappedGender: [], mappedCompleteness: [], unmappedFollowOrParticipate: [] };
    const raw = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../server/data/verified-events-2026.json"), "utf8")) as any[];
    const n = insightsNumbers(raw.map((r) => mapVerifiedEvent(r, log)) as DirectoryEventInput[]);
    expect(n.years).toEqual([2026, 2027]); // v4.0.9: v-205/v-203/v-246 rolled to Sep/Oct 2027
    expect(n.monthly).toHaveLength(24); // v4.0.9
    // v4.0.5: v-315 postponed (no dates/state) and v-298 February
    // 2027 month window leave the fixed-start set.
    expect(n.monthlyTotal).toBe(471);
    expect(n.pre2026Starts).toBe(5);
    expect(n.noFixedStart).toBe(3);
    expect(n.nationwide).toBe(11); // v4.0.12 seed corrections (incl. v-188/v-206/v-224 state null → Multiple)
    expect(n.stateTotal).toBe(468); // v4.0.12: 479 − 11 nationwide
    expect(n.heatmapTotal).toBe(466); // v4.0.12
  });
});

describe("buildStateSummaries() keeps 2026 and 2027 months apart", () => {
  it("monthly spans both years; Jan 2026 and Jan 2027 are different slots", () => {
    const events = [
      ev({ event_id: "a", start_date: "2026-01-10", end_date: "2026-01-10", state_or_union_territory: "Delhi", city: "New Delhi" }),
      ev({ event_id: "b", start_date: "2027-01-17", end_date: "2027-01-17", state_or_union_territory: "Delhi", city: "New Delhi" }),
      ev({ event_id: "c", start_date: "2027-01-17", end_date: "2027-01-17", state_or_union_territory: "Maharashtra", city: "Mumbai" }),
    ];
    const s = buildStateSummaries(events, "2026-11-16");
    const delhi = s.find((x) => x.state === "Delhi")!;
    expect(delhi.monthlyYears).toEqual([2026, 2027]);
    expect(delhi.monthly).toHaveLength(24);
    expect(delhi.monthly[0]).toBe(1); // Jan 2026
    expect(delhi.monthly[12]).toBe(1); // Jan 2027
    expect(s.find((x) => x.state === "Maharashtra")!.monthly[12]).toBe(1);
  });
});

describe("combined 566-event directory reconciles (2026 + landed 2027 rows)", () => {
  it("Insights denominators derive from the mapped data: monthly 552, state 516, heatmap 513 (v4.0.12)", () => {
    const freshLog = () => ({ defaultedCoordinates: [], defaultedStateCity: [], defaultedDates: [], mappedGender: [], mappedCompleteness: [], unmappedFollowOrParticipate: [] });
    const raw26 = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../server/data/verified-events-2026.json"), "utf8")) as any[];
    const raw27 = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../server/data/verified-events-2027.json"), "utf8")) as any[];
    const all = [
      ...raw26.map((r) => mapVerifiedEvent(r, freshLog())),
      ...raw27.map((r) => mapVerifiedEvent2027(r, freshLog())),
    ] as DirectoryEventInput[];
    expect(all).toHaveLength(566);
    // v1.4.141 re-tag (rubric: two independent sources AND an official
    // URL): 163 rows honestly downgraded across both files.
    expect(all.filter((e) => e.verification_status === "CROSS-VERIFIED")).toHaveLength(272); // v4.0.12: 243 (2026 file) + 29 (2027 file)
    expect(all.filter((e) => e.verification_status === "CONFIRMED")).toHaveLength(294); // v4.0.12: 236 + 58
    const n = insightsNumbers(all);
    expect(n.years).toEqual([2026, 2027]);
    expect(n.monthly).toHaveLength(24);
    // 2026 slots grow by 4: four 2027 rows are trials that start in
    // 2026 (AIFF U20/U17 camps, IHAI U20 trials, U19 tri-series).
    // v1.4.131: monthly 371 -> 374 (v-323 Jun + v-324 Dec in 2026;
    // v-338 Jan + v-387 Jul in 2027; v-351 out of Apr 2027),
    // no-fixed-start 13 -> 10, heatmap 342 -> 344 (v-323, v-324).
    // v4.0.5: monthly 551 -> 550 (v-315/v-298 out, v-351 Sep 2027 in;
    // v-339 Dec 2026 start), Jan 2027 18 -> 17.
    expect(n.monthlyTotal).toBe(552); // v4.0.12: 566 − 9 no-fixed-start − 5 pre-2026 starts
    expect(n.monthly.slice(12).reduce((a, b) => a + b, 0)).toBe(87); // v4.0.12 seed corrections roll two more starts into 2027
    expect(n.monthly[12]).toBe(23); // Jan 2027 (v4.0.12)
    expect(n.monthly[22]).toBe(0); // Nov 2027 — no dated event starts that month
    expect(n.pre2026Starts).toBe(5);
    expect(n.noFixedStart).toBe(9); // v4.0.8: v-347 fixed start
    expect(n.nationwide).toBe(50); // v4.0.12: 11 (2026 file) + 39 (2027 file) with no host state
    expect(n.stateTotal).toBe(516); // v4.0.12: 566 − 50 nationwide
    expect(n.heatmapTotal).toBe(513); // v4.0.12: state total − 3 no-fixed-start with a state
  });
});
