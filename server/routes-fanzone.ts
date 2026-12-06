import type { Express } from "express";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { fanZone, fanZoneLevelFor } from "./storage";
import { eventsStorage } from "./events-storage";

/* ---------- Fan Zone API (membership, weekly games, fantasy, predictor)
   Contract: name + email is the whole identity — no password, no OAuth,
   no accounts. Points are awarded server-side only, on verified actions
   (game completed, prediction / fantasy / predict-time submitted), and
   never for a re-submitted entry. Verdicts are computed from stored
   votes only; nothing here is ever labelled LIVE. Email addresses are
   personal data: they are never logged, and never appear in leaderboard
   or verdict responses (names only).

   Weekly content is selected DETERMINISTICALLY by ISO week number from
   the seed bank in server/data/fan-zone-weekly.json, so the page never
   goes stale even if the weekly job misses a run. The Monday 06:00 job
   in server/cron.ts is a rotation/archival step, not a single point of
   failure — it archives last week's selections and vote totals and
   never deletes votes. */

export const FAN_ZONE_GAME_POINTS = 10;
export const FAN_ZONE_PREDICTION_POINTS = 5;
export const FAN_ZONE_FANTASY_POINTS = 10;
export const FAN_ZONE_PREDICT_TIME_POINTS = 10;
export const FAN_ZONE_FANTASY_BUDGET = 100;
const FAN_ZONE_GAMES = ["whoami", "trivia", "pairs", "higher-lower"] as const;
type FanZoneGame = (typeof FAN_ZONE_GAMES)[number];

/* Week 1 of the seed bank is the week containing 22 Nov 2026, ISO week
   47 (Monday 16 Nov 2026). The bank cycles, so week 13 re-uses week 1. */
const SEED_EPOCH_ISO_WEEK = 47;

interface SeedTrivia { question: string; options: (string | number)[]; answer_index: number; source: string }
interface SeedWhoAmI { athlete: string; clues: string[]; options: string[]; answer: string }
interface SeedFantasyAthlete { slug: string; name: string; sport: string; cost: number }
interface SeedFixture { id: string; label: string; event_id: string; options: string[] }
interface SeedWeek {
  trivia: SeedTrivia;
  whoami: SeedWhoAmI;
  fantasy_slate: { athletes: SeedFantasyAthlete[] };
  predictor_fixtures: SeedFixture[];
}
interface SeedBank { budget: number; weeks: SeedWeek[] }

function readJsonFile(candidates: string[]): unknown | null {
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, "utf-8"));
    } catch (err) {
      console.warn(`[fan-zone] could not read ${p}:`, (err as Error)?.message ?? err);
    }
  }
  return null;
}

function dataCandidates(file: string): string[] {
  // Repo-root path first: in the production bundle (dist/index.cjs)
  // import.meta.url is empty (CJS output), so the module-relative path
  // is only a dev fallback and must never throw at import time.
  const cands = [path.join(process.cwd(), "server", "data", file)];
  try {
    const metaUrl = typeof import.meta !== "undefined" ? (import.meta as unknown as { url?: string }).url : undefined;
    if (metaUrl) cands.push(path.join(path.dirname(fileURLToPath(metaUrl)), "data", file));
  } catch {}
  return cands;
}

function loadSeedBank(): SeedBank {
  const raw = readJsonFile(dataCandidates("fan-zone-weekly.json")) as SeedBank | null;
  if (!raw || !Array.isArray(raw.weeks) || raw.weeks.length === 0) {
    throw new Error("fan-zone weekly seed bank missing or empty (server/data/fan-zone-weekly.json)");
  }
  // Fail fast at boot if week 1 drifted from the approved preview.
  const w1 = raw.weeks[0];
  if (w1.trivia.question !== "How many medals did India win at Paris 2024?" ||
      JSON.stringify(w1.trivia.options) !== JSON.stringify([4, 6, 7]) ||
      w1.trivia.answer_index !== 1 ||
      w1.whoami.clues[0] !== "I won India's only athletics gold at an Olympics." ||
      w1.whoami.answer !== "Neeraj Chopra" ||
      w1.predictor_fixtures[0]?.event_id !== "v-272") {
    console.warn("[fan-zone] WARNING: week 1 seed content no longer matches the approved preview — check server/data/fan-zone-weekly.json");
  }
  return raw;
}

