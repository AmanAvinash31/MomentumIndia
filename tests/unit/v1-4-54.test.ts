/**
 * v1.4.54 tests — events hub pages (state × sport × month).
 *
 * 1. URL scheme: one consistent scheme, seven shapes, round-trip
 *    parse <-> build for every hub the real directory enumerates.
 * 2. Enumeration: ONLY hubs with >= 1 event; counts pinned on the
 *    real 566-event directory (mapped through the one-time import
 *    mappers, as v1-4-21 does) — 3,600 hubs total.
 * 3. Hub SEO: client seoFor() generic titles; server renderPage()
 *    counted titles + ItemList, and 404 for unknown/empty hubs.
 * 4. Sitemap: every enumerated hub listed, no empty combination.
 * 5. Glasgow benchmark: 13/17/9, total 39 (Hangzhou untouched).
 *
 * Storage / shell tests run against a throwaway database: DATA_DIR is
 * pointed at a fresh temp dir BEFORE any server module is imported
 * (dynamic imports), so the work tree's data.db is never touched.
 */
import { describe, it, expect, beforeAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import express from "express";
import request from "supertest";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "v1-4-54-test-"));
process.env.DATA_DIR = tmpDir;

import {
  slugify,
  hubSportOf,
  formatMonth,
  monthsOverlapped,
  hubKind,
  hubPath,
  parseHubPath,
  resolveHubSlugs,
  filterHubEvents,
  sameHub,
  hubTitle,
  hubDescription,
  hubCrumbs,
  hubItemListJsonLd,
  enumerateHubs,
  type HubParams,
} from "../../shared/events-hubs";
import { canonSport, type DirectoryEventInput } from "../../shared/events-directory";
import { seoFor } from "../../client/src/lib/seo";

// NOTE: server/providers/wikipedia-medals.ts statically imports
// ../storage, which opens the DB at import time — so TARGET_GAMES
// must be imported DYNAMICALLY in beforeAll (after DATA_DIR is set),
// or the test rows below land in the work tree's data.db instead of
// the temp DB. (That is exactly what happened on the first run.)
let TARGET_GAMES: typeof import("../../server/providers/wikipedia-medals").TARGET_GAMES;

let storage: typeof import("../../server/events-storage");
let seo: typeof import("../../server/seo");
let mapVerifiedEvent2026: typeof import("../../scripts/import-verified-events-2026").mapVerifiedEvent;
let mapVerifiedEvent2027: typeof import("../../scripts/import-verified-events-2027").mapVerifiedEvent;

/** Minimal directory-shaped event for the pure shared tests. */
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
  start_date: "2026-11-15",
  end_date: "2026-11-15",
  date_precision: "EXACT",
  date_status: "CONFIRMED",
  country: "India",
  state_or_union_territory: "Maharashtra",
  city: "Pune",
  district: null,
  venue: null,
  venue_address: null,
  latitude: 18.5,
  longitude: 73.8,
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
  ({ TARGET_GAMES } = await import("../../server/providers/wikipedia-medals"));
  ({ mapVerifiedEvent: mapVerifiedEvent2026 } = await import("../../scripts/import-verified-events-2026"));
  ({ mapVerifiedEvent: mapVerifiedEvent2027 } = await import("../../scripts/import-verified-events-2027"));
  // Three verified rows: athletics in Delhi + Maharashtra, cricket in
  // Delhi. Cricket-in-Maharashtra is a combination with zero events.
  storage.eventsStorage.upsert(row({ event_id: "v-901", event_name: "Delhi Athletics Meet", sport: "Athletics", state_or_union_territory: "Delhi", city: "New Delhi", start_date: "2026-11-10", end_date: "2026-11-12" }) as any);
  storage.eventsStorage.upsert(row({ event_id: "v-902", event_name: "Pune Athletics Meet", sport: "Athletics", state_or_union_territory: "Maharashtra", city: "Pune", start_date: "2026-12-05", end_date: "2026-12-05" }) as any);
  storage.eventsStorage.upsert(row({ event_id: "v-903", event_name: "Delhi Cricket Cup", sport: "Cricket", state_or_union_territory: "Delhi", city: "New Delhi", start_date: "2026-11-20", end_date: "2026-11-22" }) as any);
});

