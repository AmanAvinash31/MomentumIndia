/**
 * Directory-port tests (v1.3.46). Two parts:
 *  1. Pure view-model tests on the shared helpers (@shared/events-directory).
 *  2. Real-data tests: the shipped 479-event 2026 dataset (v1.4.146
 *     fold), mapped exactly as the one-time import maps it, run through
 *     the going rule and the shared helpers as of 2026-11-09 (the port's
 *     reference date). These pin the numbers the ported page must show:
 *     32 Participate / 447 Follow, 24 Register links among the 32,
 *     the live-status split,
 *     Next 3, On now, the week strip, the KPI and Insights totals, and
 *     the curated Follow / Participate showcase.
 *
 * Part 2 follows the event-counts test's pattern: DATA_DIR points at a
 * fresh temp dir BEFORE any server module is imported, so the work
 * tree's data.db is never touched.
 */
import { describe, it, expect, beforeAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  todayIstIso,
  msUntilNextIstMidnight,
  liveStatus,
  next3Events,
  onNowEvents,
  weekEvents,
  paginate,
  ON_NOW_PAGE_SIZE,
  WEEK_PAGE_SIZE,
  effectiveDeadlineOf,
  daysUntilDeadline,
  closingSoonEntries,
  CLOSING_SOON_WINDOW_DAYS,
  deadlineMonthGrid,
  currentMonthDeadlines,
  sortUpcomingFirst,
  registerUrlFor,
  laneOf,
  kpiNumbers,
  categoryGroups,
  groupOf,
  canonSport,
  POPULAR_CATEGORIES,
  insightsNumbers,
  participateShowcase,
  followShowcase,
  womenEvents,
  resolveEventCoords,
  plottedCount,
  FOLLOW_FEATURED_ID,
  FOLLOW_COMPACT_IDS,
  FOLLOW_ARCHIVE_IDS,
  type DirectoryEvent,
  type DirectoryEventInput,
} from "@shared/events-directory";
import { CITY_COORDINATES } from "@shared/city-coordinates";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "events-directory-port-test-"));
process.env.DATA_DIR = tmpDir;

let mapVerifiedEvent: typeof import("../../scripts/import-verified-events-2026").mapVerifiedEvent;
let isGoingAllowedForEvent: typeof import("../../server/registration-overrides").isGoingAllowedForEvent;
let REGISTRATION_OVERRIDE_SEED: typeof import("../../server/registration-overrides").REGISTRATION_OVERRIDE_SEED;
let eventsStorage: typeof import("../../server/events-storage").eventsStorage;

const TODAY = "2026-11-09";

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
  latitude: 0,
  longitude: 0,
  price_or_registration_fee: null,
  ...over,
});

beforeAll(async () => {
  ({ mapVerifiedEvent } = await import("../../scripts/import-verified-events-2026"));
  ({ isGoingAllowedForEvent, REGISTRATION_OVERRIDE_SEED } = await import("../../server/registration-overrides"));
  ({ eventsStorage } = await import("../../server/events-storage"));
});

// A full DB row for eventsStorage.upsert (every column the INSERT names).
const dbRow = (over: Record<string, unknown> = {}) => ({
  event_id: "v-900",
  event_name: "Test Event 2026",
  official_event_name: "Test Event 2026",
  sport: "Athletics",
  discipline: null,
  sport_category: "Marathon & Endurance",
  event_type: "Marathon",
  competition_level: "National",
  gender_category: "Open",
  age_category: "Open",
  para_sport: 0,
  international_or_domestic: "Domestic",
  start_date: "2026-11-15",
  end_date: "2026-11-15",
  date_precision: "EXACT",
  date_status: "CONFIRMED",
  country: "India",
  state_or_union_territory: "Chandigarh",
  city: "Chandigarh",
  district: null,
  venue: "Chandigarh Club",
  venue_address: null,
  latitude: 30.73,
  longitude: 76.78,
  organizer: "Run & Thrive",
  governing_federation: "Athletics Federation of India",
  event_description: "Test event",
  competition_format: null,
  registration_url: null,
  official_event_url: null,
  source_urls: JSON.stringify([]),
  verification_status: "CROSS-VERIFIED",
  last_verified_at: "2026-11-07T00:00:00.000Z",
  event_status: "UPCOMING",
  price_or_registration_fee: null,
  registration_deadline: null,
  follow_or_participate: "participate",
  recurring_event: 1,
  expected_participants: null,
  national_or_international_significance: null,
  data_completeness: 1.0,
  last_updated_at: "2026-11-07T00:00:00.000Z",
  ...over,
});

