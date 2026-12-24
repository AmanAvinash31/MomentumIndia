/**
 * v1.4.141 — Phase 1 (data foundation) + desk-article 404 SEO fix,
 * on v1.4.140.
 *
 * Phase 1: canonical vocabulary (shared/events-vocabulary.ts) + both
 * event JSONs normalised to it; schema validator + data-quality test;
 * honest verification re-tag (CROSS-VERIFIED needs two independent
 * sources AND an official URL); DB/JSON sync + startup check; coordinate
 * enrichment from CITY_COORDS with provenance (coordinate_source);
 * freshness badge + data-quality dashboard in the admin panel.
 * 404 fix: /news/<slug> for a published Desk (DB) article returns 200
 * with the article's SEO instead of the 404 page.
 *
 * DB tests run against a throwaway database: DATA_DIR is pointed at a
 * fresh temp dir BEFORE any server module is imported (dynamic imports),
 * so the work tree's data.db is never touched.
 */
import { describe, it, expect, beforeAll, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import {
  DATE_PRECISION_VALUES,
  DATE_STATUS_VALUES,
  EVENT_STATUS_VALUES,
  GENDER_VALUES,
  SPORT_CATEGORY_VALUES,
  SPORT_VALUES,
  VERIFICATION_STATUS_VALUES,
  honestVerificationStatus,
  meetsCrossVerified,
  normaliseDataCompleteness,
  normaliseDatePrecision,
  normaliseDateStatus,
  normaliseGender,
  normaliseParaSport,
  normaliseSportCategory,
} from "../../shared/events-vocabulary";
import { validateEventRows, validateEventFiles } from "../../shared/events-validator";
import { ARTICLES } from "../../client/src/data";
import { seoFor, deskArticleSeo } from "../../client/src/lib/seo";
import {
  buildHubVocabulary,
  isIndiaVenueCoord,
  mapToHubEvent,
  resolveHubMapPoint,
  resolveHubMapPoints,
} from "../../client/src/components/events/events-hub-model";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "v141-test-"));
process.env.DATA_DIR = tmpDir;

const ROOT = path.resolve(__dirname, "../..");
const TODAY = "2026-11-28";

const rows2026 = JSON.parse(fs.readFileSync(path.join(ROOT, "server/data/verified-events-2026.json"), "utf8")) as any[];
const rows2027 = JSON.parse(fs.readFileSync(path.join(ROOT, "server/data/verified-events-2027.json"), "utf8")) as any[];
const all = [...rows2026, ...rows2027];

let syncCheckMod: typeof import("../../server/events-sync-check");
let adminMod: typeof import("../../server/events-admin");
let import2026: typeof import("../../scripts/import-verified-events-2026");
let import2027: typeof import("../../scripts/import-verified-events-2027");

beforeAll(async () => {
  syncCheckMod = await import("../../server/events-sync-check");
  adminMod = await import("../../server/events-admin");
  import2026 = await import("../../scripts/import-verified-events-2026");
  import2027 = await import("../../scripts/import-verified-events-2027");
});

describe("v1.4.141 — PATCH_NOTES stays cumulative", () => {
  const notes = fs.readFileSync(path.join(ROOT, "PATCH_NOTES.md"), "utf8");

  it("starts with the v1.4.141 header and holds the full history (134 skipped)", () => {
    // v1.4.142: 141 is now history — the current top header is 142.
    expect(notes).toContain("# PATCH NOTES — v1.4.141 (on v1.4.140)");
    expect(notes).toContain("# PATCH NOTES — v1.4.140 (on v1.4.139)");
    expect(notes).toContain("# PATCH NOTES — v1.4.139 (on v1.4.138)");
    expect(notes).toContain("v1.4.134");
  });
});

