/**
 * v1.4.60 tests — city hubs for the major IT cities + shelve the
 * other hubs (Aman's call 20 Nov 2026: focus on popular sports,
 * major IT cities and the next 6 months; shelve the rest for now).
 *
 * 1. City URL scheme: /events/city/:city and the sport–city,
 *    city–month and sport–city–month combinations — round-trip
 *    parse <-> build; state and city never combine.
 * 2. City resolution is exact on the stored city string: "New Delhi"
 *    (19 events) and "Delhi" (1 event) are different hubs.
 * 3. Focus allowlist: the published set is the 10 top sports, the 6
 *    IT cities with real depth, Dec 2026–May 2027, and their pairwise
 *    combinations — 88 hubs on the real directory. Everything else
 *    (state hubs, triples, out-of-focus months/sports/cities) is
 *    shelved: out of the sitemap and never linked.
 * 4. Sitemap arithmetic: 2,235 (v1.4.54) − 1,526 shelved hubs + 88
 *    focused hubs + 9 Desk articles added since (v1.4.57 × 6, v1.4.59
 *    × 3) = 806 URLs (verified live in smoke against a DB with the
 *    real 389 events imported).
 *
 * Storage tests run against a throwaway database: DATA_DIR is pointed
 * at a fresh temp dir BEFORE any server module is imported (dynamic
 * imports), so the work tree's data.db is never touched.
 */
import { describe, it, expect, beforeAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import express from "express";
import request from "supertest";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "v1-4-60-test-"));
process.env.DATA_DIR = tmpDir;

import {
  hubKind,
  hubPath,
  focusedHubPath,
  isFocusedHub,
  parseHubPath,
  resolveHubSlugs,
  filterHubEvents,
  hubTitle,
  hubDescription,
  hubCrumbs,
  enumerateHubs,
  enumerateFocusedHubs,
  FOCUSED_SPORTS,
  FOCUSED_CITIES,
  FOCUSED_MONTHS,
  type HubParams,
} from "../../shared/events-hubs";
import { type DirectoryEventInput } from "../../shared/events-directory";

let storage: typeof import("../../server/events-storage");
let seo: typeof import("../../server/seo");
let mapVerifiedEvent2026: typeof import("../../scripts/import-verified-events-2026").mapVerifiedEvent;
let mapVerifiedEvent2027: typeof import("../../scripts/import-verified-events-2027").mapVerifiedEvent;

/** Minimal directory-shaped event for the pure shared tests. */
const ev = (over: Partial<DirectoryEventInput> = {}): DirectoryEventInput => ({
  event_id: "v-900",
  event_name: "Test Event",
  sport: "Cricket",
  sport_category: "Cricket",
  para_sport: 0,
  gender_category: "Open",
  start_date: "2026-12-05",
  end_date: "2026-12-07",
  date_status: "CONFIRMED",
  date_precision: "EXACT",
  event_status: "UPCOMING",
  city: "Bengaluru",
  state_or_union_territory: "Karnataka",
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
  sport: "Cricket",
  discipline: null,
  sport_category: "Cricket",
  event_type: null,
  competition_level: "National",
  gender_category: "Open",
  age_category: "Senior",
  para_sport: 0,
  international_or_domestic: "Domestic",
  start_date: "2026-12-05",
  end_date: "2026-12-07",
  date_precision: "EXACT",
  date_status: "CONFIRMED",
  country: "India",
  state_or_union_territory: "Karnataka",
  city: "Bengaluru",
  district: null,
  venue: null,
  venue_address: null,
  latitude: 12.9,
  longitude: 77.6,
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
  // Three verified rows: cricket in Bengaluru (Dec), athletics in
  // New Delhi (Dec), chess in Gurugram (Dec, thin city — shelved).
  storage.eventsStorage.upsert(row({ event_id: "v-901", event_name: "Bengaluru Cricket Cup", sport: "Cricket", state_or_union_territory: "Karnataka", city: "Bengaluru", start_date: "2026-12-05", end_date: "2026-12-07" }) as any);
  storage.eventsStorage.upsert(row({ event_id: "v-902", event_name: "Delhi Athletics Meet", sport: "Athletics", state_or_union_territory: "Delhi", city: "New Delhi", start_date: "2026-12-10", end_date: "2026-12-12" }) as any);
  storage.eventsStorage.upsert(row({ event_id: "v-903", event_name: "Gurugram Chess Open", sport: "Chess", state_or_union_territory: "Haryana", city: "Gurugram", start_date: "2026-12-15", end_date: "2026-12-16" }) as any);
});

