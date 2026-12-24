/**
 * v1.4.188 — server-side items D + E + H.
 *
 * D: schedule / leagues APIs (spec 189 item 2) — pure builders in
 *    server/schedule-data.ts plus live HTTP checks against the
 *    fixtures table in this copy's data.db (read-only GETs).
 * E: score templates (spec 189 item 7) — shared/score-templates.ts
 *    plus the quarantine score-json rule.
 * H: corrections-log admin shape (spec 188 item 10) — storage
 *    functions on 185's `corrections` table plus the public POST
 *    target_type, covered at storage level and over HTTP for the
 *    public route. The admin resolve endpoint is covered at storage
 *    level + by source assertion (it needs a live admin token over
 *    HTTP, which this file does not mint).
 *
 * NOTE: importing server/storage.ts boots this copy's data.db and
 * runs its idempotent migrations (ingested_at / score_json /
 * corrections columns). The suite restores data.db from base
 * afterwards; the corrections rows created here are deleted in
 * afterEach so no test data survives even before that restore.
 */
import { describe, it, expect, afterEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import express from "express";
import request from "supertest";
import { parseScoreJson, isValidScoreJson, renderFixtureScore } from "../../shared/score-templates";
import {
  normalizeLeagueSlug,
  leagueMetaFor,
  isKnownLeagueSlug,
  publicFixture,
  scheduleWindowBounds,
  parseScheduleWindow,
  filterSchedule,
  groupFixturesByDate,
  buildScheduleResponse,
  buildLeaguesResponse,
  buildLeagueDetail,
  NO_UPCOMING_NOTE,
  NO_FIXTURES_NOTE,
  type FixtureRow,
} from "../../server/schedule-data";
import { quarantineCheck, scoreJsonRule } from "../../server/quarantine";
import { registerScheduleRoutes } from "../../server/routes-schedule";
import { registerPublicRoutes } from "../../server/routes-public";
import { corrections, sqlite } from "../../server/storage";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");

const row = (over: Partial<FixtureRow>): FixtureRow => ({
  id: 1,
  league: "isl",
  date: "2026-10-10",
  time: "17:00",
  home: "Bengaluru FC",
  away: "Sporting Club Delhi",
  venue: "Kanteerava Stadium, Bengaluru",
  home_score: null,
  away_score: null,
  status: "scheduled",
  score_json: null,
  source: "Official ISL Schedule & TheSportsDB",
  source_url: null,
  ingested_at: "2026-10-30T19:49:06.001Z",
  ...over,
});

/* A synthetic set mirroring the real fixtures table: 17 seeded `isl`
   rows + 4 ingested `Indian Super League` rows, all Oct 2026. */
const syntheticRows = (): FixtureRow[] => [
  row({ id: 1, date: "2026-10-10", home: "Bengaluru FC", away: "Sporting Club Delhi" }),
  row({ id: 2, date: "2026-10-18", home: "Mohun Bagan SG", away: "Kerala Blasters", status: "final", home_score: 3, away_score: 2 }),
  row({ id: 3, date: "2026-10-10", home: "Bengaluru FC", away: "Sporting Club Delhi", league: "Indian Super League", status: "final", home_score: 2, away_score: 1 }),
  row({ id: 4, date: "2026-10-31", home: "East Bengal FC", away: "NorthEast United FC", league: "Indian Super League" }),
];

describe("v1.4.188 (D) — league normalisation", () => {
  it("folds the provider's full name into the isl slug", () => {
    expect(normalizeLeagueSlug("Indian Super League")).toBe("isl");
    expect(normalizeLeagueSlug("isl")).toBe("isl");
    expect(normalizeLeagueSlug("ISL")).toBe("isl");
    expect(normalizeLeagueSlug("pkl")).toBe("pkl");
  });

  it("knows the four ingest leagues and their sports", () => {
    expect(leagueMetaFor("isl")).toEqual({ slug: "isl", name: "Indian Super League", sport: "football" });
    expect(leagueMetaFor("pkl")?.sport).toBe("kabaddi");
    expect(leagueMetaFor("hil")?.sport).toBe("hockey");
    expect(leagueMetaFor("whil")?.name).toBe("Women's Hockey India League");
    expect(leagueMetaFor("ipl")).toBeNull();
    expect(isKnownLeagueSlug("whil")).toBe(true);
    expect(isKnownLeagueSlug("epl")).toBe(false);
  });

  it("publicFixture normalises the league and renders the score", () => {
    const f = publicFixture(row({ league: "Indian Super League", status: "final", home_score: 2, away_score: 1 }));
    expect(f.league).toBe("isl");
    expect(f.league_name).toBe("Indian Super League");
    expect(f.sport).toBe("football");
    expect(f.score_display).toBe("2–1");
    expect(f.score_format).toBe("generic");
  });
});

describe("v1.4.188 (D) — schedule windows and filters", () => {
  it("uses the true 7-day window (today + 6 days)", () => {
    expect(scheduleWindowBounds("week", "2026-12-07")).toEqual(["2026-12-07", "2026-12-13"]);
    expect(scheduleWindowBounds("today", "2026-12-07")).toEqual(["2026-12-07", "2026-12-07"]);
    expect(scheduleWindowBounds("tomorrow", "2026-12-07")).toEqual(["2026-12-08", "2026-12-08"]);
    expect(parseScheduleWindow("bogus")).toBe("week");
    expect(parseScheduleWindow("today")).toBe("today");
  });

  it("groups by IST date and filters by window, league, sport and status", () => {
    const rows = syntheticRows();
    // All rows are Oct 2026: the Dec week window is honestly empty.
    expect(filterSchedule(rows, { window: "week" }, "2026-12-07")).toEqual([]);
    const all = filterSchedule(rows, { window: "all" }, "2026-12-07");
    expect(all).toHaveLength(4);
    expect(filterSchedule(rows, { window: "all", league: "Indian Super League" }, "2026-12-07")).toHaveLength(4);
    expect(filterSchedule(rows, { window: "all", sport: "football" }, "2026-12-07")).toHaveLength(4);
    expect(filterSchedule(rows, { window: "all", sport: "kabaddi" }, "2026-12-07")).toHaveLength(0);
    expect(filterSchedule(rows, { window: "all", status: "final" }, "2026-12-07")).toHaveLength(2);
    const grouped = groupFixturesByDate(all);
    expect(grouped.map((g) => g.date)).toEqual(["2026-10-10", "2026-10-18", "2026-10-31"]);
    expect(grouped[0].fixtures).toHaveLength(2);
  });

  it("buildScheduleResponse carries real freshness, never request time", () => {
    const res = buildScheduleResponse(syntheticRows(), { window: "all" }, "2026-12-07");
    expect(res.count).toBe(4);
    expect(res.updated_at).toBe("2026-10-30T19:49:06.001Z");
    expect(res.note).toBeUndefined();
    const empty = buildScheduleResponse(syntheticRows(), { window: "week" }, "2026-12-07");
    expect(empty.count).toBe(0);
    expect(empty.note).toBe("No fixtures in the current feed for this window.");
  });
});

describe("v1.4.188 (D) — leagues roll-up", () => {
  it("lists only leagues with real fixtures, merging the two ISL spellings", () => {
    const res = buildLeaguesResponse(syntheticRows(), "2026-12-07") as { leagues: any[] };
    expect(res.leagues).toHaveLength(1);
    const isl = res.leagues[0];
    expect(isl.slug).toBe("isl");
    expect(isl.fixture_count).toBe(4);
    expect(isl.upcoming_count).toBe(0);
    expect(isl.next_fixture).toBeNull();
    expect(isl.note).toBe(NO_UPCOMING_NOTE);
    // Latest result is the most recent final: 18 Oct, 3–2.
    expect(isl.latest_result.home).toBe("Mohun Bagan SG");
    expect(isl.latest_result.score_display).toBe("3–2");
    expect(isl.source).toBe("Official ISL Schedule & TheSportsDB");
  });

  it("league detail for a known league with no fixtures is an honest empty state", () => {
    const detail = buildLeagueDetail(syntheticRows(), "pkl", "2026-12-07") as any;
    expect(detail.slug).toBe("pkl");
    expect(detail.fixture_count).toBe(0);
    expect(detail.fixtures).toEqual([]);
    expect(detail.note).toBe(NO_FIXTURES_NOTE);
    expect(buildLeagueDetail(syntheticRows(), "epl", "2026-12-07")).toBeNull();
  });
});

describe("v1.4.188 (E) — score_json templates", () => {
  it("parses every documented format", () => {
    expect(parseScoreJson('{"format":"sets","sets":[[21,15],[21,12]]}')).toEqual({
      ok: true, value: { format: "sets", sets: [[21, 15], [21, 12]] },
    });
    expect(parseScoreJson('{"format":"cricket","home":{"runs":186,"wickets":4,"overs":"20"},"away":{"runs":182,"wickets":7,"overs":"20"}}').ok).toBe(true);
    expect(parseScoreJson('{"format":"athletics","result":"10.23s","rank":1}').ok).toBe(true);
    expect(parseScoreJson('{"format":"shooting","score":579,"rank":10}').ok).toBe(true);
    expect(parseScoreJson('{"format":"combat","method":"KO","round":2}').ok).toBe(true);
    expect(parseScoreJson('{"format":"weightlifting","total_kg":202}').ok).toBe(true);
    expect(parseScoreJson('{"format":"archery","home_points":6,"away_points":2}').ok).toBe(true);
    expect(parseScoreJson('{"format":"generic"}').ok).toBe(true);
  });

  it("rejects malformed, mistyped and out-of-range score_json", () => {
    expect(isValidScoreJson(null)).toBe(false);
    expect(isValidScoreJson("")).toBe(false);
    expect(isValidScoreJson("not json")).toBe(false);
    expect(isValidScoreJson("[1,2]")).toBe(false);
    expect(isValidScoreJson('{"format":"nope"}')).toBe(false);
    expect(isValidScoreJson('{"format":"sets","sets":[[21]]}')).toBe(false);
    expect(isValidScoreJson('{"format":"sets","sets":[[21,15],[21,"x"]]}')).toBe(false);
    expect(isValidScoreJson('{"format":"cricket","home":{"runs":186}}')).toBe(false);
    expect(isValidScoreJson('{"format":"shooting","score":"579"}')).toBe(false);
    expect(isValidScoreJson('{"format":"weightlifting"}')).toBe(false);
    expect(isValidScoreJson('{"format":"archery"}')).toBe(false);
  });

  it("renders templates, falls back to generic, never crashes", () => {
    expect(renderFixtureScore({ status: "final", score_json: '{"format":"sets","sets":[[21,15],[21,12]]}' })).toEqual({
      display: "21–15, 21–12", format: "sets",
    });
    expect(renderFixtureScore({ status: "final", score_json: '{"format":"cricket","home":{"runs":186,"wickets":4,"overs":"20"},"away":{"runs":182,"wickets":7,"overs":"20"}}' })).toEqual({
      display: "186/4 (20 ov) – 182/7 (20 ov)", format: "cricket",
    });
    expect(renderFixtureScore({ status: "final", score_json: '{"format":"athletics","result":"10.23s","rank":1}' })).toEqual({
      display: "10.23s · 1st", format: "athletics",
    });
    expect(renderFixtureScore({ status: "final", score_json: '{"format":"combat","method":"KO","round":2}' })).toEqual({
      display: "KO · R2", format: "combat",
    });
    expect(renderFixtureScore({ status: "final", score_json: '{"format":"weightlifting","total_kg":202}' })).toEqual({
      display: "202 kg", format: "weightlifting",
    });
    expect(renderFixtureScore({ status: "final", score_json: '{"format":"archery","home_points":6,"away_points":2}' })).toEqual({
      display: "6–2", format: "archery",
    });
    // Missing score_json: generic fallback.
    expect(renderFixtureScore({ status: "final", home_score: 2, away_score: 1 })).toEqual({
      display: "2–1", format: "generic",
    });
    // Invalid score_json: generic fallback, never a crash.
    expect(renderFixtureScore({ status: "final", home_score: 2, away_score: 1, score_json: "{bad" })).toEqual({
      display: "2–1", format: "generic",
    });
    // Final with no score at all: "Result reported", never invented.
    expect(renderFixtureScore({ status: "final" })).toEqual({ display: "Result reported", format: "none" });
    // Scheduled with no score: nothing to show yet.
    expect(renderFixtureScore({ status: "scheduled" })).toEqual({ display: null, format: "none" });
    // Athletics result is not shown as a team score.
    expect(renderFixtureScore({ status: "final", score_json: '{"format":"athletics","result":"10.23s","rank":1}', home_score: 10, away_score: 23 }).display).toBe("10.23s · 1st");
  });

  it("quarantines invalid score_json at ingest (rule 6)", () => {
    const base = { kind: "fixture" as const, league: "isl", date: "2026-10-10", home: "A", away: "B", status: "scheduled" };
    expect(scoreJsonRule({ ...base })).toBeNull();
    expect(scoreJsonRule({ ...base, score_json: '{"format":"sets","sets":[[21,15]]}' })).toBeNull();
    const hit = scoreJsonRule({ ...base, score_json: "{bad json" });
    expect(hit?.rule).toBe("score-json");
    expect(quarantineCheck({ ...base, score_json: '{"format":"nope"}' })?.rule).toBe("score-json");
    // A valid score_json does not trip any rule.
    expect(quarantineCheck({ ...base, score_json: '{"format":"sets","sets":[[21,15],[21,12]]}' }, { todayIst: "2026-12-07" })).toBeNull();
  });
});

describe("v1.4.188 — source wiring", () => {
  it("registers the schedule/leagues routes in the 185 routes split", () => {
    expect(read("server/routes.ts")).toContain("registerScheduleRoutes");
    expect(read("server/routes.ts")).toContain('from "./routes-schedule"');
    expect(read("server/routes-schedule.ts")).toContain('"/api/schedule"');
    expect(read("server/routes-schedule.ts")).toContain('"/api/leagues"');
    expect(read("server/routes-schedule.ts")).toContain('"/api/leagues/:slug"');
    // No parallel server/routes/ tree was created.
    expect(fs.existsSync(path.resolve(ROOT, "server/routes"))).toBe(false);
  });

  it("score_json is stored, ingested and validated — never backfilled", () => {
    expect(read("server/storage.ts")).toContain("score_json TEXT");
    expect(read("server/storage.ts")).toContain("score_json = excluded.score_json");
    expect(read("server/routes-live.ts")).toContain("score_json");
    expect(read("server/quarantine.ts")).toContain("score-json");
    // No backfill: the seed still inserts fixtures without scores.
    expect(read("server/storage.ts")).toContain("INSERT INTO fixtures (league, date, time, home, away, venue, ext_id)");
  });

  it("corrections admin shape stays on 185's table and names", () => {
    const storage = read("server/storage.ts");
    expect(storage).toContain("CREATE TABLE IF NOT EXISTS corrections (");
    expect(storage).not.toContain("CREATE TABLE IF NOT EXISTS corrections_log");
    expect(storage).toContain("target_type TEXT");
    expect(storage).toContain("resolved_at TEXT");
    expect(storage).toContain("resolved_by TEXT");
    expect(storage).toContain("resolution TEXT");
    // No confidence column on corrections: none exists to store.
    expect(storage).not.toMatch(/ALTER TABLE corrections ADD COLUMN confidence/);
    const admin = read("server/routes-admin.ts");
    expect(admin).toContain('"/api/admin/corrections"');
    expect(admin).toContain('"/api/admin/corrections/:id/resolve"');
    expect(admin).toContain("requireAdmin");
    expect(read("server/routes-public.ts")).toContain("target_type");
  });
});

/* ---------- live HTTP + storage, against this copy's data.db ---------- */
let app: express.Express;
let httpApp: express.Express;
const createdCorrectionIds: number[] = [];

afterEach(() => {
  for (const id of createdCorrectionIds.splice(0)) {
    try { sqlite.prepare("DELETE FROM corrections WHERE id = ?").run(id); } catch {}
    try { sqlite.prepare("DELETE FROM audit_log WHERE target_table = 'corrections' AND target_id = ?").run(id); } catch {}
  }
});

describe("v1.4.188 (D) — schedule/leagues over HTTP", () => {
  it("serves the real fixtures: 21 ISL rows, none upcoming", async () => {
    app = express();
    app.use(express.json());
    registerScheduleRoutes(app);

    const all = await request(app).get("/api/schedule?window=all");
    expect(all.status).toBe(200);
    expect(all.body.count).toBe(21);
    expect(all.body.dates.map((d: any) => d.date)).toEqual([
      "2026-10-10", "2026-10-11", "2026-10-12", "2026-10-14", "2026-10-16",
      "2026-10-17", "2026-10-18", "2026-10-19", "2026-10-23", "2026-10-24",
      "2026-10-25", "2026-10-26", "2026-10-28", "2026-10-31",
    ]);
    // Every row carries the real provenance, never a request-time stamp.
    const first = all.body.dates[0].fixtures[0];
    expect(first.league).toBe("isl");
    expect(first.score_json).toBeNull();
    expect(first.ingested_at).toBeTruthy();

    const leagues = await request(app).get("/api/leagues");
    expect(leagues.status).toBe(200);
    expect(leagues.body.count).toBe(1);
    const isl = leagues.body.leagues[0];
    expect(isl.slug).toBe("isl");
    expect(isl.name).toBe("Indian Super League");
    expect(isl.sport).toBe("football");
    expect(isl.fixture_count).toBe(21);
    expect(isl.upcoming_count).toBe(0);
    expect(isl.next_fixture).toBeNull();
    expect(isl.note).toBe(NO_UPCOMING_NOTE);
    expect(isl.latest_result.home).toBe("Mohun Bagan SG");
    expect(isl.latest_result.away).toBe("Kerala Blasters");
    expect(isl.latest_result.score_display).toBe("3–2");
    expect(isl.latest_result.date).toBe("2026-10-18");

    const detail = await request(app).get("/api/leagues/isl");
    expect(detail.status).toBe(200);
    expect(detail.body.fixtures).toHaveLength(21);

    const pkl = await request(app).get("/api/leagues/pkl");
    expect(pkl.status).toBe(200);
    expect(pkl.body.fixtures).toEqual([]);
    expect(pkl.body.note).toBe(NO_FIXTURES_NOTE);

    const unknown = await request(app).get("/api/leagues/epl");
    expect(unknown.status).toBe(404);

    // Default window is the week: all fixtures are Oct 2026, so empty.
    const week = await request(app).get("/api/schedule");
    expect(week.status).toBe(200);
    expect(week.body.window).toBe("week");
    expect(week.body.count).toBe(0);
    expect(week.body.note).toBeTruthy();
  });
});

describe("v1.4.188 (H) — corrections admin flow", () => {
  it("public POST accepts the spec target_type; admin resolve flips open -> resolved once", async () => {
    httpApp = express();
    httpApp.use(express.json());
    registerPublicRoutes(httpApp);

    const posted = await request(httpApp).post("/api/corrections").send({
      page: "/medals",
      detail: "Test correction: the tally on the test page is wrong.",
      source: null,
      email: "tester@example.com",
      target_type: "medal",
    });
    expect(posted.status).toBe(201);
    const id = posted.body.id as number;
    createdCorrectionIds.push(id);

    const queued = corrections.listAdmin("open", 200).find((c) => c.id === id);
    expect(queued?.target_type).toBe("medal");
    expect(queued?.email).toBe("tester@example.com");
    // Open reports are not public yet.
    expect(corrections.listPublic(200).some((c) => c.id === id)).toBe(false);

    expect(corrections.resolve(id, "Fixed: tally corrected to 1,507.", "tester")).toBe("ok");
    expect(corrections.resolve(id, "Again.", "tester")).toBe("already_resolved");
    expect(corrections.resolve(999999, null, "tester")).toBe("not_found");

    const resolved = corrections.listAdmin("resolved", 200).find((c) => c.id === id);
    expect(resolved?.resolution).toBe("Fixed: tally corrected to 1,507.");
    expect(resolved?.resolved_by).toBe("tester");
    expect(resolved?.resolved_at).toBeTruthy();
    // Resolved reports are public — without the reporter's email.
    const pub = corrections.listPublic(200).find((c) => c.id === id);
    expect(pub?.resolution).toBe("Fixed: tally corrected to 1,507.");
    expect(pub).not.toHaveProperty("email");
  });

  it("public POST defaults target_type to page and rejects a bad enum value", async () => {
    httpApp = express();
    httpApp.use(express.json());
    registerPublicRoutes(httpApp);

    const posted = await request(httpApp).post("/api/corrections").send({
      page: "/news/test",
      detail: "Test correction without a target type.",
      email: "tester@example.com",
    });
    expect(posted.status).toBe(201);
    createdCorrectionIds.push(posted.body.id as number);
    expect(corrections.listAdmin("open", 200).find((c) => c.id === posted.body.id)?.target_type).toBe("page");

    const bad = await request(httpApp).post("/api/corrections").send({
      page: "/news/test",
      detail: "Test correction with a bad target type.",
      email: "tester@example.com",
      target_type: "nope",
    });
    expect(bad.status).toBe(400);
  });
});