describe("URL scheme — one consistent scheme, seven shapes", () => {
  it("builds every shape from the same sport/state/month order", () => {
    expect(hubPath({ sport: "Athletics" })).toBe("/events/sport/athletics");
    expect(hubPath({ state: "Kerala" })).toBe("/events/state/kerala");
    expect(hubPath({ month: "2027-03" })).toBe("/events/month/2027-03");
    expect(hubPath({ sport: "Athletics", state: "Kerala" })).toBe("/events/sport/athletics/state/kerala");
    expect(hubPath({ sport: "Shooting", month: "2027-03" })).toBe("/events/sport/shooting/month/2027-03");
    expect(hubPath({ state: "Kerala", month: "2027-03" })).toBe("/events/state/kerala/month/2027-03");
    expect(hubPath({ sport: "Athletics", state: "Kerala", month: "2027-03" })).toBe("/events/sport/athletics/state/kerala/month/2027-03");
    expect(hubPath({})).toBeNull();
  });

  it("parses every shape back, and rejects malformed months and bare facets", () => {
    expect(parseHubPath("/events/sport/athletics")).toEqual({ sport: "athletics" });
    expect(parseHubPath("/events/state/kerala")).toEqual({ state: "kerala" });
    expect(parseHubPath("/events/month/2027-03")).toEqual({ month: "2027-03" });
    expect(parseHubPath("/events/sport/athletics/state/kerala")).toEqual({ sport: "athletics", state: "kerala" });
    expect(parseHubPath("/events/sport/shooting/month/2027-03")).toEqual({ sport: "shooting", month: "2027-03" });
    expect(parseHubPath("/events/state/kerala/month/2027-03")).toEqual({ state: "kerala", month: "2027-03" });
    expect(parseHubPath("/events/sport/athletics/state/kerala/month/2027-03")).toEqual({ sport: "athletics", state: "kerala", month: "2027-03" });
    expect(parseHubPath("/events/month/2027-13")).toBeNull();
    expect(parseHubPath("/events/month/2027-3")).toBeNull();
    expect(parseHubPath("/events/sport")).toBeNull();
    expect(parseHubPath("/events/athletics")).toBeNull();
    // v1.4.60: city shapes are real now — sport-in-city parses.
    expect(parseHubPath("/events/sport/athletics/city/pune")).toEqual({ sport: "athletics", city: "pune" });
    expect(parseHubPath("/events/city/pune")).toEqual({ city: "pune" });
    expect(parseHubPath("/events/city/pune/month/2026-12")).toEqual({ city: "pune", month: "2026-12" });
    expect(parseHubPath("/events/sport/athletics/city/pune/month/2026-12")).toEqual({ sport: "athletics", city: "pune", month: "2026-12" });
    // State and city never combine — no shape covers both.
    expect(parseHubPath("/events/sport/athletics/state/kerala/city/pune")).toBeNull();
    expect(parseHubPath("/news")).toBeNull();
  });

  it("slugifies the awkward names readably", () => {
    expect(slugify("Canoeing & Kayak")).toBe("canoeing-and-kayak");
    expect(slugify("Jammu and Kashmir")).toBe("jammu-and-kashmir");
    expect(slugify("Dadra and Nagar Haveli and Daman and Diu")).toBe("dadra-and-nagar-haveli-and-daman-and-diu");
    expect(slugify("Billiards and Snooker")).toBe("billiards-and-snooker");
  });

  it("formats months for titles", () => {
    expect(formatMonth("2027-03")).toBe("March 2027");
    expect(formatMonth("2026-11")).toBe("November 2026");
    expect(formatMonth("bogus")).toBe("bogus");
  });
});

describe("sport identity — Kho Kho / Kho-Kho share one hub, canonSport untouched", () => {
  it("hubSportOf merges the two spellings; canonSport still returns both", () => {
    expect(hubSportOf("Kho-Kho")).toBe("Kho Kho");
    expect(hubSportOf("Kho Kho")).toBe("Kho Kho");
    expect(canonSport("Kho-Kho")).toBe("Kho-Kho");
    expect(canonSport("Kho Kho")).toBe("Kho Kho");
    expect(hubSportOf("Canoeing")).toBe("Canoeing & Kayak");
    expect(hubPath({ sport: hubSportOf("Kho-Kho") })).toBe("/events/sport/kho-kho");
  });
});

