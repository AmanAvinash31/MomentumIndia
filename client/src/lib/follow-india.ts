/**
 * Follow India — local-only personal system (v1.4.189 §E4).
 *
 * Pick sports, follow athletes, save events, export / clear data.
 * NO accounts, NO server storage, NO server calls, no mailer, no
 * notifications. Everything lives in this browser's localStorage and
 * is labelled "Saved on this device" wherever it is shown.
 *
 * Storage — built on the existing follow storage, no parallel system:
 * - athletes: "mi_followed_athletes" — REUSED verbatim from
 *   client/src/components/athlete-profile.tsx (v1.3.45 follow toggle,
 *   string[] of athlete slugs). This module reads and writes the same
 *   key and the same shape, so the profile toggle and this panel can
 *   never disagree.
 * - sports: "mi_followed_sports" — NEW. No sports-pick storage
 *   existed (the fan-zone fantasy picks key is a different feature).
 * - events: "mi_saved_events" — NEW, { id, label } pairs. This is a
 *   private device bookmark, NOT the server-side event follow: the
 *   /events follow toggle (v1.3.45 / v1.4.184) posts to the server and
 *   drives the public following counter keyed by the per-browser
 *   visitor UUID (client/src/lib/visitor-id.ts). Saving an event here
 *   never touches that counter, and following an event there never
 *   writes this key.
 *
 * Clearing removes exactly the three keys above. The visitor UUID
 * ("mi_visitor_id") is identity, not follow data, and is left alone.
 */
export const FOLLOWED_ATHLETES_KEY = "mi_followed_athletes";
const LEGACY_HUB_ATHLETES_KEY = "mi_followed_athletes_v1";
export const FOLLOWED_SPORTS_KEY = "mi_followed_sports";
export const SAVED_EVENTS_KEY = "mi_saved_events";

/** Label shown wherever Follow India data is displayed. */
export const SAVED_ON_THIS_DEVICE = "Saved on this device";

export type SavedEvent = { id: string; label: string };

function store(): Storage | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function readStrings(key: string): string[] {
  const s = store();
  if (!s) return [];
  try {
    const raw = s.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is string => typeof x === "string");
  } catch {
    return [];
  }
}

function writeStrings(key: string, values: string[]): void {
  const s = store();
  if (!s) return;
  try {
    s.setItem(key, JSON.stringify(values));
  } catch {
    /* Storage full or unavailable — the in-memory view stays as-is. */
  }
}

function readSavedEvents(): SavedEvent[] {
  const s = store();
  if (!s) return [];
  try {
    const raw = s.getItem(SAVED_EVENTS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is SavedEvent =>
        typeof x === "object" && x !== null && typeof (x as SavedEvent).id === "string" && typeof (x as SavedEvent).label === "string",
    );
  } catch {
    return [];
  }
}

function writeSavedEvents(events: SavedEvent[]): void {
  const s = store();
  if (!s) return;
  try {
    s.setItem(SAVED_EVENTS_KEY, JSON.stringify(events));
  } catch {
    /* Storage full or unavailable — the in-memory view stays as-is. */
  }
}

function toggleString(key: string, value: string): string[] {
  const current = readStrings(key);
  const next = current.includes(value) ? current.filter((x) => x !== value) : [...current, value];
  writeStrings(key, next);
  return next;
}

/* --- athletes (reuses the existing mi_followed_athletes key) --- */

export function getFollowedAthletes(): string[] {
  const current = readStrings(FOLLOWED_ATHLETES_KEY);
  const legacy = readStrings(LEGACY_HUB_ATHLETES_KEY);
  if (!legacy.length) return current;
  // Older homepages used a second key. Only remove it after a successful save.
  const merged = [...new Set([...current, ...legacy])];
  const storage = store();
  try {
    storage?.setItem(FOLLOWED_ATHLETES_KEY, JSON.stringify(merged));
    storage?.removeItem(LEGACY_HUB_ATHLETES_KEY);
  } catch {
    // The original lists are still readable when storage is full.
  }
  return merged;
}

export function isAthleteFollowed(slug: string): boolean {
  return getFollowedAthletes().includes(slug);
}

export function toggleAthleteFollow(slug: string): string[] {
  const current = getFollowedAthletes();
  const next = current.includes(slug) ? current.filter(s => s !== slug) : [slug, ...current];
  writeStrings(FOLLOWED_ATHLETES_KEY, next);
  return getFollowedAthletes();
}

/* --- sports --- */

export function getFollowedSports(): string[] {
  return readStrings(FOLLOWED_SPORTS_KEY);
}

export function isSportFollowed(sport: string): boolean {
  return getFollowedSports().includes(sport);
}

export function toggleSportFollow(sport: string): string[] {
  return toggleString(FOLLOWED_SPORTS_KEY, sport);
}

/* --- saved events (private device bookmarks) --- */

export function getSavedEvents(): SavedEvent[] {
  return readSavedEvents();
}

export function isEventSaved(eventId: string): boolean {
  return readSavedEvents().some((e) => e.id === eventId);
}

export function saveEvent(event: SavedEvent): SavedEvent[] {
  const current = readSavedEvents();
  if (current.some((e) => e.id === event.id)) return current;
  const next = [...current, event];
  writeSavedEvents(next);
  return next;
}

export function unsaveEvent(eventId: string): SavedEvent[] {
  const next = readSavedEvents().filter((e) => e.id !== eventId);
  writeSavedEvents(next);
  return next;
}

export function toggleEventSaved(event: SavedEvent): SavedEvent[] {
  return isEventSaved(event.id) ? unsaveEvent(event.id) : saveEvent(event);
}

/* --- export / clear --- */

export type FollowIndiaExport = {
  version: 1;
  exportedAt: string;
  athletes: string[];
  sports: string[];
  events: SavedEvent[];
};

export function exportFollowIndia(): FollowIndiaExport {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    athletes: getFollowedAthletes(),
    sports: getFollowedSports(),
    events: getSavedEvents(),
  };
}

export function downloadFollowIndiaExport(): boolean {
  const s = store();
  if (!s || typeof document === "undefined" || typeof Blob === "undefined") return false;
  try {
    const blob = new Blob([JSON.stringify(exportFollowIndia(), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "momentum-india-follow-india.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}

/** Removes exactly the three Follow India keys. Returns how many were present. */
export function clearFollowIndia(): { athletes: number; sports: number; events: number } {
  const s = store();
  const counts = {
    athletes: getFollowedAthletes().length,
    sports: getFollowedSports().length,
    events: getSavedEvents().length,
  };
  if (!s) return counts;
  try {
    s.removeItem(FOLLOWED_ATHLETES_KEY);
    s.removeItem(LEGACY_HUB_ATHLETES_KEY);
    s.removeItem(FOLLOWED_SPORTS_KEY);
    s.removeItem(SAVED_EVENTS_KEY);
  } catch {
    /* Unavailable — nothing removed. */
  }
  return counts;
}