describe("city URL scheme — four new shapes, round-trip parse <-> build", () => {
  it("builds every city shape from the same sport/city/month order", () => {
    expect(hubPath({ city: "Bengaluru" })).toBe("/events/city/bengaluru");
    expect(hubPath({ city: "New Delhi" })).toBe("/events/city/new-delhi");
    expect(hubPath({ sport: "Cricket", city: "Bengaluru" })).toBe("/events/sport/cricket/city/bengaluru");
    expect(hubPath({ city: "Bengaluru", month: "2026-12" })).toBe("/events/city/bengaluru/month/2026-12");
    expect(hubPath({ sport: "Cricket", city: "Bengaluru", month: "2026-12" })).toBe("/events/sport/cricket/city/bengaluru/month/2026-12");
    expect(hubPath({ sport: "Cricket", city: "Bengaluru", state: "Karnataka" })).toBeNull();
    expect(hubKind({ city: "Bengaluru" })).toBe("city");
    expect(hubKind({ sport: "Cricket", city: "Bengaluru" })).toBe("sport-city");
    expect(hubKind({ city: "Bengaluru", month: "2026-12" })).toBe("city-month");
    expect(hubKind({ sport: "Cricket", city: "Bengaluru", month: "2026-12" })).toBe("sport-city-month");
  });

  it("parses every city shape back, and rejects state+city mixes", () => {
    expect(parseHubPath("/events/city/bengaluru")).toEqual({ city: "bengaluru" });
    expect(parseHubPath("/events/city/new-delhi")).toEqual({ city: "new-delhi" });
    expect(parseHubPath("/events/sport/cricket/city/bengaluru")).toEqual({ sport: "cricket", city: "bengaluru" });
    expect(parseHubPath("/events/city/bengaluru/month/2026-12")).toEqual({ city: "bengaluru", month: "2026-12" });
    expect(parseHubPath("/events/sport/cricket/city/bengaluru/month/2026-12")).toEqual({ sport: "cricket", city: "bengaluru", month: "2026-12" });
    expect(parseHubPath("/events/sport/cricket/state/karnataka/city/bengaluru")).toBeNull();
    expect(parseHubPath("/events/city/bengaluru/month/2026-13")).toBeNull();
    expect(parseHubPath("/events/city")).toBeNull();
  });

  it("resolves city slugs against the stored city string, exactly", () => {
    const list = [
      ev({ event_id: "v-1", city: "New Delhi" }),
      ev({ event_id: "v-2", city: "Delhi" }),
      ev({ event_id: "v-3", city: "Bengaluru" }),
    ];
    // "New Delhi" and "Delhi" are different stored values — different hubs.
    expect(resolveHubSlugs({ city: "new-delhi" }, list)).toEqual({ city: "New Delhi" });
    expect(resolveHubSlugs({ city: "delhi" }, list)).toEqual({ city: "Delhi" });
    expect(resolveHubSlugs({ sport: "cricket", city: "bengaluru" }, list)).toEqual({ sport: "Cricket", city: "Bengaluru" });
    expect(resolveHubSlugs({ city: "no-such-city" }, list)).toBeNull();
    expect(filterHubEvents(list, { city: "New Delhi" }).map((e) => e.event_id)).toEqual(["v-1"]);
    expect(filterHubEvents(list, { city: "Delhi" }).map((e) => e.event_id)).toEqual(["v-2"]);
    expect(filterHubEvents(list, { sport: "Cricket", city: "Bengaluru" }).map((e) => e.event_id)).toEqual(["v-3"]);
  });

  it("titles, descriptions and crumbs read like the other hub shapes", () => {
    expect(hubTitle({ city: "Bengaluru" })).toBe("Bengaluru sports events 2026–27");
    expect(hubTitle({ sport: "Cricket", city: "Bengaluru" })).toBe("Cricket events in Bengaluru 2026–27");
    expect(hubTitle({ city: "Bengaluru", month: "2026-12" })).toBe("Bengaluru sports events in December 2026");
    expect(hubTitle({ sport: "Cricket", city: "Bengaluru", month: "2026-12" })).toBe("Cricket events in Bengaluru in December 2026");
    expect(hubDescription({ city: "Bengaluru" }, 23)).toContain("23 verified sports events in Bengaluru");
    expect(hubDescription({ sport: "Cricket", city: "Bengaluru" }, 4)).toContain("4 verified Cricket events in Bengaluru");
    expect(hubCrumbs({ sport: "Cricket", city: "Bengaluru" })).toEqual([["Events", "/events"], ["Cricket", "/events/sport/cricket"]]);
    expect(hubCrumbs({ city: "Bengaluru", month: "2026-12" })).toEqual([["Events", "/events"], ["Bengaluru", "/events/city/bengaluru"]]);
    expect(hubCrumbs({ sport: "Cricket", city: "Bengaluru", month: "2026-12" })).toEqual([
      ["Events", "/events"],
      ["Cricket", "/events/sport/cricket"],
      ["Bengaluru", "/events/sport/cricket/city/bengaluru"],
    ]);
  });
});

