/**
 * v1.4.21 tests — the three presentation fixes.
 *
 * 1. Homepage SEO shell counts the verified directory only
 *    (listVerified(), 566 rows), not the whole table (634 with the 68
 *    seed rows): the shell sentence must say 566 verified / 10 under
 *    way, matching the rendered pages.
 * 2. The "states & UTs" headline counts Indian states & UTs only
 *    (36): Chungcheong, South Korea (v-366) stays in the explorer as a
 *    host region but does not count as a state/UT.
 * 3. TBA events get a "Dates TBA" marker wherever their dates render:
 *    a genuine proposed window (v-347: 10–30 Mar 2027) is shown
 *    labelled "Proposed …"; placeholder windows and dateless TBA
 *    events show "Dates TBA", never a bare range and never a countdown.
 *
 * Storage / shell tests run against a throwaway database: DATA_DIR is
 * pointed at a fresh temp dir BEFORE any server module is imported
 * (dynamic imports), so the work tree's data.db is never touched. The
 * shared-function tests need no DB at all. The real-data pins map the
 * shipped verified JSONs through the one-time import mappers, exactly
 * as the counts cross-checks did.
 */
import { describe, it, expect, beforeAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "v1-4-21-test-"));
process.env.DATA_DIR = tmpDir;

import {
  buildStateSummaries,
  countIndianStates,
  liveStatus,
  hasProposedWindow,
  type DirectoryEventInput,
} from "../../shared/events-directory";
import { eventDateLine } from "../../client/src/components/events/events-directory";

let storage: typeof import("../../server/events-storage");
let seo: typeof import("../../server/seo");
let mapVerifiedEvent2026: typeof import("../../scripts/import-verified-events-2026").mapVerifiedEvent;
let mapVerifiedEvent2027: typeof import("../../scripts/import-verified-events-2027").mapVerifiedEvent;

/** Minimal directory-shaped event for the pure shared/client tests. */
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
  follow_or_participate: "follow",
  verification_status: "CROSS-VERIFIED",
  competition_level: "National",
  latitude: 0,
  longitude: 0,
  price_or_registration_fee: null,
  country: "India",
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

const TEMPLATE =
  "<html><head><title>Old</title></head><body><div id=\"root\"></div></body></html>";
const fakeReq = { get: () => "localhost:5000", protocol: "http" } as any;

beforeAll(async () => {
  storage = await import("../../server/events-storage");
  seo = await import("../../server/seo");
  ({ mapVerifiedEvent: mapVerifiedEvent2026 } = await import("../../scripts/import-verified-events-2026"));
  ({ mapVerifiedEvent: mapVerifiedEvent2027 } = await import("../../scripts/import-verified-events-2027"));
  // Two verified rows + one seed row, all "under way" on any date in
  // 2026–27 except v-2 (finished Jan 2026). If the shell counted the
  // whole table it would say 3 verified / 2 under way; the directory
  // count is 2 verified / 1 under way.
  storage.eventsStorage.upsert(row({ event_id: "v-901", start_date: "2026-01-01", end_date: "2027-12-31" }) as any);
  storage.eventsStorage.upsert(row({ event_id: "v-902", start_date: "2026-01-01", end_date: "2026-01-02", state_or_union_territory: "Maharashtra", city: "Pune" }) as any);
  storage.eventsStorage.upsert(row({ event_id: "tata-mumbai-marathon-2026", event_name: "Tata Mumbai Marathon 2026", start_date: "2026-01-01", end_date: "2027-12-31", state_or_union_territory: "Maharashtra", city: "Mumbai" }) as any);
});

