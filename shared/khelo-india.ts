export const KIYG_ROUTE = "/khelo-india-medal-tally";
export const KIYG_EDITION_KEY = "kiyg-2026";
export const KIYG_SOURCE_URL = "https://youth.kheloindia.gov.in/medal-tally";
export const KIYG_DATA_URL = "https://youth.kheloindia.gov.in/get-medal-tally-data";
export const KIYG_PLAYERS_URL = "https://youth.kheloindia.gov.in/get-medal-tally-players";

export interface KiygSyncMeta {
  edition_key: string;
  edition_name: string;
  host_state: string;
  dates_label: string;
  total_sports: number;
  total_states: number;
  total_gold: number;
  total_silver: number;
  total_bronze: number;
  total_medals: number;
  latest_medal_date: string | null;
  source_url: string;
  last_synced_at: string;
}

export interface KiygStateRow {
  state_id: number;
  slug: string;
  name: string;
  rank: number;
  sports_won: number;
  gold: number;
  silver: number;
  bronze: number;
  total: number;
  is_host: number;
  flag_url: string | null;
}

export interface KiygSportRow {
  sport_id: number;
  slug: string;
  name: string;
  gold: number;
  silver: number;
  bronze: number;
  total: number;
  event_count: number;
}

export interface KiygStateSportRow {
  state_id: number;
  sport_id: number;
  state_slug: string;
  sport_slug: string;
  gold: number;
  silver: number;
  bronze: number;
  total: number;
}

export interface KiygEventMedalRow {
  id: number;
  event_id: number;
  sport_id: number;
  sport_slug: string;
  sport_name: string;
  state_id: number;
  state_slug: string;
  state_name: string;
  event_name: string;
  gender: string | null;
  medal: "gold" | "silver" | "bronze";
  game_type: string | null;
  athlete_name: string;
  medal_date: string | null;
  date_label: string | null;
}

export interface KiygAthleteEvent {
  event_id: number;
  event_name: string;
  sport_name: string;
  medal: "gold" | "silver" | "bronze";
}

export interface KiygAthleteRow {
  id: number;
  athlete_name: string;
  state_name: string;
  state_slug: string;
  primary_sport: string;
  primary_sport_slug: string;
  sports: string[];
  gold: number;
  silver: number;
  bronze: number;
  total: number;
  rank: number;
  events: KiygAthleteEvent[];
}

export interface KiygTallySummary {
  meta: KiygSyncMeta;
  states: KiygStateRow[];
  sports: KiygSportRow[];
  stateSports: KiygStateSportRow[];
  topAthletes: KiygAthleteRow[];
}

export interface KiygHomeTeaser {
  edition_name: string;
  host_state: string;
  dates_label: string;
  total_medals: number;
  total_sports: number;
  total_states: number;
  last_synced_at: string;
  top3: Array<Pick<KiygStateRow, "rank" | "name" | "slug" | "gold" | "silver" | "bronze" | "total">>;
}

export interface KiygStateDetail {
  meta: KiygSyncMeta;
  state: KiygStateRow;
  sportsBreakdown: Array<KiygStateSportRow & { sport_name: string }>;
  events: KiygEventMedalRow[];
  athletes: KiygAthleteRow[];
}

export interface KiygGroupedEvent {
  event_id: number;
  event_name: string;
  gender: string | null;
  game_type: string | null;
  medal_date: string | null;
  date_label: string | null;
  gold: Array<{ athlete_name: string; state_name: string; state_slug: string }>;
  silver: Array<{ athlete_name: string; state_name: string; state_slug: string }>;
  bronze: Array<{ athlete_name: string; state_name: string; state_slug: string }>;
}

export interface KiygSportDetail {
  meta: KiygSyncMeta;
  sport: KiygSportRow;
  stateLeaderboard: Array<KiygStateSportRow & { state_name: string; rank: number }>;
  events: KiygGroupedEvent[];
  athletes: KiygAthleteRow[];
}

export function kiygSlug(raw: string): string {
  return String(raw || "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function cleanKiygLabel(raw: string): string {
  return String(raw || "").replace(/\s+/g, " ").trim();
}

export function normalizeAthleteDisplayName(raw: string): string {
  const clean = cleanKiygLabel(raw);
  if (!clean) return "";
  // Only title-case fully uppercase or lowercase names; keep mixed case like "Nitheesh MS" intact.
  if (clean === clean.toUpperCase() || clean === clean.toLowerCase()) {
    return clean
      .split(" ")
      .map((w) => (w.length <= 2 ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1).toLowerCase()))
      .join(" ");
  }
  return clean;
}

export function computeCompetitionRanks<T extends { gold: number; silver: number; bronze: number; name?: string; athlete_name?: string }>(
  rows: readonly T[],
): Array<T & { rank: number }> {
  const sorted = [...rows].sort(
    (a, b) =>
      b.gold - a.gold ||
      b.silver - a.silver ||
      b.bronze - a.bronze ||
      String(a.name ?? a.athlete_name ?? "").localeCompare(String(b.name ?? b.athlete_name ?? "")),
  );
  let lastKey = "";
  let currentRank = 0;
  return sorted.map((row, idx) => {
    const key = `${row.gold}-${row.silver}-${row.bronze}`;
    if (key !== lastKey) {
      currentRank = idx + 1;
      lastKey = key;
    }
    return { ...row, rank: currentRank };
  });
}