describe("focus allowlist — only the focused set is published", () => {
  it("pins the three focus lists", () => {
    expect(FOCUSED_SPORTS).toEqual(["Cricket", "Athletics", "Chess", "Football", "Running", "Hockey", "Badminton", "Tennis", "Wrestling", "Boxing"]);
    expect(FOCUSED_CITIES).toEqual(["Bengaluru", "New Delhi", "Chennai", "Pune", "Mumbai", "Hyderabad"]);
    expect(FOCUSED_MONTHS).toEqual(["2026-12", "2027-01", "2027-02", "2027-03", "2027-04", "2027-05"]);
  });

  it("accepts focused singles and pairwise combinations, rejects everything else", () => {
    const yes: HubParams[] = [
      { sport: "Cricket" },
      { city: "Bengaluru" },
      { month: "2026-12" },
      { sport: "Cricket", city: "Bengaluru" },
      { sport: "Cricket", month: "2027-01" },
      { city: "Pune", month: "2026-12" },
    ];
    for (const p of yes) expect(isFocusedHub(p)).toBe(true);
    const no: HubParams[] = [
      { sport: "Shooting" }, // outside the top 10
      { sport: "Kabaddi" },
      { city: "Gurugram" }, // IT hub, but only 4 events — too thin
      { city: "Noida" }, // 1 event
      { city: "Delhi" }, // 1 event, and not the New Delhi hub
      { city: "Kolkata" }, // 8 events — below the 9-event bar
      { month: "2026-11" }, // before the focus window
      { month: "2027-06" }, // after the focus window
      { state: "Karnataka" }, // state hubs are shelved
      { sport: "Cricket", state: "Karnataka" }, // sport–state shelved
      { state: "Karnataka", month: "2026-12" }, // state–month shelved
      { sport: "Cricket", state: "Karnataka", month: "2026-12" }, // triple shelved
      { sport: "Cricket", city: "Bengaluru", month: "2026-12" }, // sport–city–month triple shelved
      { sport: "Cricket", city: "Gurugram" }, // focused sport, shelved city
      { sport: "Shooting", city: "Bengaluru" }, // shelved sport, focused city
      { city: "Bengaluru", month: "2026-11" }, // focused city, shelved month
    ];
    for (const p of no) expect(isFocusedHub(p)).toBe(false);
    // focusedHubPath is the link gate: a path only for focused hubs.
    expect(focusedHubPath({ city: "Bengaluru" })).toBe("/events/city/bengaluru");
    expect(focusedHubPath({ sport: "Cricket", city: "Bengaluru" })).toBe("/events/sport/cricket/city/bengaluru");
    expect(focusedHubPath({ state: "Karnataka" })).toBeNull();
    expect(focusedHubPath({ city: "Gurugram" })).toBeNull();
    expect(focusedHubPath({ month: "2026-11" })).toBeNull();
  });
});