describe("liveStatus (live-date rollover)", () => {
  it("upcoming before the start date, ongoing inside the window, completed after the end", () => {
    expect(liveStatus(ev({ start_date: "2026-11-15", end_date: "2026-11-16" }), TODAY)).toBe("upcoming");
    expect(liveStatus(ev({ start_date: "2026-11-09", end_date: "2026-11-14" }), TODAY)).toBe("ongoing");
    expect(liveStatus(ev({ start_date: "2026-11-01", end_date: "2026-11-08" }), TODAY)).toBe("completed");
  });

  it("TBA only for the events with no fixed start date (v-322, v-351)", () => {
    // v-322: published month window, precision TBA.
    expect(
      liveStatus(ev({ event_id: "v-322", start_date: "2026-12-01", end_date: "2027-01-31", date_status: "TBA", date_precision: "TBA" }), TODAY),
    ).toBe("tba");
    // v-351: postponed, dates TBA — the dataset's dateless year
    // window (precision TBA), not a dated upcoming event (v1.4.131).
    expect(
      liveStatus(ev({ event_id: "v-351", start_date: "2027-01-01", end_date: "2027-12-31", date_status: "TBA", date_precision: "TBA" }), TODAY),
    ).toBe("tba");
  });

  it("a TBA event with a real start date is dated, not TBA (v-252, v-298)", () => {
    // v-298: date_status TBA ("start date only") but an EXACT start — upcoming.
    expect(
      liveStatus(ev({ event_id: "v-298", start_date: "2026-12-26", end_date: "2026-12-26", date_status: "TBA", date_precision: "EXACT" }), TODAY),
    ).toBe("upcoming");
    // v-252: date_status TBA, EXACT start 7 Nov, end placeholder = start —
    // the end is in the past, so it reads completed (same as the dashboard).
    expect(
      liveStatus(ev({ event_id: "v-252", start_date: "2026-11-07", end_date: "2026-11-07", date_status: "TBA", date_precision: "EXACT", event_status: "ONGOING" }), TODAY),
    ).toBe("completed");
  });

  it("v-323 (no start, published end 7 Jun) reads completed, not TBA", () => {
    expect(
      liveStatus(ev({ event_id: "v-323", start_date: "2026-06-07", end_date: "2026-06-07", date_status: "TBA", date_precision: "TBA", event_status: "COMPLETED" }), TODAY),
    ).toBe("completed");
  });

  it("stored POSTPONED / CANCELLED is honoured over the dates", () => {
    expect(liveStatus(ev({ event_status: "POSTPONED", start_date: "2026-11-15", end_date: "2026-11-16" }), TODAY)).toBe("postponed");
    expect(liveStatus(ev({ event_status: "CANCELLED", start_date: "2026-11-15", end_date: "2026-11-16" }), TODAY)).toBe("cancelled");
  });
});

describe("msUntilNextIstMidnight (midnight reload)", () => {
  // IST is UTC+5:30, fixed (no DST). Times below are UTC; the IST
  // equivalent is in the comment.
  const at = (utcIso: string) => msUntilNextIstMidnight(Date.parse(utcIso));

  it("is ~13h at 11:00 IST, ~1h at 23:00 IST, 1s at 23:59:59 IST", () => {
    expect(at("2026-11-14T05:30:00.000Z")).toBe(13 * 60 * 60 * 1000); // 11:00 IST
    expect(at("2026-11-14T17:30:00.000Z")).toBe(60 * 60 * 1000); // 23:00 IST
    expect(at("2026-11-14T18:29:59.000Z")).toBe(1000); // 23:59:59 IST
  });

  it("is a full 24h at exactly midnight IST, never zero", () => {
    expect(at("2026-11-13T18:30:00.000Z")).toBe(24 * 60 * 60 * 1000); // 14 Nov 00:00 IST
  });

  it("always lands on 00:00 IST of the next IST day", () => {
    const now = Date.parse("2026-11-14T10:15:30.000Z"); // 15:45:30 IST
    const lands = new Date(now + msUntilNextIstMidnight(now));
    expect(todayIstIso(lands)).toBe("2026-11-15");
    expect(
      new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }).format(lands),
    ).toBe("00:00:00");
  });
});