describe("month overlap — an event belongs to every month its range touches", () => {
  it("covers single-month, multi-month and year-crossing ranges", () => {
    expect(monthsOverlapped(ev({ start_date: "2026-11-15", end_date: "2026-11-15" }))).toEqual(["2026-11"]);
    expect(monthsOverlapped(ev({ start_date: "2025-10-15", end_date: "2026-02-28" }))).toEqual(["2025-10", "2025-11", "2025-12", "2026-01", "2026-02"]);
    expect(monthsOverlapped(ev({ start_date: "2026-12-01", end_date: "2027-01-31" }))).toEqual(["2026-12", "2027-01"]);
    expect(monthsOverlapped(ev({ start_date: "", end_date: "" }))).toEqual([]);
    expect(monthsOverlapped(ev({ start_date: "2026-11-15", end_date: "2026-11-01" }))).toEqual([]);
  });

  it("filterHubEvents uses the same overlap rule for month hubs", () => {
    const list = [
      ev({ event_id: "v-1", start_date: "2025-12-20", end_date: "2026-05-18" }),
      ev({ event_id: "v-2", sport: "Cricket", state_or_union_territory: "Kerala", start_date: "2026-03-02", end_date: "2026-03-05" }),
    ];
    expect(filterHubEvents(list, { month: "2026-01" }).map((e) => e.event_id)).toEqual(["v-1"]);
    expect(filterHubEvents(list, { month: "2026-03" }).map((e) => e.event_id)).toEqual(["v-1", "v-2"]);
    expect(filterHubEvents(list, { sport: "Cricket", state: "Kerala" }).map((e) => e.event_id)).toEqual(["v-2"]);
    expect(filterHubEvents(list, { sport: "Cricket", state: "Maharashtra" })).toEqual([]);
  });
});

describe("titles, descriptions and crumbs", () => {
  it("titles read like the brief's examples", () => {
    expect(hubTitle({ sport: "Athletics", state: "Kerala" })).toBe("Athletics events in Kerala 2026–27");
    expect(hubTitle({ sport: "Shooting", month: "2027-03" })).toBe("Shooting events in March 2027");
    expect(hubTitle({ sport: "Athletics" })).toBe("Athletics events in India 2026–27");
    expect(hubTitle({ state: "Kerala" })).toBe("Kerala sports events 2026–27");
    expect(hubTitle({ month: "2026-11" })).toBe("November 2026 sports events in India");
    expect(hubTitle({ state: "Multiple" })).toBe("Sports events across multiple venues 2026–27");
    expect(hubTitle({ sport: "Athletics", state: "Kerala", month: "2027-03" })).toBe("Athletics events in Kerala in March 2027");
  });

  it("descriptions state the count when known and stay generic without one", () => {
    expect(hubDescription({ sport: "Athletics", state: "Kerala" }, 12)).toContain("12 verified Athletics events in Kerala");
    expect(hubDescription({ sport: "Athletics", state: "Kerala" })).toContain("Athletics events in Kerala");
    expect(hubDescription({ sport: "Athletics", state: "Kerala" })).not.toContain("verified Athletics");
  });

  it("crumbs are ancestors only — the hub itself is the page, not a crumb", () => {
    expect(hubCrumbs({ sport: "Athletics" })).toEqual([["Events", "/events"]]);
    expect(hubCrumbs({ sport: "Athletics", state: "Kerala" })).toEqual([["Events", "/events"], ["Athletics", "/events/sport/athletics"]]);
    expect(hubCrumbs({ sport: "Athletics", state: "Kerala", month: "2027-03" })).toEqual([
      ["Events", "/events"],
      ["Athletics", "/events/sport/athletics"],
      ["Kerala", "/events/sport/athletics/state/kerala"],
    ]);
    expect(hubCrumbs({ state: "Kerala", month: "2027-03" })).toEqual([["Events", "/events"], ["Kerala", "/events/state/kerala"]]);
  });

  it("ItemList JSON-LD lists the hub's events in start-date order", () => {
    const list = [
      ev({ event_id: "v-2", event_name: "Second", start_date: "2026-12-05" }),
      ev({ event_id: "v-1", event_name: "First", start_date: "2026-11-15" }),
    ];
    const ld = hubItemListJsonLd({ sport: "Athletics" }, list);
    expect(ld["@type"]).toBe("ItemList");
    expect(ld.numberOfItems).toBe(2);
    const items = ld.itemListElement as { position: number; name: string; url: string }[];
    expect(items.map((i) => i.name)).toEqual(["First", "Second"]);
    expect(items[0].url).toBe("/events/v-1");
  });
});

