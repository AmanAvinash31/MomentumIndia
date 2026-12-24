import { useEffect, useState } from "react";
import { getFollowedAthletes, toggleAthleteFollow } from "./follow-india";

const SPORT_KEY = "mi_user_sports_v1";
const STATE_KEY = "mi_user_state_v1";
const EVENTS_KEY = "mi_tracked_events_v1";
const RECENT_KEY = "mi_recent_views_v1";
const STREAK_KEY = "mi_visit_streak_v1";
const SYNC_EVENT = "mi-user-hub-sync";

export interface RecentItem {
  kind: "event" | "athlete";
  id: string;
  title: string;
  sub: string;
  href: string;
  ts: number;
}

interface StreakState {
  lastDay: string;
  count: number;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function savedEventIds(): string[] {
  const saved = readJson<unknown>(EVENTS_KEY, []);
  const primary = Array.isArray(saved) ? saved.filter((id): id is string => typeof id === "string") : [];
  const legacyFollow = readJson<unknown>("mi_saved_events", []);
  const extra = Array.isArray(legacyFollow)
    ? legacyFollow
        .map((item) => (typeof item === "object" && item && "id" in item ? (item as { id?: unknown }).id : null))
        .filter((id): id is string => typeof id === "string")
    : [];
  return [...new Set([...primary, ...extra])];
}

function broadcast() {
  try {
    window.dispatchEvent(new Event(SYNC_EVENT));
  } catch {}
}

function todayLocalIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return y + "-" + m + "-" + day;
}

function touchStreak(): number {
  try {
    const today = todayLocalIso();
    const cur = readJson<StreakState | null>(STREAK_KEY, null);
    if (!cur || !cur.lastDay) {
      localStorage.setItem(STREAK_KEY, JSON.stringify({ lastDay: today, count: 1 }));
      return 1;
    }
    if (cur.lastDay === today) return cur.count;
    const prevMs = Date.parse(cur.lastDay + "T00:00:00Z");
    const todayMs = Date.parse(today + "T00:00:00Z");
    const diffDays = Math.round((todayMs - prevMs) / 86400000);
    const nextCount = diffDays === 1 ? cur.count + 1 : 1;
    localStorage.setItem(STREAK_KEY, JSON.stringify({ lastDay: today, count: nextCount }));
    return nextCount;
  } catch {
    return 1;
  }
}

export function recordRecentView(item: Omit<RecentItem, "ts">) {
  try {
    const cur = readJson<RecentItem[]>(RECENT_KEY, []);
    const next = [{ ...item, ts: Date.now() }, ...cur.filter((x) => !(x.kind === item.kind && x.id === item.id))].slice(0, 8);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    broadcast();
  } catch {}
}

export function useUserHub() {
  const [sport, setSportState] = useState<string>("All");
  const [homeState, setHomeStateState] = useState<string>("All");
  const [trackedEvents, setTrackedEvents] = useState<string[]>([]);
  const [followedAthletes, setFollowedAthletes] = useState<string[]>([]);
  const [recent, setRecent] = useState<RecentItem[]>([]);
  const [streak, setStreak] = useState<number>(1);

  useEffect(() => {
    setStreak(touchStreak());
    const load = () => {
      try {
        setSportState(localStorage.getItem(SPORT_KEY) || "All");
        setHomeStateState(localStorage.getItem(STATE_KEY) || "All");
        setTrackedEvents(savedEventIds());
        setFollowedAthletes(getFollowedAthletes());
        setRecent(readJson<RecentItem[]>(RECENT_KEY, []));
      } catch {}
    };
    load();
    window.addEventListener(SYNC_EVENT, load);
    window.addEventListener("storage", load);
    return () => {
      window.removeEventListener(SYNC_EVENT, load);
      window.removeEventListener("storage", load);
    };
  }, []);

  const setSport = (next: string) => {
    setSportState(next);
    try { localStorage.setItem(SPORT_KEY, next); } catch {}
    broadcast();
  };

  const setHomeState = (next: string) => {
    setHomeStateState(next);
    try { localStorage.setItem(STATE_KEY, next); } catch {}
    broadcast();
  };

  const bumpStreak = () => {
    const cur = touchStreak();
    const bumped = Math.max(cur + 1, 2);
    try {
      localStorage.setItem(STREAK_KEY, JSON.stringify({ lastDay: todayLocalIso(), count: bumped }));
    } catch {}
    setStreak(bumped);
  };

  const toggleTrackEvent = (id: string): boolean => {
    // Read the latest list across tabs and only announce a successful write.
    // Dispatching a sync event inside a React updater can cause nested renders.
    const prev = savedEventIds();
    const next = prev.includes(id) ? prev.filter(x => x !== id) : [id, ...prev];
    try {
      localStorage.setItem(EVENTS_KEY, JSON.stringify(next));
    } catch {
      return false;
    }
    setTrackedEvents(next);
    broadcast();
    return true;
  };

  const toggleFollowAthlete = (slug: string): boolean => {
    const before = getFollowedAthletes().includes(slug);
    const after = toggleAthleteFollow(slug).includes(slug);
    broadcast();
    return before !== after;
  };

  return {
    sport,
    setSport,
    homeState,
    setHomeState,
    trackedEvents,
    toggleTrackEvent,
    followedAthletes,
    toggleFollowAthlete,
    recent,
    streak,
    bumpStreak,
  };
}