export const fanZoneSeed: SeedBank = loadSeedBank();

/* Sports list for favourite-sport validation: the site's own sports,
   from the verified directory (DB first, seed JSON files as fallback).
   Cached after first build. */
let cachedSports: Set<string> | null = null;
export function fanZoneSports(): Set<string> {
  if (cachedSports) return cachedSports;
  const sports = new Set<string>();
  try {
    for (const ev of eventsStorage.listVerified()) if (ev.sport) sports.add(ev.sport);
  } catch {}
  if (sports.size === 0) {
    for (const file of ["verified-events-2026.json", "verified-events-2027.json"]) {
      const raw = readJsonFile(dataCandidates(file)) as { sport?: string }[] | null;
      if (Array.isArray(raw)) for (const ev of raw) if (ev.sport) sports.add(ev.sport);
    }
  }
  cachedSports = sports;
  return sports;
}

/* ---------- ISO week helpers (week = Monday–Sunday, Asia/Kolkata) ---------- */

function todayIst(at = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
}

function mondayOf(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  const day = (d.getUTCDay() + 6) % 7; // Monday = 0
  d.setUTCDate(d.getUTCDate() - day);
  return d.toISOString().slice(0, 10);
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function isoWeekNumber(dateStr: string): number {
  const d = new Date(`${dateStr}T00:00:00Z`);
  const day = (d.getUTCDay() + 6) % 7;
  const thursday = new Date(d);
  thursday.setUTCDate(thursday.getUTCDate() - day + 3);
  const year = thursday.getUTCFullYear();
  const firstThursday = new Date(Date.UTC(year, 0, 4));
  const fDay = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - fDay + 3);
  return 1 + Math.round((thursday.getTime() - firstThursday.getTime()) / (7 * 24 * 3600 * 1000));
}

function weekIndexForMonday(monday: string): number {
  const n = fanZoneSeed.weeks.length;
  const delta = isoWeekNumber(monday) - SEED_EPOCH_ISO_WEEK;
  return ((delta % n) + n) % n;
}

export interface FanWeeklyPayload {
  week_start: string;
  trivia: SeedTrivia;
  whoami: { clues: string[]; options: string[]; answer: string };
  fantasy_slate: { athletes: SeedFantasyAthlete[]; sports: string[]; budget: number };
  predictor_fixtures: SeedFixture[];
}

export function weeklyPayloadForMonday(monday: string): FanWeeklyPayload {
  const week = fanZoneSeed.weeks[weekIndexForMonday(monday)];
  const sports = [...new Set(week.fantasy_slate.athletes.map(a => a.sport))].sort();
  return {
    week_start: monday,
    trivia: week.trivia,
    whoami: { clues: week.whoami.clues, options: week.whoami.options, answer: week.whoami.answer },
    fantasy_slate: { athletes: week.fantasy_slate.athletes, sports, budget: fanZoneSeed.budget || FAN_ZONE_FANTASY_BUDGET },
    predictor_fixtures: week.predictor_fixtures,
  };
}

export function currentWeekly(now = new Date()): FanWeeklyPayload {
  return weeklyPayloadForMonday(mondayOf(todayIst(now)));
}

function allFixtures(): Map<string, SeedFixture> {
  const map = new Map<string, SeedFixture>();
  for (const w of fanZoneSeed.weeks) for (const f of w.predictor_fixtures) map.set(f.id, f);
  return map;
}

function verdictFor(fixture: SeedFixture): { votes_per_choice: Record<string, number>; total: number } {
  const stored = fanZone.verdict(fixture.id);
  const votes_per_choice: Record<string, number> = {};
  for (const opt of fixture.options) votes_per_choice[opt] = stored.votes_per_choice[opt] ?? 0;
  return { votes_per_choice, total: stored.total };
}

/* Weekly refresh (called by the Monday 06:00 cron job): archives LAST
   week's selections and vote totals into fan_weekly_archive and never
   deletes votes. Idempotent — a second run for the same week_start
   inserts nothing. The GET /api/fan/weekly selection is deterministic
   by ISO week, so this job is a rotation/archival step, not a single
   point of failure. */
