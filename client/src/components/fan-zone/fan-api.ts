/**
 * Fan Zone games — client for the fan APIs (built in parallel by the
 * server agent) plus the local-play fallbacks.
 *
 * CONTRACT (server agent):
 *   POST /api/fan/identity {name, email} -> {identity_id, name, email}
 *   GET  /api/fan/identity?id=<identity_id> -> {identity_id, name, email,
 *        favourite_sport, points, level}
 *   POST /api/fan/identity/favourite {identity_id, sport} -> {ok, favourite_sport}
 *   GET  /api/fan/weekly -> {week_start, trivia, whoami, fantasy_slate,
 *        predictor_fixtures}
 *   POST /api/fan/predict {identity_id, fixture_id, choice} -> {ok, verdict}
 *   GET  /api/fan/predict/:fixture_id/verdict -> {votes_per_choice, total}
 *   POST /api/fan/fantasy {identity_id, athletes, sports, captain} -> {ok}
 *   POST /api/fan/predict-time {identity_id, event_id, predicted_seconds} -> {ok}
 *   GET  /api/fan/leaderboard -> [{name, points}]
 *
 * FALLBACK RULE: when GET /api/fan/weekly is not there yet (404 / network
 * error) the games fall back to the approved preview's Week 1 content,
 * flagged `fallback: true` in code. That content is all verified (Paris
 * 2024 six medals; Neeraj's javelin gold; the preview fantasy slate).
 * Fallback content is never presented as live server data — it is the
 * Week 1 set the preview shipped with. Verdict percentages NEVER fall
 * back: with no verdict endpoint the UI shows "No votes yet".
 *
 * Anonymous visitors may PLAY every game locally. Votes, picks and
 * predictions are only submitted once the Name + Email form is done.
 */
import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/queryClient";
import { todayIst } from "@shared/time-ist";

/* ------------------------------------------------------------------ */
/* types                                                               */
/* ------------------------------------------------------------------ */

export interface WeeklyTrivia {
  question: string;
  options: (string | number)[]; // server options may be numbers (e.g. [4, 6, 7])
  answer_index: number;
}

export interface WeeklyWhoAmI {
  clues: string[]; // 3 clues, revealed one at a time
  options: string[]; // 3 options
  answer: string; // must be one of options
}

export interface FantasyAthlete {
  slug: string;
  name: string;
  sport: string;
  cost: number;
}

export interface WeeklyFantasySlate {
  athletes: FantasyAthlete[];
  sports: string[];
  budget: number; // 100
}

export interface PredictorFixture {
  id: string;
  label: string;
  event_id: string;
  options: string[]; // 2 options
}

export interface WeeklyData {
  week_start: string;
  trivia: WeeklyTrivia;
  whoami: WeeklyWhoAmI;
  fantasy_slate: WeeklyFantasySlate;
  predictor_fixtures: PredictorFixture[];
}

export interface FanIdentity {
  identity_id: string;
  name: string;
  email: string;
  favourite_sport: string | null;
  points: number;
  level: number | string;
}

export interface PredictVerdict {
  votes_per_choice: Record<string, number>;
  total: number;
}

export interface LeaderboardRow {
  name: string;
  points: number;
  /** v1.4.184 §13: true only for illustrative rows. Every row the
   * server returns today is real, so this is false — and the UI
   * labels any row where it is true as Demo. */
  demo_data?: boolean;
}

/* ------------------------------------------------------------------ */
/* identity storage                                                    */
/* ------------------------------------------------------------------ */

export const IDENTITY_KEY = "mi_fan_identity";

export function loadStoredIdentityId(): string | null {
  try {
    return localStorage.getItem(IDENTITY_KEY);
  } catch {
    return null;
  }
}

export function storeIdentityId(id: string) {
  try {
    localStorage.setItem(IDENTITY_KEY, id);
  } catch {
    /* storage unavailable — identity lives for this session only */
  }
}

export function clearStoredIdentityId() {
  try {
    localStorage.removeItem(IDENTITY_KEY);
  } catch {
    /* ignore */
  }
}

