/**
 * v1.4.189 — dataset-validation fixes (server/data side).
 *
 * Covers the 16 server items from the dataset-validation review:
 * edition-count split (#3), qualified medal totals (#4),
 * cross-surface consistency assertions (#5), blocked-publication
 * markers gate (#7), scoped athlete medals (#9), ISO 8601
 * timestamps (#10), athlete photo credits (#11), 0,0 coordinates
 * → null (#16), export manifests (#19), fixtures metadata (#21),
 * schedule lifecycle / countdowns (#22), poll counters (#24),
 * poll updatedAt (#26), request-time updatedAt → stored time
 * (#14), article schema columns (#17), sources SSR methodology
 * (#20).
 *
 * Deliberately NOT asserted anywhere here: the Asian total = 864.
 * That figure is unresolved (DB Hangzhou 107 vs settled code
 * 106), so the tests assert consistency between surfaces and
 * that the disagreement is reported — never the 864 figure.
 *
 * DB tests run against a throwaway copy of the shipped data.db:
 * DATA_DIR is pointed at a fresh temp dir BEFORE any server
 * module is imported (dynamic imports), so the work tree's
 * data.db is never touched. The boot migrations (articles
 * columns, fan_polls updated_at, coordinates rebuild) run
 * against the copy on import, which is itself the migration
 * test.
 */
import { describe, it, expect, beforeAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { toIso8601Utc } from "../../shared/time-ist";
import { editionCounts, scopeOfGames, scopedAthleteMedals, MEDAL_TOTAL_KINDS } from "../../server/medal-scopes";
import { findBlockedMarker, scanBlockedMarkers, BLOCKED_MARKERS } from "../../server/blocked-markers";
import { blockedMarkerRule, quarantineCheck } from "../../server/quarantine";
import { classifyCountdown, buildCountdownsResponse, COUNTDOWN_END_DATES } from "../../server/schedule-data";
import { buildFixturesMeta } from "../../server/fixtures-meta";
import { buildExportManifest } from "../../server/export-manifest";
import { athletePhotoCredit, athletePhotoCreditCount } from "../../server/athlete-photo-credits";

const ROOT = path.resolve(__dirname, "../..");
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "v1-4-189-dataset-test-"));
process.env.DATA_DIR = tmpDir;

let app: any;
let storage: typeof import("../../server/storage");
let eventsStorageMod: typeof import("../../server/events-storage");
let seoMod: typeof import("../../server/seo");
let request: typeof import("supertest").default;

beforeAll(async () => {
  // Throwaway copy of the shipped DB (md5 87ce7b9d…): the boot
  // migrations run against this copy, never the work tree.
  fs.copyFileSync(path.join(ROOT, "data.db"), path.join(tmpDir, "data.db"));
  fs.copyFileSync(path.join(ROOT, "live_news_archive.json"), path.join(tmpDir, "live_news_archive.json"));
  const express = (await import("express")).default;
  request = (await import("supertest")).default;
  storage = await import("../../server/storage");
  eventsStorageMod = await import("../../server/events-storage");
  seoMod = await import("../../server/seo");
  const dynamic = await import("../../server/routes-dynamic");
  const liveRoutes = await import("../../server/routes-live");
  const scheduleRoutes = await import("../../server/routes-schedule");
  const eventsRoutes = await import("../../server/routes-events");
  const deskRoutes = await import("../../server/routes-desk");
  app = express();
  app.use(express.json({ limit: "64kb" }));
  app.use(express.urlencoded({ extended: false, limit: "64kb" }));
  dynamic.registerDynamicRoutes(app);
  liveRoutes.registerLiveRoutes(app, ((_req: any, _res: any, next: any) => next()) as any);
  scheduleRoutes.registerScheduleRoutes(app);
  eventsRoutes.registerEventsRoutes(app);
  deskRoutes.registerDeskRoutes(app);
});

const get = (url: string) => request(app).get(url);

/* ---------- #10: ISO 8601 timestamps ---------- */

describe("v1.4.189 #10 — ISO 8601 timestamps with timezone", () => {
  it("converts a naive SQLite datetime (UTC) to ISO with Z", () => {
    expect(toIso8601Utc("2026-10-30 19:48:59")).toBe("2026-10-30T19:48:59.000Z");
  });
  it("normalises an already-ISO timestamp, keeping its instant", () => {
    expect(toIso8601Utc("2026-10-30T19:48:59+05:30")).toBe("2026-10-30T14:18:59.000Z");
    expect(toIso8601Utc("2026-10-30T19:48:59Z")).toBe("2026-10-30T19:48:59.000Z");
  });
  it("never invents a time: date-only and unparseable values are null", () => {
    expect(toIso8601Utc("2026-10-30")).toBeNull();
    expect(toIso8601Utc("not a date")).toBeNull();
    expect(toIso8601Utc(null)).toBeNull();
    expect(toIso8601Utc(undefined)).toBeNull();
  });
});