describe("focused set on the real directory — 102 hubs (v4.0.12)", () => {
  it("pins the focused total, the breakdown, the city counts and the thin-2027 months", () => {
    const log = { defaultedCoordinates: [], defaultedStateCity: [], defaultedDates: [], mappedGender: [], mappedCompleteness: [], unmappedFollowOrParticipate: [] };
    const raw2026 = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../server/data/verified-events-2026.json"), "utf8")) as any[];
    const raw2027 = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../server/data/verified-events-2027.json"), "utf8")) as any[];
    const all = [
      ...raw2026.map((r) => mapVerifiedEvent2026(r, log)),
      ...raw2027.map((r) => mapVerifiedEvent2027(r, log)),
    ] as DirectoryEventInput[];
    expect(all).toHaveLength(566);
    // The generator still enumerates everything (3,575 with city
    // shapes since the v4.0.5 directory corrections; was 3,595).
    const hubs = enumerateHubs(all);
    expect(hubs).toHaveLength(3658); // v4.0.12 sets 4-6 corrections // v4.0.11: v-165 Jeonju/South Korea/Jul 2027 hubs // v4.0.10 roll-forward + corrections // v4.0.9 seed corrections
    const focused = enumerateFocusedHubs(all);
    const byKind = new Map<string, number>();
    for (const h of focused) byKind.set(h.kind, (byKind.get(h.kind) ?? 0) + 1);
    // v1.4.161: v-322 went dateless, so the New Delhi / Jan 2027
    // city-month hub (its only event) is gone from the focused set.
    expect(focused).toHaveLength(102); // v4.0.12: sport-city -1, city-month +1 // v4.0.11 // v4.0.10 roll-forward // v4.0.9: Bengaluru 37 drops a focused hub
    expect(byKind.get("sport")).toBe(10);
    expect(byKind.get("city")).toBe(6);
    expect(byKind.get("month")).toBe(6);
    expect(byKind.get("sport-city")).toBe(29); // v4.0.12 // v4.0.9 Bengaluru drop
    expect(byKind.get("sport-month")).toBe(32); // v4.0.10 roll-forward
    // v1.4.161: 20 → 19 — the New Delhi / Jan 2027 city-month hub
    // (v-322's only event) left the focused set with its dates.
    expect(byKind.get("city-month")).toBe(19); // v4.0.12: v-234 New Delhi Jan 2027 // v4.0.11
    expect(focused.every((h) => h.count >= 1)).toBe(true);
    // The six city hubs, with their verified counts.
    expect(focused.find((h) => h.path === "/events/city/bengaluru")?.count).toBe(35); // v4.0.12: v-197 Gudibande, v-256 Coimbatore // v4.0.9: v-203 host TBA
    expect(focused.find((h) => h.path === "/events/city/new-delhi")?.count).toBe(27);
    expect(focused.find((h) => h.path === "/events/city/chennai")?.count).toBe(30);
    expect(focused.find((h) => h.path === "/events/city/pune")?.count).toBe(18); // v4.0.7: v-291 Pune & Mumbai
    expect(focused.find((h) => h.path === "/events/city/mumbai")?.count).toBe(19);
    expect(focused.find((h) => h.path === "/events/city/hyderabad")?.count).toBe(12);
    // Thin IT cities exist as hubs but are NOT focused.
    expect(hubs.find((h) => h.path === "/events/city/gurugram")?.count).toBe(4);
    expect(hubs.find((h) => h.path === "/events/city/noida")?.count).toBe(2);
    expect(hubs.find((h) => h.path === "/events/city/delhi")?.count).toBe(1);
    expect(focused.find((h) => h.path === "/events/city/gurugram")).toBeUndefined();
    expect(focused.find((h) => h.path === "/events/city/noida")).toBeUndefined();
    expect(focused.find((h) => h.path === "/events/city/delhi")).toBeUndefined();
    // The focus months, by the hub overlap rule (TBA events carry
    // placeholder windows, so these are larger than the per-month
    // starting counts — December 2026 counts 56, not 44; v-322 went
    // dateless in v1.4.161, so both months drop by one from 57/30).
    // v4.0.5: v-315 dateless (Dec 56 -> 55) and the v-351 placeholder
    // year gone (Jan 29 -> 28, Mar 13 -> 12, Apr/May 11 -> 10; Feb
    // holds at 24, v-298 in and v-351 out).
    expect(focused.find((h) => h.path === "/events/month/2026-12")?.count).toBe(56); // v4.0.12 // v4.0.11
    expect(focused.find((h) => h.path === "/events/month/2027-01")?.count).toBe(35); // v4.0.12 roll-forward // v4.0.10 roll-forward // v4.0.8: v-358 window
    expect(focused.find((h) => h.path === "/events/month/2027-02")?.count).toBe(29); // v4.0.12 // v4.0.10 roll-forward // v4.0.8: v-358 window
    expect(focused.find((h) => h.path === "/events/month/2027-03")?.count).toBe(13); // v4.0.8: v-358 window
    // v1.4.161: v-322 was the second event in the New Delhi /
    // December 2026 city-month hub and the only event in the
    // January 2027 one — the first drops 2 → 1, the second is gone.
    // v4.0.12: v-234 School Games Delhi window extends to 3 Feb 2027,
    // so both hubs gain it back (Dec 1 -> 2, Jan 2027 returns at 1).
    expect(focused.find((h) => h.path === "/events/city/new-delhi/month/2026-12")?.count).toBe(2); // v4.0.12: v-234
    expect(focused.find((h) => h.path === "/events/city/new-delhi/month/2027-01")?.count).toBe(1); // v4.0.12: v-234
    expect(focused.find((h) => h.path === "/events/month/2027-04")?.count).toBe(11); // v4.0.8: v-358 window
    expect(focused.find((h) => h.path === "/events/month/2027-05")?.count).toBe(10); // v4.0.8: v-358 window // v4.0.7: v-368 May -> Aug // v4.0.5
    expect(focused.find((h) => h.path === "/events/month/2026-11")).toBeUndefined();
    // Spot pins for the pairs.
    expect(focused.find((h) => h.path === "/events/sport/cricket/city/bengaluru")?.count).toBe(4);
    expect(focused.find((h) => h.path === "/events/sport/tennis/city/new-delhi")?.count).toBe(1);
    expect(focused.find((h) => h.path === "/events/city/pune/month/2026-12")?.count).toBe(3); // v4.0.7: v-291 Pune & Mumbai
    expect(focused.find((h) => h.path === "/events/sport/cricket/month/2026-12")?.count).toBe(6);
    // No state hub and no triple is focused.
    expect(focused.some((h) => h.kind === "state" || h.kind === "sport-state" || h.kind === "state-month" || h.kind === "sport-state-month" || h.kind === "sport-city-month")).toBe(false);
    // Enumeration counts agree with the filter for every focused hub.
    for (const h of focused) expect(filterHubEvents(all, h.params)).toHaveLength(h.count);
  });
});