export function formatKiygSyncedIst(iso?: string | null): string {
  if (!iso) return "Updated live";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "Updated live";
  const d = new Date(ms);
  const datePart = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
  const timePart = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
    .format(d)
    .toUpperCase();
  return `${datePart} · ${timePart} IST`;
}

export const KIYG_STATE_META: Record<string, { code: string; color: string }> = {
  "Andhra Pradesh": { code: "AP", color: "#C62828" },
  "Arunachal Pradesh": { code: "AR", color: "#6A1B9A" },
  Assam: { code: "AS", color: "#00838F" },
  Bihar: { code: "BR", color: "#EF6C00" },
  Chhattisgarh: { code: "CG", color: "#F57C00" },
  Goa: { code: "GA", color: "#00897B" },
  Gujarat: { code: "GJ", color: "#AD1457" },
  Haryana: { code: "HR", color: "#2E7D32" },
  "Himachal Pradesh": { code: "HP", color: "#1E88E5" },
  Jharkhand: { code: "JH", color: "#388E3C" },
  Karnataka: { code: "KA", color: "#C8102E" },
  Kerala: { code: "KL", color: "#43A047" },
  "Madhya Pradesh": { code: "MP", color: "#558B2F" },
  Maharashtra: { code: "MH", color: "#E65100" },
  Manipur: { code: "MN", color: "#4527A0" },
  Meghalaya: { code: "ML", color: "#283593" },
  Mizoram: { code: "MZ", color: "#0277BD" },
  Nagaland: { code: "NL", color: "#5D4037" },
  Odisha: { code: "OD", color: "#1F5FAD" },
  Punjab: { code: "PB", color: "#D97706" },
  Rajasthan: { code: "RJ", color: "#BF360C" },
  Sikkim: { code: "SK", color: "#00796B" },
  "Tamil Nadu": { code: "TN", color: "#AD1457" },
  Telangana: { code: "TG", color: "#D81B60" },
  Tripura: { code: "TR", color: "#8E24AA" },
  "Uttar Pradesh": { code: "UP", color: "#3949AB" },
  Uttarakhand: { code: "UK", color: "#2E7D32" },
  "West Bengal": { code: "WB", color: "#1565C0" },
  Delhi: { code: "DL", color: "#B71C1C" },
  "Jammu & Kashmir": { code: "JK", color: "#00695C" },
  Ladakh: { code: "LA", color: "#455A64" },
  Chandigarh: { code: "CH", color: "#6D4C41" },
  Puducherry: { code: "PY", color: "#0097A7" },
  "Andaman & Nicobar Islands": { code: "AN", color: "#00838F" },
  Lakshadweep: { code: "LD", color: "#0288D1" },
  "Dadra & Nagar Haveli and Daman & Diu": { code: "DD", color: "#7B1FA2" },
};

export function kiygStateBadge(name: string): { code: string; color: string } {
  const found = KIYG_STATE_META[name.trim()];
  if (found) return found;
  const words = name.trim().split(/\s+/);
  const code = words.length > 1 ? (words[0][0] + words[1][0]).toUpperCase() : name.trim().slice(0, 2).toUpperCase();
  return { code, color: "#1F4399" };
}

export function kiygSportEmoji(sportName: string): string {
  const s = sportName.toLowerCase();
  if (s.includes("swim")) return "🏊";
  if (s.includes("athlet")) return "🏃";
  if (s.includes("wrestl")) return "🤼";
  if (s.includes("box")) return "🥊";
  if (s.includes("judo")) return "🥋";
  if (s.includes("gymnast")) return "🤸";
  if (s.includes("fenc")) return "🤺";
  if (s.includes("weightlift")) return "🏋️";
  if (s.includes("cycl")) return "🚴";
  if (s.includes("shoot")) return "🎯";
  if (s.includes("row")) return "🚣";
  if (s.includes("archery")) return "🏹";
  if (s.includes("badminton")) return "🏸";
  if (s.includes("table tennis")) return "🏓";
  if (s.includes("tennis")) return "🎾";
  if (s.includes("basket")) return "🏀";
  if (s.includes("volley")) return "🏐";
  if (s.includes("football")) return "⚽";
  if (s.includes("hockey")) return "🏑";
  if (s.includes("kabaddi")) return "🛡️";
  if (s.includes("kho")) return "⚡";
  if (s.includes("softball")) return "🥎";
  if (s.includes("yoga")) return "🧘";
  return "🏅";
}

export function facilityStateQueryName(stateName: string): string {
  return stateName.replace(/\s*&\s*/g, " and ").trim();
}