/* ---------- #3: edition-count definitions ---------- */

describe("v1.4.189 #3 — edition counts, split four ways", () => {
  const rows = [
    { status: "concluded", total: 41 },
    { status: "concluded", total: 0 },
    { status: "dnp", total: 0 },
    { status: "upcoming", total: 0 },
  ];
  it("held = concluded + dnp; participated = concluded; with_medals = total > 0; dataset = all rows", () => {
    expect(editionCounts(rows)).toEqual({
      editions_held: 3,
      editions_india_participated: 2,
      editions_with_medals: 1,
      editions_in_dataset: 4,
    });
  });
  it("the upcoming placeholder counts in the dataset only", () => {
    expect(editionCounts([{ status: "upcoming", total: 0 }])).toEqual({
      editions_held: 0,
      editions_india_participated: 0,
      editions_with_medals: 0,
      editions_in_dataset: 1,
    });
  });
});

/* ---------- #9: scoped athlete medals ---------- */

describe("v1.4.189 #9 — scoped medal totals from the career record", () => {
  it("classifies Games values: Paralympics first (it contains 'Olympic')", () => {
    expect(scopeOfGames("Paralympics")).toBe("paralympic");
    expect(scopeOfGames("Asian Para Games")).toBe("paralympic");
    expect(scopeOfGames("Olympics")).toBe("three_games");
    expect(scopeOfGames("Asian Games")).toBe("three_games");
    expect(scopeOfGames("Commonwealth Games")).toBe("three_games");
    expect(scopeOfGames("World Athletics")).toBe("world_championships");
    expect(scopeOfGames("BWF World Championships")).toBe("world_championships");
    expect(scopeOfGames("National Games")).toBe("other");
    expect(scopeOfGames(null)).toBe("other");
  });
  it("splits a career record and reports the table-vs-career gap as unscoped, never invented", () => {
    const scoped = scopedAthleteMedals(
      [
        { games: "Olympics", medal: "G" },
        { games: "Olympics", medal: "S" },
        { games: "World Athletics", medal: "G" },
        { games: "Asian Games", medal: "G" },
        { games: "Commonwealth Games", medal: "G" },
        { games: "Asian Games", medal: "G" },
      ],
      { G: 5, S: 1, B: 0 },
    );
    expect(scoped.three_games).toEqual({ G: 4, S: 1, B: 0, total: 5 });
    expect(scoped.world_championships).toEqual({ G: 1, S: 0, B: 0, total: 1 });
    expect(scoped.paralympic).toEqual({ G: 0, S: 0, B: 0, total: 0 });
    expect(scoped.all_formats).toEqual({ G: 5, S: 1, B: 0, total: 6 });
    expect(scoped.unscoped_entries).toBe(0);
    // The hockey-team shape: stored 15, career lists 4.
    const team = scopedAthleteMedals(
      [
        { games: "Olympics", medal: "B" },
        { games: "Olympics", medal: "B" },
        { games: "Asian Games", medal: "G" },
        { games: "Asian Games", medal: "G" },
      ],
      { G: 10, S: 1, B: 4 },
    );
    expect(team.all_formats.total).toBe(4);
    expect(team.unscoped_entries).toBe(11);
  });
  it("ignores entries without a medal code", () => {
    const scoped = scopedAthleteMedals([{ games: "Olympics" }, { games: "Olympics", medal: "G" }], { G: 1, S: 0, B: 0 });
    expect(scoped.all_formats.total).toBe(1);
    expect(scoped.unscoped_entries).toBe(0);
  });
});

/* ---------- #7: blocked-publication markers ---------- */

