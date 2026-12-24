import fanZoneSeedData from "../server/data/fan-zone-weekly.json";
import { normalizeIndianState } from "../shared/india-cities";
import { todayIst, toIso8601Utc } from "../shared/time-ist";
import { cleanText, EMAIL_RE, jsonError, jsonOk, normalizeEmail, readJsonBody, sha256Hex, UUID_RE, type D1Database, type Env } from "./types";
import { resolveEventByIdOrSlug } from "./events";

const FAN_ZONE_GAME_POINTS = 10;
const FAN_ZONE_PREDICTION_POINTS = 5;
const FAN_ZONE_FANTASY_POINTS = 10;
const FAN_ZONE_PREDICT_TIME_POINTS = 10;
const FAN_ZONE_FANTASY_BUDGET = 100;
const FAN_ZONE_GAMES = new Set(["whoami", "trivia", "pairs", "higher-lower"]);
const SEED_EPOCH_ISO_WEEK = 47;

interface SeedFixture {
  id: string;
  label: string;
  event_id: string;
  options: string[];
}

interface SeedWeek {
  trivia: { question: string; options: (string | number)[]; answer_index: number; source: string };
  whoami: { athlete: string; clues: string[]; options: string[]; answer: string };
  fantasy_slate: { athletes: { slug: string; name: string; sport: string; cost: number }[] };
  predictor_fixtures: SeedFixture[];
}

const seedBank = fanZoneSeedData as { budget: number; weeks: SeedWeek[] };

function levelForPoints(points: number): string {
  if (points >= 300) return "Legend";
  if (points >= 150) return "Champion";
  if (points >= 50) return "Contender";
  return "Fan";
}

function mondayOf(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day);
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

export function currentWeeklyPayload() {
  const monday = mondayOf(todayIst());
  const n = seedBank.weeks.length;
  const delta = isoWeekNumber(monday) - SEED_EPOCH_ISO_WEEK;
  const idx = ((delta % n) + n) % n;
  const week = seedBank.weeks[idx];
  const sports = [...new Set(week.fantasy_slate.athletes.map((a) => a.sport))].sort();
  return {
    week_start: monday,
    trivia: week.trivia,
    whoami: { clues: week.whoami.clues, options: week.whoami.options, answer: week.whoami.answer },
    fantasy_slate: {
      athletes: week.fantasy_slate.athletes,
      sports,
      budget: seedBank.budget || FAN_ZONE_FANTASY_BUDGET,
    },
    predictor_fixtures: week.predictor_fixtures,
  };
}

function findSeedFixture(id: string): SeedFixture | undefined {
  for (const w of seedBank.weeks) {
    const hit = w.predictor_fixtures.find((f) => f.id === id);
    if (hit) return hit;
  }
  return undefined;
}

function randomHex(bytes = 8): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function randomLeagueCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const arr = new Uint8Array(6);
  crypto.getRandomValues(arr);
  return Array.from(arr)
    .map((b) => alphabet[b % alphabet.length])
    .join("");
}

async function pointsTotal(db: D1Database, identityId: string): Promise<number> {
  const row = await db
    .prepare("SELECT COALESCE(SUM(points), 0) AS total FROM fan_points WHERE identity_id = ?")
    .bind(identityId)
    .first<{ total: number }>();
  return Number(row?.total ?? 0);
}

async function awardPointsOnce(
  db: D1Database,
  identityId: string,
  action: string,
  points: number,
  weekStart: string,
  ref = "",
): Promise<boolean> {
  const res = await db
    .prepare("INSERT OR IGNORE INTO fan_points (identity_id, action, points, week_start, ref) VALUES (?, ?, ?, ?, ?)")
    .bind(identityId, action, points, weekStart, ref)
    .run();
  return Number(res.meta?.changes ?? 0) > 0;
}

async function getVerdict(db: D1Database, fixture: SeedFixture) {
  const rows = await db
    .prepare("SELECT choice, COUNT(*) AS n FROM fan_predictions WHERE fixture_id = ? GROUP BY choice")
    .bind(fixture.id)
    .all<{ choice: string; n: number }>();
  const stored: Record<string, number> = {};
  let total = 0;
  for (const r of rows.results ?? []) {
    const cnt = Number(r.n ?? 0);
    stored[r.choice] = cnt;
    total += cnt;
  }
  const votes_per_choice: Record<string, number> = {};
  for (const opt of fixture.options) {
    votes_per_choice[opt] = stored[opt] ?? 0;
  }
  return { votes_per_choice, total };
}

