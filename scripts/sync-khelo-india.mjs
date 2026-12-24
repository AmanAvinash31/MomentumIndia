#!/usr/bin/env node
/**
 * Idempotent CLI sync script for the 8th Khelo India Youth Games 2026 medal tally.
 * Fetches official JSON from youth.kheloindia.gov.in, validates totals (zero NaN),
 * builds SQL batches, and applies them to Cloudflare D1 (`momentum-db`).
 *
 * Usage:
 *   npm run sync:khelo-india              # sync remote D1
 *   npm run sync:khelo-india -- --local   # sync local D1
 *   npm run sync:khelo-india -- --dry-run # fetch + validate + preview only
 */
import { execFileSync } from "node:child_process";
import { writeFileSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const SOURCE_URL = "https://youth.kheloindia.gov.in/medal-tally";
const TALLY_API = "https://youth.kheloindia.gov.in/get-medal-tally-data";
const PLAYERS_API = "https://youth.kheloindia.gov.in/get-medal-tally-players";

const args = new Set(process.argv.slice(2));
const dryRun = args.has("--dry-run");
const useLocal = args.has("--local");

function cleanLabel(raw) {
  return String(raw ?? "").replace(/\s+/g, " ").trim();
}

function slugify(raw) {
  return cleanLabel(raw)
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normalizeName(raw) {
  const clean = cleanLabel(raw);
  if (!clean) return "";
  if (clean === clean.toUpperCase() || clean === clean.toLowerCase()) {
    return clean
      .split(" ")
      .map((w) => (w.length <= 2 ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1).toLowerCase()))
      .join(" ");
  }
  return clean;
}

function sqlVal(v) {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "number") {
    if (!Number.isFinite(v)) throw new Error(`Invalid numeric value: ${v}`);
    return String(v);
  }
  return `'${String(v).replace(/'/g, "''")}'`;
}

function assertInt(n, label) {
  const num = Number(n);
  if (!Number.isInteger(num) || num < 0) {
    throw new Error(`Invalid count for ${label}: ${n}`);
  }
  return num;
}

function computeRanks(rows, nameField) {
  const sorted = [...rows].sort(
    (a, b) =>
      b.gold - a.gold ||
      b.silver - a.silver ||
      b.bronze - a.bronze ||
      String(a[nameField]).localeCompare(String(b[nameField])),
  );
  let lastKey = "";
  let rank = 0;
  return sorted.map((row, idx) => {
    const key = `${row.gold}-${row.silver}-${row.bronze}`;
    if (key !== lastKey) {
      rank = idx + 1;
      lastKey = key;
    }
    return { ...row, rank };
  });
}

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; TheMomentumIndia/1.0; +https://themomentumindia.com)",
      Accept: "application/json",
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
  return res.json();
}

function chunkInsert(table, cols, rows, chunkSize = 80) {
  const stmts = [];
  for (let i = 0; i < rows.length; i += chunkSize) {
    const slice = rows.slice(i, i + chunkSize);
    const values = slice.map((r) => `(${cols.map((c) => sqlVal(r[c])).join(",")})`).join(",\n");
    stmts.push(`INSERT INTO ${table} (${cols.join(",")}) VALUES\n${values};`);
  }
  return stmts;
}