/* ------------------------------------------------------------------ */
/* Week 1 fallback — the approved preview's content, verbatim.         */
/* Paris 2024: 6 medals (0 gold, 1 silver, 5 bronze) — verified.      */
/* Neeraj Chopra: India's only athletics gold at an Olympics          */
/* (Tokyo 2020 javelin), silver at Paris 2024 — verified.             */
/* Fantasy costs are GAME costs, not medal values (said in the UI).    */
/* ------------------------------------------------------------------ */

export const FALLBACK_WEEKLY: WeeklyData = {
  week_start: "2026-11-23",
  trivia: {
    question: "How many medals did India win at Paris 2024?",
    options: ["4", "6", "7"],
    answer_index: 1,
  },
  whoami: {
    clues: [
      "I won India's only athletics gold at an Olympics.",
      "My event is the javelin throw.",
      "Tokyo 2020 made me a household name; Paris 2024 brought silver.",
    ],
    options: ["P. T. Usha", "Neeraj Chopra", "Milkha Singh"],
    answer: "Neeraj Chopra",
  },
  fantasy_slate: {
    athletes: [
      { slug: "neeraj-chopra", name: "Neeraj Chopra", sport: "Athletics", cost: 28 },
      { slug: "pv-sindhu", name: "P. V. Sindhu", sport: "Badminton", cost: 24 },
      { slug: "lakshya-sen", name: "Lakshya Sen", sport: "Badminton", cost: 18 },
      { slug: "manu-bhaker", name: "Manu Bhaker", sport: "Shooting", cost: 22 },
      { slug: "mirabai-chanu", name: "Mirabai Chanu", sport: "Weightlifting", cost: 16 },
      { slug: "satwik-chirag", name: "Satwik–Chirag", sport: "Badminton", cost: 20 },
    ],
    sports: ["Athletics", "Badminton", "Shooting", "Weightlifting"],
    budget: 100,
  },
  predictor_fixtures: [
    {
      // Matches the server seed bank's week 1 fixture exactly, so a
      // vote can still land if /api/fan/weekly is down but /api/fan/predict is live.
      id: "syed-modi-2026",
      label: "Syed Modi final: does an Indian win the men's singles title?",
      event_id: "v-272",
      options: ["Yes — home gold", "Not this year"],
    },
  ],
};

/* ------------------------------------------------------------------ */
/* weekly hook — live API, Week 1 fallback when it is not there yet    */
/* ------------------------------------------------------------------ */

export function useWeekly(): { weekly: WeeklyData; fallback: boolean; loading: boolean } {
  const [weekly, setWeekly] = useState<WeeklyData>(FALLBACK_WEEKLY);
  const [fallback, setFallback] = useState(true);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch("/api/fan/weekly", { cache: "no-store" });
        if (!res.ok) throw new Error(`weekly ${res.status}`);
        const data = (await res.json()) as WeeklyData;
        if (!alive) return;
        if (data?.trivia && data?.whoami && data?.fantasy_slate && data?.predictor_fixtures) {
          setWeekly(data);
          setFallback(false);
        }
      } catch {
        /* server agent has not shipped the endpoint yet — Week 1 set */
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);
  return { weekly, fallback, loading };
}

/* ------------------------------------------------------------------ */
/* identity hook                                                       */
/* ------------------------------------------------------------------ */