describe("v1.4.141 — canonical vocabulary normalisers", () => {
  it("maps the messy spellings to the canonical values", () => {
    expect(normaliseDatePrecision("exact")).toBe("EXACT");
    expect(normaliseDatePrecision("day")).toBe("EXACT");
    expect(normaliseDatePrecision("unknown")).toBe("TBA");
    expect(normaliseDatePrecision("MONTH")).toBe("MONTH");
    expect(normaliseDateStatus("confirmed")).toBe("CONFIRMED");
    expect(normaliseDateStatus("Start date only - end date and venue city not published")).toBe("TBA");
    expect(normaliseParaSport(0)).toBe(false);
    expect(normaliseParaSport(true)).toBe(true);
    expect(normaliseDataCompleteness("high")).toBe(1);
    expect(normaliseDataCompleteness("medium")).toBe(0.7);
    expect(normaliseDataCompleteness("low")).toBe(0.4);
    expect(normaliseDataCompleteness(0.8)).toBe(0.8);
    expect(normaliseGender("Girls")).toBe("Women");
    expect(normaliseGender("Boys and Girls")).toBe("Mixed");
    expect(normaliseGender("Men and Women")).toBe("Mixed");
    expect(normaliseSportCategory("Olympic Sports")).toBe("Olympic sports");
    expect(normaliseSportCategory("Olympic")).toBe("Olympic sports");
    expect(normaliseSportCategory("Combat sports")).toBe("Combat Sports");
    expect(normaliseSportCategory("Multi-sport events")).toBe("Multi-sport Games");
    // Deliberately left distinct: different sport sets.
    expect(normaliseSportCategory("Marathon & Endurance")).toBe("Marathon & Endurance");
    expect(normaliseSportCategory("Marathons and road running")).toBe("Marathons and road running");
  });

  it("the rubric requires two sources AND an official URL", () => {
    const base = { verification_status: "CROSS-VERIFIED" };
    expect(meetsCrossVerified({ ...base, source_urls: ["https://a.example", "https://b.example"], official_event_url: "https://official.example" })).toBe(true);
    expect(meetsCrossVerified({ ...base, source_urls: ["https://a.example", "https://b.example"], official_event_url: null })).toBe(false);
    expect(meetsCrossVerified({ ...base, source_urls: ["https://a.example"], official_event_url: "https://official.example" })).toBe(false);
    expect(meetsCrossVerified({ ...base, source_urls: [], official_event_url: null })).toBe(false);
    expect(honestVerificationStatus({ ...base, source_urls: ["https://a.example"], official_event_url: "https://official.example" })).toBe("CONFIRMED");
  });

  it("the vocabulary lists match the data exactly", () => {
    expect(SPORT_VALUES).toHaveLength(86);
    expect(SPORT_CATEGORY_VALUES).toHaveLength(41);
    expect(new Set(all.map((r) => r.sport)).size).toBe(86);
    expect(new Set(all.map((r) => r.sport_category)).size).toBe(41);
    for (const s of new Set(all.map((r) => r.sport))) expect(SPORT_VALUES).toContain(s);
    for (const c of new Set(all.map((r) => r.sport_category))) expect(SPORT_CATEGORY_VALUES).toContain(c);
  });
});