export function buildKiygEventCoveragePatch(
  existingCoverageJson: string | null | undefined,
  summary: KiygTallySummary,
): {
  coverageJson: string;
  dailyScoreSummary: { seriesStatus: string; latestScoreline: string; asOfLabel: string };
  medalTally: { asOfLabel: string; entries: Array<{ rank: number; team: string; gold: number; silver: number; bronze: number; total: number }> };
  medalTallyAsOf: string;
} {
  let base: Record<string, unknown> = {};
  if (existingCoverageJson) {
    try {
      const parsed = JSON.parse(existingCoverageJson);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) base = parsed as Record<string, unknown>;
    } catch {}
  }
  const leader = summary.states[0];
  const restTop = summary.states.slice(1, 5);
  const asOfLabel = formatKiygSyncedIst(summary.meta.last_synced_at);
  const dailyScoreSummary = {
    seriesStatus: leader
      ? `Completed · Final Results · ${leader.name} #1 (${leader.gold}G, ${leader.silver}S, ${leader.bronze}B — ${leader.total} total)`
      : `Completed · Final Results · ${summary.meta.total_medals} medals across ${summary.meta.total_sports} sports`,
    latestScoreline: [
      ...restTop.map((s) => `${s.name} ${s.rank === 2 ? "2nd" : s.rank === 3 ? "3rd" : `${s.rank}th`} (${s.gold}G, ${s.total})`),
      `${summary.meta.total_medals} total medals (${summary.meta.dates_label})`,
    ].join(" · "),
    asOfLabel: `Final · youth.kheloindia.gov.in · ${asOfLabel}`,
  };
  const medalTally = {
    asOfLabel,
    entries: summary.states.map((s) => ({
      rank: s.rank,
      team: s.name,
      gold: s.gold,
      silver: s.silver,
      bronze: s.bronze,
      total: s.total,
    })),
  };
  return {
    coverageJson: JSON.stringify({
      ...base,
      dailyScoreSummary,
      medalTally,
      medalTallyAsOf: asOfLabel,
    }),
    dailyScoreSummary,
    medalTally,
    medalTallyAsOf: asOfLabel,
  };
}

export function applyKiygOverlayToEvent<T extends { event_id?: string | null; coverage_json?: string | null; coverage?: unknown }>(
  ev: T,
  summary: KiygTallySummary | null | undefined,
): T {
  if (!summary || String(ev.event_id ?? "") !== "v-302") return ev;
  const patched = buildKiygEventCoveragePatch(
    typeof ev.coverage_json === "string" ? ev.coverage_json : null,
    summary,
  );
  const syncedAt = summary.meta.last_synced_at;
  const nextCoverage =
    ev.coverage && typeof ev.coverage === "object" && !Array.isArray(ev.coverage)
      ? {
          ...(ev.coverage as Record<string, unknown>),
          dailyScoreSummary: patched.dailyScoreSummary,
          medalTally: patched.medalTally,
          medalTallyAsOf: patched.medalTallyAsOf,
        }
      : undefined;
  return {
    ...ev,
    coverage_json: patched.coverageJson,
    ...(nextCoverage ? { coverage: nextCoverage } : {}),
    last_updated_at: syncedAt,
    data_verified_at: syncedAt,
    match_changed_at: syncedAt,
    last_checked_at: syncedAt,
  } as T;
}

export function kiygFaqs(summary: KiygTallySummary): Array<[string, string]> {
  const leader = summary.states[0];
  const second = summary.states[1];
  const host = summary.states.find((s) => s.is_host === 1 || s.name.toLowerCase() === "telangana");
  const topSport = summary.sports[0];
  return [
    [
      "Which state won the Khelo India Youth Games 2026 medal tally?",
      leader
        ? `${leader.name} finished #1 in the final 8th Khelo India Youth Games 2026 medal tally (${summary.meta.dates_label}) with ${leader.gold} gold, ${leader.silver} silver, and ${leader.bronze} bronze (${leader.total} total medals)${second ? `, ahead of ${second.name} (${second.gold} gold, ${second.total} total)` : ""}.`
        : "Final official standings are synced from youth.kheloindia.gov.in.",
    ],
    [
      "Which state hosted the 8th Khelo India Youth Games 2026?",
      `${summary.meta.host_state} hosted the 8th Khelo India Youth Games 2026 from ${summary.meta.dates_label}.${host ? ` Host ${host.name} finished Rank #${host.rank} with ${host.gold} gold, ${host.silver} silver, and ${host.bronze} bronze (${host.total} medals).` : ""}`,
    ],
    [
      "How many sports and medals were in Khelo India Youth Games 2026?",
      `There were ${summary.meta.total_sports} medal sports across ${summary.meta.total_states} medal-winning States and Union Territories, with ${summary.meta.total_medals} total medals awarded (${summary.meta.total_gold} gold, ${summary.meta.total_silver} silver, ${summary.meta.total_bronze} bronze)${topSport ? `. ${topSport.name} led with ${topSport.total} medals` : ""}.`,
    ],
  ];
}