describe("next3 / on-now / week strip", () => {
  const list = [
    ev({ event_id: "a", event_name: "A", start_date: "2026-10-26", end_date: "2026-11-20" }), // ongoing, started earlier
    ev({ event_id: "b", event_name: "B", start_date: "2026-11-09", end_date: "2026-11-14" }), // starts today
    ev({ event_id: "c", event_name: "C", start_date: "2026-11-11", end_date: "2026-11-18" }),
    ev({ event_id: "d", event_name: "D", start_date: "2026-11-12", end_date: "2026-11-12" }),
    ev({ event_id: "e", event_name: "E", start_date: "2026-11-13", end_date: "2026-11-13" }),
    ev({ event_id: "t", event_name: "T", start_date: "2026-12-01", end_date: "2027-01-31", date_status: "TBA", date_precision: "TBA" }),
  ];
  it("next 3 are the next 3 to begin, including one starting today, excluding one already running", () => {
    expect(next3Events(list, TODAY).map((e) => e.event_id)).toEqual(["b", "c", "d"]);
  });
  it("on now is the events actually running today", () => {
    expect(onNowEvents(list, TODAY).map((e) => e.event_id)).toEqual(["a", "b"]);
  });
  it("the week strip is the 7-day window, today through today+6, TBA excluded", () => {
    // a (running), b, c, d, e all overlap 9–15 Nov; t is TBA.
    expect(weekEvents(list, TODAY).map((e) => e.event_id)).toEqual(["a", "b", "c", "d", "e"]);
    expect(weekEvents(list, "2026-11-16").map((e) => e.event_id)).toEqual(["a", "c"]);
  });
});

describe("directory sort (Upcoming first)", () => {
  it("ongoing, then upcoming by start, then completed, then TBA last", () => {
    const list = [
      ev({ event_id: "tba", event_name: "TBA", start_date: "2026-12-01", end_date: "2026-12-31", date_status: "TBA", date_precision: "MONTH" }),
      ev({ event_id: "done-old", event_name: "Old", start_date: "2025-10-15", end_date: "2026-02-28" }),
      ev({ event_id: "done-new", event_name: "New", start_date: "2026-11-02", end_date: "2026-11-08" }),
      ev({ event_id: "soon", event_name: "Soon", start_date: "2026-11-11", end_date: "2026-11-18" }),
      ev({ event_id: "now", event_name: "Now", start_date: "2026-11-09", end_date: "2026-11-14" }),
      ev({ event_id: "later", event_name: "Later", start_date: "2026-12-20", end_date: "2026-12-20" }),
    ];
    expect(sortUpcomingFirst(list, TODAY).map((e) => e.event_id)).toEqual([
      "now",
      "soon",
      "later",
      "done-old",
      "done-new",
      "tba",
    ]);
  });
});

describe("register links", () => {
  it("registration_url wins, then official_event_url, then the seeded mapping", () => {
    expect(registerUrlFor(ev({ registration_url: "https://reg.example/x", official_event_url: "https://off.example/x" }))).toBe("https://reg.example/x");
    expect(registerUrlFor(ev({ official_event_url: "https://off.example/x" }))).toBe("https://off.example/x");
    expect(registerUrlFor(ev({ event_id: "v-263" }))).toBe("https://sportifiindia.com/events/chm-2026");
    expect(registerUrlFor(ev({ event_id: "v-275" }))).toBe("https://hyrox.co.in/event/hyrox-gujarat/");
  });
  it("no verified URL means no Register button (never a news article or listing)", () => {
    expect(registerUrlFor(ev({ event_id: "v-299" }))).toBeNull();
    expect(registerUrlFor(ev({ event_id: "v-321" }))).toBeNull();
  });
  it("lane is PARTICIPATE only while entries are genuinely open", () => {
    expect(laneOf(true)).toBe("participate");
    expect(laneOf(false)).toBe("follow");
  });
});