describe("v1.4.189 #7 — blocked-publication markers gate", () => {
  it("finds every marker, case-insensitively, as a whole word where one applies", () => {
    for (const m of BLOCKED_MARKERS) {
      expect(findBlockedMarker(`Something ${m} here`)).toBe(m);
      expect(findBlockedMarker(`something ${m.toLowerCase()} here`)).toBe(m);
    }
    expect(findBlockedMarker("A clean event name")).toBeNull();
    expect(findBlockedMarker("")).toBeNull();
    expect(findBlockedMarker(null)).toBeNull();
    // Word-boundary: "todolist" is not TODO.
    expect(findBlockedMarker("todolist app")).toBeNull();
  });
  it("scans identifying fields only — venue TBD is an honest published state, not a marker", () => {
    expect(scanBlockedMarkers({ event: "Khelo India Para Games", venue: "TBD" })).toBeNull();
    expect(scanBlockedMarkers({ event: "TBD event", venue: "Delhi" })).toEqual({ field: "event", marker: "TBD" });
    expect(scanBlockedMarkers({ athlete: "re-check before publishing", sport: "Hockey" })).toEqual({
      field: "athlete",
      marker: "re-check before publishing",
    });
    expect(scanBlockedMarkers({ home: "Demo XI", away: "Sample Data FC" })).toEqual({ field: "away", marker: "sample data" });
  });
  it("quarantine rule 7 holds a marked feed row and passes a clean one", () => {
    expect(blockedMarkerRule({ kind: "medal", athlete: "TODO athlete", sport: "Hockey", event: "Final", games: "apg2026", date: "2026-10-20", medal: "G" })).toEqual({
      rule: "blocked-marker",
      reason: 'Field "athlete" contains blocked-publication marker "TODO".',
    });
    expect(blockedMarkerRule({ kind: "fixture", home: "Bengaluru FC", away: "Mumbai City", venue: "TBD", league: "isl", date: "2026-10-20", status: "scheduled" })).toBeNull();
    const held = quarantineCheck({ kind: "medal", athlete: "Lorem ipsum", sport: "Hockey", event: "Final", games: "apg2026", date: "2026-10-20", medal: "G" });
    expect(held?.rule).toBe("blocked-marker");
    const clean = quarantineCheck({ kind: "medal", athlete: "Neeraj Chopra", sport: "Athletics", event: "Javelin", games: "apg2026", date: "2026-10-20", medal: "G" });
    expect(clean).toBeNull();
  });
});

/* ---------- #22: schedule lifecycle / countdowns ---------- */

describe("v1.4.189 #22 — schedule lifecycle: completed is completed", () => {
  it("classifies from dates: past end = completed, in window = ongoing, future start = upcoming, no dates = tba", () => {
    expect(classifyCountdown("2026-10-18", "2026-10-24", "2026-12-08")).toBe("completed");
    expect(classifyCountdown("2026-10-18", "2026-10-24", "2026-10-20")).toBe("ongoing");
    expect(classifyCountdown("2028-07-14", "2028-07-30", "2026-12-08")).toBe("upcoming");
    expect(classifyCountdown(null, null, "2026-12-08")).toBe("tba");
    // No known end date: a started event is ongoing, never silently completed.
    expect(classifyCountdown("2026-10-18", null, "2026-12-08")).toBe("ongoing");
  });
  it("the shipped countdown list puts the Asian Para Games in completed, never upcoming at zero days", () => {
    const res = buildCountdownsResponse(
      [
        { t: "Asian Para Games", where: "Aichi-Nagoya, Japan", d: "18 to 24 October 2026", at: "2026-10-18T00:00:00+09:00" },
        { t: "Los Angeles 2028", where: "Olympic Games, USA", d: "14 to 30 July 2028", at: "2028-07-14T00:00:00-07:00" },
        { t: "Ahmedabad 2030", where: "Commonwealth Games, India", d: "Dates to be announced", at: null },
      ],
      "2026-12-08",
    );
    const countdowns = res.countdowns as { title: string; lifecycle: string; days_to_start: number | null }[];
    expect(countdowns.find((c) => c.title === "Asian Para Games")).toMatchObject({ lifecycle: "completed", days_to_start: null });
    expect(countdowns.find((c) => c.title === "Los Angeles 2028")).toMatchObject({ lifecycle: "upcoming" });
    expect((countdowns.find((c) => c.title === "Los Angeles 2028")!.days_to_start as number)).toBeGreaterThan(500);
    expect(countdowns.find((c) => c.title === "Ahmedabad 2030")).toMatchObject({ lifecycle: "tba", days_to_start: null });
    expect(res.upcoming).toEqual(["Los Angeles 2028"]);
    expect(res.completed).toEqual(["Asian Para Games"]);
    expect(COUNTDOWN_END_DATES["Asian Para Games"]).toBe("2026-10-24");
  });
});

/* ---------- #21: fixtures metadata ---------- */

