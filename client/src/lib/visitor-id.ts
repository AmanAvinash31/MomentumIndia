/**
 * Visitor identity for the people counts (v1.3.45).
 *
 * No login, no personal data: a random UUID generated in the browser and
 * kept in localStorage. The server counts one row per (event, visitor_id),
 * so one browser counts once per event. Clearing browser data (or a
 * different browser/device) produces a new id and can count again — the
 * counts are per-browser, not per-person, and PATCH_NOTES.md says so.
 */
const KEY = "mi_visitor_id";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function newUuid(): string {
  if (typeof crypto !== "undefined" && typeof (crypto as any).randomUUID === "function") {
    return (crypto as any).randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** Returns the stored visitor id, generating and storing one if needed. "" when storage is unavailable. */
export function getVisitorId(): string {
  if (typeof window === "undefined" || !window.localStorage) return "";
  try {
    const existing = window.localStorage.getItem(KEY);
    if (existing && UUID_RE.test(existing)) return existing;
    const id = newUuid();
    window.localStorage.setItem(KEY, id);
    return id;
  } catch {
    return "";
  }
}
