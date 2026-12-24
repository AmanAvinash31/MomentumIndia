import { tournamentRows } from "./tournament";
import { tournamentUrl, youthGames } from "../shared/tournament";
import {
  KIYG_DATA_URL,
  KIYG_EDITION_KEY,
  KIYG_PLAYERS_URL,
  KIYG_ROUTE,
  KIYG_SOURCE_URL,
  buildKiygEventCoveragePatch,
  cleanKiygLabel,
  computeCompetitionRanks,
  formatKiygSyncedIst,
  kiygFaqs,
  kiygSlug,
  normalizeAthleteDisplayName,
  type KiygAthleteEvent,
  type KiygAthleteRow,
  type KiygEventMedalRow,
  type KiygGroupedEvent,
  type KiygHomeTeaser,
  type KiygSportDetail,
  type KiygSportRow,
  type KiygStateDetail,
  type KiygStateRow,
  type KiygStateSportRow,
  type KiygSyncMeta,
  type KiygTallySummary,
} from "../shared/khelo-india";
import { jsonError, jsonOk, type D1Database, type D1PreparedStatement, type Env } from "./types";

const KIYG_CACHE_TTL_MS = 5 * 60 * 1000;

interface CacheEntry<T> {
  value: T | null;
  expiresAt: number;
  inFlight: Promise<T | null> | null;
}

const summaryCache: CacheEntry<KiygTallySummary> = {
  value: null,
  expiresAt: 0,
  inFlight: null,
};

export function clearKiygCache(): void {
  summaryCache.value = null;
  summaryCache.expiresAt = 0;
  summaryCache.inFlight = null;
}