export function useFanIdentity() {
  const [identity, setIdentity] = useState<FanIdentity | null>(null);
  // null = unknown yet; true = endpoint answered; false = endpoint missing
  const [apiAvailable, setApiAvailable] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshTick, setRefreshTick] = useState(0);

  // Joining in one component (the form) must update every other game
  // on the page, so each hook instance re-reads on this event.
  useEffect(() => {
    const onChange = () => setRefreshTick((t) => t + 1);
    window.addEventListener("mi-fan-identity-changed", onChange);
    return () => window.removeEventListener("mi-fan-identity-changed", onChange);
  }, []);

  useEffect(() => {
    const id = loadStoredIdentityId();
    if (!id) {
      setIdentity(null);
      setLoading(false);
      return;
    }
    let alive = true;
    (async () => {
      try {
        const res = await fetch(`/api/fan/identity?id=${encodeURIComponent(id)}`, { cache: "no-store" });
        if (!res.ok) throw new Error(`identity ${res.status}`);
        const data = (await res.json()) as FanIdentity;
        if (!alive) return;
        setIdentity(data);
        setApiAvailable(true);
      } catch {
        if (!alive) return;
        // Endpoint missing: keep the stored id so the form is not asked
        // again pointlessly, but the UI must say sign-up is not live yet.
        setApiAvailable(false);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [refreshTick]);

  const join = async (name: string, email: string): Promise<FanIdentity> => {
    const res = await apiRequest("POST", "/api/fan/identity", { name, email });
    const data = (await res.json()) as FanIdentity;
    storeIdentityId(data.identity_id);
    setIdentity(data);
    setApiAvailable(true);
    window.dispatchEvent(new Event("mi-fan-identity-changed"));
    return data;
  };

  const setFavourite = async (sport: string): Promise<boolean> => {
    if (!identity) return false;
    try {
      const res = await apiRequest("POST", "/api/fan/identity/favourite", {
        identity_id: identity.identity_id,
        sport,
      });
      const data = (await res.json()) as { ok?: boolean; favourite_sport?: string };
      if (data?.ok === false) return false;
      setIdentity({ ...identity, favourite_sport: data?.favourite_sport ?? sport });
      return true;
    } catch {
      return false;
    }
  };

  const signOut = () => {
    clearStoredIdentityId();
    setIdentity(null);
    window.dispatchEvent(new Event("mi-fan-identity-changed"));
  };

  return { identity, apiAvailable, loading, join, setFavourite, signOut };
}

/* ------------------------------------------------------------------ */
/* fan API calls (all require an identity)                             */
/* ------------------------------------------------------------------ */

/** apiRequest throws `STATUS: {json body}` — pull the server's own
 * message out so the UI can say "Unknown event" instead of blaming
 * the API when the API is live but the data is not. */
export function fanApiErrorMessage(err: unknown): string {
  const m = String((err as Error)?.message ?? "");
  const i = m.indexOf("{");
  if (i >= 0) {
    try {
      const parsed = JSON.parse(m.slice(i)) as { message?: string };
      if (parsed?.message) return parsed.message;
    } catch {
      /* not JSON — fall through */
    }
  }
  return "The fan API isn't reachable right now. Try again shortly.";
}

export async function submitPredict(
  identityId: string,
  fixtureId: string,
  choice: string,
): Promise<PredictVerdict | null> {
  const res = await apiRequest("POST", "/api/fan/predict", {
    identity_id: identityId,
    fixture_id: fixtureId,
    choice,
  });
  const data = (await res.json()) as { ok?: boolean; verdict?: PredictVerdict };
  return data?.verdict ?? null;
}

export async function fetchVerdict(fixtureId: string): Promise<PredictVerdict | null> {
  try {
    const res = await fetch(`/api/fan/predict/${encodeURIComponent(fixtureId)}/verdict`, {
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as PredictVerdict;
  } catch {
    return null;
  }
}

export async function submitFantasy(
  identityId: string,
  athletes: string[],
  sports: string[],
  captain: string,
): Promise<boolean> {
  const res = await apiRequest("POST", "/api/fan/fantasy", {
    identity_id: identityId,
    athletes,
    sports,
    captain,
  });
  const data = (await res.json()) as { ok?: boolean };
  return data?.ok !== false;
}

export async function submitPredictTime(
  identityId: string,
  eventId: string,
  predictedSeconds: number,
): Promise<boolean> {
  const res = await apiRequest("POST", "/api/fan/predict-time", {
    identity_id: identityId,
    event_id: eventId,
    predicted_seconds: predictedSeconds,
  });
  const data = (await res.json()) as { ok?: boolean };
  return data?.ok !== false;
}

export async function fetchLeaderboard(): Promise<LeaderboardRow[] | null> {
  try {
    const res = await fetch("/api/fan/leaderboard", { cache: "no-store" });
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data) ? (data as LeaderboardRow[]) : null;
  } catch {
    return null;
  }
}

/* Game completion — POST /api/fan/game (added by the server agent so
   completed games can earn member points; not in the original contract).
   Best-effort: a failure never blocks the local game or its local XP. */
export type FanGameId = "whoami" | "trivia" | "pairs" | "higher-lower";

export async function submitGame(identityId: string, game: FanGameId): Promise<void> {
  try {
    await apiRequest("POST", "/api/fan/game", { identity_id: identityId, game });
  } catch {
    /* member points are best-effort — the game itself already counted locally */
  }
}

/* Private leagues — POST /api/fan/league (create), POST /api/fan/league/join,
   GET /api/fan/league/:code (members, names only). */
export interface FanLeague {
  code: string;
  name: string | null;
  members: string[];
}

export async function createLeague(identityId: string): Promise<{ code: string } | null> {
  try {
    const res = await apiRequest("POST", "/api/fan/league", { identity_id: identityId });
    return (await res.json()) as { code: string };
  } catch {
    return null;
  }
}

export async function joinLeague(identityId: string, code: string): Promise<boolean> {
  try {
    const res = await apiRequest("POST", "/api/fan/league/join", { identity_id: identityId, code });
    const data = (await res.json()) as { ok?: boolean };
    return data?.ok !== false;
  } catch {
    return false;
  }
}

export async function fetchLeague(code: string): Promise<FanLeague | null> {
  try {
    const res = await fetch(`/api/fan/league/${encodeURIComponent(code)}`, { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as FanLeague;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* local XP — the hub level bar. Preview bump values: Who Am I? +14,   */
/* Trivia +10, Higher or Lower +10, Pairs +16, Predictor +8,           */
/* Predict-the-time +8, Fantasy +4, favourite sport +6. One award per  */
/* game per day (IST date), so replaying cannot farm the bar.          */
/* ------------------------------------------------------------------ */

const XP_KEY = "mi_fan_xp";
const XP_LOG_KEY = "mi_fan_xp_log_v1";

export const LEVEL_NAMES = ["Fan", "Contender", "Champion", "Legend"];
// Same thresholds as the server's FAN_ZONE_LEVELS (server/storage.ts,
// single source of truth): 0 / 50 / 150 / 300.
export const LEVEL_THRESHOLDS = [0, 50, 150, 300]; // XP at which each level starts

export function levelForXp(xp: number): { level: number; name: string; into: number; needed: number } {
  let level = 1;
  for (let i = 0; i < LEVEL_THRESHOLDS.length; i++) {
    if (xp >= LEVEL_THRESHOLDS[i]) level = i + 1;
  }
  const into = xp - LEVEL_THRESHOLDS[level - 1];
  const needed =
    level >= LEVEL_THRESHOLDS.length
      ? 0
      : LEVEL_THRESHOLDS[level] - LEVEL_THRESHOLDS[level - 1];
  return { level, name: LEVEL_NAMES[level - 1], into, needed };
}

export function loadXp(): number {
  try {
    return Number(localStorage.getItem(XP_KEY) ?? 0) || 0;
  } catch {
    return 0;
  }
}

/** Award XP once per game per day. Returns the new total (unchanged if already awarded today). */
export function awardXp(game: string, points: number): number {
  try {
    const today = todayIst();
    const log = JSON.parse(localStorage.getItem(XP_LOG_KEY) ?? "{}") as Record<string, string>;
    if (log[game] === today) return loadXp();
    log[game] = today;
    localStorage.setItem(XP_LOG_KEY, JSON.stringify(log));
    const total = loadXp() + points;
    localStorage.setItem(XP_KEY, String(total));
    try {
      window.dispatchEvent(new Event("mi-fan-xp"));
    } catch {
      /* no window (tests) */
    }
    return total;
  } catch {
    return loadXp();
  }
}

/* ------------------------------------------------------------------ */
/* time helpers                                                        */
/* ------------------------------------------------------------------ */

/** Parse "1:13:30", "73:30" or "4410" into seconds. Returns null when unparseable. */
export function parsePredictedTime(input: string): number | null {
  const v = input.trim();
  if (!v) return null;
  const parts = v.split(":").map((p) => p.trim());
  if (parts.some((p) => p === "" || !/^\d+(\.\d+)?$/.test(p))) return null;
  const nums = parts.map(Number);
  if (parts.length === 1) return nums[0] > 0 ? nums[0] : null;
  if (parts.length === 2) {
    const [m, s] = nums;
    if (s >= 60) return null;
    return m * 60 + s;
  }
  if (parts.length === 3) {
    const [h, m, s] = nums;
    if (m >= 60 || s >= 60) return null;
    return h * 3600 + m * 60 + s;
  }
  return null;
}

export function formatSeconds(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = Math.round(totalSeconds % 60);
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${m}:${ss}`;
}