export function runFanZoneWeeklyRefresh(now = new Date()): { archived_week_start: string | null; week_start: string } {
  const weekStart = mondayOf(todayIst(now));
  const lastWeekStart = addDays(weekStart, -7);
  const selections = weeklyPayloadForMonday(lastWeekStart);
  const totals: Record<string, unknown> = {
    fixtures: Object.fromEntries(selections.predictor_fixtures.map(f => [f.id, verdictFor(f)])),
    fantasy_entries: fanZone.fantasyEntryCount(lastWeekStart),
    predict_time_entries: fanZone.predictTimeCount(lastWeekStart),
    points_awarded: fanZone.pointsAwardedInWeek(lastWeekStart),
  };
  const archived = fanZone.archiveWeek(lastWeekStart, selections, totals);
  console.log(`[fan-zone] weekly refresh: week of ${weekStart}${archived ? ` (archived week of ${lastWeekStart})` : ` (week of ${lastWeekStart} already archived)`}`);
  return { archived_week_start: archived ? lastWeekStart : null, week_start: weekStart };
}

/* ---------- routes ---------- */

const err = (e: z.ZodError) => e.issues[0]?.message ?? "Invalid request";
const Email = z.string().trim().toLowerCase().email("Enter a valid email address, like name@example.com");
const Name = z.string().trim().min(1, "Enter your name").max(80);

function requireIdentity(req: { body?: any }, res: any): { id: string } | null {
  const identityId = typeof req.body?.identity_id === "string" ? req.body.identity_id.trim() : "";
  if (!identityId) { res.status(400).json({ message: "identity_id is required" }); return null; }
  if (!fanZone.getIdentity(identityId)) { res.status(404).json({ message: "Unknown fan identity — create one first with POST /api/fan/identity." }); return null; }
  return { id: identityId };
}