describe("category grid (the artifact's 49 display categories)", () => {
  it("groupOf files each sport into its display category (the artifact's rule, verbatim)", () => {
    expect(groupOf(ev({ sport: "Cricket" }))).toBe("Cricket");
    expect(groupOf(ev({ sport: "Badminton" }))).toBe("Racquet & Cue Sports");
    expect(groupOf(ev({ sport: "Tennis" }))).toBe("Racquet & Cue Sports");
    expect(groupOf(ev({ sport: "Boxing" }))).toBe("Combat Sports");
    expect(groupOf(ev({ sport: "Wrestling" }))).toBe("Combat Sports");
    expect(groupOf(ev({ sport: "Chess" }))).toBe("Chess & Mind Sports");
    expect(groupOf(ev({ sport: "Bridge" }))).toBe("Chess & Mind Sports");
    expect(groupOf(ev({ sport: "Kabaddi" }))).toBe("Traditional Indian Sports");
    expect(groupOf(ev({ sport: "Kho Kho" }))).toBe("Traditional Indian Sports");
    expect(groupOf(ev({ sport: "Running" }))).toBe("Marathons & Running");
    expect(groupOf(ev({ sport: "Athletics" }))).toBe("Athletics");
    expect(groupOf(ev({ sport: "Triathlon" }))).toBe("Triathlon & IRONMAN");
    expect(groupOf(ev({ sport: "Functional Fitness" }))).toBe("HYROX & Fitness");
    expect(groupOf(ev({ sport: "Swimming" }))).toBe("Water Sports");
    expect(groupOf(ev({ sport: "Rowing" }))).toBe("Water Sports");
    expect(groupOf(ev({ sport: "Winter sports" }))).toBe("Winter Sports");
    expect(groupOf(ev({ sport: "Motorsports" }))).toBe("Motorsport");
    expect(groupOf(ev({ sport: "Obstacle course racing" }))).toBe("Obstacle Racing");
    expect(groupOf(ev({ sport: "Multi-sport" }))).toBe("Multi-Sport Games");
    expect(groupOf(ev({ sport: "Beach Sports" }))).toBe("Multi-Sport Games");
    // Para events file under Para Sports whatever their sport is.
    expect(groupOf(ev({ sport: "Athletics", para_sport: 1 }))).toBe("Para Sports");
    expect(groupOf(ev({ sport: "Running", para_sport: 1 }))).toBe("Para Sports");
    expect(groupOf(ev({ sport: "Para Swimming" }))).toBe("Para Sports");
    // Anything unlisted keeps its own sport name as its category.
    expect(groupOf(ev({ sport: "Football" }))).toBe("Football");
    expect(groupOf(ev({ sport: "Hockey" }))).toBe("Hockey");
  });

  it("canonSport merges near-duplicate sport names (81 raw -> 78 canonical)", () => {
    expect(canonSport("Multi-sport (school)")).toBe("Multi-Sport");
    expect(canonSport("Multi-sport (para)")).toBe("Multi-Sport");
    expect(canonSport("Functional fitness")).toBe("Functional Fitness");
    expect(canonSport("Canoeing")).toBe("Canoeing & Kayak");
    expect(canonSport("Motorsports")).toBe("Motorsport");
    expect(canonSport("Cricket")).toBe("Cricket");
  });

  it("categoryGroups uses the artifact's Popular order (Cricket first) and A–Z list", () => {
    const list = [
      ev({ event_id: "1", sport: "Chess" }),
      ev({ event_id: "2", sport: "Cricket" }),
      ev({ event_id: "3", sport: "Cricket" }),
      ev({ event_id: "4", sport: "Athletics" }),
      ev({ event_id: "5", sport: "Athletics" }),
      ev({ event_id: "6", sport: "Badminton" }),
    ];
    const g = categoryGroups(list);
    expect(g.top8.map((c) => c.name)).toEqual([
      "Cricket",
      "Racquet & Cue Sports",
      "Chess & Mind Sports",
      "Athletics",
    ]);
    expect(g.top8.find((c) => c.name === "Cricket")!.count).toBe(2);
    expect(g.top8.find((c) => c.name === "Racquet & Cue Sports")!.sports).toEqual(["Badminton"]);
    expect(g.all.map((c) => c.name)).toEqual(["Athletics", "Chess & Mind Sports", "Cricket", "Racquet & Cue Sports"]);
    expect(g.totalCategories).toBe(4);
    expect(g.totalSports).toBe(4);
    expect(g.totalEvents).toBe(6);
    expect(POPULAR_CATEGORIES).toEqual([
      "Cricket",
      "Racquet & Cue Sports",
      "Combat Sports",
      "Chess & Mind Sports",
      "Traditional Indian Sports",
      "Marathons & Running",
      "Athletics",
      "Para Sports",
    ]);
  });
});

describe("map coordinates", () => {
  const table = {
    "Pune||Maharashtra": { lat: 18.52, lng: 73.85 },
    "Visakhapatnam||Andhra Pradesh": { lat: 17.68, lng: 83.21 },
  };
  it("exact lat/lng wins; otherwise the city is looked up, state-qualified first", () => {
    expect(resolveEventCoords(ev({ latitude: 30.73, longitude: 76.78 }), table)).toEqual({ lat: 30.73, lng: 76.78 });
    expect(resolveEventCoords(ev({ city: "Pune", state_or_union_territory: "Maharashtra" }), table)).toEqual({ lat: 18.52, lng: 73.85 });
    // Same city name with a state not in the table: the city still resolves.
    expect(resolveEventCoords(ev({ city: "Visakhapatnam", state_or_union_territory: "Delhi" }), table)).toEqual({ lat: 17.68, lng: 83.21 });
    expect(resolveEventCoords(ev({ city: "Multiple", state_or_union_territory: "Multiple" }), table)).toBeNull();
    expect(resolveEventCoords(ev({ city: "Nowhere", state_or_union_territory: "Nowhere" }), table)).toBeNull();
  });
  it("plottedCount counts only the events with a resolvable pin", () => {
    expect(plottedCount([ev({ city: "Pune", state_or_union_territory: "Maharashtra" }), ev({ city: "Multiple", state_or_union_territory: "Multiple" })], table)).toBe(1);
  });
});