describe("FIX 1 — homepage SEO shell counts the verified directory only", () => {
  it("listVerified() excludes the seed rows that list() returns", () => {
    expect(storage.eventsStorage.list({ limit: 1000 }).total).toBe(3);
    expect(storage.eventsStorage.listVerified()).toHaveLength(2);
    expect(storage.eventsStorage.listVerified().map((e) => e.event_id).sort()).toEqual(["v-901", "v-902"]);
  });

  it("the shell sentence says the directory count, not the table count", () => {
    const { html } = seo.renderPage(TEMPLATE, "/", fakeReq);
    expect(html).toContain("The 2026–27 directory lists 2 verified Indian sporting events, 1 of them under way today.");
    expect(html).not.toContain("lists 3 verified");
  });
});

const INDIAN_STATES_AND_UTS = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa",
  "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala",
  "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland",
  "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal",
  "Andaman and Nicobar Islands", "Chandigarh", "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi", "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry",
];

describe("FIX 2 — states & UTs headline counts Indian states & UTs only", () => {
  it("36 Indian regions + Chungcheong (South Korea) = 37 summaries, 36 Indian", () => {
    const events = [
      ...INDIAN_STATES_AND_UTS.map((s, i) =>
        ev({ event_id: `v-ind-${i}`, state_or_union_territory: s, city: "Somewhere", country: "India" }),
      ),
      ev({ event_id: "v-366", event_name: "FISU Summer World University Games 2027", state_or_union_territory: "Chungcheong", city: "Chungcheong", country: "South Korea" }),
    ];
    const summaries = buildStateSummaries(events, "2026-11-16");
    expect(INDIAN_STATES_AND_UTS).toHaveLength(36);
    expect(summaries).toHaveLength(37);
    const chungcheong = summaries.find((s) => s.state === "Chungcheong")!;
    expect(chungcheong.country).toBe("South Korea");
    expect(summaries.filter((s) => s.country === "India")).toHaveLength(36);
    expect(countIndianStates(summaries)).toBe(36);
  });

  it("a region with no country recorded still counts (old fixtures unchanged)", () => {
    const summaries = buildStateSummaries(
      [ev({ state_or_union_territory: "Maharashtra" }), ev({ event_id: "v-901", state_or_union_territory: "Delhi", city: "New Delhi" })].map((e) => {
        const { country, ...rest } = e as any;
        return rest as DirectoryEventInput;
      }),
      "2026-11-16",
    );
    expect(summaries).toHaveLength(2);
    expect(countIndianStates(summaries)).toBe(2);
  });

  it("real directory: 37 regions, 36 Indian, Chungcheong is South Korea", () => {
    const log = { defaultedCoordinates: [], defaultedStateCity: [], defaultedDates: [], mappedGender: [], mappedCompleteness: [], unmappedFollowOrParticipate: [] };
    const raw2026 = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../server/data/verified-events-2026.json"), "utf8")) as any[];
    const raw2027 = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../server/data/verified-events-2027.json"), "utf8")) as any[];
    const all = [
      ...raw2026.map((r) => mapVerifiedEvent2026(r, log)),
      ...raw2027.map((r) => mapVerifiedEvent2027(r, log)),
    ] as DirectoryEventInput[];
    expect(all).toHaveLength(566);
    const summaries = buildStateSummaries(all, "2026-11-16");
    // v4.0.12: v-188/v-206/v-224 state null -> mapped "Multiple" (skipped
    // by buildStateSummaries); re-measured 37 regions, 36 Indian.
    expect(summaries).toHaveLength(37);
    expect(countIndianStates(summaries)).toBe(36);
    expect(summaries.find((s) => s.state === "Chungcheong")?.country).toBe("South Korea");
  });
});