describe("v1.4.141 — normalised JSONs: counts and enums", () => {
  it("479 + 87 = 566 rows", () => {
    expect(rows2026).toHaveLength(479);
    expect(rows2027).toHaveLength(87);
    expect(all).toHaveLength(566);
  });

  it("the validator passes with zero violations on both files", () => {
    // v4.0.12: canonical again after the seed fixes — v-220 level
    // "National", v-237 gender "Open", v-390 gender "Men" (the
    // researched authority/gender disputes live in the profiles).
    const violations = validateEventFiles([
      { label: "verified-events-2026.json", rows: rows2026 },
      { label: "verified-events-2027.json", rows: rows2027 },
    ]);
    expect(violations).toEqual([]);
  });

  it("verification re-tag: 272 CROSS-VERIFIED / 294 CONFIRMED (v4.0.12: 3 more downgraded in sets 4-6) (163 downgraded in 141; fold adds 85/92)", () => {
    expect(all.filter((r) => r.verification_status === "CROSS-VERIFIED")).toHaveLength(272); // v4.0.12
    expect(all.filter((r) => r.verification_status === "CONFIRMED")).toHaveLength(294); // v4.0.12
    expect(rows2026.filter((r) => r.verification_status === "CROSS-VERIFIED")).toHaveLength(243); // v4.0.12
    expect(rows2026.filter((r) => r.verification_status === "CONFIRMED")).toHaveLength(236); // v4.0.12
    expect(rows2027.filter((r) => r.verification_status === "CROSS-VERIFIED")).toHaveLength(29); // v4.0.7 v-561
    expect(rows2027.filter((r) => r.verification_status === "CONFIRMED")).toHaveLength(58);
    // Every remaining CROSS-VERIFIED row meets the rubric.
    for (const r of all.filter((x) => x.verification_status === "CROSS-VERIFIED")) {
      expect(meetsCrossVerified(r)).toBe(true);
    }
  });

  it("every enum is canonical — no case-duplicates, no ints, no strings-as-numbers", () => {
    expect([...new Set(all.map((r) => r.date_precision))].sort()).toEqual(["APPROXIMATE", "EXACT", "MONTH", "TBA"]);
    expect([...new Set(all.map((r) => r.date_status))].sort()).toEqual(["CONFIRMED", "TBA", "TENTATIVE"]);
    // v4.0.5: POSTPONED joined the JSON vocabulary (v-315).
    expect([...new Set(all.map((r) => r.event_status))].sort()).toEqual(["COMPLETED", "ONGOING", "POSTPONED", "UPCOMING"]);
    expect([...new Set(all.map((r) => r.verification_status))].sort()).toEqual(["CONFIRMED", "CROSS-VERIFIED"]);
    expect([...new Set(all.map((r) => r.gender_category))].sort()).toEqual(["Men", "Mixed", "Open", "Women"]);
    for (const r of all) {
      expect(typeof r.para_sport).toBe("boolean");
      expect(typeof r.data_completeness).toBe("number");
      expect(r.data_completeness).toBeGreaterThanOrEqual(0);
      expect(r.data_completeness).toBeLessThanOrEqual(1);
      expect(typeof r.recurring_event).toBe("boolean");
      expect(DATE_PRECISION_VALUES).toContain(r.date_precision);
      expect(DATE_STATUS_VALUES).toContain(r.date_status);
      expect(EVENT_STATUS_VALUES).toContain(r.event_status);
      expect(VERIFICATION_STATUS_VALUES).toContain(r.verification_status);
      expect(GENDER_VALUES).toContain(r.gender_category);
    }
  });

  it("coordinates: 20 venue + 232 city-enriched + 314 without (v4.0.12)", () => {
    expect(all.filter((r) => r.coordinate_source === "venue")).toHaveLength(20); // v4.0.9: v-210
    expect(all.filter((r) => r.coordinate_source === "city")).toHaveLength(232); // v4.0.12: 12 city coords removed in sets 4-6
    expect(all.filter((r) => r.coordinate_source == null)).toHaveLength(314); // v4.0.12
    expect(all.filter((r) => r.latitude != null && r.longitude != null)).toHaveLength(252); // v4.0.12
    expect(all.filter((r) => r.latitude == null)).toHaveLength(314); // v4.0.12
    // No row carries a (0, 0) coordinate.
    for (const r of all) {
      expect(r.latitude === 0 && r.longitude === 0).toBe(false);
    }
    // Enriched rows carry the city centre, not a venue claim.
    const enriched = all.filter((r) => r.coordinate_source === "city");
    expect(enriched.length).toBe(232); // v4.0.12
    // The 20 venue rows are untouched by the enrichment. // v4.0.12
    expect(all.filter((r) => r.coordinate_source === "venue").every((r) => r.latitude != null)).toBe(true);
  });

  it("last_verified_at / last_updated_at distributions gain the 2026-11-30 fold rows (v1.4.112 pins)", () => {
    const byDate = (rows: any[], field: string) => {
      const m = new Map<string, number>();
      for (const r of rows) m.set(r[field], (m.get(r[field]) ?? 0) + 1);
      return m;
    };
    // v4.0.5: 12 corrected records re-dated 2026-12-13;
    // v4.0.7: 14 more seed corrections re-dated 2026-12-13.
    expect(byDate(rows2026, "last_updated_at").get("2026-11-07")).toBe(212); // v4.0.12: 75 corrected in the 2026 file
    expect(byDate(rows2026, "last_updated_at").get("2026-11-09")).toBe(1);
    expect(byDate(rows2026, "last_updated_at").get("2026-11-14")).toBeUndefined(); // v4.0.12: last 2026-11-14 row re-dated
    expect(byDate(rows2026, "last_updated_at").get("2026-11-26")).toBe(4); // v4.0.11
    expect(byDate(rows2026, "last_updated_at").get("2026-11-30")).toBe(111); // v4.0.12
    expect(byDate(rows2026, "last_updated_at").get("2026-12-13")).toBe(151); // v4.0.12: 76 + 75
    expect(byDate(rows2027, "last_updated_at").get("2026-11-16")).toBe(34); // v4.0.11 // v4.0.8 corrections
    expect(byDate(rows2027, "last_updated_at").get("2026-11-26")).toBe(2);
    expect(byDate(rows2027, "last_updated_at").get("2026-11-30")).toBe(6); // v4.0.8 corrections
    expect(byDate(rows2027, "last_updated_at").get("2026-12-13")).toBe(45); // v4.0.11 // v4.0.8: 20 more
    const verifiedDates = all.map((r) => r.last_verified_at).sort();
    expect(verifiedDates[0]).toBe("2026-11-07");
    expect(verifiedDates[verifiedDates.length - 1]).toBe("2026-12-13");
  });

  it("no duplicate IDs and no name+start_date duplicates", () => {
    expect(new Set(all.map((r) => r.event_id)).size).toBe(566);
    const keys = all.map((r) => `${String(r.event_name).toLowerCase().trim()}|${r.start_date}`);
    expect(new Set(keys).size).toBe(566);
  });
});