describe("enumeration — only hubs with at least one event", () => {
  it("enumerates no empty hub on synthetic data and counts events, not event-months", () => {
    const list = [
      ev({ event_id: "v-1", sport: "Athletics", state_or_union_territory: "Delhi", start_date: "2025-12-20", end_date: "2026-02-10" }),
      ev({ event_id: "v-2", sport: "Cricket", state_or_union_territory: "Delhi", start_date: "2026-11-20", end_date: "2026-11-22" }),
    ];
    const hubs = enumerateHubs(list);
    expect(hubs.every((h) => h.count >= 1)).toBe(true);
    // Athletics spans 3 months but is ONE event in its sport and sport–state hubs.
    expect(hubs.find((h) => h.path === "/events/sport/athletics")?.count).toBe(1);
    expect(hubs.find((h) => h.path === "/events/sport/athletics/state/delhi")?.count).toBe(1);
    expect(hubs.find((h) => h.path === "/events/sport/athletics/month/2026-01")?.count).toBe(1);
    expect(hubs.find((h) => h.path === "/events/sport/cricket/state/maharashtra")).toBeUndefined();
    // Enumeration counts agree with the filter for every hub.
    for (const h of hubs) expect(filterHubEvents(list, h.params)).toHaveLength(h.count);
  });

  it("real directory: 3,658 hubs (v4.0.12 seed corrections), and the breakdown by kind", () => {
    const log = { defaultedCoordinates: [], defaultedStateCity: [], defaultedDates: [], mappedGender: [], mappedCompleteness: [], unmappedFollowOrParticipate: [] };
    const raw2026 = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../server/data/verified-events-2026.json"), "utf8")) as any[];
    const raw2027 = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../server/data/verified-events-2027.json"), "utf8")) as any[];
    const all = [
      ...raw2026.map((r) => mapVerifiedEvent2026(r, log)),
      ...raw2027.map((r) => mapVerifiedEvent2027(r, log)),
    ] as DirectoryEventInput[];
    expect(all).toHaveLength(566);
    const hubs = enumerateHubs(all);
    const byKind = new Map<string, number>();
    for (const h of hubs) byKind.set(h.kind, (byKind.get(h.kind) ?? 0) + 1);
    // v4.0.5 directory corrections: 3,595 -> 3,575 hubs. The v-351
    // South Asian Games year-placeholder (Jan-Dec 2027) collapses to
    // Sep 2027, v-315 Patna/Bihar and v-298 Meghalaya hubs go, Tonk
    // -> Alwar, Shirdi -> Kokamthan, Lahore-and-Islamabad arrives.
    expect(hubs).toHaveLength(3658); // v4.0.12 sets 4-6 corrections (state/city Multiple re-measured) // v4.0.11: v-165 Jeonju // v4.0.10 roll-forward + corrections // v4.0.9 roll-forward + corrections
    expect(byKind.get("sport")).toBe(82);
    expect(byKind.get("state")).toBe(38);
    expect(byKind.get("month")).toBe(27);
    expect(byKind.get("sport-state")).toBe(320); // v4.0.12 // v4.0.11: v-165 state null // v4.0.9: Running/Multiple
    expect(byKind.get("sport-month")).toBe(409); // v4.0.12 // v4.0.11 // v4.0.10 roll-forward months // v4.0.9 roll-forward months
    expect(byKind.get("state-month")).toBe(303); // v4.0.12 // v4.0.11
    // v1.4.161: v-322 went dateless, so its five count-1 month hubs
    // are gone (Multi-Sport / Delhi / New Delhi × Dec 2026 / Jan
    // 2027); every other kind is unchanged.
    expect(byKind.get("sport-state-month")).toBe(644); // v4.0.12 // v4.0.11 // v4.0.10 // v4.0.9 roll-forward
    // v1.4.60 city shapes (the mappers default a city for every event,
    // so the city singles partition the 389 exactly, like sport/state).
    // v4.0.5: Alwar, Kokamthan, Lahore-and-Islamabad city hubs in;
    // Shirdi out (city 191 -> 193, sport-city 417 -> 419).
    expect(byKind.get("city")).toBe(200); // v4.0.12 // v4.0.11 // v4.0.9: Jalandhar & Mohali
    expect(byKind.get("sport-city")).toBe(420); // v4.0.12 // v4.0.11
    expect(byKind.get("city-month")).toBe(530); // v4.0.12 // v4.0.11 // v4.0.10 // v4.0.9 roll-forward
    expect(byKind.get("sport-city-month")).toBe(685); // v4.0.12 // v4.0.11 // v4.0.10 // v4.0.8 windows (was 661)
    expect(hubs.every((h) => h.count >= 1)).toBe(true);
    // Sport hubs and state hubs each partition the 566 events exactly once.
    const sportTotal = hubs.filter((h) => h.kind === "sport").reduce((s, h) => s + h.count, 0);
    const stateTotal = hubs.filter((h) => h.kind === "state").reduce((s, h) => s + h.count, 0);
    expect(sportTotal).toBe(566);
    expect(stateTotal).toBe(566);
    const cityTotal = hubs.filter((h) => h.kind === "city").reduce((s, h) => s + h.count, 0);
    expect(cityTotal).toBe(566);
    // Spot pins: Kho Kho is one hub of 4 (both spellings); the brief's examples exist.
    expect(hubs.find((h) => h.path === "/events/sport/kho-kho")?.count).toBe(4);
    expect(hubs.find((h) => h.path === "/events/sport/cricket/state/kerala")?.count).toBe(2);
    expect(hubs.find((h) => h.path === "/events/sport/shooting/month/2027-03")?.count).toBe(1);
    expect(hubs.find((h) => h.path === "/events/month/2026-03")?.count).toBe(72); // v4.0.10: v-114 rolled to Feb 2027
    expect(hubs.find((h) => h.path === "/events/month/2025-10")?.count).toBe(1);
    // Every hub round-trips: parse its path, resolve against the data,
    // rebuild the path — and the filter agrees with the enumerated count.
    for (const h of hubs) {
      const slugs = parseHubPath(h.path);
      expect(slugs).not.toBeNull();
      const resolved = resolveHubSlugs(slugs!, all);
      expect(resolved).not.toBeNull();
      expect(sameHub(resolved!, h.params)).toBe(true);
      expect(hubPath(resolved!)).toBe(h.path);
      expect(filterHubEvents(all, h.params)).toHaveLength(h.count);
    }
  });

  it("real directory: sport and state slugs are injective (no two values share a URL)", () => {
    const log = { defaultedCoordinates: [], defaultedStateCity: [], defaultedDates: [], mappedGender: [], mappedCompleteness: [], unmappedFollowOrParticipate: [] };
    const raw2026 = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../server/data/verified-events-2026.json"), "utf8")) as any[];
    const raw2027 = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../server/data/verified-events-2027.json"), "utf8")) as any[];
    const all = [
      ...raw2026.map((r) => mapVerifiedEvent2026(r, log)),
      ...raw2027.map((r) => mapVerifiedEvent2027(r, log)),
    ] as DirectoryEventInput[];
    const sports = [...new Set(all.map((e) => hubSportOf(e.sport)))];
    const states = [...new Set(all.map((e) => e.state_or_union_territory))];
    expect(new Set(sports.map(slugify)).size).toBe(sports.length);
    expect(new Set(states.map(slugify)).size).toBe(states.length);
    expect(resolveHubSlugs({ sport: "kho-kho" }, all)).toEqual({ sport: "Kho Kho" });
    expect(resolveHubSlugs({ sport: "no-such-sport" }, all)).toBeNull();
    expect(resolveHubSlugs({ state: "kerala" }, all)).toEqual({ state: "Kerala" });
  });
});