describe("FIX 3 — TBA marker on date lines", () => {
  const TODAY = "2026-11-16";

  it("v-347 (39th National Games): proposed window, labelled", () => {
    const nat = ev({
      event_id: "v-347",
      event_name: "39th National Games 2027",
      start_date: "2027-03-10",
      end_date: "2027-03-30",
      date_status: "TBA",
      date_precision: "TBA",
      state_or_union_territory: "Meghalaya",
      city: "TBC",
    });
    expect(liveStatus(nat, TODAY)).toBe("tba");
    expect(hasProposedWindow(nat)).toBe(true);
    expect(eventDateLine(nat as any, TODAY)).toBe("Proposed 10 – 30 Mar 2027");
  });

  it("TBA events with placeholder windows show 'Dates TBA', never a bare range", () => {
    // v-322: Dec 2026–Jan 2027 month-window placeholder (precision TBA).
    expect(
      eventDateLine(ev({ event_id: "v-322", start_date: "2026-12-01", end_date: "2027-01-31", date_status: "TBA", date_precision: "TBA" }) as any, TODAY),
    ).toBe("Dates TBA");
    // v-338: January 2027 month window (precision MONTH).
    expect(
      eventDateLine(ev({ event_id: "v-338", start_date: "2027-01-01", end_date: "2027-01-31", date_status: "TBA", date_precision: "MONTH" }) as any, TODAY),
    ).toBe("Dates TBA");
    // v-384: whole-year 2027 placeholder window (precision TBA).
    expect(
      eventDateLine(ev({ event_id: "v-384", start_date: "2027-01-01", end_date: "2027-12-31", date_status: "TBA", date_precision: "TBA" }) as any, TODAY),
    ).toBe("Dates TBA");
    // v-324: no dates at all.
    expect(
      eventDateLine(ev({ event_id: "v-324", start_date: null as any, end_date: null as any, date_status: "TBA", date_precision: "MONTH" }) as any, TODAY),
    ).toBe("Dates TBA");
  });

  it("a non-TBA event renders its bare range exactly as before", () => {
    expect(eventDateLine(ev({ start_date: "2026-11-15", end_date: "2026-11-17" }) as any, TODAY)).toBe("15 – 17 Nov 2026");
    expect(eventDateLine(ev({ start_date: "2026-11-15", end_date: "2026-11-15" }) as any, TODAY)).toBe("15 Nov 2026");
  });

  it("real directory: exactly 8 TBA events, and the proposed-window rule splits them 1 / 7 (v4.0.8: v-347 dated)", () => {
    const log = { defaultedCoordinates: [], defaultedStateCity: [], defaultedDates: [], mappedGender: [], mappedCompleteness: [], unmappedFollowOrParticipate: [] };
    const raw2026 = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../server/data/verified-events-2026.json"), "utf8")) as any[];
    const raw2027 = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../server/data/verified-events-2027.json"), "utf8")) as any[];
    const all = [
      ...raw2026.map((r) => mapVerifiedEvent2026(r, log)),
      ...raw2027.map((r) => mapVerifiedEvent2027(r, log)),
    ] as DirectoryEventInput[];
    const tba = all.filter((e) => liveStatus(e, TODAY) === "tba");
    // v4.0.5: v-298 (Feb 2027 month window) in, v-351 (confirmed
    // Sep 2027) out — exactly 10; v4.0.7: v-368 dated Aug 2027 — 9.
    expect(tba.map((e) => e.event_id).sort()).toEqual([
      "v-298", "v-322", "v-365", // v4.0.8: v-347 MONTH dated
      "v-384", "v-385", "v-386", "v-388", "v-389",
    ]);
    const proposed = tba.filter((e) => hasProposedWindow(e));
    expect(proposed.map((e) => e.event_id).sort()).toEqual(["v-365"]); // v4.0.8: v-347 dated
    for (const e of proposed) {
      expect(eventDateLine(e as any, TODAY)).toMatch(/^Proposed /);
    }
    for (const e of tba.filter((e) => !hasProposedWindow(e))) {
      expect(eventDateLine(e as any, TODAY)).toBe("Dates TBA");
    }
    // A TBA record whose end has passed is completed, not TBA (v-252).
    const v252 = all.find((e) => e.event_id === "v-252")!;
    expect(liveStatus(v252, TODAY)).toBe("completed");
  });
});