describe("v1.4.189 #21 — fixtures metadata: valid-empty vs failed-feed", () => {
  const now = new Date("2026-12-08T00:00:00Z").getTime();
  it("healthy feed with rows: ok, not stale when the last success is fresh", () => {
    const meta = buildFixturesMeta({
      fixtures: [{ ingested_at: "2026-12-07 10:00:00" }],
      feedLog: [{ error: null, created: "2026-12-07 10:00:00" }],
      feedConfigured: true,
      now,
    });
    expect(meta.status).toBe("ok");
    expect(meta.stale).toBe(false);
    expect(meta.ingested_at).toBe("2026-12-07T10:00:00.000Z");
    expect(meta.last_success).toBe("2026-12-07T10:00:00.000Z");
    expect(meta.error).toBeNull();
  });
  it("healthy feed, no rows: empty, not an error — the valid-empty shape", () => {
    const meta = buildFixturesMeta({
      fixtures: [],
      feedLog: [{ error: null, created: "2026-12-07 23:00:00" }],
      feedConfigured: true,
      now,
    });
    expect(meta.status).toBe("empty");
    expect(meta.stale).toBe(false);
    expect(meta.error).toBeNull();
  });
  it("latest run failed: error, stale, and the error is surfaced", () => {
    const meta = buildFixturesMeta({
      fixtures: [{ ingested_at: "2026-12-01 10:00:00" }],
      feedLog: [
        { error: "Feed returned 500", created: "2026-12-08 00:00:00" },
        { error: null, created: "2026-12-01 10:00:00" },
      ],
      feedConfigured: true,
      now,
    });
    expect(meta.status).toBe("error");
    expect(meta.stale).toBe(true);
    expect(meta.error).toBe("Feed returned 500");
    expect(meta.last_success).toBe("2026-12-01T10:00:00.000Z");
  });
  it("no feed ingest ever recorded: stale with no last success, but rows still served as ok", () => {
    const meta = buildFixturesMeta({ fixtures: [{ ingested_at: null, created: "2026-10-30 19:48:59" }], feedLog: [], feedConfigured: false, now });
    expect(meta.status).toBe("ok");
    expect(meta.stale).toBe(true);
    expect(meta.last_success).toBeNull();
    expect(meta.error).toBeNull();
  });
});

/* ---------- #19: export manifest ---------- */

describe("v1.4.189 #19 — stable export manifest", () => {
  it("describes fields, counts, generated-at and version", () => {
    const m = buildExportManifest({
      version: "1.4.189",
      generatedAt: "2026-12-08T00:00:00.000Z",
      csvFields: ["Event ID", "Event Name"],
      csvRows: 566,
      icsEvents: 565,
    });
    expect(m.version).toBe("1.4.189");
    expect(m.generated_at).toBe("2026-12-08T00:00:00.000Z");
    expect(m.exports.csv.fields).toEqual(["Event ID", "Event Name"]);
    expect(m.exports.csv.rows).toBe(566);
    expect(m.exports.ics.events).toBe(565);
    expect(m.exports.csv.url).toBe("/api/events/export/csv");
    expect(m.exports.ics.url).toBe("/api/events/export/ics");
  });
});

/* ---------- #11: athlete photo credits ---------- */

describe("v1.4.189 #11 — athlete photo credits from the library file", () => {
  it("covers 1,100 slugs and returns the stored credit, licence and source", () => {
    expect(athletePhotoCreditCount()).toBe(1100);
    const c = athletePhotoCredit("neeraj-chopra");
    expect(c?.licence).toBe("CC BY-SA 4.0");
    expect(c?.credit).toContain("Anass Sedrati");
    expect(c?.file).toBe("/img/real-neeraj-chopra.webp");
  });
  it("a slug with no credit stays credit-less — null, never invented", () => {
    expect(athletePhotoCredit("indian-mens-hockey-team")).toBeNull();
    expect(athletePhotoCredit("no-such-athlete")).toBeNull();
    expect(athletePhotoCredit(null)).toBeNull();
  });
});

/* ---------- #20: sources SSR methodology ---------- */