async function main() {
  console.log("Fetching official KIYG 2026 medal tally & athlete leaderboards...");
  const [tallyData, playersData] = await Promise.all([
    fetchJson(TALLY_API),
    fetchJson(PLAYERS_API),
  ]);

  if (!tallyData || !Array.isArray(tallyData.states) || tallyData.states.length === 0) {
    throw new Error("Official tally endpoint returned no states");
  }
  if (!Array.isArray(playersData)) {
    throw new Error("Official players endpoint returned invalid data");
  }

  const stateRowsRaw = [];
  const sportsMap = new Map();
  const stateSportRows = [];
  const eventRows = [];
  let latestMedalDate = "";
  let totalGold = 0;
  let totalSilver = 0;
  let totalBronze = 0;
  let totalMedals = 0;

  for (const s of tallyData.states) {
    const stateId = assertInt(s.state_id, `state_id:${s.name}`);
    const name = cleanLabel(s.name);
    const stateSlug = slugify(name);
    const gold = assertInt(s.gold, `${name}.gold`);
    const silver = assertInt(s.silver, `${name}.silver`);
    const bronze = assertInt(s.bronze, `${name}.bronze`);
    const total = assertInt(s.total, `${name}.total`);
    if (gold + silver + bronze !== total) {
      throw new Error(`State total mismatch for ${name}: ${gold}+${silver}+${bronze} != ${total}`);
    }
    const sports = Array.isArray(s.sports) ? s.sports : [];
    const sportsWon = sports.filter((sp) => assertInt(sp.total, `${name}.${sp.name}.total`) > 0).length;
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
      flag_url: s.flag ? cleanLabel(s.flag) : null,
    });

    for (const sp of sports) {
      const sportId = assertInt(sp.sport_id, `${name}.${sp.name}.sport_id`);
      const sportName = cleanLabel(sp.name);
      const sportSlug = slugify(sportName);
      const spGold = assertInt(sp.gold, `${name}.${sportName}.gold`);
      const spSilver = assertInt(sp.silver, `${name}.${sportName}.silver`);
      const spBronze = assertInt(sp.bronze, `${name}.${sportName}.bronze`);
      const spTotal = assertInt(sp.total, `${name}.${sportName}.total`);
      if (spGold + spSilver + spBronze !== spTotal) {
        throw new Error(`Sport total mismatch for ${name}/${sportName}: ${spGold}+${spSilver}+${spBronze} != ${spTotal}`);
      }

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

      const curSport = sportsMap.get(sportId) ?? {
        sport_id: sportId,
        slug: sportSlug,
        name: sportName,
        gold: 0,
        silver: 0,
        bronze: 0,
        total: 0,
        eventIds: new Set(),
      };
      curSport.gold += spGold;
      curSport.silver += spSilver;
      curSport.bronze += spBronze;
      curSport.total += spTotal;

      for (const ev of Array.isArray(sp.events) ? sp.events : []) {
        const eventId = assertInt(ev.event_id, `${sportName}.event_id`);
        curSport.eventIds.add(eventId);
        const medal = cleanLabel(ev.medal).toLowerCase();
        if (!["gold", "silver", "bronze"].includes(medal)) {
          throw new Error(`Unexpected medal value "${ev.medal}" in ${sportName}`);
        }
        const medalDate = ev.medal_date ? cleanLabel(ev.medal_date) : null;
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
          event_name: cleanLabel(ev.event_name),
          gender: ev.gender ? cleanLabel(ev.gender) : null,
          medal,
          game_type: ev.game_type ? cleanLabel(ev.game_type).toLowerCase() : null,
          athlete_name: normalizeName(ev.who || "Team"),
          medal_date: medalDate,
          date_label: ev.date ? cleanLabel(ev.date) : null,
        });
      }
      sportsMap.set(sportId, curSport);
    }
  }

  const stateRows = computeRanks(stateRowsRaw, "name");
  const sportRows = [...sportsMap.values()]
    .map(({ eventIds, ...rest }) => ({ ...rest, event_count: eventIds.size }))
    .sort((a, b) => b.total - a.total || b.gold - a.gold || a.name.localeCompare(b.name));

  const athleteRaw = playersData.map((p) => {
    const athleteName = normalizeName(p.athleteName);
    const stateName = cleanLabel(p.name);
    const stateSlug = slugify(stateName);
    const gold = assertInt(p.gold, `${athleteName}.gold`);
    const silver = assertInt(p.silver, `${athleteName}.silver`);
    const bronze = assertInt(p.bronze, `${athleteName}.bronze`);
    const total = assertInt(p.total, `${athleteName}.total`);
    if (gold + silver + bronze !== total) {
      throw new Error(`Athlete total mismatch for ${athleteName}: ${gold}+${silver}+${bronze} != ${total}`);
    }
    const events = (Array.isArray(p.events) ? p.events : []).map((ev) => ({
      event_id: assertInt(ev.event_id, `${athleteName}.event_id`),
      event_name: cleanLabel(ev.event_name),
      sport_name: cleanLabel(ev.sport_name),
      medal: cleanLabel(ev.medal).toLowerCase(),
    }));
    const sports = [...new Set(events.map((e) => e.sport_name).filter(Boolean))];
    const primarySport = sports[0] || "Multi-sport";
    return {
      athlete_name: athleteName,
      state_name: stateName,
      state_slug: stateSlug,
      primary_sport: primarySport,
      primary_sport_slug: slugify(primarySport),
      sports_json: JSON.stringify(sports),
      gold,
      silver,
      bronze,
      total,
      events_json: JSON.stringify(events),
    };
  });
  const athleteRows = computeRanks(athleteRaw, "athlete_name");

  const syncedAt = new Date().toISOString();
  const istLabel =
    new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" }).format(new Date(syncedAt)) +
    " · " +
    new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit", hour12: true }).format(new Date(syncedAt)).toUpperCase() +
    " IST";
  const leader = stateRows[0];
  const restTop = stateRows.slice(1, 5);
  const dailyScoreSummaryJson = JSON.stringify({
    seriesStatus: `Completed · Final Results · ${leader.name} #1 (${leader.gold}G, ${leader.silver}S, ${leader.bronze}B — ${leader.total} total)`,
    latestScoreline: [
      ...restTop.map((s) => `${s.name} ${s.rank === 2 ? "2nd" : s.rank === 3 ? "3rd" : `${s.rank}th`} (${s.gold}G, ${s.total})`),
      `${totalMedals} total medals (11–22 Dec 2026)`,
    ].join(" · "),
    asOfLabel: `Final · youth.kheloindia.gov.in · ${istLabel}`,
  });
  const medalTallyJson = JSON.stringify({
    asOfLabel: istLabel,
    entries: stateRows.map((s) => ({
      rank: s.rank, team: s.name, gold: s.gold, silver: s.silver, bronze: s.bronze, total: s.total,
    })),
  });
  console.log("Validated KIYG 2026 payload:", {
    states: stateRows.length,
    sports: sportRows.length,
    stateSports: stateSportRows.length,
    eventMedalRows: eventRows.length,
    athletes: athleteRows.length,
    totals: { gold: totalGold, silver: totalSilver, bronze: totalBronze, total: totalMedals },
    latestMedalDate,
    top3: stateRows.slice(0, 3).map((s) => `${s.rank}. ${s.name} ${s.gold}G/${s.silver}S/${s.bronze}B (${s.total})`),
  });

  if (dryRun) {
    console.log("Dry run complete — no database writes performed.");
    return;
  }

  const sqlLines = [
    "DELETE FROM khelo_india_events;",
    "DELETE FROM khelo_india_athletes;",
    "DELETE FROM khelo_india_state_sport;",
    "DELETE FROM khelo_india_sports;",
    "DELETE FROM khelo_india_states;",
    "DELETE FROM khelo_india_sync_meta;",
    ...chunkInsert(
      "khelo_india_sync_meta",
      [
        "edition_key", "edition_name", "host_state", "dates_label",
        "total_sports", "total_states", "total_gold", "total_silver",
        "total_bronze", "total_medals", "latest_medal_date", "source_url", "last_synced_at",
      ],
      [{
        edition_key: "kiyg-2026",
        edition_name: "8th Khelo India Youth Games 2026",
        host_state: "Telangana",
        dates_label: "11–22 Dec 2026",
        total_sports: sportRows.length,
        total_states: stateRows.length,
        total_gold: totalGold,
        total_silver: totalSilver,
        total_bronze: totalBronze,
        total_medals: totalMedals,
        latest_medal_date: latestMedalDate || null,
        source_url: SOURCE_URL,
        last_synced_at: syncedAt,
      }],
      1,
    ),
    ...chunkInsert(
      "khelo_india_states",
      ["state_id", "slug", "name", "rank", "sports_won", "gold", "silver", "bronze", "total", "is_host", "flag_url"],
      stateRows,
      50,
    ),
    ...chunkInsert(
      "khelo_india_sports",
      ["sport_id", "slug", "name", "gold", "silver", "bronze", "total", "event_count"],
      sportRows,
      50,
    ),
    ...chunkInsert(
      "khelo_india_state_sport",
      ["state_id", "sport_id", "state_slug", "sport_slug", "gold", "silver", "bronze", "total"],
      stateSportRows,
      80,
    ),
    ...chunkInsert(
      "khelo_india_events",
      [
        "event_id", "sport_id", "sport_slug", "sport_name", "state_id", "state_slug",
        "state_name", "event_name", "gender", "medal", "game_type", "athlete_name", "medal_date", "date_label",
      ],
      eventRows,
      60,
    ),
    ...chunkInsert(
      "khelo_india_athletes",
      [
        "athlete_name", "state_name", "state_slug", "primary_sport", "primary_sport_slug",
        "sports_json", "gold", "silver", "bronze", "total", "rank", "events_json",
      ],
      athleteRows,
      30,
    ),
    `UPDATE events_2026 SET coverage_json = json_set(COALESCE(NULLIF(coverage_json,''),'{}'), '$.dailyScoreSummary', json(${sqlVal(dailyScoreSummaryJson)}), '$.medalTally', json(${sqlVal(medalTallyJson)}), '$.medalTallyAsOf', ${sqlVal(istLabel)}), last_updated_at = ${sqlVal(syncedAt)}, data_verified_at = ${sqlVal(syncedAt)}, match_changed_at = ${sqlVal(syncedAt)}, last_checked_at = ${sqlVal(syncedAt)} WHERE event_id = 'v-302';`,
  ];

  const tmpFile = join(tmpdir(), `kiyg-sync-${Date.now()}.sql`);
  writeFileSync(tmpFile, sqlLines.join("\n") + "\n", "utf8");
  try {
    const modeFlag = useLocal ? "--local" : "--remote";
    execFileSync("./node_modules/.bin/wrangler", ["d1", "execute", "momentum-db", modeFlag, "--yes", "--file", tmpFile], {
      stdio: "inherit",
    });
    console.log(`Synced KIYG 2026 medal tally to D1 (${modeFlag}) at ${syncedAt}.`);
  } finally {
    try { unlinkSync(tmpFile); } catch {}
  }
}

main().catch((err) => {
  console.error("KIYG sync failed:", err);
  process.exit(1);
});