describe("v1.4.141 — validator catches bad data", () => {
  const good = rows2026.find((r) => r.event_id === "v-092")!; // Hyderabad, venue coords
  const cityRow = all.find((r) => r.coordinate_source === "city")!;

  it("accepts a clean row", () => {
    expect(validateEventRows([good], "test")).toEqual([]);
    expect(validateEventRows([cityRow], "test")).toEqual([]);
  });

  it("rejects a bad enum value", () => {
    const v = validateEventRows([{ ...good, date_precision: "exact" }], "test");
    expect(v.some((x) => x.field === "date_precision")).toBe(true);
    const v2 = validateEventRows([{ ...good, para_sport: 0 }], "test");
    expect(v2.some((x) => x.field === "para_sport")).toBe(true);
    const v3 = validateEventRows([{ ...good, sport_category: "Olympic Sports" }], "test");
    expect(v3.some((x) => x.field === "sport_category")).toBe(true);
  });

  it("rejects a missing required field", () => {
    const { event_name, ...rest } = good;
    expect(validateEventRows([rest], "test").some((x) => x.field === "event_name")).toBe(true);
  });

  it("rejects duplicate IDs and name+date duplicates", () => {
    expect(validateEventRows([good, good], "test").some((x) => x.field === "event_id")).toBe(true);
    expect(validateEventRows([good, { ...good, event_id: "v-999" }], "test").some((x) => x.field === "event_name")).toBe(true);
  });

  it("rejects a CROSS-VERIFIED label that fails the rubric", () => {
    const oneSource = { ...good, source_urls: ["https://example.org/one"] };
    expect(validateEventRows([oneSource], "test").some((x) => x.field === "verification_status")).toBe(true);
    const noOfficial = { ...good, official_event_url: null };
    expect(validateEventRows([noOfficial], "test").some((x) => x.field === "verification_status")).toBe(true);
  });

  it("rejects (0, 0) coordinates and a coordinate_source that does not match", () => {
    const zero = { ...good, latitude: 0, longitude: 0 };
    expect(validateEventRows([zero], "test").some((x) => x.field === "latitude")).toBe(true);
    const noSource = { ...good, coordinate_source: null };
    expect(validateEventRows([noSource], "test").some((x) => x.field === "coordinate_source")).toBe(true);
    const phantom = { ...good, latitude: null, longitude: null, coordinate_source: "venue" };
    expect(validateEventRows([phantom], "test").some((x) => x.field === "coordinate_source")).toBe(true);
  });
});