describe("v1.4.189 #20 — sources methodology sections (SSR)", () => {
  it("covers all six sections, with the discrepancy computed from stored sums, not asserted", () => {
    const paras = seoMod.sourcesMethodologyParagraphs({
      verifiedEvents: 566,
      eventsWithoutCoordinates: 200,
      athletesInDirectoryApi: 6,
      rosterRows: 3619,
      medalSums: { olympics: 41, asianGames: 864, commonwealthGames: 563 },
      canonicalPin: { olympics: 41, asianGames: 864, commonwealthGames: 602 },
      lastIngestAt: "2026-12-07T10:00:00.000Z",
    });
    expect(paras.length).toBe(6);
    expect(paras[0]).toMatch(/^Source hierarchy/);
    expect(paras[1]).toMatch(/^Medal counting rules/);
    expect(paras[1]).toContain("team gold counts once");
    expect(paras[2]).toMatch(/^Data completeness/);
    expect(paras[2]).toContain("566 events");
    expect(paras[3]).toMatch(/^Last successful checks/);
    expect(paras[3]).toContain("2026-12-07T10:00:00.000Z");
    expect(paras[4]).toMatch(/^Known discrepancies/);
    expect(paras[4]).toContain("Commonwealth Games editions sum to 563 against the pinned 602");
    expect(paras[5]).toMatch(/^Correction policy/);
  });
  it("reports no discrepancies when the stored sums match the pin", () => {
    const paras = seoMod.sourcesMethodologyParagraphs({
      verifiedEvents: 566,
      eventsWithoutCoordinates: 0,
      athletesInDirectoryApi: 6,
      rosterRows: 3619,
      medalSums: { olympics: 41, asianGames: 864, commonwealthGames: 602 },
      canonicalPin: { olympics: 41, asianGames: 864, commonwealthGames: 602 },
      lastIngestAt: null,
    });
    const known = paras.find((p) => p.startsWith("Known discrepancies"))!;
    expect(known).toContain("None: the stored edition sums match");
    expect(paras.some((p) => p.startsWith("Last successful checks"))).toBe(false);
  });
});

/* ---------- Boot migrations on the throwaway DB copy ---------- */

describe("v1.4.189 migrations — boot code on a copy of the shipped DB", () => {
  it("#16: latitude/longitude are nullable and the 315 (0,0) rows are NULL (v4.0.12)", () => {
    const info = storage.sqlite
      .prepare("PRAGMA table_info(events_2026)")
      .all() as { name: string; notnull: number }[];
    expect(info.find((c) => c.name === "latitude")?.notnull).toBe(0);
    expect(info.find((c) => c.name === "longitude")?.notnull).toBe(0);
    const nulled = (storage.sqlite.prepare("SELECT COUNT(*) n FROM events_2026 WHERE latitude IS NULL AND longitude IS NULL").get() as { n: number }).n;
    expect(nulled).toBe(315); // v4.0.12: 314 verified rows without coords + 1 seed row // v4.0.11: v-165 coords removed
    const zeroes = (storage.sqlite.prepare("SELECT COUNT(*) n FROM events_2026 WHERE latitude = 0 AND longitude = 0").get() as { n: number }).n;
    expect(zeroes).toBe(0);
    const total = (storage.sqlite.prepare("SELECT COUNT(*) n FROM events_2026").get() as { n: number }).n;
    expect(total).toBe(634);
  });
  it("#16: the rebuild kept every row and all five indexes", () => {
    const indexes = storage.sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'events_2026'")
      .all() as { name: string }[];
    for (const idx of ["idx_events_dates", "idx_events_state", "idx_events_sport", "idx_events_category", "idx_events_status"]) {
      expect(indexes.map((i) => i.name)).toContain(idx);
    }
    expect(eventsStorageMod.eventsStorage.getById("v-322")?.event_name).toBeTruthy();
  });
  it("#16: re-running the migration is a no-op", () => {
    eventsStorageMod.ensureEventsSchema();
    const nulled = (storage.sqlite.prepare("SELECT COUNT(*) n FROM events_2026 WHERE latitude IS NULL AND longitude IS NULL").get() as { n: number }).n;
    expect(nulled).toBe(315); // v4.0.12: 314 verified rows without coords + 1 seed row // v4.0.11: v-165 coords removed
  });
  it("#17: the seven article columns exist and existing rows stay NULL", () => {
    const info = storage.sqlite.prepare("PRAGMA table_info(articles)").all() as { name: string }[];
    for (const col of ["standfirst", "sport", "reporting_mode", "sources", "image_type", "image_credit", "correction_state"]) {
      expect(info.map((c) => c.name)).toContain(col);
    }
    const row = storage.sqlite.prepare("SELECT standfirst, sport, reporting_mode, sources, image_type, image_credit, correction_state FROM articles LIMIT 1").get() as Record<string, unknown>;
    expect(Object.values(row)).toEqual([null, null, null, null, null, null, null]);
    expect((storage.sqlite.prepare("SELECT COUNT(*) n FROM articles").get() as { n: number }).n).toBe(7);
  });
  it("#26: fan_polls.updated_at exists and is backfilled from created_at", () => {
    const info = storage.sqlite.prepare("PRAGMA table_info(fan_polls)").all() as { name: string }[];
    expect(info.map((c) => c.name)).toContain("updated_at");
    const polls = storage.sqlite.prepare("SELECT id, created_at, updated_at FROM fan_polls WHERE status = 'active' ORDER BY id").all() as { id: number; created_at: string; updated_at: string }[];
    expect(polls.length).toBe(2);
    for (const p of polls) expect(p.updated_at).toBe(p.created_at);
  });
  it("#26: a vote moves updated_at to the vote time (last vote, not request time)", () => {
    // A throwaway poll, so the shipped polls' vote totals stay untouched.
    storage.fanInteractiveStorage.upsertPoll({
      title: "Test poll — dataset validation",
      category: "Test",
      options_json: JSON.stringify(["A", "B"]),
      votes_json: "{}",
      closes_at: null,
      status: "active",
    });
    const before = storage.sqlite
      .prepare("SELECT id, created_at, updated_at FROM fan_polls WHERE title = ?")
      .get("Test poll — dataset validation") as { id: number; created_at: string; updated_at: string };
    expect(before.updated_at).toBe(before.created_at);
    try {
      // Pin the poll's clock to a fixed past time first: the vote
      // itself lands in the same second as the insert above, so
      // without this the before/after strings would be identical.
      storage.sqlite
        .prepare("UPDATE fan_polls SET created_at = '2026-10-30 19:48:59', updated_at = '2026-10-30 19:48:59' WHERE id = ?")
        .run(before.id);
      expect(storage.fanInteractiveStorage.recordVote(before.id, `test-hash-${Date.now()}`, 0)).toBe(true);
      const after = storage.sqlite
        .prepare("SELECT updated_at FROM fan_polls WHERE id = ?")
        .get(before.id) as { updated_at: string };
      expect(after.updated_at).not.toBe("2026-10-30 19:48:59");
      expect(toIso8601Utc(after.updated_at)).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    } finally {
      storage.sqlite.prepare("DELETE FROM fan_polls WHERE id = ?").run(before.id);
    }
  });
  it("#16: upsert stores a (0,0) pair as NULL, never as 0,0", () => {
    const ev: any = {
      event_id: "v-999-test",
      event_name: "Test Event No Coords",
      official_event_name: null,
      sport: "Athletics",
      discipline: null,
      sport_category: "Test",
      event_type: null,
      competition_level: "National",
      gender_category: null,
      age_category: null,
      para_sport: 0,
      international_or_domestic: "Domestic",
      start_date: "2027-01-01",
      end_date: "2027-01-01",
      date_precision: "EXACT",
      date_status: "CONFIRMED",
      country: "India",
      state_or_union_territory: "Delhi",
      city: "Delhi",
      district: null,
      venue: null,
      venue_address: null,
      latitude: 0,
      longitude: 0,
      coordinate_source: null,
      organizer: null,
      governing_federation: null,
      event_description: null,
      competition_format: null,
      registration_url: null,
      official_event_url: null,
      source_urls: "[]",
      verification_status: "CONFIRMED",
      last_verified_at: "2026-12-08T00:00:00.000Z",
      event_status: "UPCOMING",
      price_or_registration_fee: null,
      registration_deadline: null,
      follow_or_participate: null,
      recurring_event: 0,
      expected_participants: null,
      national_or_international_significance: null,
      data_completeness: 1,
      last_updated_at: "2026-12-08T00:00:00.000Z",
    };
    eventsStorageMod.eventsStorage.upsert(ev);
    const stored = eventsStorageMod.eventsStorage.getById("v-999-test")!;
    expect(stored.latitude).toBeNull();
    expect(stored.longitude).toBeNull();
    eventsStorageMod.eventsStorage.remove("v-999-test");
  });
});