/** The real 333, mapped exactly as the one-time import maps them. `today` defaults to the port's reference date; pass a simulated date to recompute live_status (and the going rule) for that day. */
function buildDirectoryEvents(today: string = TODAY): DirectoryEvent[] {
  const raw = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../server/data/verified-events-2026.json"), "utf8")) as any[];
  const log = { defaultedCoordinates: [], defaultedStateCity: [], defaultedDates: [], mappedGender: [], mappedCompleteness: [], unmappedFollowOrParticipate: [] };
  const overrides = new Map(REGISTRATION_OVERRIDE_SEED.map((o) => [o.event_id, o]));
  return raw.map((r) => {
    const row = mapVerifiedEvent(r, log);
    const elig = isGoingAllowedForEvent(row, overrides.get(row.event_id) ?? null, today);
    return {
      ...row,
      live_status: liveStatus(row, today),
      lane: laneOf(elig.allowed),
      going_allowed: elig.allowed,
      going_reason: elig.reason,
      register_url: registerUrlFor(row),
      effective_registration_deadline: overrides.get(row.event_id)?.deadline ?? row.registration_deadline ?? null,
    };
  });
}

describe("real dataset as of 2026-11-09 (the port's reference date)", () => {
  let events: DirectoryEvent[];
  beforeAll(() => {
    events = buildDirectoryEvents();
  });

  it("is the 479 verified events: 248 CROSS-VERIFIED / 231 CONFIRMED (v1.4.141 re-tag + v1.4.146 fold)", () => {
    expect(events).toHaveLength(479);
    expect(events.filter((e) => e.verification_status === "CROSS-VERIFIED")).toHaveLength(248);
    expect(events.filter((e) => e.verification_status === "CONFIRMED")).toHaveLength(231);
  });

  it("lanes agree with the site: 32 Participate / 447 Follow", () => {
    expect(events.filter((e) => e.lane === "participate")).toHaveLength(32);
    expect(events.filter((e) => e.lane === "follow")).toHaveLength(447);
    expect(events.filter((e) => e.going_allowed)).toHaveLength(32);
  });

  it("24 of the 32 open entries have a verified Register link; the other 8 show no Register button", () => {
    const open = events.filter((e) => e.going_allowed);
    expect(open.filter((e) => e.register_url)).toHaveLength(24);
    expect(open.filter((e) => !e.register_url).map((e) => e.event_id).sort()).toEqual([
      "v-299",
      "v-300",
      "v-305",
      "v-306",
      "v-309",
      "v-310",
      "v-311",
      "v-321",
    ]);
    expect(registerUrlFor(events.find((e) => e.event_id === "v-263")!)).toBe("https://sportifiindia.com/events/chm-2026");
    expect(registerUrlFor(events.find((e) => e.event_id === "v-275")!)).toBe("https://hyrox.co.in/event/hyrox-gujarat/");
  });

  it("live-status split is 384 completed / 92 upcoming / 2 on now / 1 TBA", () => {
    const k = kpiNumbers(events, TODAY);
    expect(k).toMatchObject({ total: 479, completed: 384, upcoming: 92, ongoing: 2, tba: 1, stillToCome: 94, canEnter: 204, nOpen: 32 });
  });

  it("Next 3, On now and the week strip match the dashboard", () => {
    // v-254 (archery) corrected 14 Nov 2026 to 12-17 Nov, tying v-255 (para swimming, 12 Nov) on start date; the name tie-break puts v-255 first.
    // v1.4.146: v-402 (Aerobic Gymnastics Nationals, Jaipur, 12 Nov) joins the 12 Nov group and its name ("All Age Groups…") sorts before
    // v-255 ("Asian…"), so the Next 3 is v-253, v-402, v-255 and v-254 drops to 4th.
    expect(next3Events(events, TODAY).map((e) => e.event_id)).toEqual(["v-253", "v-402", "v-255"]);
    expect(onNowEvents(events, TODAY).map((e) => e.event_id)).toEqual(["v-243", "v-253"]);
    expect(weekEvents(events, TODAY)).toHaveLength(16);
  });

  it("women's lane is 63 events; the category grid is 82 sports across 52 categories, Cricket first at 26", () => {
    expect(womenEvents(events)).toHaveLength(63);
    const g = categoryGroups(events);
    expect(g.totalSports).toBe(82);
    expect(g.totalCategories).toBe(52);
    expect(g.totalEvents).toBe(479);
    expect(g.top8.map((c) => c.name)).toEqual(POPULAR_CATEGORIES);
    expect(g.top8[0]).toEqual({ name: "Cricket", count: 26, sports: ["Cricket"] });
    expect(g.top8.find((c) => c.name === "Racquet & Cue Sports")!.count).toBe(32);
    expect(g.top8.find((c) => c.name === "Combat Sports")!.count).toBe(31);
    expect(g.top8.find((c) => c.name === "Para Sports")!.count).toBe(21);
    expect(g.all.map((c) => c.name)).toEqual([...g.all.map((c) => c.name)].sort((a, b) => a.localeCompare(b)));
    expect(g.all.reduce((s, c) => s + c.count, 0)).toBe(479);
  });

  it("Insights reconciles: monthly 473 (5 pre-2026 + 1 no fixed start), state 475 (4 nationwide), heatmap 474", () => {
    const n = insightsNumbers(events);
    expect(n.monthlyTotal).toBe(473);
    expect(n.pre2026Starts).toBe(5);
    expect(n.noFixedStart).toBe(1);
    expect(n.nationwide).toBe(4);
    expect(n.stateTotal).toBe(475);
    expect(n.heatmapTotal).toBe(474);
  });

  it("the curated Follow list and the Participate showcase resolve to real events", () => {
    const byId = new Map(events.map((e) => [e.event_id, e]));
    expect(byId.has(FOLLOW_FEATURED_ID)).toBe(true);
    expect(FOLLOW_COMPACT_IDS.every((id) => byId.has(id))).toBe(true);
    expect(FOLLOW_ARCHIVE_IDS).toHaveLength(8);
    expect(FOLLOW_ARCHIVE_IDS.every((id) => byId.has(id))).toBe(true);
    const s = participateShowcase(events, TODAY);
    expect(s.open.map((e) => e.event_id)).toEqual(["v-263", "v-264", "v-269", "v-404"]);
    expect(s.closed.map((e) => e.event_id)).toEqual(["v-253", "v-402", "v-259", "v-398"]);
    expect(s.notAnnounced.map((e) => e.event_id)).toEqual(["v-265"]);
    expect(s.openTotal).toBe(32);
    expect(s.closedTotal).toBe(17);
  });

  it("Kaveri is closed and the two chess championships are open to their 22 Nov cutoff", () => {
    const byId = new Map(events.map((e) => [e.event_id, e]));
    expect(byId.get("v-270")!.going_allowed).toBe(false);
    expect(byId.get("v-270")!.going_reason).toBe("override_closed");
    expect(byId.get("v-288")!.going_allowed).toBe(true);
    expect(byId.get("v-289")!.going_allowed).toBe(true);
  });

  it("the map plots 413 of 479 (6 with no city + v-280 in Pimpri Chinchwad, which has no coordinates)", () => {
    expect(plottedCount(events, CITY_COORDINATES)).toBe(413);
    expect(events.filter((e) => !e.city || e.city === "Multiple" || e.city === "TBC")).toHaveLength(6);
    // v-307 (Visakhapatnam, Andhra Pradesh — its state was corrected from Delhi on 9 Nov 2026) resolves to the city pin.
    expect(resolveEventCoords(events.find((e) => e.event_id === "v-307")!, CITY_COORDINATES)).toEqual({
      lat: 17.6935526,
      lng: 83.2921297,
    });
  });
});