describe("v1.4.141 — map tier honesty (coordinate_source gate)", () => {
  const hub = all.map((r) => mapToHubEvent(r, TODAY));
  const vocab = buildHubVocabulary(hub);

  it("tier counts after the v1.4.146 fold: venue 20 / city 176 / state-hub 137 / state-capital 182 / unplottable 51 (v4.0.12)", () => {
    const res = resolveHubMapPoints(hub, vocab);
    // v4.0.5: postponed v-315 has no city/state and is unplottable.
    expect(res.tierCounts).toEqual({ venue: 20, city: 176, "state-hub": 137, // v4.0.12
       "state-capital": 182 });
    expect(res.points).toHaveLength(515); // v4.0.12
    expect(res.unplotted).toHaveLength(51); // v4.0.12
  });

  it("a city-enriched row resolves to the city tier, never the venue tier", () => {
    const cityEvent = hub.find((e) => e.coordinate_source === "city")!;
    expect(cityEvent.latitude).not.toBeNull();
    const point = resolveHubMapPoint(cityEvent, vocab)!;
    expect(point.tier).toBe("city");
    // Every venue-tier point is a venue-sourced row.
    const res = resolveHubMapPoints(hub, vocab);
    for (const p of res.points.filter((x) => x.tier === "venue")) {
      expect(p.event.coordinate_source).toBe("venue");
    }
    // Every city-tier point is a city-sourced row, or (v4.0.9: v-210,
    // whose BKC coordinates were removed) a null-sourced row plotted
    // by its published city name — never a venue-sourced row.
    for (const p of res.points.filter((x) => x.tier === "city")) {
      expect(["city", null]).toContain(p.event.coordinate_source ?? null);
    }
  });

  it("(0, 0) is never a venue pin", () => {
    expect(isIndiaVenueCoord(0, 0)).toBe(false);
    expect(isIndiaVenueCoord(0, 77)).toBe(false);
    expect(isIndiaVenueCoord(23, 0)).toBe(false);
    expect(isIndiaVenueCoord(17.3617, 78.4747)).toBe(true);
    const pune = hub.find((e) => e.city === "Pune")!;
    const zeroed = { ...pune, latitude: 0, longitude: 0, coordinate_source: "venue" as const };
    // Falls through to the city tier (Pune is in CITY_COORDS), not a venue pin.
    expect(resolveHubMapPoint(zeroed, vocab)?.tier).toBe("city");
    const nowhere = { ...pune, latitude: 0, longitude: 0, coordinate_source: "venue" as const, city: "Not published", state: "Not published" };
    expect(resolveHubMapPoint(nowhere, vocab)).toBeNull();
  });
});

describe("v1.4.141 — desk-article 404 SEO fix", () => {
  const deskRow = {
    slug: "test-desk-story",
    title: "Test Desk Story Beats Rivals 3-2",
    dek: "A test dek for the desk story.",
    body: "Body text.",
    paras: JSON.stringify(["Para one.", "Para two."]),
    image: null,
    published_at: "2026-11-28T10:00:00.000Z",
  };

  it("deskArticleSeo builds a 200 article page from the DB row", () => {
    const s = deskArticleSeo("/news/test-desk-story", deskRow);
    expect(s.status).toBe(200);
    expect(s.type).toBe("article");
    expect(s.title).toContain("Test Desk Story Beats Rivals 3-2");
    expect(s.h1).toBe("Test Desk Story Beats Rivals 3-2");
    expect(s.description).toContain("A test dek");
    expect(s.body).toEqual(["Para one.", "Para two."]);
    expect(s.crumbs).toEqual([["News", "/news"]]);
    expect(s.published).toBe("2026-11-28");
    // Imageless desk story falls back to the default hero.
    expect(s.image).toBe("/img/hero-javelin.webp");
    expect(s.jsonld?.[0]).toMatchObject({ "@type": "NewsArticle", headline: "Test Desk Story Beats Rivals 3-2" });
  });

  it("a /img/ image from the row is used as-is", () => {
    const s = deskArticleSeo("/news/test-desk-story", { ...deskRow, image: "/img/hockey.webp" });
    expect(s.image).toBe("/img/hockey.webp");
  });

  it("seoFor returns the desk article only when the row is passed in with a matching slug", () => {
    expect(seoFor("/news/test-desk-story").status).toBe(404);
    expect(seoFor("/news/test-desk-story", deskRow).status).toBe(200);
    expect(seoFor("/news/test-desk-story", deskRow).title).toContain("Test Desk Story");
    // A mismatched slug never leaks another article's SEO.
    expect(seoFor("/news/other-slug", deskRow).status).toBe(404);
    // A null row is the same as no row.
    expect(seoFor("/news/test-desk-story", null).status).toBe(404);
  });

  it("code-seeded articles are unchanged", () => {
    const first = ARTICLES[0];
    const s = seoFor(`/news/${first.slug}`);
    expect(s.status).toBe(200);
    expect(s.type).toBe("article");
    expect(s.title).toContain(first.title);
    // Passing a desk row does not override a seeded article.
    expect(seoFor(`/news/${first.slug}`, deskRow).title).toContain(first.title);
  });
});

