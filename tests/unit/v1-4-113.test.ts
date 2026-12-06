/**
 * v1.4.113 tests — SportsEvent structured-data schema.
 *
 * 1. Headliners on /events: the country bug — the old ternary only
 *    mapped Meghalaya→IN and Beijing→CN and defaulted everything
 *    else to "ZA", so the India Open in New Delhi was tagged ZA
 *    (South Africa). The four must be: India Open (New Delhi) → IN,
 *    World Athletics Championships (Beijing) → CN, ICC Men's Cricket
 *    World Cup (Johannesburg) → ZA, 39th National Games (Meghalaya)
 *    → IN. The image must be absolute (canonical origin).
 * 2. eventCountryCode: the events table carries a free-text country
 *    ("India", "Japan", "United Kingdom", "South Africa, Zimbabwe,
 *    Namibia", "TBC", ...). A compound value takes its first country;
 *    "TBC" / empty / unknown returns undefined (no country rather
 *    than a guessed one).
 * 3. Per-event SportsEvent in the SERVED HTML (renderPage): each
 *    event page carries SportsEvent JSON-LD with the event's own
 *    URL, an absolute image, the correct country, and NO competitor
 *    field (the event data carries no verified competitor lists).
 *
 * Storage / shell tests run against a throwaway database: DATA_DIR is
 * pointed at a fresh temp dir BEFORE any server module is imported
 * (dynamic imports), so the work tree's data.db is never touched
 * (the v1-4-54 pattern).
 */
import { describe, it, expect, beforeAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "v1-4-113-test-"));
process.env.DATA_DIR = tmpDir;

import { seoFor } from "../../client/src/lib/seo";

let storage: typeof import("../../server/events-storage");
let seo: typeof import("../../server/seo");