describe("client SEO — seoFor() hub titles", () => {
  it("titles the seven shapes generically (no counts client-side)", () => {
    expect(seoFor("/events/sport/athletics").title).toBe("Athletics events in India 2026–27 | The Momentum India");
    expect(seoFor("/events/sport/athletics/state/kerala").title).toBe("Athletics events in Kerala 2026–27 | The Momentum India");
    expect(seoFor("/events/sport/shooting/month/2027-03").title).toBe("Shooting events in March 2027 | The Momentum India");
    expect(seoFor("/events/state/delhi").title).toBe("Delhi sports events 2026–27 | The Momentum India");
    expect(seoFor("/events/month/2026-11").title).toBe("November 2026 sports events in India | The Momentum India");
    expect(seoFor("/events/sport/athletics").status).toBe(200);
    expect(seoFor("/events/sport/athletics").crumbs).toEqual([["Events", "/events"]]);
  });

  it("does not swallow the existing /events/:id event branch", () => {
    const s = seoFor("/events/v-001");
    expect(s.title).not.toContain("events in India");
    expect(s.status).toBe(200);
  });
});

describe("server SEO — renderPage() hub shell", () => {
  it("a sport hub gets the counted title, event list body and ItemList", () => {
    const { html, status } = seo.renderPage(TEMPLATE, "/events/sport/athletics", fakeReq);
    expect(status).toBe(200);
    expect(html).toContain("<title>Athletics events in India 2026–27 | The Momentum India</title>");
    expect(html).toContain("2 verified Athletics events in India in 2026–27");
    expect(html).toContain("Delhi Athletics Meet");
    expect(html).toContain("Pune Athletics Meet");
    expect(html).not.toContain("Delhi Cricket Cup");
    expect(html).toContain('"@type":"ItemList"');
  });

  it("a sport-in-state hub lists only that combination", () => {
    const { html, status } = seo.renderPage(TEMPLATE, "/events/sport/cricket/state/delhi", fakeReq);
    expect(status).toBe(200);
    expect(html).toContain("1 verified Cricket event in Delhi in 2026–27");
    expect(html).toContain("Delhi Cricket Cup");
    expect(html).not.toContain("Delhi Athletics Meet");
  });

  it("an unknown sport, and a real pair with zero events, both 404", () => {
    expect(seo.renderPage(TEMPLATE, "/events/sport/no-such-sport", fakeReq).status).toBe(404);
    expect(seo.renderPage(TEMPLATE, "/events/sport/cricket/state/maharashtra", fakeReq).status).toBe(404);
    expect(seo.renderPage(TEMPLATE, "/events/month/2026-13", fakeReq).status).toBe(404);
  });
});