describe("follow showcase rolls with the date (the preview's majorsSplit + featuredMajor)", () => {
  const ids = (s: { featured: DirectoryEvent | null; compact: DirectoryEvent[]; archive: DirectoryEvent[] }) => ({
    featured: s.featured?.event_id ?? null,
    compact: s.compact.map((e) => e.event_id),
    archive: s.archive.map((e) => e.event_id),
  });

  it("2026-11-09: Syed Modi featured, Chennai Open already in the archive", () => {
    const s = followShowcase(buildDirectoryEvents("2026-11-09"), "2026-11-09");
    expect(ids(s)).toEqual({
      featured: "v-272",
      compact: ["v-243", "v-254", "v-314"],
      archive: ["v-006", "v-015", "v-020", "v-028", "v-053", "v-057", "v-058", "v-061", "v-251"],
    });
  });

  it("2026-11-15: ongoing majors first, soonest-ending first", () => {
    const s = followShowcase(buildDirectoryEvents("2026-11-15"), "2026-11-15");
    expect(ids(s)).toEqual({
      featured: "v-272",
      compact: ["v-254", "v-243", "v-314"],
      archive: ["v-006", "v-015", "v-020", "v-028", "v-053", "v-057", "v-058", "v-061", "v-251"],
    });
  });

  it("2026-11-30: Syed Modi done, Tata Steel World 25K Kolkata is featured", () => {
    const s = followShowcase(buildDirectoryEvents("2026-11-30"), "2026-11-30");
    expect(ids(s)).toEqual({
      featured: "v-314",
      compact: [],
      archive: ["v-006", "v-015", "v-020", "v-028", "v-053", "v-057", "v-058", "v-061", "v-243", "v-251", "v-254", "v-272"],
    });
  });

  it("2026-12-21: no major live — featured null, all 13 in the archive", () => {
    const s = followShowcase(buildDirectoryEvents("2026-12-21"), "2026-12-21");
    expect(ids(s)).toEqual({
      featured: null,
      compact: [],
      archive: ["v-006", "v-015", "v-020", "v-028", "v-053", "v-057", "v-058", "v-061", "v-243", "v-251", "v-254", "v-272", "v-314"],
    });
  });
});