/* ---------- #5: cross-surface consistency, over HTTP ---------- */

describe("v1.4.189 #5 — cross-surface consistency (HTTP, shipped data)", () => {
  it("medals overview: grand = sum of the Games totals; per-game totals = history sums (never the 864 figure)", async () => {
    const overview = (await get("/api/medals/overview").expect(200)).body;
    expect(overview.national_event_medal_total).toBe(overview.total_medals);
    expect(overview.medal_total_kind).toBe(MEDAL_TOTAL_KINDS.nationalEvent);
    expect(overview.totals.grandTotal.total).toBe(
      overview.totals.olympics.total + overview.totals.asianGames.total + overview.totals.commonwealth.total,
    );
    expect(overview.national_event_medal_total).toBe(overview.totals.grandTotal.total);
    for (const [type, key] of [["olympics", "olympics"], ["asian-games", "asianGames"], ["commonwealth", "commonwealth"]] as const) {
      const history = (await get(`/api/medals/history/${type}`).expect(200)).body;
      const historySum = history.editions.reduce((t: number, e: any) => t + e.g + e.s + e.b, 0);
      expect(historySum).toBe(overview.totals[key].total);
      expect(history.edition_counts).toEqual(overview.counts.editions[key]);
      expect(history.count).toBe(history.edition_counts.editions_in_dataset);
    }
    // Edition splits from the shipped rows (structural counts, not medal figures).
    expect(overview.counts.editions.asianGames).toEqual({
      editions_held: 20,
      editions_india_participated: 20,
      editions_with_medals: 20,
      editions_in_dataset: 21,
    });
    expect(overview.counts.editions.commonwealth).toEqual({
      editions_held: 22,
      editions_india_participated: 18,
      editions_with_medals: 16,
      editions_in_dataset: 24,
    });
    expect(overview.counts.editions.olympics).toEqual({
      editions_held: 29,
      editions_india_participated: 26,
      editions_with_medals: 20,
      editions_in_dataset: 30,
    });
    expect(overview.counts.editions.grand).toEqual({
      editions_held: 71,
      editions_india_participated: 64,
      editions_with_medals: 56,
      editions_in_dataset: 75,
    });
    // The disagreement is REPORTED, not forced: the Commonwealth
    // editions table sums short of the canonical pin, so the
    // overview is provisional and names the gap.
    expect(overview.provenance.confidence).toBe("provisional");
    expect(overview.provenance.note).toContain("Commonwealth Games total is under reconciliation");
    expect(overview.overview.find((o: any) => o.key === "cwg").provenance.confidence).toBe("provisional");
  });
  it("athletes: list and profile agree on scoped totals, credits and ISO updatedAt", async () => {
    const list = (await get("/api/athletes?limit=200").expect(200)).body;
    expect(list.total).toBe(6);
    expect(list.updatedAt).toBe("2026-10-30T19:48:59.000Z");
    for (const a of list.athletes) {
      const profile = (await get(`/api/athletes/${a.slug}`).expect(200)).body.athlete;
      expect(profile.medals).toEqual(a.medals);
      expect(profile.medals.athlete_medal_entries_total).toBe(profile.medals.total);
      expect(profile.medals.medal_total_kind).toBe(MEDAL_TOTAL_KINDS.athleteEntries);
      expect(profile.updatedAt).toBe("2026-10-30T19:48:59.000Z");
      expect(profile.medals.scoped.all_formats.total + profile.medals.scoped.unscoped_entries).toBe(profile.medals.total);
    }
    const neeraj = list.athletes.find((a: any) => a.slug === "neeraj-chopra");
    expect(neeraj.medals.scoped.three_games.total).toBe(5);
    expect(neeraj.medals.scoped.world_championships.total).toBe(1);
    expect(neeraj.medals.scoped.all_formats.total).toBe(6);
    expect(neeraj.medals.scoped.unscoped_entries).toBe(0);
    expect(neeraj.photo?.licence).toBe("CC BY-SA 4.0");
    const team = list.athletes.find((a: any) => a.slug === "indian-mens-hockey-team");
    expect(team.medals.scoped.all_formats.total).toBe(4);
    expect(team.medals.scoped.unscoped_entries).toBe(11);
    expect(team.photo).toBeNull();
  });
  it("events: directory, manifest and CSV agree; no event carries 0,0", async () => {
    const dir = (await get("/api/events/directory").expect(200)).body;
    expect(dir.events.length).toBe(dir.total);
    expect(dir.events.some((e: any) => e.latitude === 0 && e.longitude === 0)).toBe(false);
    expect(dir.events.some((e: any) => e.latitude === null && e.longitude === null)).toBe(true);
    const manifest = (await get("/api/events/export/manifest").expect(200)).body;
    expect(manifest.version).toBe("1.4.189");
    expect(manifest.exports.csv.rows).toBe(dir.total);
    expect(manifest.exports.csv.fields).toHaveLength(21);
    expect(manifest.exports.csv.fields[0]).toBe("Event ID");
    expect(manifest.generated_at).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    const csvRes = await get("/api/events/export/csv").expect(200);
    const csvLines = String(csvRes.text).split("\r\n").filter(Boolean);
    expect(csvLines.length - 1).toBe(manifest.exports.csv.rows);
    expect(csvLines[0]).toContain("Event ID");
  });
  it("fixtures: metadata distinguishes valid-empty from failed-feed; schedule count equals the table count", async () => {
    // /api/fixtures without a league keeps only rows dated from
    // yesterday on — all 21 shipped fixtures are Oct 2026, so the
    // unfiltered endpoint is honestly EMPTY today (the D-005
    // mechanism), not broken: status "empty", no error.
    const fx = (await get("/api/fixtures").expect(200)).body;
    expect(fx.fixtures.length).toBe(0);
    expect(fx.reported_only).toBe(true);
    expect(fx.meta.status).toBe("empty");
    expect(fx.meta.error).toBeNull();
    // Shipped DB: no feed_log rows ever — stale, no last success,
    // rows still served where the query reaches them.
    expect(fx.meta.stale).toBe(true);
    expect(fx.meta.last_success).toBeNull();
    expect(fx.meta.feed_configured).toBe(false);
    // With a league the date filter does not apply: 17 stored
    // `isl` rows, served as ok with ISO ingest times.
    const isl = (await get("/api/fixtures?league=isl").expect(200)).body;
    expect(isl.fixtures.length).toBe(17);
    expect(isl.meta.status).toBe("ok");
    for (const f of isl.fixtures) {
      expect(f.ingested_at === null || /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(f.ingested_at)).toBe(true);
    }
    // The schedule endpoint reads every fixture row: 21, the
    // table count. (Its count and the unfiltered /api/fixtures
    // count differ by design — the fixtures endpoint answers
    // "recent", the schedule answers "all" — recorded here, not
    // forced to agree.)
    const dbCount = (storage.sqlite.prepare("SELECT COUNT(*) n FROM fixtures").get() as { n: number }).n;
    expect(dbCount).toBe(21);
    const sched = (await get("/api/schedule?window=all").expect(200)).body;
    expect(sched.count).toBe(21);
  });
  it("polls: 2 real polls, demo never counted, updatedAt is the stored time", async () => {
    const polls = (await get("/api/fan/polls").expect(200)).body;
    expect(polls.count).toBe(2);
    expect(polls.active_real_polls).toBe(2);
    expect(polls.demo_polls).toBe(0);
    expect(JSON.stringify(polls)).not.toContain("demoVotes");
    expect(polls.updatedAt).toBe("2026-10-30T19:48:59.000Z");
    expect(polls.updated_at).toBe("2026-10-30T19:48:59.000Z");
    expect(polls.polls[0].demo).toBe(false);
    const votes = Object.fromEntries(polls.polls.map((p: any) => [p.id, p.total_votes]));
    expect(votes[21]).toBe(494);
    expect(votes[22]).toBe(545);
  });
  it("countdowns: the Asian Para Games is completed, never upcoming at zero days", async () => {
    const res = (await get("/api/schedule/countdowns").expect(200)).body;
    const apg = res.countdowns.find((c: any) => c.title === "Asian Para Games");
    expect(apg.lifecycle).toBe("completed");
    expect(apg.days_to_start).toBeNull();
    expect(apg.end_date).toBe("2026-10-24");
    expect(res.upcoming).toEqual(["Los Angeles 2028"]);
    expect(res.completed).toEqual(["Asian Para Games"]);
  });
  it("updatedAt is stable across requests — it is stored time, not request time", async () => {
    const a = (await get("/api/medals/overview").expect(200)).body;
    const b = (await get("/api/medals/overview").expect(200)).body;
    expect(a.updatedAt).toBe(b.updatedAt);
    expect(a.updatedAt).not.toBeNull();
    const p1 = (await get("/api/fan/polls").expect(200)).body;
    const p2 = (await get("/api/fan/polls").expect(200)).body;
    expect(p1.updatedAt).toBe(p2.updatedAt);
  });
  it("articles: the seven schema columns are exposed, NULL on shipped rows", async () => {
    const published = storage.articlesStorage.list("published", 1);
    expect(published.length).toBeGreaterThan(0);
    const slug = (published[0] as any).slug;
    const res = (await get(`/api/articles/${slug}`).expect(200)).body.article;
    for (const col of ["standfirst", "sport", "reporting_mode", "sources", "image_type", "image_credit", "correction_state"]) {
      expect(res).toHaveProperty(col);
      expect(res[col]).toBeNull();
    }
    expect(res.published_at).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
  });
  it("#7 gate: no blocked marker in the shipped articles or feed tables", () => {
    const articles = storage.sqlite.prepare("SELECT title, dek, body FROM articles").all() as Record<string, string>[];
    for (const row of articles) {
      for (const field of ["title", "dek", "body"]) {
        expect(findBlockedMarker(row[field])).toBeNull();
      }
    }
    const fixtures = storage.sqlite.prepare("SELECT home, away, league FROM fixtures").all() as Record<string, string>[];
    for (const row of fixtures) {
      expect(scanBlockedMarkers(row)).toBeNull();
    }
    // The events directory's TBDs live only in notes/venue —
    // honest published states, never in an event name.
    const named = storage.sqlite.prepare("SELECT COUNT(*) n FROM events_2026 WHERE event_name LIKE '%TBD%'").get() as { n: number };
    expect(named.n).toBe(0);
  });
});