const FUNZONE_RANKS = ["Rookie", "District", "State", "National", "Olympian"] as const;
function funzoneRankFor(xp: number): string {
  return FUNZONE_RANKS[[100, 400, 1000, 2500].filter((n) => xp >= n).length];
}

const FUNZONE_BAD_RE = /\b(fuck|shit|bitch|asshole|bastard|chutiya|madarchod|behenchod|bhosdike|casino|bet365|1xbet|porn|viagra|crypto)\b/i;
const FUNZONE_LINK_RE = /(https?:\/\/|www\.|\.(?:com|in|org|net|io|ly)\b)/i;

async function ensureFunzoneScoresTable(db: D1Database) {
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS funzone_scores (
         visitor_id TEXT PRIMARY KEY,
         nickname TEXT NOT NULL,
         state TEXT NOT NULL,
         xp INTEGER NOT NULL DEFAULT 0,
         rank_label TEXT NOT NULL DEFAULT 'Rookie',
         streak INTEGER NOT NULL DEFAULT 0,
         best_streak INTEGER NOT NULL DEFAULT 0,
         updated_at TEXT NOT NULL DEFAULT (datetime('now'))
       )`,
    )
    .run()
    .catch(() => {});
}

interface FunzoneScoreRow {
  visitor_id: string;
  nickname: string;
  state: string;
  xp: number;
  rank_label: string;
  streak: number;
  best_streak: number;
  updated_at: string;
}

async function readFunzoneLeaderboard(db: D1Database, visitorId: string | null) {
  await ensureFunzoneScoresTable(db);
  const [topRes, totalRow] = await Promise.all([
    db
      .prepare(
        `SELECT visitor_id, nickname, state, xp, rank_label, streak, best_streak, updated_at
         FROM funzone_scores
         ORDER BY xp DESC, best_streak DESC, streak DESC, updated_at ASC
         LIMIT 10`,
      )
      .all<FunzoneScoreRow>(),
    db.prepare("SELECT COUNT(*) AS n FROM funzone_scores").first<{ n: number }>(),
  ]);

  const top = (topRes.results ?? []).map((r, i) => ({
    rank: i + 1,
    nickname: r.nickname,
    state: r.state,
    xp: Number(r.xp ?? 0),
    rank_label: r.rank_label || funzoneRankFor(Number(r.xp ?? 0)),
    streak: Number(r.streak ?? 0),
    best_streak: Number(r.best_streak ?? 0),
    updated_at: r.updated_at,
    is_me: Boolean(visitorId && r.visitor_id === visitorId),
  }));

  let me: (typeof top)[number] | null = top.find((r) => r.is_me) ?? null;
  if (!me && visitorId) {
    const mine = await db
      .prepare(
        `SELECT visitor_id, nickname, state, xp, rank_label, streak, best_streak, updated_at
         FROM funzone_scores WHERE visitor_id = ? LIMIT 1`,
      )
      .bind(visitorId)
      .first<FunzoneScoreRow>();
    if (mine) {
      const ahead = await db
        .prepare(
          `SELECT COUNT(*) AS n FROM funzone_scores
           WHERE xp > ? OR (xp = ? AND best_streak > ?) OR (xp = ? AND best_streak = ? AND updated_at < ?)`,
        )
        .bind(mine.xp, mine.xp, mine.best_streak, mine.xp, mine.best_streak, mine.updated_at)
        .first<{ n: number }>();
      me = {
        rank: Number(ahead?.n ?? 0) + 1,
        nickname: mine.nickname,
        state: mine.state,
        xp: Number(mine.xp ?? 0),
        rank_label: mine.rank_label || funzoneRankFor(Number(mine.xp ?? 0)),
        streak: Number(mine.streak ?? 0),
        best_streak: Number(mine.best_streak ?? 0),
        updated_at: mine.updated_at,
        is_me: true,
      };
    }
  }

  return {
    leaderboard: top,
    total_players: Number(totalRow?.n ?? top.length),
    me,
  };
}

export async function handleFanRoutes(request: Request, env: Env, url: URL): Promise<Response | null> {
  const path = url.pathname;
  if (!path.startsWith("/api/fan") && !path.startsWith("/api/funzone")) return null;
  const db = env.DB;

  if (path === "/api/funzone/leaderboard") {
    if (request.method === "GET") {
      const rawVisitor = url.searchParams.get("visitor_id");
      const visitorId = rawVisitor && UUID_RE.test(rawVisitor) ? rawVisitor : null;
      return jsonOk(await readFunzoneLeaderboard(db, visitorId), 200, { "Cache-Control": "no-store" });
    }
    if (request.method === "POST") {
      const body = await readJsonBody<{
        visitor_id?: unknown;
        nickname?: unknown;
        state?: unknown;
        xp?: unknown;
        streak?: unknown;
        best_streak?: unknown;
      }>(request);
      const visitorId = typeof body?.visitor_id === "string" ? body.visitor_id.trim() : "";
      if (!UUID_RE.test(visitorId)) {
        return jsonError("Missing or invalid visitor_id.", 400);
      }
      const nickname = cleanText(body?.nickname, 24).replace(/<[^>]+>/g, "").trim();
      if (nickname.length < 2) {
        return jsonError("Enter a nickname (2–24 characters).", 400);
      }
      if (FUNZONE_BAD_RE.test(nickname) || FUNZONE_LINK_RE.test(nickname)) {
        return jsonError("Please choose a clean nickname without links.", 400);
      }
      const rawState = cleanText(body?.state, 80);
      const state = normalizeIndianState(rawState) ?? (/^(India|Outside India)$/i.test(rawState) ? rawState : "");
      if (!state) {
        return jsonError("Select your state or Union Territory.", 400);
      }
      const xp = Math.max(0, Math.min(500000, Math.round(Number(body?.xp ?? 0) || 0)));
      const streak = Math.max(0, Math.min(3650, Math.round(Number(body?.streak ?? 0) || 0)));
      const bestStreak = Math.max(0, Math.min(1000, Math.round(Number(body?.best_streak ?? 0) || 0)));
      const rankLabel = funzoneRankFor(xp);

      await ensureFunzoneScoresTable(db);
      await db
        .prepare(
          `INSERT INTO funzone_scores (visitor_id, nickname, state, xp, rank_label, streak, best_streak, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
           ON CONFLICT(visitor_id) DO UPDATE SET
             nickname = excluded.nickname,
             state = excluded.state,
             xp = MAX(funzone_scores.xp, excluded.xp),
             rank_label = CASE WHEN excluded.xp >= funzone_scores.xp THEN excluded.rank_label ELSE funzone_scores.rank_label END,
             streak = MAX(funzone_scores.streak, excluded.streak),
             best_streak = MAX(funzone_scores.best_streak, excluded.best_streak),
             updated_at = datetime('now')`,
        )
        .bind(visitorId, nickname, state, xp, rankLabel, streak, bestStreak)
        .run();

      return jsonOk({ ok: true, ...(await readFunzoneLeaderboard(db, visitorId)) });
    }
  }

  // 1. POST /api/fan/identity
  if (path === "/api/fan/identity" && request.method === "POST") {
    const body = await readJsonBody<{ name?: unknown; email?: unknown }>(request);
    const name = cleanText(body?.name, 80);
    const email = normalizeEmail(body?.email);
    if (!name) return jsonError("Enter your name", 400);
    if (!EMAIL_RE.test(email)) return jsonError("Enter a valid email address, like name@example.com", 400);

    const existing = await db.prepare("SELECT id, name, email FROM fan_identities WHERE email = ? LIMIT 1").bind(email).first<{ id: string; name: string; email: string }>();
    if (existing) {
      if (existing.name !== name) {
        await db.prepare("UPDATE fan_identities SET name = ? WHERE id = ?").bind(name, existing.id).run();
      }
      return jsonOk({ identity_id: existing.id, name, email });
    }
    const id = `fan_${randomHex(8)}`;
    await db.prepare("INSERT INTO fan_identities (id, name, email) VALUES (?, ?, ?)").bind(id, name, email).run();
    return jsonOk({ identity_id: id, name, email });
  }

  // 2. GET /api/fan/identity?id=...
  if (path === "/api/fan/identity" && request.method === "GET") {
    const id = (url.searchParams.get("id") ?? url.searchParams.get("identity_id") ?? "").trim();
    if (!id) return jsonError("id is required", 400);
    const row = await db
      .prepare("SELECT id, name, email, favourite_sport FROM fan_identities WHERE id = ? LIMIT 1")
      .bind(id)
      .first<{ id: string; name: string; email: string; favourite_sport: string | null }>();
    if (!row) return jsonError("Unknown fan identity", 404);
    const points = await pointsTotal(db, id);
    const attRes = await db
      .prepare("SELECT event_id, created_at FROM fan_attendance WHERE identity_id = ? ORDER BY created_at DESC")
      .bind(id)
      .all<{ event_id: string; created_at: string }>();
    const attended_events = await Promise.all(
      (attRes.results ?? []).map(async (a) => {
        const ev = await db.prepare("SELECT event_name FROM events_2026 WHERE event_id = ? LIMIT 1").bind(a.event_id).first<{ event_name: string }>();
        return {
          event_id: a.event_id,
          event_name: ev?.event_name ?? null,
          marked_at: a.created_at,
          note: "You marked yourself attended — this is not a verified attendance record.",
        };
      }),
    );
    return jsonOk({
      identity_id: row.id,
      name: row.name,
      email: row.email,
      favourite_sport: row.favourite_sport ?? null,
      points,
      level: levelForPoints(points),
      attended_events,
    });
  }

  // 3. POST /api/fan/identity/favourite
  if (path === "/api/fan/identity/favourite" && request.method === "POST") {
    const body = await readJsonBody<{ identity_id?: unknown; sport?: unknown }>(request);
    const identityId = cleanText(body?.identity_id, 80);
    const sport = cleanText(body?.sport, 80);
    if (!identityId || !sport) return jsonError("identity_id and sport are required", 400);
    const ident = await db.prepare("SELECT id FROM fan_identities WHERE id = ? LIMIT 1").bind(identityId).first();
    if (!ident) return jsonError("Unknown fan identity", 404);
    const spRow = await db
      .prepare("SELECT DISTINCT sport FROM events_2026 WHERE LOWER(sport) = LOWER(?) LIMIT 1")
      .bind(sport)
      .first<{ sport: string }>();
    const matchedSport = spRow?.sport ?? sport;
    await db.prepare("UPDATE fan_identities SET favourite_sport = ? WHERE id = ?").bind(matchedSport, identityId).run();
    return jsonOk({ ok: true, favourite_sport: matchedSport });
  }

  // 4. GET /api/fan/weekly
  if (path === "/api/fan/weekly" && request.method === "GET") {
    return jsonOk(currentWeeklyPayload());
  }

  // 5. POST /api/fan/game
  if (path === "/api/fan/game" && request.method === "POST") {
    const body = await readJsonBody<{ identity_id?: unknown; game?: unknown }>(request);
    const identityId = cleanText(body?.identity_id, 80);
    const game = cleanText(body?.game, 40);
    if (!identityId) return jsonError("identity_id is required", 400);
    if (!FAN_ZONE_GAMES.has(game)) return jsonError("game must be one of: whoami, trivia, pairs, higher-lower", 400);
    const ident = await db.prepare("SELECT id FROM fan_identities WHERE id = ? LIMIT 1").bind(identityId).first();
    if (!ident) return jsonError("Unknown fan identity — create one first with POST /api/fan/identity.", 404);
    const weekStart = currentWeeklyPayload().week_start;
    const awarded = await awardPointsOnce(db, identityId, `game:${game}`, FAN_ZONE_GAME_POINTS, weekStart, game);
    const total = await pointsTotal(db, identityId);
    return jsonOk({ ok: true, points_awarded: awarded ? FAN_ZONE_GAME_POINTS : 0, total_points: total, level: levelForPoints(total) });
  }

  // 6. POST /api/fan/predict
  if (path === "/api/fan/predict" && request.method === "POST") {
    const body = await readJsonBody<{ identity_id?: unknown; fixture_id?: unknown; choice?: unknown }>(request);
    const identityId = cleanText(body?.identity_id, 80);
    const fixtureId = cleanText(body?.fixture_id, 120);
    const choice = cleanText(body?.choice, 120);
    if (!identityId || !fixtureId || !choice) return jsonError("identity_id, fixture_id, and choice are required", 400);
    const ident = await db.prepare("SELECT id FROM fan_identities WHERE id = ? LIMIT 1").bind(identityId).first();
    if (!ident) return jsonError("Unknown fan identity — create one first with POST /api/fan/identity.", 404);
    const fixture = findSeedFixture(fixtureId);
    if (!fixture) return jsonError("Unknown predictor fixture", 404);
    if (!fixture.options.includes(choice)) return jsonError("choice must be one of the fixture's options", 400);
    const weekStart = currentWeeklyPayload().week_start;
    await db
      .prepare(
        `INSERT INTO fan_predictions (identity_id, fixture_id, choice, week_start) VALUES (?, ?, ?, ?)
         ON CONFLICT(identity_id, fixture_id) DO UPDATE SET choice = excluded.choice, updated_at = datetime('now')`,
      )
      .bind(identityId, fixtureId, choice, weekStart)
      .run();
    await awardPointsOnce(db, identityId, "prediction", FAN_ZONE_PREDICTION_POINTS, weekStart, fixtureId);
    return jsonOk({ ok: true, verdict: await getVerdict(db, fixture) });
  }

  // 7. GET /api/fan/predict/:fixture_id/verdict
  const verdictMatch = path.match(/^\/api\/fan\/predict\/([^/]+)\/verdict$/);
  if (verdictMatch && request.method === "GET") {
    const fixtureId = decodeURIComponent(verdictMatch[1]);
    const fixture = findSeedFixture(fixtureId);
    if (!fixture) return jsonError("Unknown predictor fixture", 404);
    return jsonOk(await getVerdict(db, fixture));
  }

  // 8. POST /api/fan/fantasy
  if (path === "/api/fan/fantasy" && request.method === "POST") {
    const body = await readJsonBody<{ identity_id?: unknown; athletes?: unknown; sports?: unknown; captain?: unknown }>(request);
    const identityId = cleanText(body?.identity_id, 80);
    if (!identityId) return jsonError("identity_id is required", 400);
    const ident = await db.prepare("SELECT id FROM fan_identities WHERE id = ? LIMIT 1").bind(identityId).first();
    if (!ident) return jsonError("Unknown fan identity", 404);
    const athletes = Array.isArray(body?.athletes) ? body.athletes.map((x) => cleanText(x, 80)).filter(Boolean) : [];
    const sports = Array.isArray(body?.sports) ? body.sports.map((x) => cleanText(x, 80)).filter(Boolean) : [];
    const captain = cleanText(body?.captain, 80);
    if (athletes.length < 1 || athletes.length > 5) return jsonError("Pick between 1 and 5 athletes", 400);
    if (sports.length < 1 || sports.length > 2) return jsonError("Pick between 1 and 2 sports", 400);
    const weekly = currentWeeklyPayload();
    const bySlug = new Map(weekly.fantasy_slate.athletes.map((a) => [a.slug, a]));
    for (const slug of athletes) {
      if (!bySlug.has(slug)) return jsonError(`Unknown athlete in this week's slate: ${slug}`, 400);
    }
    if (!athletes.includes(captain)) return jsonError("Captain must be one of the picked athletes", 400);
    const pickedSports = [...new Set(athletes.map((s) => bySlug.get(s)!.sport))];
    if (pickedSports.length > 2) return jsonError("Pick athletes from at most 2 sports", 400);
    const totalCost = athletes.reduce((sum, s) => sum + bySlug.get(s)!.cost, 0);
    if (totalCost > weekly.fantasy_slate.budget) return jsonError(`Over budget: ${totalCost} / ${weekly.fantasy_slate.budget} points`, 400);

    await db
      .prepare(
        `INSERT INTO fan_fantasy_entries (identity_id, week_start, athletes_json, sports_json, captain)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(identity_id, week_start) DO UPDATE SET
           athletes_json = excluded.athletes_json,
           sports_json = excluded.sports_json,
           captain = excluded.captain,
           updated_at = datetime('now')`,
      )
      .bind(identityId, weekly.week_start, JSON.stringify(athletes), JSON.stringify(pickedSports), captain)
      .run();
    const awarded = await awardPointsOnce(db, identityId, "fantasy", FAN_ZONE_FANTASY_POINTS, weekly.week_start, "");
    return jsonOk({ ok: true, total_cost: totalCost, points_awarded: awarded ? FAN_ZONE_FANTASY_POINTS : 0 });
  }

  // 9. POST /api/fan/predict-time
  if (path === "/api/fan/predict-time" && request.method === "POST") {
    const body = await readJsonBody<{ identity_id?: unknown; event_id?: unknown; predicted_seconds?: unknown }>(request);
    const identityId = cleanText(body?.identity_id, 80);
    const eventId = cleanText(body?.event_id, 40);
    const predictedSeconds = Number(body?.predicted_seconds);
    if (!identityId) return jsonError("identity_id is required", 400);
    const ident = await db.prepare("SELECT id FROM fan_identities WHERE id = ? LIMIT 1").bind(identityId).first();
    if (!ident) return jsonError("Unknown fan identity", 404);
    if (!Number.isFinite(predictedSeconds) || predictedSeconds <= 0 || predictedSeconds > 43200) {
      return jsonError("Predicted time must be a positive number of seconds", 400);
    }
    const ev = await resolveEventByIdOrSlug(db, eventId);
    if (!ev) return jsonError("Unknown event", 404);
    const startMs = new Date(`${ev.start_date}T00:00:00+05:30`).getTime();
    if (Number.isNaN(startMs)) return jsonError("That event has no usable start date", 400);
    if (Date.now() >= startMs - 3600 * 1000) return jsonError("Entries closed 1 hour before the event start", 400);

    await db
      .prepare(
        `INSERT INTO fan_predict_times (identity_id, event_id, predicted_seconds)
         VALUES (?, ?, ?)
         ON CONFLICT(identity_id, event_id) DO UPDATE SET
           predicted_seconds = excluded.predicted_seconds,
           updated_at = datetime('now')`,
      )
      .bind(identityId, ev.event_id, predictedSeconds)
      .run();
    const awarded = await awardPointsOnce(db, identityId, "predict-time", FAN_ZONE_PREDICT_TIME_POINTS, currentWeeklyPayload().week_start, ev.event_id);
    return jsonOk({ ok: true, status: "awaiting_verified_result", points_awarded: awarded ? FAN_ZONE_PREDICT_TIME_POINTS : 0 });
  }

  // 10. GET /api/fan/leaderboard — MUST return JSON Array (LeaderboardRow[]), never a wrapped object!
  if (path === "/api/fan/leaderboard" && request.method === "GET") {
    const res = await db
      .prepare(
        `SELECT i.name AS name, COALESCE(SUM(p.points), 0) AS points
         FROM fan_identities i
         LEFT JOIN fan_points p ON p.identity_id = i.id
         GROUP BY i.id, i.name
         ORDER BY points DESC, i.created_at ASC
         LIMIT 20`,
      )
      .all<{ name: string; points: number }>();
    const rows = (res.results ?? []).map((r) => {
      const pts = Number(r.points ?? 0);
      return { name: r.name, points: pts, level: levelForPoints(pts), demo_data: false };
    });
    return jsonOk(rows);
  }

  // 11. Private Leagues
  if (path === "/api/fan/league" && request.method === "POST") {
    const body = await readJsonBody<{ identity_id?: unknown; name?: unknown }>(request);
    const identityId = cleanText(body?.identity_id, 80);
    const name = cleanText(body?.name, 80) || null;
    if (!identityId) return jsonError("identity_id is required", 400);
    const ident = await db.prepare("SELECT id FROM fan_identities WHERE id = ? LIMIT 1").bind(identityId).first();
    if (!ident) return jsonError("Unknown fan identity", 404);
    let code = "";
    for (let i = 0; i < 10; i++) {
      const candidate = randomLeagueCode();
      const ins = await db
        .prepare("INSERT OR IGNORE INTO fan_leagues (code, name, created_by) VALUES (?, ?, ?)")
        .bind(candidate, name, identityId)
        .run();
      if (Number(ins.meta?.changes ?? 0) > 0) {
        code = candidate;
        break;
      }
    }
    if (!code) return jsonError("Could not create a league code — try again", 503);
    await db.prepare("INSERT OR IGNORE INTO fan_league_members (code, identity_id) VALUES (?, ?)").bind(code, identityId).run();
    return jsonOk({ code, name });
  }

  if (path === "/api/fan/league/join" && request.method === "POST") {
    const body = await readJsonBody<{ identity_id?: unknown; code?: unknown }>(request);
    const identityId = cleanText(body?.identity_id, 80);
    const code = cleanText(body?.code, 20).toUpperCase();
    if (!identityId || !code) return jsonError("identity_id and code are required", 400);
    const ident = await db.prepare("SELECT id FROM fan_identities WHERE id = ? LIMIT 1").bind(identityId).first();
    if (!ident) return jsonError("Unknown fan identity", 404);
    const league = await db.prepare("SELECT code FROM fan_leagues WHERE code = ? LIMIT 1").bind(code).first();
    if (!league) return jsonError("Unknown league code", 404);
    await db.prepare("INSERT OR IGNORE INTO fan_league_members (code, identity_id) VALUES (?, ?)").bind(code, identityId).run();
    return jsonOk({ ok: true });
  }

  const leagueMatch = path.match(/^\/api\/fan\/league\/([^/]+)$/);
  if (leagueMatch && request.method === "GET") {
    const code = decodeURIComponent(leagueMatch[1]).toUpperCase();
    const league = await db.prepare("SELECT code, name FROM fan_leagues WHERE code = ? LIMIT 1").bind(code).first<{ code: string; name: string | null }>();
    if (!league) return jsonError("Unknown league code", 404);
    const memRes = await db
      .prepare(
        `SELECT i.name FROM fan_league_members m
         JOIN fan_identities i ON i.id = m.identity_id
         WHERE m.code = ?
         ORDER BY m.created_at ASC`,
      )
      .bind(code)
      .all<{ name: string }>();
    return jsonOk({ code: league.code, name: league.name ?? null, members: (memRes.results ?? []).map((m) => m.name) });
  }

  // 12. POST /api/fan/attended
  if (path === "/api/fan/attended" && request.method === "POST") {
    const body = await readJsonBody<{ identity_id?: unknown; event_id?: unknown }>(request);
    const identityId = cleanText(body?.identity_id, 80);
    const eventId = cleanText(body?.event_id, 40);
    if (!identityId || !eventId) return jsonError("identity_id and event_id are required", 400);
    const ident = await db.prepare("SELECT id FROM fan_identities WHERE id = ? LIMIT 1").bind(identityId).first();
    if (!ident) return jsonError("Unknown fan identity", 404);
    const ev = await resolveEventByIdOrSlug(db, eventId);
    if (!ev) return jsonError("Unknown event", 404);
    await db.prepare("INSERT OR IGNORE INTO fan_attendance (identity_id, event_id) VALUES (?, ?)").bind(identityId, ev.event_id).run();
    return jsonOk({ ok: true, badge: "self-reported-attendee", note: "You marked yourself attended — this is not a verified attendance record." });
  }

  // 13. GET /api/fan/quizzes
  if (path === "/api/fan/quizzes" && request.method === "GET") {
    const res = await db.prepare("SELECT * FROM fan_quizzes ORDER BY RANDOM() LIMIT 5").all<any>();
    const rows = res.results ?? [];
    const quizzes = rows.map((q) => {
      let options: string[] = [];
      try { options = JSON.parse(q.options_json || "[]"); } catch {}
      const ansIdx = Number(q.answer_index ?? 0);
      return {
        id: q.id,
        sport: q.sport,
        question: q.question,
        options,
        answer: options[ansIdx] ?? options[0] ?? "",
        answerIndex: ansIdx,
        explanation: q.explanation ?? "",
        difficulty: q.difficulty ?? "medium",
        category: q.category ?? "Olympics",
      };
    });
    return jsonOk({
      count: quizzes.length,
      quizzes,
      round: quizzes,
      telemetry_source: "Momentum India Dynamic Sports Trivia Engine",
      updated_at: rows[0]?.created_at ?? null,
    });
  }

  // 14. GET /api/fan/polls & POST /api/fan/polls/:id/vote
  if (path === "/api/fan/polls" && request.method === "GET") {
    const res = await db.prepare("SELECT * FROM fan_polls WHERE status = 'active' ORDER BY id ASC").all<any>();
    const rows = res.results ?? [];
    const polls = rows.map((p) => {
      let options: string[] = [];
      let votes: Record<string, number> = {};
      try { options = JSON.parse(p.options_json || "[]"); } catch {}
      try { votes = JSON.parse(p.votes_json || "{}"); } catch {}
      const total_votes = Object.values(votes).reduce((a, b) => a + (Number(b) || 0), 0);
      return {
        id: p.id,
        title: p.title,
        topic: p.category,
        question: p.title,
        category: p.category,
        options,
        votes,
        total_votes,
        status: p.status,
        demo: false,
        updatedAt: toIso8601Utc(p.updated_at ?? p.created_at ?? null),
      };
    });
    const updatedAt = polls[0]?.updatedAt ?? null;
    return jsonOk({
      count: polls.length,
      active_real_polls: polls.length,
      demo_polls: 0,
      polls,
      source: "Momentum India Community Telemetry",
      telemetry_source: "Momentum India Community Telemetry",
      ...(updatedAt ? { updatedAt, updated_at: updatedAt } : {}),
    });
  }

  const voteMatch = path.match(/^\/api\/fan\/polls\/(\d+)\/vote$/);
  if (voteMatch && request.method === "POST") {
    const pollId = Number(voteMatch[1]);
    const body = await readJsonBody<{ optionIndex?: unknown }>(request);
    const optionIndex = Number(body?.optionIndex);
    if (!Number.isInteger(pollId) || !Number.isInteger(optionIndex) || optionIndex < 0) {
      return jsonError("Invalid poll vote selection", 400);
    }
    const poll = await db.prepare("SELECT * FROM fan_polls WHERE id = ? LIMIT 1").bind(pollId).first<any>();
    if (!poll) return jsonError("Poll not found.", 404);
    if (poll.status !== "active") return jsonError("This poll is closed.", 409);
    if (poll.closes_at && new Date(poll.closes_at).getTime() <= Date.now()) return jsonError("This poll has closed.", 409);
    let options: string[] = [];
    let votes: Record<string, number> = {};
    try { options = JSON.parse(poll.options_json || "[]"); } catch {}
    try { votes = JSON.parse(poll.votes_json || "{}"); } catch {}
    if (optionIndex >= options.length) return jsonError("Invalid poll option.", 400);

    const ip = request.headers.get("CF-Connecting-IP") ?? request.headers.get("X-Forwarded-For") ?? "anon";
    const ipHash = await sha256Hex(`${ip}|${env.MANAGE_SECRET ?? "momentum-poll-salt"}`);
    const ins = await db
      .prepare("INSERT OR IGNORE INTO poll_votes (poll_id, ip_hash, option_index) VALUES (?, ?, ?)")
      .bind(pollId, ipHash, optionIndex)
      .run();
    if (Number(ins.meta?.changes ?? 0) === 0) {
      return jsonError("You have already voted in this poll.", 409);
    }
    const key = String(optionIndex);
    votes[key] = (Number(votes[key]) || 0) + 1;
    const nowIso = new Date().toISOString();
    await db
      .prepare("UPDATE fan_polls SET votes_json = ?, updated_at = ? WHERE id = ?")
      .bind(JSON.stringify(votes), nowIso, pollId)
      .run();
    return jsonOk({ ok: true, votes, updatedAt: nowIso });
  }

  // 15. Legacy predictions endpoints (/api/fan, /api/fan/mine/:email, /api/fan/pick)
  if (path === "/api/fan" && request.method === "GET") {
    const qRes = await db.prepare("SELECT * FROM predictions WHERE deleted_at IS NULL ORDER BY id DESC").all<any>();
    const pRes = await db
      .prepare("SELECT nickname, COUNT(*) AS picks FROM picks WHERE deleted_at IS NULL GROUP BY LOWER(email), nickname ORDER BY picks DESC LIMIT 20")
      .all<{ nickname: string; picks: number }>();
    const cnt = await db.prepare("SELECT COUNT(DISTINCT LOWER(email)) AS n FROM picks WHERE deleted_at IS NULL").first<{ n: number }>();
    return jsonOk({
      questions: qRes.results ?? [],
      leaderboard: (pRes.results ?? []).map((r) => ({ nickname: r.nickname, points: Number(r.picks) * 10, picks: Number(r.picks) })),
      players: Number(cnt?.n ?? 0),
    });
  }

  if (path.startsWith("/api/fan/mine/") && request.method === "GET") {
    const email = normalizeEmail(decodeURIComponent(path.slice("/api/fan/mine/".length)));
    if (!EMAIL_RE.test(email)) return jsonError("Invalid email address", 400);
    const res = await db
      .prepare("SELECT qid, choice FROM picks WHERE LOWER(email) = ? AND deleted_at IS NULL")
      .bind(email)
      .all<{ qid: number; choice: string }>();
    return jsonOk({ picks: res.results ?? [] });
  }

  if (path === "/api/fan/pick" && request.method === "POST") {
    const body = await readJsonBody<{ qid?: unknown; choice?: unknown; nickname?: unknown; email?: unknown }>(request);
    const qid = Number(body?.qid);
    const choice = cleanText(body?.choice, 120);
    const nickname = cleanText(body?.nickname, 24);
    const email = normalizeEmail(body?.email);
    if (!Number.isInteger(qid) || qid <= 0 || !choice || nickname.length < 2 || !EMAIL_RE.test(email)) {
      return jsonError("Invalid pick submission", 400);
    }
    const qn = await db.prepare("SELECT * FROM predictions WHERE id = ? AND deleted_at IS NULL LIMIT 1").bind(qid).first<any>();
    if (!qn || qn.status !== "open") return jsonError("That question is closed", 404);
    if (new Date(qn.closes_at).getTime() <= Date.now()) return jsonError("Picks for this question have closed", 409);
    await db
      .prepare(
        `INSERT INTO picks (qid, nickname, email, choice) VALUES (?, ?, ?, ?)
         ON CONFLICT(qid, email) DO UPDATE SET choice = excluded.choice, nickname = excluded.nickname`,
      )
      .bind(qid, nickname, email, choice)
      .run();
    const qRes = await db.prepare("SELECT * FROM predictions WHERE deleted_at IS NULL ORDER BY id DESC").all();
    return jsonOk({ ok: true, questions: qRes.results ?? [] }, 201);
  }

  return null;
}