describe("server shell + sitemap — city hubs render, shelved hubs stay out of the sitemap", () => {
  it("a city hub gets a counted title; the sitemap lists only focused hubs", async () => {
    const app = express();
    seo.registerSeoRoutes(app);
    // City hub: counted title + ItemList (Bengaluru has 1 synthetic event).
    const page = seo.renderPage(TEMPLATE, "/events/city/bengaluru", fakeReq);
    expect(page.status).toBe(200);
    expect(page.html).toContain("Bengaluru sports events 2026–27");
    expect(page.html).toContain("1 verified sports event in Bengaluru");
    const pair = seo.renderPage(TEMPLATE, "/events/sport/cricket/city/bengaluru", fakeReq);
    expect(pair.status).toBe(200);
    expect(pair.html).toContain("Cricket events in Bengaluru 2026–27");
    // Unknown city 404s, like an unknown sport.
    expect(seo.renderPage(TEMPLATE, "/events/city/no-such-city", fakeReq).status).toBe(404);
    // Sitemap: the focused synthetic hubs are in, the shelved ones out.
    const res = await request(app).get("/sitemap.xml");
    expect(res.status).toBe(200);
    expect(res.text).toContain("<loc>https://themomentumindia.com/events/city/bengaluru</loc>");
    expect(res.text).toContain("<loc>https://themomentumindia.com/events/city/new-delhi</loc>");
    expect(res.text).toContain("<loc>https://themomentumindia.com/events/sport/cricket/city/bengaluru</loc>");
    expect(res.text).toContain("<loc>https://themomentumindia.com/events/sport/athletics/city/new-delhi</loc>");
    expect(res.text).toContain("<loc>https://themomentumindia.com/events/city/bengaluru/month/2026-12</loc>");
    expect(res.text).not.toContain("/events/city/gurugram");
    expect(res.text).not.toContain("/events/state/karnataka");
    expect(res.text).not.toContain("/events/sport/cricket/state/karnataka");
  });
});