describe("paginate (On-now hero panel, 4 per page)", () => {
  const items = Array.from({ length: 11 }, (_, i) => `e${i + 1}`);
  it("11 items at 4 per page is 3 pages (4 + 4 + 3), with the right Prev/Next flags", () => {
    const p1 = paginate(items, 1, ON_NOW_PAGE_SIZE);
    expect(p1).toMatchObject({ page: 1, totalPages: 3, total: 11, hasPrev: false, hasNext: true });
    expect(p1.items).toEqual(["e1", "e2", "e3", "e4"]);
    const p2 = paginate(items, 2, ON_NOW_PAGE_SIZE);
    expect(p2).toMatchObject({ page: 2, hasPrev: true, hasNext: true });
    expect(p2.items).toEqual(["e5", "e6", "e7", "e8"]);
    const p3 = paginate(items, 3, ON_NOW_PAGE_SIZE);
    expect(p3).toMatchObject({ page: 3, hasPrev: true, hasNext: false });
    expect(p3.items).toEqual(["e9", "e10", "e11"]);
  });
  it("clamps out-of-range pages and handles an empty list", () => {
    expect(paginate(items, 0, 4).page).toBe(1);
    expect(paginate(items, 99, 4).page).toBe(3);
    expect(paginate(items, 99, 4).items).toEqual(["e9", "e10", "e11"]);
    expect(paginate([], 1, 4)).toMatchObject({ page: 1, totalPages: 1, total: 0, hasPrev: false, hasNext: false });
  });
});