/** A full DB row (storage needs every column the upsert binds). */
const row = (over: Record<string, unknown> = {}) => ({
  event_id: "v-901",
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

/** The SportsEvent JSON-LD block out of a renderPage HTML string. */
function sportsEventFromHtml(html: string): Record<string, any> {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map(
    (m) => JSON.parse(m[1]),
  );
  const ev = blocks.find((b) => b["@type"] === "SportsEvent");
  expect(ev).toBeDefined();
  return ev as Record<string, any>;
}

function headliner(name: string): Record<string, any> {
  const s = seoFor("/events");
  const ev = (s.jsonld ?? []).find(
    (j) => (j as Record<string, unknown>)["@type"] === "SportsEvent" && (j as Record<string, unknown>).name === name,
  ) as Record<string, any> | undefined;
  expect(ev).toBeDefined();
  return ev!;
}

beforeAll(async () => {
  storage = await import("../../server/events-storage");
  seo = await import("../../server/seo");
  // Five verified rows covering the country cases: India, Japan, a
  // compound host list, TBC (no country), and the United Kingdom.
  storage.eventsStorage.upsert(row({ event_id: "v-901", event_name: "Pune Athletics Meet", city: "Pune", state_or_union_territory: "Maharashtra", country: "India" }) as any);
  storage.eventsStorage.upsert(row({ event_id: "v-902", event_name: "Nagoya Test Meet", city: "Nagoya", state_or_union_territory: "Aichi", country: "Japan" }) as any);
  // state/city are NOT NULL columns; the import mapper defaults a
  // missing state to "Multiple" and a missing city to "TBC".
  storage.eventsStorage.upsert(row({ event_id: "v-903", event_name: "Cricket World Cup", city: "TBC", state_or_union_territory: "Multiple", country: "South Africa, Zimbabwe, Namibia" }) as any);
  storage.eventsStorage.upsert(row({ event_id: "v-904", event_name: "Archery World Cup Final", city: "TBC", state_or_union_territory: "Multiple", country: "TBC" }) as any);
  storage.eventsStorage.upsert(row({ event_id: "v-905", event_name: "Glasgow Test Games", city: "Glasgow", state_or_union_territory: "Scotland", country: "United Kingdom" }) as any);
});

describe("v1.4.113 — headliner countries on /events", () => {
  it("India Open in New Delhi is IN, not ZA", () => {
    const ev = headliner("India Open");
    expect((ev.location as any).address.addressCountry).toBe("IN");
  });

  it("World Athletics Championships in Beijing is CN", () => {
    const ev = headliner("World Athletics Championships");
    expect((ev.location as any).address.addressCountry).toBe("CN");
  });

  it("ICC Men's Cricket World Cup in Johannesburg is ZA", () => {
    const ev = headliner("ICC Men's Cricket World Cup");
    expect((ev.location as any).address.addressCountry).toBe("ZA");
  });

  it("39th National Games in Meghalaya is IN", () => {
    const ev = headliner("39th National Games");
    expect((ev.location as any).address.addressCountry).toBe("IN");
  });

  it("headliner images are absolute (canonical origin), not relative", () => {
    for (const name of ["India Open", "World Athletics Championships", "ICC Men's Cricket World Cup", "39th National Games"]) {
      expect(headliner(name).image).toBe("https://themomentumindia.com/img/stadium.webp");
    }
  });
});

describe("v1.4.113 — eventCountryCode", () => {
  it("maps the verified country names to ISO codes", () => {
    expect(seo.eventCountryCode("India")).toBe("IN");
    expect(seo.eventCountryCode("China")).toBe("CN");
    expect(seo.eventCountryCode("Japan")).toBe("JP");
    expect(seo.eventCountryCode("United Kingdom")).toBe("GB");
    expect(seo.eventCountryCode("England")).toBe("GB");
    expect(seo.eventCountryCode("USA")).toBe("US");
    expect(seo.eventCountryCode("South Korea")).toBe("KR");
  });

  it("a compound host list takes its first country", () => {
    expect(seo.eventCountryCode("South Africa, Zimbabwe, Namibia")).toBe("ZA");
    expect(seo.eventCountryCode("Bangladesh, Nepal")).toBe("BD");
    expect(seo.eventCountryCode("Azerbaijan, Uzbekistan")).toBe("AZ");
  });

  it("TBC, empty and unknown countries return undefined (no guessed country)", () => {
    expect(seo.eventCountryCode("TBC")).toBeUndefined();
    expect(seo.eventCountryCode("")).toBeUndefined();
    expect(seo.eventCountryCode(null)).toBeUndefined();
    expect(seo.eventCountryCode(undefined)).toBeUndefined();
    expect(seo.eventCountryCode("Atlantis")).toBeUndefined();
  });
});

describe("v1.4.113 — per-event SportsEvent in the served HTML", () => {
  it("an Indian event page carries SportsEvent with IN, absolute image, own-page URL, no competitor", () => {
    const { html, status } = seo.renderPage(TEMPLATE, "/events/v-901", fakeReq);
    expect(status).toBe(200);
    const ev = sportsEventFromHtml(html);
    expect(ev.name).toBe("Pune Athletics Meet");
    expect(ev.startDate).toBe("2026-11-15");
    expect(ev.endDate).toBe("2026-11-15");
    expect(ev.location.address.addressLocality).toBe("Pune");
    expect(ev.location.address.addressCountry).toBe("IN");
    expect(ev.image).toBe("https://themomentumindia.com/img/stadium.webp");
    expect(ev.url).toBe("https://themomentumindia.com/events/v-901");
    expect(ev.competitor).toBeUndefined();
    expect(ev.performer).toBeUndefined();
  });

  it("a Japan event is JP, not IN", () => {
    const { html } = seo.renderPage(TEMPLATE, "/events/v-902", fakeReq);
    const ev = sportsEventFromHtml(html);
    expect(ev.name).toBe("Nagoya Test Meet");
    expect(ev.location.address.addressCountry).toBe("JP");
  });

  it("a compound host list takes its first country (ZA)", () => {
    const { html } = seo.renderPage(TEMPLATE, "/events/v-903", fakeReq);
    const ev = sportsEventFromHtml(html);
    expect(ev.name).toBe("Cricket World Cup");
    expect(ev.location.address.addressCountry).toBe("ZA");
  });

  it("a TBC event carries no addressCountry at all", () => {
    const { html } = seo.renderPage(TEMPLATE, "/events/v-904", fakeReq);
    const ev = sportsEventFromHtml(html);
    expect(ev.name).toBe("Archery World Cup Final");
    expect(ev.location.address.addressCountry).toBeUndefined();
  });

  it("a United Kingdom event is GB", () => {
    const { html } = seo.renderPage(TEMPLATE, "/events/v-905", fakeReq);
    const ev = sportsEventFromHtml(html);
    expect(ev.name).toBe("Glasgow Test Games");
    expect(ev.location.address.addressCountry).toBe("GB");
  });
});

describe("v1.4.113 — other structured data untouched", () => {
  it("an article page still carries NewsArticle", () => {
    const s = seoFor("/news/priyansh-arya-181-highest-t20-score-indian-smat-2026");
    const art = (s.jsonld ?? []).find((j) => (j as Record<string, unknown>)["@type"] === "NewsArticle");
    expect(art).toBeDefined();
  });

  it("an athlete page still carries Person", () => {
    const s = seoFor("/athletes/neeraj-chopra");
    const person = (s.jsonld ?? []).find((j) => (j as Record<string, unknown>)["@type"] === "Person");
    expect(person).toBeDefined();
  });

  it("/faq still carries FAQPage", () => {
    const s = seoFor("/faq");
    const faq = (s.jsonld ?? []).find((j) => (j as Record<string, unknown>)["@type"] === "FAQPage");
    expect(faq).toBeDefined();
  });
});