describe("sitemap — ONLY the focused hubs are listed (v1.4.60); shelved hubs and empty combinations stay out", () => {
  it("lists the focused synthetic hubs and skips the shelved ones and the empty cricket–Maharashtra pair", async () => {
    const app = express();
    seo.registerSeoRoutes(app);
    const res = await request(app).get("/sitemap.xml");
    expect(res.status).toBe(200);
    // Focused: the two sports, the two cities, the December month hub,
    // the three sport–city pairs, athletics in December, Pune in December.
    expect(res.text).toContain("<loc>https://themomentumindia.com/events/sport/athletics</loc>");
    expect(res.text).toContain("<loc>https://themomentumindia.com/events/sport/cricket</loc>");
    expect(res.text).toContain("<loc>https://themomentumindia.com/events/city/new-delhi</loc>");
    expect(res.text).toContain("<loc>https://themomentumindia.com/events/city/pune</loc>");
    expect(res.text).toContain("<loc>https://themomentumindia.com/events/month/2026-12</loc>");
    expect(res.text).toContain("<loc>https://themomentumindia.com/events/sport/athletics/city/new-delhi</loc>");
    expect(res.text).toContain("<loc>https://themomentumindia.com/events/sport/athletics/city/pune</loc>");
    expect(res.text).toContain("<loc>https://themomentumindia.com/events/sport/cricket/city/new-delhi</loc>");
    expect(res.text).toContain("<loc>https://themomentumindia.com/events/sport/athletics/month/2026-12</loc>");
    expect(res.text).toContain("<loc>https://themomentumindia.com/events/city/pune/month/2026-12</loc>");
    // Shelved (state hubs, November, and every state combination):
    // present in the data, absent from the sitemap.
    expect(res.text).not.toContain("/events/state/delhi");
    expect(res.text).not.toContain("/events/month/2026-11");
    expect(res.text).not.toContain("/events/sport/cricket/state/delhi");
    expect(res.text).not.toContain("/events/sport/athletics/state/maharashtra/month/2026-12");
    expect(res.text).not.toContain("/events/sport/athletics/city/new-delhi/month/2026-11");
    expect(res.text).not.toContain("/events/sport/cricket/state/maharashtra");
    expect(res.text).not.toContain("/events/sport/no-such-sport");
  });
});

describe("Glasgow 2026 benchmark — 39 medals (13/17/9), not 61", () => {
  it("pins the corrected benchmark; Hangzhou is 106 (28/38/40)", () => {
    const glasgow = TARGET_GAMES.find((g) => g.gamesId === "glasgow-2026")!;
    expect(glasgow.benchmarkIndia).toEqual({ rank: 4, gold: 13, silver: 17, bronze: 9, total: 39, sports: 16 });
    const hangzhou = TARGET_GAMES.find((g) => g.gamesId === "asian-games-2022")!;
    // v1.4.158: the Hangzhou bronze was 40, not 41 — total 106, not 107.
    expect(hangzhou.benchmarkIndia).toEqual({ rank: 4, gold: 28, silver: 38, bronze: 40, total: 106, sports: 22 });
  });
});