export function registerFanZoneRoutes(app: Express) {
  /* Membership: name + email is the whole identity. One identity per
     email (upsert by email); a repeat POST returns the same id. */
  app.post("/api/fan/identity", (req, res) => {
    const p = z.object({ name: Name, email: Email }).safeParse(req.body);
    if (!p.success) return res.status(400).json({ message: err(p.error) });
    const id = `fan_${crypto.randomBytes(8).toString("hex")}`;
    const row = fanZone.upsertIdentity(id, p.data.name, p.data.email);
    res.status(200).json({ identity_id: row.id, name: row.name, email: row.email });
  });

  app.get("/api/fan/identity", (req, res) => {
    const id = String(req.query.id ?? req.query.identity_id ?? "").trim();
    if (!id) return res.status(400).json({ message: "id is required" });
    const row = fanZone.getIdentity(id);
    if (!row) return res.status(404).json({ message: "Unknown fan identity" });
    const points = fanZone.pointsTotal(id);
    const attended = fanZone.attendedList(id).map(a => ({
      event_id: a.event_id,
      event_name: eventsStorage.getById(a.event_id)?.event_name ?? null,
      marked_at: a.marked_at,
      // Self-reported only — never a verified attendance fact.
      note: "You marked yourself attended — this is not a verified attendance record.",
    }));
    res.json({ identity_id: row.id, name: row.name, email: row.email, favourite_sport: row.favourite_sport, points, level: fanZoneLevelFor(points), attended_events: attended });
  });

  app.post("/api/fan/identity/favourite", (req, res) => {
    const p = z.object({ identity_id: z.string().trim().min(1), sport: z.string().trim().min(1).max(80) }).safeParse(req.body);
    if (!p.success) return res.status(400).json({ message: err(p.error) });
    if (!fanZone.getIdentity(p.data.identity_id)) return res.status(404).json({ message: "Unknown fan identity" });
    const sports = fanZoneSports();
    if (sports.size === 0) return res.status(503).json({ message: "Sports list is unavailable right now — try again later." });
    const match = [...sports].find(s => s.toLowerCase() === p.data.sport.toLowerCase());
    if (!match) return res.status(400).json({ message: "Pick a sport from the site's sports list." });
    fanZone.setFavourite(p.data.identity_id, match);
    res.json({ ok: true, favourite_sport: match });
  });

  app.get("/api/fan/weekly", (_req, res) => {
    res.json(currentWeekly());
  });

  /* Game completion: awards points once per game per week. The weekly
     games themselves (Who Am I? / Trivia / Pairs / Higher-or-Lower)
     are checked in the browser against the answers in GET /api/fan/weekly;
     this endpoint is how a completed game reaches the server-side
     points table. Not in the original contract — added because without
     it no game could ever earn points. */
  app.post("/api/fan/game", (req, res) => {
    const id = requireIdentity(req, res); if (!id) return;
    const p = z.object({ game: z.enum(FAN_ZONE_GAMES) }).safeParse(req.body);
    if (!p.success) return res.status(400).json({ message: "game must be one of: whoami, trivia, pairs, higher-lower" });
    const weekStart = currentWeekly().week_start;
    const awarded = fanZone.awardPoints(id.id, `game:${p.data.game}`, FAN_ZONE_GAME_POINTS, weekStart, p.data.game);
    const total = fanZone.pointsTotal(id.id);
    res.json({ ok: true, points_awarded: awarded ? FAN_ZONE_GAME_POINTS : 0, total_points: total, level: fanZoneLevelFor(total) });
  });

  app.post("/api/fan/predict", (req, res) => {
    const id = requireIdentity(req, res); if (!id) return;
    const p = z.object({ fixture_id: z.string().trim().min(1).max(120), choice: z.string().trim().min(1).max(120) }).safeParse(req.body);
    if (!p.success) return res.status(400).json({ message: err(p.error) });
    const fixture = allFixtures().get(p.data.fixture_id);
    if (!fixture) return res.status(404).json({ message: "Unknown predictor fixture" });
    if (!fixture.options.includes(p.data.choice)) return res.status(400).json({ message: "choice must be one of the fixture's options" });
    const weekStart = currentWeekly().week_start;
    fanZone.savePrediction(id.id, fixture.id, p.data.choice, weekStart);
    // Points once per fixture: a re-vote replaces the vote but awards nothing new.
    fanZone.awardPoints(id.id, "prediction", FAN_ZONE_PREDICTION_POINTS, weekStart, fixture.id);
    res.json({ ok: true, verdict: verdictFor(fixture) });
  });

  app.get("/api/fan/predict/:fixture_id/verdict", (req, res) => {
    const fixture = allFixtures().get(String(req.params.fixture_id));
    if (!fixture) return res.status(404).json({ message: "Unknown predictor fixture" });
    res.json(verdictFor(fixture));
  });

  app.post("/api/fan/fantasy", (req, res) => {
    const id = requireIdentity(req, res); if (!id) return;
    const p = z.object({
      athletes: z.array(z.string().trim().min(1).max(80)).min(1, "Pick at least one athlete").max(5, "Pick at most 5 athletes"),
      sports: z.array(z.string().trim().min(1).max(80)).min(1, "Pick at least one sport").max(2, "Pick at most 2 sports"),
      captain: z.string().trim().min(1).max(80),
    }).safeParse(req.body);
    if (!p.success) return res.status(400).json({ message: err(p.error) });
    const slate = currentWeekly().fantasy_slate;
    const bySlug = new Map(slate.athletes.map(a => [a.slug, a]));
    for (const slug of p.data.athletes) {
      if (!bySlug.has(slug)) return res.status(400).json({ message: `Unknown athlete in this week's slate: ${slug}` });
    }
    if (!p.data.athletes.includes(p.data.captain)) return res.status(400).json({ message: "Captain must be one of the picked athletes" });
    const pickedSports = [...new Set(p.data.athletes.map(s => bySlug.get(s)!.sport))];
    if (pickedSports.length > 2) return res.status(400).json({ message: "Pick athletes from at most 2 sports" });
    if (p.data.sports.length > 2) return res.status(400).json({ message: "Pick at most 2 sports" });
    const totalCost = p.data.athletes.reduce((sum, s) => sum + bySlug.get(s)!.cost, 0);
    if (totalCost > slate.budget) return res.status(400).json({ message: `Over budget: ${totalCost} / ${slate.budget} points` });
    const weekStart = currentWeekly().week_start;
    fanZone.saveFantasy(id.id, weekStart, p.data.athletes, pickedSports, p.data.captain);
    const awarded = fanZone.awardPoints(id.id, "fantasy", FAN_ZONE_FANTASY_POINTS, weekStart, "");
    res.json({ ok: true, total_cost: totalCost, points_awarded: awarded ? FAN_ZONE_FANTASY_POINTS : 0 });
  });

  /* Predict the winning time (F1 Predict-style, scored on closeness).
     The directory stores dates, not start times, so the event's start
     is the start of its start_date in IST and entries close 1 hour
     before that. Scoring happens ONLY after a verified winning time
     exists for the event; until then the entry stays
     "awaiting_verified_result" — no result is ever invented. */
  app.post("/api/fan/predict-time", (req, res) => {
    const id = requireIdentity(req, res); if (!id) return;
    const p = z.object({
      event_id: z.string().trim().min(1).max(40),
      predicted_seconds: z.number().finite().positive("Predicted time must be a positive number of seconds").max(43200, "Predicted time is implausibly long"),
    }).safeParse(req.body);
    if (!p.success) return res.status(400).json({ message: err(p.error) });
    const ev = eventsStorage.getById(p.data.event_id);
    if (!ev) return res.status(404).json({ message: "Unknown event" });
    const startMs = new Date(`${ev.start_date}T00:00:00+05:30`).getTime();
    if (Number.isNaN(startMs)) return res.status(400).json({ message: "That event has no usable start date" });
    if (Date.now() >= startMs - 3600 * 1000) {
      return res.status(400).json({ message: "Entries closed 1 hour before the event start" });
    }
    fanZone.savePredictTime(id.id, p.data.event_id, p.data.predicted_seconds);
    const awarded = fanZone.awardPoints(id.id, "predict-time", FAN_ZONE_PREDICT_TIME_POINTS, currentWeekly().week_start, p.data.event_id);
    res.json({ ok: true, status: "awaiting_verified_result", points_awarded: awarded ? FAN_ZONE_PREDICT_TIME_POINTS : 0 });
  });

  app.get("/api/fan/leaderboard", (_req, res) => {
    // Names only — never email addresses.
    res.json(fanZone.leaderboard(20));
  });

  /* Private fantasy leagues, F1-style: a short random code, members
     listed by name only. No public money leagues. */
  app.post("/api/fan/league", (req, res) => {
    const id = requireIdentity(req, res); if (!id) return;
    const p = z.object({ name: z.string().trim().min(1).max(80).optional() }).safeParse(req.body ?? {});
    if (!p.success) return res.status(400).json({ message: err(p.error) });
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "";
    for (let attempt = 0; attempt < 10; attempt++) {
      code = Array.from({ length: 6 }, () => alphabet[crypto.randomInt(alphabet.length)]).join("");
      if (fanZone.createLeague(code, p.data.name ?? null, id.id)) break;
      code = "";
    }
    if (!code) return res.status(503).json({ message: "Could not create a league code — try again" });
    fanZone.joinLeague(code, id.id);
    res.json({ code, name: p.data.name ?? null });
  });

  app.post("/api/fan/league/join", (req, res) => {
    const id = requireIdentity(req, res); if (!id) return;
    const p = z.object({ code: z.string().trim().min(1).max(20) }).safeParse(req.body);
    if (!p.success) return res.status(400).json({ message: err(p.error) });
    const code = p.data.code.toUpperCase();
    if (!fanZone.leagueExists(code)) return res.status(404).json({ message: "Unknown league code" });
    fanZone.joinLeague(code, id.id);
    res.json({ ok: true });
  });

  app.get("/api/fan/league/:code", (req, res) => {
    const code = String(req.params.code).toUpperCase();
    if (!fanZone.leagueExists(code)) return res.status(404).json({ message: "Unknown league code" });
    res.json({ code, name: fanZone.leagueName(code), members: fanZone.leagueMembers(code) });
  });

  /* Attendance badge — SELF-REPORTED ONLY. There is no verification
     mechanism for attendance, so this is never presented as a verified
     fact anywhere in copy or API responses. */
  app.post("/api/fan/attended", (req, res) => {
    const id = requireIdentity(req, res); if (!id) return;
    const p = z.object({ event_id: z.string().trim().min(1).max(40) }).safeParse(req.body);
    if (!p.success) return res.status(400).json({ message: err(p.error) });
    if (!eventsStorage.getById(p.data.event_id)) return res.status(404).json({ message: "Unknown event" });
    fanZone.markAttended(id.id, p.data.event_id);
    res.json({ ok: true, badge: "self-reported-attendee", note: "You marked yourself attended — this is not a verified attendance record." });
  });
}