describe("On-now pagination + registration deadlines (2026-11-14)", () => {
  let events: DirectoryEvent[];
  beforeAll(() => {
    events = buildDirectoryEvents("2026-11-14");
  });

  it("On now is 12 events, paginated 4 per page in start-date then name order", () => {
    const onNow = onNowEvents(events, "2026-11-14");
    expect(onNow.map((e) => e.event_id)).toEqual([
      "v-243", "v-253", "v-402", "v-255",
      "v-254", "v-256", "v-257", "v-258",
      "v-261", "v-259", "v-262", "v-260",
    ]);
    expect(paginate(onNow, 1, ON_NOW_PAGE_SIZE).items.map((e) => e.event_id)).toEqual(["v-243", "v-253", "v-402", "v-255"]);
    expect(paginate(onNow, 2, ON_NOW_PAGE_SIZE).items.map((e) => e.event_id)).toEqual(["v-254", "v-256", "v-257", "v-258"]);
    expect(paginate(onNow, 3, ON_NOW_PAGE_SIZE).items.map((e) => e.event_id)).toEqual(["v-261", "v-259", "v-262", "v-260"]);
  });

  it("closing soon is the 4 entries whose effective deadline is in the next 8 days, soonest first", () => {
    const closing = closingSoonEntries(events, "2026-11-14");
    expect(closing.map((e) => e.event_id)).toEqual(["v-304", "v-310", "v-288", "v-289"]);
    expect(CLOSING_SOON_WINDOW_DAYS).toBe(8);
    // The two chess nationals use the override-corrected 22 Nov deadline,
    // not the dataset's null / 15 Nov early-bird date.
    expect(effectiveDeadlineOf(events.find((e) => e.event_id === "v-288")!)).toBe("2026-11-22");
    expect(effectiveDeadlineOf(events.find((e) => e.event_id === "v-289")!)).toBe("2026-11-22");
    expect(effectiveDeadlineOf(events.find((e) => e.event_id === "v-304")!)).toBe("2026-11-21");
    // Tata Steel World 25K (27 Nov) is outside the 8-day window; Kaveri is closed.
    expect(closing.map((e) => e.event_id)).not.toContain("v-314");
    expect(closing.map((e) => e.event_id)).not.toContain("v-270");
    // Days-left: 21 Nov is 7 days out, 22 Nov is 8.
    expect(daysUntilDeadline("2026-11-21", "2026-11-14")).toBe(7);
    expect(daysUntilDeadline("2026-11-22", "2026-11-14")).toBe(8);
    expect(daysUntilDeadline("2026-11-14", "2026-11-14")).toBe(0);
  });

  it("the November 2026 deadline calendar is 21 Nov = 1, 22 Nov = 3, 27 Nov = 1; 21 of the 32 have no deadline", () => {
    const grid = deadlineMonthGrid(events, "2026-11-14");
    expect(grid).toMatchObject({ year: 2026, month: 11, monthName: "November", daysInMonth: 30, firstWeekday: 0 });
    expect(grid.byDay.get(21)!.map((e) => e.event_id)).toEqual(["v-304"]);
    expect(grid.byDay.get(22)!.map((e) => e.event_id).sort()).toEqual(["v-288", "v-289", "v-310"]);
    expect(grid.byDay.get(27)!.map((e) => e.event_id)).toEqual(["v-314"]);
    expect(grid.openTotal).toBe(32);
    expect(grid.noDeadlineCount).toBe(21);
  });

  it("This Week is 20 events on 14 Nov, paginated 4 per page in start-date then name order", () => {
    const weekList = weekEvents(events, "2026-11-14");
    expect(weekList).toHaveLength(20);
    expect(paginate(weekList, 1, WEEK_PAGE_SIZE).items.map((e) => e.event_id)).toEqual(["v-243", "v-253", "v-402", "v-255"]);
    expect(paginate(weekList, 2, WEEK_PAGE_SIZE).items.map((e) => e.event_id)).toEqual(["v-254", "v-256", "v-257", "v-258"]);
    expect(paginate(weekList, 3, WEEK_PAGE_SIZE).items.map((e) => e.event_id)).toEqual(["v-261", "v-259", "v-262", "v-260"]);
    expect(paginate(weekList, 4, WEEK_PAGE_SIZE).items.map((e) => e.event_id)).toEqual(["v-263", "v-264", "v-398", "v-265"]);
    const p5 = paginate(weekList, 5, WEEK_PAGE_SIZE);
    expect(p5).toMatchObject({ page: 5, totalPages: 5, total: 20, hasPrev: true, hasNext: false });
    expect(p5.items.map((e) => e.event_id)).toEqual(["v-266", "v-403", "v-267", "v-332"]);
  });

  it("current-month deadlines are the 5 November rows, deadline then name; 21 of the 32 have no deadline", () => {
    const d = currentMonthDeadlines(events, "2026-11-14");
    expect(d).toMatchObject({ year: 2026, month: 11, monthName: "November", openTotal: 32, noDeadlineCount: 21 });
    expect(d.rows.map((r) => [r.day, r.event.event_id])).toEqual([
      [21, "v-304"],
      [22, "v-310"],
      [22, "v-288"],
      [22, "v-289"],
      [27, "v-314"],
    ]);
    // 22 Nov sorts by name: "4th Mr Tripura…" before the two National Chess championships.
    expect(d.rows.map((r) => r.date)).toEqual([
      "2026-11-21",
      "2026-11-22",
      "2026-11-22",
      "2026-11-22",
      "2026-11-27",
    ]);
    // Mr Tripura has no Register link; the chess nationals and Tata Steel do.
    expect(registerUrlFor(d.rows[1].event)).toBeNull();
    expect(registerUrlFor(d.rows[2].event)).toBe("https://prs.aicf.in/entry");
    expect(registerUrlFor(d.rows[4].event)).toBe("https://tatasteelworld25k.procam.in/");
  });
});

describe("listVerified (the directory's DB source)", () => {
  it("returns only the v-* verified set — the 68 older slug-ID seed rows are also CONFIRMED and must not leak in", () => {
    // A verified directory record (the one-time import's ID scheme).
    eventsStorage.upsert(dbRow() as any);
    // An older seed row, exactly like the 68 slug-ID rows in production
    // (e.g. tata-mumbai-marathon-2026): CONFIRMED, but NOT part of the
    // 479-event verified 2026 directory. Filtering on verification_status
    // alone would return it — that was the bug (401 rows, not 333).
    eventsStorage.upsert(
      dbRow({
        event_id: "tata-mumbai-marathon-2026",
        event_name: "Tata Mumbai Marathon 2026",
        verification_status: "CONFIRMED",
      }) as any,
    );
    const rows = eventsStorage.listVerified();
    expect(rows.map((r) => r.event_id)).toEqual(["v-900"]);
  });
});