describe("v1.4.141 — startup check + data-quality dashboard (throwaway DB)", () => {
  it("fails the check on an empty DB (no verified rows, all 566 missing)", () => {
    const r = syncCheckMod.checkEventsSync();
    expect(r.ok).toBe(false);
    expect(r.jsonTotal).toBe(566);
    expect(r.dbVerified).toBe(0);
    expect(r.missingIds).toHaveLength(566);
    expect(r.detail).toContain("MISMATCH");
  });

  it("refuses to start in production on a mismatch, warns only in dev", () => {
    const prev = process.env.NODE_ENV;
    const exitSpy = vi.spyOn(process, "exit").mockImplementation(((code?: unknown) => {
      throw new Error(`process.exit(${String(code)})`);
    }) as never);
    try {
      process.env.NODE_ENV = "production";
      expect(() => syncCheckMod.runEventsSyncCheck()).toThrow("process.exit(1)");
      process.env.NODE_ENV = "development";
      expect(syncCheckMod.runEventsSyncCheck()).toBe(false);
    } finally {
      exitSpy.mockRestore();
      process.env.NODE_ENV = prev;
    }
  });

  it("passes after both imports run (2026 then 2027)", () => {
    import2026.runImport(path.join(ROOT, "server/data/verified-events-2026.json"));
    import2027.runImport(path.join(ROOT, "server/data/verified-events-2027.json"));
    const r = syncCheckMod.checkEventsSync();
    expect(r.ok).toBe(true);
    expect(r.jsonTotal).toBe(566);
    expect(r.dbVerified).toBe(566);
    expect(r.missingIds).toEqual([]);
    expect(syncCheckMod.runEventsSyncCheck()).toBe(true);
  });

  it("the data-quality summary matches the measured JSONs", () => {
    const dq = adminMod.getDataQuality();
    expect(dq.total).toBe(566);
    expect(dq.verification).toEqual({ crossVerified: 272, confirmed: 294 }); // v4.0.12
    expect(dq.enumViolations).toBe(0);
    expect(dq.enumViolationDetails).toEqual([]);
    expect(dq.coordinates).toEqual({ venue: 20, city: 232, none: 314, withCoords: 252 }); // v4.0.12
    expect(dq.lastVerified.min?.slice(0, 10)).toBe("2026-11-07");
    expect(dq.lastVerified.max?.slice(0, 10)).toBe("2026-12-13");
    const coverage = new Map(dq.fieldCoverage.map((f) => [f.field, f.published]));
    expect(coverage.get("organizer")).toBe(562); // v4.0.12
    expect(coverage.get("venue")).toBe(380); // v4.0.12
    expect(coverage.get("official_event_url")).toBe(413); // v4.0.12
    expect(coverage.get("registration_deadline")).toBe(72); // v4.0.12
    // Rubric gaps: rows that cannot be CROSS-VERIFIED.
    expect(dq.sources.oneSource).toBe(121);
    expect(dq.sources.noOfficialUrl).toBe(153); // v4.0.12
  });

  it("the admin event list carries the freshness fields", () => {
    const rows = adminMod.listAdminEvents("", 5);
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) {
      expect(r).toHaveProperty("last_verified_at");
      expect(r).toHaveProperty("source_urls");
      expect(r).toHaveProperty("official_event_url");
    }
  });
});