function safeJsonArray<T>(raw: unknown): T[] {
  if (typeof raw !== "string" || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function mapAthlete(row: Record<string, unknown>): KiygAthleteRow {
  return {
    id: Number(row.id ?? 0),
    athlete_name: String(row.athlete_name ?? ""),
    state_name: String(row.state_name ?? ""),
    state_slug: String(row.state_slug ?? ""),
    primary_sport: String(row.primary_sport ?? ""),
    primary_sport_slug: String(row.primary_sport_slug ?? ""),
    sports: safeJsonArray<string>(row.sports_json),
    gold: Number(row.gold ?? 0),
    silver: Number(row.silver ?? 0),
    bronze: Number(row.bronze ?? 0),
    total: Number(row.total ?? 0),
    rank: Number(row.rank ?? 0),
    events: safeJsonArray<KiygAthleteEvent>(row.events_json),
  };
}

function esc(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function getKiygMeta(db: D1Database): Promise<KiygSyncMeta | null> {
  if (summaryCache.value && Date.now() < summaryCache.expiresAt) {
    return summaryCache.value.meta;
  }
  try {
    const row = await db
      .prepare("SELECT * FROM khelo_india_sync_meta WHERE edition_key = ?")
      .bind(KIYG_EDITION_KEY)
      .first<KiygSyncMeta>();
    return row ?? null;
  } catch {
    return null;
  }
}

export async function getKiygSummary(db: D1Database): Promise<KiygTallySummary | null> {
  const now = Date.now();
  if (summaryCache.value && now < summaryCache.expiresAt) {
    return summaryCache.value;
  }
  if (summaryCache.inFlight) {
    return summaryCache.inFlight;
  }
  summaryCache.inFlight = (async () => {
    try {
      const meta = await db
        .prepare("SELECT * FROM khelo_india_sync_meta WHERE edition_key = ?")
        .bind(KIYG_EDITION_KEY)
        .first<KiygSyncMeta>();
      if (!meta) return null;

      const [statesRes, sportsRes, stateSportsRes, athletesRes] = await Promise.all([
        db
          .prepare("SELECT * FROM khelo_india_states ORDER BY rank ASC, name ASC")
          .all<KiygStateRow>(),
        db
          .prepare("SELECT * FROM khelo_india_sports ORDER BY total DESC, gold DESC, name ASC")
          .all<KiygSportRow>(),
        db
          .prepare("SELECT state_id, sport_id, state_slug, sport_slug, gold, silver, bronze, total FROM khelo_india_state_sport")
          .all<KiygStateSportRow>(),
        db
          .prepare("SELECT * FROM khelo_india_athletes ORDER BY rank ASC, total DESC, athlete_name ASC LIMIT 50")
          .all<Record<string, unknown>>(),
      ]);

      const data: KiygTallySummary = {
        meta,
        states: statesRes.results ?? [],
        sports: sportsRes.results ?? [],
        stateSports: stateSportsRes.results ?? [],
        topAthletes: (athletesRes.results ?? []).map(mapAthlete),
      };
      summaryCache.value = data;
      summaryCache.expiresAt = Date.now() + KIYG_CACHE_TTL_MS;
      return data;
    } catch {
      return summaryCache.value;
    } finally {
      summaryCache.inFlight = null;
    }
  })();
  return summaryCache.inFlight;
}

export async function getKiygHomeTeaser(db: D1Database): Promise<KiygHomeTeaser | null> {
  const summary = await getKiygSummary(db);
  if (!summary) return null;
  return {
    edition_name: summary.meta.edition_name,
    host_state: summary.meta.host_state,
    dates_label: summary.meta.dates_label,
    total_medals: summary.meta.total_medals,
    total_sports: summary.meta.total_sports,
    total_states: summary.meta.total_states,
    last_synced_at: summary.meta.last_synced_at,
    top3: summary.states.slice(0, 3).map((s) => ({
      rank: s.rank,
      name: s.name,
      slug: s.slug,
      gold: s.gold,
      silver: s.silver,
      bronze: s.bronze,
      total: s.total,
    })),
  };
}

export async function getKiygStateDetail(db: D1Database, slug: string): Promise<KiygStateDetail | null> {
  const summary = await getKiygSummary(db);
  if (!summary) return null;
  const cleanSlug = slug.trim().toLowerCase();
  const state = summary.states.find((s) => s.slug === cleanSlug);
  if (!state) return null;

  const sportNameById = new Map(summary.sports.map((sp) => [sp.sport_id, sp.name]));
  const sportsBreakdown = summary.stateSports
    .filter((ss) => ss.state_slug === cleanSlug)
    .map((ss) => ({
      ...ss,
      sport_name: sportNameById.get(ss.sport_id) ?? ss.sport_slug,
    }))
    .sort((a, b) => b.gold - a.gold || b.silver - a.silver || b.bronze - a.bronze || a.sport_name.localeCompare(b.sport_name));

  const [eventsRes, athletesRes] = await Promise.all([
    db
      .prepare(
        `SELECT id, event_id, sport_id, sport_slug, sport_name, state_id, state_slug, state_name,
                event_name, gender, medal, game_type, athlete_name, medal_date, date_label
         FROM khelo_india_events
         WHERE state_slug = ?
         ORDER BY CASE medal WHEN 'gold' THEN 1 WHEN 'silver' THEN 2 ELSE 3 END, sport_name ASC, event_name ASC`,
      )
      .bind(cleanSlug)
      .all<KiygEventMedalRow>(),
    db
      .prepare("SELECT * FROM khelo_india_athletes WHERE state_slug = ? ORDER BY rank ASC, total DESC, athlete_name ASC")
      .bind(cleanSlug)
      .all<Record<string, unknown>>(),
  ]);

  return {
    meta: summary.meta,
    state,
    sportsBreakdown,
    events: eventsRes.results ?? [],
    athletes: (athletesRes.results ?? []).map(mapAthlete),
  };
}

export async function getKiygSportDetail(db: D1Database, slug: string): Promise<KiygSportDetail | null> {
  const summary = await getKiygSummary(db);
  if (!summary) return null;
  const cleanSlug = slug.trim().toLowerCase();
  const sport = summary.sports.find((sp) => sp.slug === cleanSlug);
  if (!sport) return null;

  const stateNameById = new Map(summary.states.map((s) => [s.state_id, s.name]));
  const rawBoard = summary.stateSports
    .filter((ss) => ss.sport_slug === cleanSlug)
    .map((ss) => ({
      ...ss,
      state_name: stateNameById.get(ss.state_id) ?? ss.state_slug,
    }));
  const stateLeaderboard = computeCompetitionRanks(rawBoard);

  const [eventsRes, athletesRes] = await Promise.all([
    db
      .prepare(
        `SELECT id, event_id, sport_id, sport_slug, sport_name, state_id, state_slug, state_name,
                event_name, gender, medal, game_type, athlete_name, medal_date, date_label
         FROM khelo_india_events
         WHERE sport_slug = ?
         ORDER BY event_name ASC, gender ASC, medal_date ASC, CASE medal WHEN 'gold' THEN 1 WHEN 'silver' THEN 2 ELSE 3 END`,
      )
      .bind(cleanSlug)
      .all<KiygEventMedalRow>(),
    db
      .prepare("SELECT * FROM khelo_india_athletes WHERE primary_sport_slug = ? ORDER BY rank ASC, total DESC, athlete_name ASC LIMIT 20")
      .bind(cleanSlug)
      .all<Record<string, unknown>>(),
  ]);

  const byEvent = new Map<number, KiygGroupedEvent>();
  for (const row of eventsRes.results ?? []) {
    const existing = byEvent.get(row.event_id) ?? {
      event_id: row.event_id,
      event_name: row.event_name,
      gender: row.gender,
      game_type: row.game_type,
      medal_date: row.medal_date,
      date_label: row.date_label,
      gold: [],
      silver: [],
      bronze: [],
    };
    existing[row.medal].push({
      athlete_name: row.athlete_name,
      state_name: row.state_name,
      state_slug: row.state_slug,
    });
    byEvent.set(row.event_id, existing);
  }
  const events = [...byEvent.values()].sort(
    (a, b) =>
      String(a.event_name).localeCompare(String(b.event_name)) ||
      String(a.gender ?? "").localeCompare(String(b.gender ?? "")),
  );

  return {
    meta: summary.meta,
    sport,
    stateLeaderboard,
    events,
    athletes: (athletesRes.results ?? []).map(mapAthlete),
  };
}

function assertNonNegInt(v: unknown, label: string): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0) throw new Error(`Invalid KIYG count for ${label}: ${String(v)}`);
  return n;
}

export async function syncKiygOfficial(env: Env): Promise<{
  ok: boolean;
  states: number;
  sports: number;
  eventMedals: number;
  athletes: number;
  totalMedals: number;
  lastSyncedAt: string;
}> {
  const headers = {
    "User-Agent": "TheMomentumIndiaBot/1.0 (+https://themomentumindia.com)",
    Accept: "application/json",
  };
  const [tallyRes, playersRes] = await Promise.all([
    fetch(KIYG_DATA_URL, { headers, signal: AbortSignal.timeout(12000) }),
    fetch(KIYG_PLAYERS_URL, { headers, signal: AbortSignal.timeout(12000) }),
  ]);
  if (!tallyRes.ok) throw new Error(`KIYG tally HTTP ${tallyRes.status}`);
  if (!playersRes.ok) throw new Error(`KIYG players HTTP ${playersRes.status}`);

  const tallyData = (await tallyRes.json()) as { states?: Array<Record<string, unknown>> };
  const playersData = (await playersRes.json()) as Array<Record<string, unknown>>;
  if (!Array.isArray(tallyData?.states) || tallyData.states.length === 0) {
    throw new Error("KIYG official tally returned no states");
  }
  if (!Array.isArray(playersData)) {
    throw new Error("KIYG official players returned invalid payload");
  }

  const stateRowsRaw: Array<Omit<KiygStateRow, "rank">> = [];
  const sportsMap = new Map<number, Omit<KiygSportRow, "event_count"> & { eventIds: Set<number> }>();
  const stateSportRows: KiygStateSportRow[] = [];
  const eventRows: Array<Omit<KiygEventMedalRow, "id">> = [];
  let totalGold = 0;
  let totalSilver = 0;
  let totalBronze = 0;
  let totalMedals = 0;
  let latestMedalDate = "";

  for (const s of tallyData.states) {
    const stateId = assertNonNegInt(s.state_id, "state_id");
    const name = cleanKiygLabel(String(s.name ?? ""));
    const stateSlug = kiygSlug(name);
    const gold = assertNonNegInt(s.gold, `${name}.gold`);
    const silver = assertNonNegInt(s.silver, `${name}.silver`);
    const bronze = assertNonNegInt(s.bronze, `${name}.bronze`);
    const total = assertNonNegInt(s.total, `${name}.total`);
    if (gold + silver + bronze !== total) throw new Error(`State total mismatch for ${name}`);
    const sports = Array.isArray(s.sports) ? (s.sports as Array<Record<string, unknown>>) : [];
    const sportsWon = sports.filter((sp) => assertNonNegInt(sp.total, `${name}.sp.total`) > 0).length;
    totalGold += gold;
    totalSilver += silver;
    totalBronze += bronze;
    totalMedals += total;

    stateRowsRaw.push({
      state_id: stateId,
      slug: stateSlug,
      name,
      sports_won: sportsWon,
      gold,
      silver,
      bronze,
      total,
      is_host: name.toLowerCase() === "telangana" ? 1 : 0,
      flag_url: s.flag ? cleanKiygLabel(String(s.flag)) : null,
    });

    for (const sp of sports) {
      const sportId = assertNonNegInt(sp.sport_id, `${name}.sport_id`);
      const sportName = cleanKiygLabel(String(sp.name ?? ""));
      const sportSlug = kiygSlug(sportName);
      const spGold = assertNonNegInt(sp.gold, `${name}.${sportName}.gold`);
      const spSilver = assertNonNegInt(sp.silver, `${name}.${sportName}.silver`);
      const spBronze = assertNonNegInt(sp.bronze, `${name}.${sportName}.bronze`);
      const spTotal = assertNonNegInt(sp.total, `${name}.${sportName}.total`);
      if (spGold + spSilver + spBronze !== spTotal) throw new Error(`Sport total mismatch for ${name}/${sportName}`);

      stateSportRows.push({
        state_id: stateId,
        sport_id: sportId,
        state_slug: stateSlug,
        sport_slug: sportSlug,
        gold: spGold,
        silver: spSilver,
        bronze: spBronze,
        total: spTotal,
      });

      const cur = sportsMap.get(sportId) ?? {
        sport_id: sportId,
        slug: sportSlug,
        name: sportName,
        gold: 0,
        silver: 0,
        bronze: 0,
        total: 0,
        eventIds: new Set<number>(),
      };
      cur.gold += spGold;
      cur.silver += spSilver;
      cur.bronze += spBronze;
      cur.total += spTotal;

      const evs = Array.isArray(sp.events) ? (sp.events as Array<Record<string, unknown>>) : [];
      for (const ev of evs) {
        const eventId = assertNonNegInt(ev.event_id, `${sportName}.event_id`);
        cur.eventIds.add(eventId);
        const medal = cleanKiygLabel(String(ev.medal ?? "")).toLowerCase();
        if (medal !== "gold" && medal !== "silver" && medal !== "bronze") {
          throw new Error(`Invalid medal value: ${medal}`);
        }
        const medalDate = ev.medal_date ? cleanKiygLabel(String(ev.medal_date)) : null;
        if (medalDate && /^\d{4}-\d{2}-\d{2}$/.test(medalDate) && medalDate > latestMedalDate) {
          latestMedalDate = medalDate;
        }
        eventRows.push({
          event_id: eventId,
          sport_id: sportId,
          sport_slug: sportSlug,
          sport_name: sportName,
          state_id: stateId,
          state_slug: stateSlug,
          state_name: name,
          event_name: cleanKiygLabel(String(ev.event_name ?? "")),
          gender: ev.gender ? cleanKiygLabel(String(ev.gender)) : null,
          medal,
          game_type: ev.game_type ? cleanKiygLabel(String(ev.game_type)).toLowerCase() : null,
          athlete_name: normalizeAthleteDisplayName(String(ev.who ?? "Team")),
          medal_date: medalDate,
          date_label: ev.date ? cleanKiygLabel(String(ev.date)) : null,
        });
      }
      sportsMap.set(sportId, cur);
    }
  }

  const states = computeCompetitionRanks(stateRowsRaw);
  const sports: KiygSportRow[] = [...sportsMap.values()]
    .map(({ eventIds, ...rest }) => ({ ...rest, event_count: eventIds.size }))
    .sort((a, b) => b.total - a.total || b.gold - a.gold || a.name.localeCompare(b.name));

  const athleteRaw = playersData.map((p) => {
    const athleteName = normalizeAthleteDisplayName(String(p.athleteName ?? ""));
    const stateName = cleanKiygLabel(String(p.name ?? ""));
    const stateSlug = kiygSlug(stateName);
    const gold = assertNonNegInt(p.gold, `${athleteName}.gold`);
    const silver = assertNonNegInt(p.silver, `${athleteName}.silver`);
    const bronze = assertNonNegInt(p.bronze, `${athleteName}.bronze`);
    const total = assertNonNegInt(p.total, `${athleteName}.total`);
    if (gold + silver + bronze !== total) throw new Error(`Athlete total mismatch for ${athleteName}`);
    const events: KiygAthleteEvent[] = (Array.isArray(p.events) ? (p.events as Array<Record<string, unknown>>) : []).map((ev) => ({
      event_id: assertNonNegInt(ev.event_id, `${athleteName}.event_id`),
      event_name: cleanKiygLabel(String(ev.event_name ?? "")),
      sport_name: cleanKiygLabel(String(ev.sport_name ?? "")),
      medal: cleanKiygLabel(String(ev.medal ?? "")).toLowerCase() as "gold" | "silver" | "bronze",
    }));
    const spList = [...new Set(events.map((e) => e.sport_name).filter(Boolean))];
    const primarySport = spList[0] || "Multi-sport";
    return {
      athlete_name: athleteName,
      state_name: stateName,
      state_slug: stateSlug,
      primary_sport: primarySport,
      primary_sport_slug: kiygSlug(primarySport),
      sports_json: JSON.stringify(spList),
      gold,
      silver,
      bronze,
      total,
      events_json: JSON.stringify(events),
    };
  });
  const athletes = computeCompetitionRanks(athleteRaw);

  const syncedAt = new Date().toISOString();
  const meta: KiygSyncMeta = {
    edition_key: KIYG_EDITION_KEY,
    edition_name: "8th Khelo India Youth Games 2026",
    host_state: "Telangana",
    dates_label: "11–22 Dec 2026",
    total_sports: sports.length,
    total_states: states.length,
    total_gold: totalGold,
    total_silver: totalSilver,
    total_bronze: totalBronze,
    total_medals: totalMedals,
    latest_medal_date: latestMedalDate || null,
    source_url: KIYG_SOURCE_URL,
    last_synced_at: syncedAt,
  };

  const db = env.DB as D1Database & { batch(stmts: D1PreparedStatement[]): Promise<unknown> };
  const existingEv = await db
    .prepare("SELECT coverage_json FROM events_2026 WHERE event_id = 'v-302'")
    .first<{ coverage_json: string | null }>();
  const patched = buildKiygEventCoveragePatch(existingEv?.coverage_json, {
    meta,
    states,
    sports,
    stateSports: stateSportRows,
    topAthletes: [],
  });

  const stmts: D1PreparedStatement[] = [
    db.prepare("DELETE FROM khelo_india_events"),
    db.prepare("DELETE FROM khelo_india_athletes"),
    db.prepare("DELETE FROM khelo_india_state_sport"),
    db.prepare("DELETE FROM khelo_india_sports"),
    db.prepare("DELETE FROM khelo_india_states"),
    db.prepare("DELETE FROM khelo_india_sync_meta"),
    db
      .prepare(
        `INSERT INTO khelo_india_sync_meta (
          edition_key, edition_name, host_state, dates_label, total_sports, total_states,
          total_gold, total_silver, total_bronze, total_medals, latest_medal_date, source_url, last_synced_at
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        meta.edition_key, meta.edition_name, meta.host_state, meta.dates_label, meta.total_sports, meta.total_states,
        meta.total_gold, meta.total_silver, meta.total_bronze, meta.total_medals, meta.latest_medal_date, meta.source_url, meta.last_synced_at,
      ),
    ...states.map((s) =>
      db
        .prepare("INSERT INTO khelo_india_states (state_id,slug,name,rank,sports_won,gold,silver,bronze,total,is_host,flag_url) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
        .bind(s.state_id, s.slug, s.name, s.rank, s.sports_won, s.gold, s.silver, s.bronze, s.total, s.is_host, s.flag_url),
    ),
    ...sports.map((sp) =>
      db
        .prepare("INSERT INTO khelo_india_sports (sport_id,slug,name,gold,silver,bronze,total,event_count) VALUES (?,?,?,?,?,?,?,?)")
        .bind(sp.sport_id, sp.slug, sp.name, sp.gold, sp.silver, sp.bronze, sp.total, sp.event_count),
    ),
    ...stateSportRows.map((ss) =>
      db
        .prepare("INSERT INTO khelo_india_state_sport (state_id,sport_id,state_slug,sport_slug,gold,silver,bronze,total) VALUES (?,?,?,?,?,?,?,?)")
        .bind(ss.state_id, ss.sport_id, ss.state_slug, ss.sport_slug, ss.gold, ss.silver, ss.bronze, ss.total),
    ),
    ...eventRows.map((ev) =>
      db
        .prepare(
          `INSERT INTO khelo_india_events (
            event_id,sport_id,sport_slug,sport_name,state_id,state_slug,state_name,
            event_name,gender,medal,game_type,athlete_name,medal_date,date_label
          ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        )
        .bind(
          ev.event_id, ev.sport_id, ev.sport_slug, ev.sport_name, ev.state_id, ev.state_slug, ev.state_name,
          ev.event_name, ev.gender, ev.medal, ev.game_type, ev.athlete_name, ev.medal_date, ev.date_label,
        ),
    ),
    ...athletes.map((a) =>
      db
        .prepare(
          `INSERT INTO khelo_india_athletes (
            athlete_name,state_name,state_slug,primary_sport,primary_sport_slug,sports_json,
            gold,silver,bronze,total,rank,events_json
          ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
        )
        .bind(
          a.athlete_name, a.state_name, a.state_slug, a.primary_sport, a.primary_sport_slug, a.sports_json,
          a.gold, a.silver, a.bronze, a.total, a.rank, a.events_json,
        ),
    ),
    db
      .prepare(
        `UPDATE events_2026
         SET coverage_json = ?, last_updated_at = ?, data_verified_at = ?, match_changed_at = ?, last_checked_at = ?
         WHERE event_id = 'v-302'`,
      )
      .bind(patched.coverageJson, syncedAt, syncedAt, syncedAt, syncedAt),
  ];

  for (let i = 0; i < stmts.length; i += 250) {
    await db.batch(stmts.slice(i, i + 250));
  }
  clearKiygCache();
  return {
    ok: true,
    states: states.length,
    sports: sports.length,
    eventMedals: eventRows.length,
    athletes: athletes.length,
    totalMedals,
    lastSyncedAt: syncedAt,
  };
}

export async function handleKiygApi(
  request: Request,
  env: Env,
  url: URL,
): Promise<Response | null> {
  if (request.method !== "GET") return null;
  const path = url.pathname;

  if(path==="/api/khelo-india/results/"+youthGames.key){
    const rows=await tournamentRows(env,youthGames);
    return rows.length?jsonOk(rows,200,{"Cache-Control":"public, max-age=120"}):jsonError("Results still syncing",503);
  }
  if (path === "/api/khelo-india/medal-tally") {
    const data = await getKiygSummary(env.DB);
    if (!data) return jsonError("Khelo India medal tally not synced yet", 404);
    return jsonOk(data, 200, { "Cache-Control": "public, max-age=120" });
  }

  const stateMatch = path.match(/^\/api\/khelo-india\/state\/([a-z0-9-]+)$/i);
  if (stateMatch) {
    const detail = await getKiygStateDetail(env.DB, stateMatch[1]);
    if (!detail) return jsonError("State not found in Khelo India 2026 medal tally", 404);
    return jsonOk(detail, 200, { "Cache-Control": "public, max-age=120" });
  }

  const sportMatch = path.match(/^\/api\/khelo-india\/sport\/([a-z0-9-]+)$/i);
  if (sportMatch) {
    const detail = await getKiygSportDetail(env.DB, sportMatch[1]);
    if (!detail) return jsonError("Sport not found in Khelo India 2026 medal tally", 404);
    return jsonOk(detail, 200, { "Cache-Control": "public, max-age=120" });
  }

  return null;
}

export function renderKiygSsrHtml(summary: KiygTallySummary | null): string {
  if (!summary) {
    return `<p>Official 8th Khelo India Youth Games 2026 medal tally is being synced from <a href="https://youth.kheloindia.gov.in/medal-tally" rel="external noopener">youth.kheloindia.gov.in</a>.</p>`;
  }
  const { meta, states, sports, topAthletes } = summary;
  const updated = formatKiygSyncedIst(meta.last_synced_at);
  const faqs = kiygFaqs(summary);

  const stateRowsHtml = states
    .map(
      (s) =>
        `<tr><td>${s.rank}</td><td><a href="${esc(tournamentUrl(youthGames,{state:s.name}))}">${esc(s.name)}</a>${s.is_host ? " (Host)" : ""}</td><td>${s.sports_won} / ${meta.total_sports}</td><td>${s.gold}</td><td>${s.silver}</td><td>${s.bronze}</td><td><strong>${s.total}</strong></td></tr>`,
    )
    .join("");

  const sportRowsHtml = sports
    .map(
      (sp) =>
        `<tr><td><a href="${esc(tournamentUrl(youthGames,{sport:sp.name}))}">${esc(sp.name)}</a></td><td>${sp.event_count}</td><td>${sp.gold}</td><td>${sp.silver}</td><td>${sp.bronze}</td><td><strong>${sp.total}</strong></td></tr>`,
    )
    .join("");

  const athleteRowsHtml = topAthletes
    .slice(0, 15)
    .map(
      (a) =>
        `<tr><td>${a.rank}</td><td>${esc(a.athlete_name)}</td><td>${esc(a.state_name)}</td><td>${esc(a.sports.join(", ") || a.primary_sport)}</td><td>${a.gold}</td><td>${a.silver}</td><td>${a.bronze}</td><td><strong>${a.total}</strong></td></tr>`,
    )
    .join("");

  const faqHtml = faqs
    .map(([q, a]) => `<dt><strong>${esc(q)}</strong></dt><dd>${esc(a)}</dd>`)
    .join("");

  return [
    `<p><strong>Completed · Final Results</strong> — ${esc(meta.edition_name)} · Host: ${esc(meta.host_state)} (${esc(meta.dates_label)}) · Final sync: ${esc(updated)} · Source: <a href="${esc(meta.source_url)}" rel="external noopener">youth.kheloindia.gov.in/medal-tally</a></p>`,
    `<p><strong>Final Totals:</strong> ${meta.total_medals} medals awarded (${meta.total_gold} Gold, ${meta.total_silver} Silver, ${meta.total_bronze} Bronze) across ${meta.total_sports} sports and ${meta.total_states} States &amp; UTs.</p>`,
    `<h2>State-Wise Medal Tally</h2>`,
    `<div style="overflow:auto"><table><caption>8th Khelo India Youth Games 2026 State and UT Medal Standings</caption><thead><tr><th scope="col">Rank</th><th scope="col">State / UT</th><th scope="col">Sports</th><th scope="col">Gold</th><th scope="col">Silver</th><th scope="col">Bronze</th><th scope="col">Total</th></tr></thead><tbody>${stateRowsHtml}</tbody></table></div>`,
    `<h2>Sport-Wise Medal Summary (${meta.total_sports} Sports)</h2>`,
    `<div style="overflow:auto"><table><caption>Medals by Sport at Khelo India Youth Games 2026</caption><thead><tr><th scope="col">Sport</th><th scope="col">Events</th><th scope="col">Gold</th><th scope="col">Silver</th><th scope="col">Bronze</th><th scope="col">Total</th></tr></thead><tbody>${sportRowsHtml}</tbody></table></div>`,
    `<h2>Top Multi-Medal Athletes</h2>`,
    `<div style="overflow:auto"><table><caption>Leading Athletes at Khelo India Youth Games 2026</caption><thead><tr><th scope="col">Rank</th><th scope="col">Athlete</th><th scope="col">State</th><th scope="col">Sport</th><th scope="col">Gold</th><th scope="col">Silver</th><th scope="col">Bronze</th><th scope="col">Total</th></tr></thead><tbody>${athleteRowsHtml}</tbody></table></div>`,
    `<h2>Frequently Asked Questions</h2><dl>${faqHtml}</dl>`,
    `<p><a href="/events/khelo-india-youth-games-2026">Khelo India Youth Games 2026 Event Hub</a> · <a href="/facilities">SAI &amp; Khelo India Facilities</a> · <a href="${esc(KIYG_ROUTE)}">Refresh Medal Tally</a></p>`,
  ].join("\n");
}
