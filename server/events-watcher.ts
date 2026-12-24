/**
 * Events Watcher (v1.3.44) — weekly checker for the India Sports Events 2026
 * directory. It reads each event's saved official sources, compares the
 * material fields with the stored record, and proposes changes as admin
 * alerts. It NEVER writes an event record: only an admin approval (see
 * server/event-alerts.ts) applies a change.
 *
 * Gates, in order, for every proposed change:
 *   1. material-field diff only (tidied comparison — spelling, spacing,
 *      punctuation, date format and place-name spellings never alert);
 *   1a. date plausibility guards (v1.4.13): a proposed date change is
 *      dropped when the new end is the fetch date or the new start is
 *      1 January (parser placeholders), or when the span explodes or
 *      inverts; a range is only trusted when both ends sit near the
 *      stored dates; a results page never sets dates;
 *   2. confirming re-fetch (a difference seen once is dropped);
 *   3. corroboration — CROSS-VERIFIED (official source + second independent
 *      source) or CONFIRMED (the federation's/organiser's own page or
 *      calendar). Anything weaker becomes an unconfirmed signal, never an
 *      alert, and can only be promoted by a later run that corroborates it.
 *      A big date move needs a second source even from an official page,
 *      and can never be high confidence (v1.4.13).
 *   4. one grouped alert per event per run; dedupe across weeks; dismissed
 *      changes are remembered and not re-raised unless the value changes;
 *   5. degraded sources go quiet; an empty/unreadable page is never evidence
 *      of removal — removal needs positive evidence.
 *
 * All dates are Asia/Kolkata. Fetching is polite: sequential, a pause
 * between requests to the same host, one retry with back-off on errors.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  eventsStorage,
  type AlertChange,
  type Event2026Record,
} from "./events-storage";
import { fetchWithCircuitBreaker } from "./providers/safe-fetch";
import { todayIst } from "../shared/time-ist";

export const WATCHER_MAX_ALERTS_PER_RUN = 25;
export const SIGNAL_MAX_RUNS = 4;
export const ALERT_MAX_RUNS = 4;
export const DEGRADED_FAILURE_THRESHOLD = 3;
export const MAX_SOURCES_PER_EVENT = 3;
export const HOST_PAUSE_MS = 400;

export const ALERT_TYPES = [
  "new_event",
  "date_change",
  "venue_change",
  "fee_change",
  "postponement",
  "cancellation",
  "removal",
  "source_dead",
] as const;

const MATERIAL_FIELDS = [
  "start_date",
  "end_date",
  "venue",
  "city",
  "state_or_union_territory",
  "event_status",
  "price_or_registration_fee",
  "registration_deadline",
] as const;

export type MaterialField = (typeof MATERIAL_FIELDS)[number];

const FIELD_ALERT_TYPE: Record<MaterialField, string> = {
  start_date: "date_change",
  end_date: "date_change",
  venue: "venue_change",
  city: "venue_change",
  state_or_union_territory: "venue_change",
  event_status: "date_change", // refined below for postponement/cancellation
  price_or_registration_fee: "fee_change",
  registration_deadline: "fee_change",
};

/** Queue records confirmed not happening — closed, never candidates. */
export const QUEUE_CLOSED_IDS = new Set(["m-178"]); // Niveus Mangalore Marathon 2026
export const NOT_HAPPENING_RE =
  /not happening|not being conducted|will not (?:be (?:held|conducted)|take place|happen)|no official announcement regarding/i;

/** IST "today" as YYYY-MM-DD.
 * v1.4.185 §2.6 / B2: the local copy (UTC+5:30 arithmetic) is
 * deleted; this is the shared helper from shared/time-ist.ts.
 * IST has no daylight saving, so the two agree on every date. */
export function istToday(now = new Date()): string {
  return todayIst(now);
}

function istNowIso(now = new Date()): string {
  return now.toISOString();
}

// ---------------------------------------------------------------------------
// Tidying / comparison (pure — unit-tested)
// ---------------------------------------------------------------------------

const PLACE_ALIASES: Record<string, string> = {
  bombay: "mumbai",
  bangalore: "bengaluru",
  calcutta: "kolkata",
  madras: "chennai",
  poona: "pune",
  benares: "varanasi",
  trivandrum: "thiruvananthapuram",
  vizag: "visakhapatnam",
  "new delhi": "delhi",
};

/** Collapse whitespace, lower-case, strip punctuation and ", India" suffixes. */
export function tidyText(s: string | null | undefined): string {
  if (s == null) return "";
  let t = String(s).toLowerCase().replace(/&amp;/g, "&").replace(/&nbsp;/g, " ");
  t = t.replace(/,?\s*india\s*$/i, "");
  t = t.replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
  return t;
}

export function normalizePlace(s: string | null | undefined): string {
  const t = tidyText(s);
  return PLACE_ALIASES[t] ?? t;
}

const MONTHS: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
  may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9,
  september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
};

function iso(y: number, m: number, d: number): string | null {
  if (!y || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return dt.toISOString().slice(0, 10);
}

/** Parse a loosely-written date ("24 Nov 2026", "Nov 24, 2026", "2026-11-24") to ISO, or null. */
export function parseDateLoose(s: string | null | undefined): string | null {
  if (!s) return null;
  const t = String(s).trim();
  const mIso = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (mIso) return iso(Number(mIso[1]), Number(mIso[2]), Number(mIso[3]));
  const m1 = t.match(/(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+)\s+(\d{4})/);
  if (m1 && MONTHS[m1[2].toLowerCase()]) return iso(Number(m1[3]), MONTHS[m1[2].toLowerCase()], Number(m1[1]));
  const m2 = t.match(/([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})/);
  if (m2 && MONTHS[m2[1].toLowerCase()]) return iso(Number(m2[3]), MONTHS[m2[1].toLowerCase()], Number(m2[2]));
  const m3 = t.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m3) return iso(Number(m3[3]), Number(m3[2]), Number(m3[1]));
  return null;
}

/** True when two stored values differ as facts, ignoring format/spelling only. */
export function valuesDiffer(field: MaterialField, oldVal: string | null | undefined, newVal: string | null | undefined): boolean {
  const o = oldVal ?? null;
  const n = newVal ?? null;
  if (o === n) return false;
  if (o == null || n == null) return tidyText(o) !== tidyText(n);
  if (field === "start_date" || field === "end_date" || field === "registration_deadline") {
    const od = parseDateLoose(o);
    const nd = parseDateLoose(n);
    if (od && nd) return od !== nd;
    return tidyText(o) !== tidyText(n);
  }
  if (field === "city" || field === "state_or_union_territory" || field === "venue") {
    return normalizePlace(o) !== normalizePlace(n);
  }
  if (field === "price_or_registration_fee") {
    const num = (s: string) => s.replace(/[₹\s,]|rs\.?/gi, "").toLowerCase();
    return num(o) !== num(n);
  }
  if (field === "event_status") {
    return o.trim().toUpperCase() !== n.trim().toUpperCase();
  }
  return tidyText(o) !== tidyText(n);
}

export interface ObservedValues {
  start_date?: string | null;
  end_date?: string | null;
  venue?: string | null;
  city?: string | null;
  state_or_union_territory?: string | null;
  event_status?: string | null;
  price_or_registration_fee?: string | null;
  registration_deadline?: string | null;
}

/** Material-field diff between the stored record and what a source now says. */
export function computeMaterialChanges(record: Event2026Record, observed: ObservedValues): AlertChange[] {
  const changes: AlertChange[] = [];
  for (const field of MATERIAL_FIELDS) {
    const newVal = observed[field];
    if (newVal === undefined || newVal === null) continue;
    const oldVal = (record as any)[field] as string | null;
    if (!valuesDiffer(field, oldVal, newVal)) continue;
    let alertType = FIELD_ALERT_TYPE[field];
    if (field === "event_status") {
      const v = String(newVal).toUpperCase();
      alertType = v === "POSTPONED" ? "postponement" : v === "CANCELLED" ? "cancellation" : "date_change";
    }
    changes.push({ field_name: field, alert_type: alertType, old_value: oldVal, new_value: String(newVal) });
  }
  return changes;
}

/** Most severe alert type wins as the grouped alert's headline type. */
export function classifyAlertType(changes: AlertChange[]): string {
  const rank: Record<string, number> = {
    cancellation: 0, removal: 1, postponement: 2, date_change: 3,
    venue_change: 4, fee_change: 5, new_event: 6, source_dead: 7,
  };
  let best = "date_change";
  for (const c of changes) {
    if ((rank[c.alert_type] ?? 99) < (rank[best] ?? 99)) best = c.alert_type;
  }
  return best;
}

// ---------------------------------------------------------------------------
// Date plausibility guards (v1.4.13 — pure, unit-tested)
// ---------------------------------------------------------------------------
// Triggering case: Tata Mumbai Marathon 2026, stored 2026-01-18 /
// 2026-01-18, was proposed 2026-01-01 → 2026-11-16 as CONFIRMED with high
// confidence from a World Athletics results page. The stored dates were
// right; the proposal was two stray dates (the year's start, the fetch
// day) read as a range. Every guard below kills that case on its own.

/** Days from ISO date a to ISO date b (b − a); NaN when either is unparseable. */
export function daysBetween(a: string, b: string): number {
  const da = parseDateLoose(a);
  const db = parseDateLoose(b);
  if (!da || !db) return NaN;
  return Math.round((new Date(`${db}T00:00:00Z`).getTime() - new Date(`${da}T00:00:00Z`).getTime()) / 86400000);
}

/** Inclusive span of an ISO date range in days (a single day = 1). */
export function spanDays(start: string, end: string): number {
  return daysBetween(start, end) + 1;
}

/** A proposed range is only trusted when both ends sit this near the stored dates. */
export const DATE_RANGE_NEAR_DAYS = 90;
/** A date change is "big" when an endpoint moves more than this many days. */
export const BIG_DATE_MOVE_DAYS = 30;
/** ...or when the span grows/shrinks past this multiple of the stored span. */
export const BIG_SPAN_MULTIPLIER = 3;
/** Guard 2: reject when the new span exceeds this multiple of the stored span... */
export const SPAN_EXPLOSION_MULTIPLIER = 7;
/** ...or grows by more than this many days outright. */
export const SPAN_EXPLOSION_ABS_DAYS = 30;

/**
 * Guard 3: pick the extracted dates nearest the stored record. A range is
 * only trusted when BOTH ends sit within DATE_RANGE_NEAR_DAYS of the stored
 * dates; otherwise the nearest single date wins. When the window holds only
 * far ranges, fall back to the nearest one — the plausibility guards below
 * are the backstop for a bogus one. (Corroboration of a far range is handled
 * at the checkEvent level by guard 4, not here: this picker sees one page.)
 */
export function pickDatesNearestStored(dates: ExtractedDates[], record: Partial<Event2026Record>): ExtractedDates | undefined {
  if (!dates.length) return undefined;
  const storedStart = record.start_date ?? null;
  const storedEnd = record.end_date ?? null;
  if (!storedStart || !storedEnd) return dates.find((d) => d.start !== d.end) ?? dates[0];
  const dist = (a: string, b: string) => Math.abs(daysBetween(a, b));
  const score = (d: ExtractedDates) => dist(d.start, storedStart) + dist(d.end, storedEnd);
  const best = (list: ExtractedDates[]) => list.reduce((a, b) => (score(a) <= score(b) ? a : b));
  const nearRanges = dates.filter(
    (d) => d.start !== d.end && Math.max(dist(d.start, storedStart), dist(d.end, storedEnd)) <= DATE_RANGE_NEAR_DAYS,
  );
  if (nearRanges.length) return best(nearRanges);
  const singles = dates.filter((d) => d.start === d.end);
  if (singles.length) return best(singles);
  return best(dates.filter((d) => d.start !== d.end));
}

/**
 * Guards 1–2: drop implausible proposed date changes, keeping every other
 * field. Guard 1 (per field): the new end is the fetch date itself, or the
 * new start is 1 January — both are parser placeholders, not event dates.
 * Guard 2 (on the surviving dates): the span explodes — more than 7x the
 * stored span, or 30+ days longer — or the range is inverted. A rejected
 * date change is dropped before the confirm/corroboration stage, so it
 * never becomes an alert or a signal. Deliberate trade: a genuine
 * multi-month extension of an event would not alert; extensions that large
 * are rare, and the venue/status fields of the same change still alert.
 */
export function rejectImplausibleDateChanges(
  record: Event2026Record,
  changes: AlertChange[],
  today: string,
): AlertChange[] {
  const dateChanges = changes.filter((c) => c.field_name === "start_date" || c.field_name === "end_date");
  if (!dateChanges.length) return changes;
  let kept = dateChanges.filter((c) => {
    if (c.field_name === "end_date" && c.new_value === today) return false;
    if (c.field_name === "start_date" && /^\d{4}-01-01$/.test(c.new_value ?? "")) return false;
    return true;
  });
  if (kept.length) {
    const newStart = kept.find((c) => c.field_name === "start_date")?.new_value ?? record.start_date;
    const newEnd = kept.find((c) => c.field_name === "end_date")?.new_value ?? record.end_date;
    if (record.start_date && record.end_date && newStart && newEnd) {
      const oldSpan = spanDays(record.start_date, record.end_date);
      const newSpan = spanDays(newStart, newEnd);
      if (newSpan <= 0 || newSpan > SPAN_EXPLOSION_MULTIPLIER * oldSpan || newSpan - oldSpan > SPAN_EXPLOSION_ABS_DAYS) {
        kept = [];
      }
    }
  }
  if (!kept.length) return changes.filter((c) => c.field_name !== "start_date" && c.field_name !== "end_date");
  return [...changes.filter((c) => c.field_name !== "start_date" && c.field_name !== "end_date"), ...kept];
}

/**
 * Guard 4: true when a proposed date change is "big" — an endpoint moves
 * more than BIG_DATE_MOVE_DAYS, or the span grows/shrinks past
 * BIG_SPAN_MULTIPLIER. A big move needs a second source even from an
 * official page, and can never be high confidence.
 */
export function isBigDateMove(record: Event2026Record, dateChanges: AlertChange[]): boolean {
  for (const c of dateChanges) {
    if (c.field_name !== "start_date" && c.field_name !== "end_date") continue;
    const o = c.old_value, n = c.new_value;
    if (o && n) {
      const d = daysBetween(o, n);
      if (!Number.isNaN(d) && Math.abs(d) > BIG_DATE_MOVE_DAYS) return true;
    }
  }
  const newStart = dateChanges.find((c) => c.field_name === "start_date")?.new_value ?? record.start_date;
  const newEnd = dateChanges.find((c) => c.field_name === "end_date")?.new_value ?? record.end_date;
  if (record.start_date && record.end_date && newStart && newEnd) {
    const oldSpan = spanDays(record.start_date, record.end_date);
    const newSpan = spanDays(newStart, newEnd);
    if (oldSpan > 0 && (newSpan > BIG_SPAN_MULTIPLIER * oldSpan || newSpan * BIG_SPAN_MULTIPLIER < oldSpan)) return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Source classification + HTML extraction (pure-ish, unit-tested)
// ---------------------------------------------------------------------------

export function sourceHost(url: string): string {
  try { return new URL(url).hostname.toLowerCase().replace(/^www\./, ""); } catch { return ""; }
}

const GENERIC_WORDS = new Set(["federation", "association", "india", "indian", "national", "sports", "sport", "board", "committee", "council", "organisation", "organization", "of", "the", "and", "for"]);

export function isOfficialSource(url: string, record: Partial<Event2026Record>): boolean {
  const host = sourceHost(url);
  if (!host) return false;
  if (host.endsWith(".gov.in") || host.endsWith(".nic.in")) return true;
  for (const u of [record.official_event_url, record.registration_url]) {
    if (u && sourceHost(u) === host) return true;
  }
  const tokens = new Set<string>();
  for (const name of [record.governing_federation, record.organizer]) {
    if (!name) continue;
    for (const w of tidyText(name).split(" ")) {
      if (w.length >= 4 && !GENERIC_WORDS.has(w)) tokens.add(w);
    }
  }
  for (const t of tokens) {
    if (host.includes(t)) return true;
  }
  return false;
}

export function isFederationCalendar(url: string, record: Partial<Event2026Record>): boolean {
  if (!isOfficialSource(url, record)) return false;
  const u = url.toLowerCase();
  return /calendar|schedule|events?|fixtures|programme|program|tournament/.test(u);
}

export function isWeakSource(url: string): boolean {
  const host = sourceHost(url);
  return (
    host.includes("wikipedia.org") ||
    host.includes("news.google.com") ||
    host.includes("google.com") ||
    /listing|aggregator|ahotu|bookmyshow|allevents|eventbrite/i.test(host)
  );
}

export function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&rsquo;|&#8217;/g, "'")
    .replace(/&ndash;|&#8211;/g, "–")
    .replace(/&mdash;|&#8212;/g, "—")
    .replace(/\s+/g, " ")
    .trim();
}

/** The slice of page text around the event's name (or the whole text). */
export function eventWindow(text: string, eventName: string): { window: string; found: boolean } {
  const hay = tidyText(text);
  const words = tidyText(eventName).split(" ").filter((w) => w.length > 3);
  const needle = words.slice(0, 3).join(" ");
  const idx = needle ? hay.indexOf(needle) : -1;
  if (idx < 0) return { window: text, found: false };
  // Map the tidied index back loosely: search the raw text for the first word.
  const rawIdx = text.toLowerCase().indexOf(words[0]);
  const start = Math.max(0, (rawIdx < 0 ? 0 : rawIdx) - 800);
  return { window: text.slice(start, start + 3200), found: true };
}

export interface ExtractedDates { start: string; end: string }
export function extractDatesFromText(text: string): ExtractedDates[] {
  const out: ExtractedDates[] = [];
  const seen = new Set<string>();
  const push = (s: string | null, e: string | null) => {
    if (!s || !e) return;
    const key = `${s}|${e}`;
    if (!seen.has(key)) { seen.add(key); out.push({ start: s, end: e }); }
  };
  const mon = Object.keys(MONTHS).join("|");
  // 24–29 November 2026 / 24 - 29 November 2026
  for (const m of text.matchAll(new RegExp(`(\\d{1,2})\\s*(?:–|-|to)\\s*(\\d{1,2})\\s+(${mon})\\s+(\\d{4})`, "gi"))) {
    const mo = MONTHS[m[3].toLowerCase()];
    push(iso(Number(m[4]), mo, Number(m[1])), iso(Number(m[4]), mo, Number(m[2])));
  }
  // 24 November – 2 December 2026
  for (const m of text.matchAll(new RegExp(`(\\d{1,2})\\s+(${mon})\\s*(?:–|-|to)\\s*(\\d{1,2})\\s+(${mon})\\s+(\\d{4})`, "gi"))) {
    push(iso(Number(m[5]), MONTHS[m[2].toLowerCase()], Number(m[1])), iso(Number(m[5]), MONTHS[m[4].toLowerCase()], Number(m[3])));
  }
  // 24 November 2026 / November 24, 2026 / 2026-11-24
  for (const m of text.matchAll(new RegExp(`(\\d{1,2})(?:st|nd|rd|th)?\\s+(${mon})\\s+(\\d{4})`, "gi"))) {
    const d = iso(Number(m[3]), MONTHS[m[2].toLowerCase()], Number(m[1]));
    push(d, d);
  }
  for (const m of text.matchAll(new RegExp(`(${mon})\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})`, "gi"))) {
    const d = iso(Number(m[3]), MONTHS[m[1].toLowerCase()], Number(m[2]));
    push(d, d);
  }
  for (const m of text.matchAll(/(\d{4})-(\d{2})-(\d{2})/g)) {
    const d = iso(Number(m[1]), Number(m[2]), Number(m[3]));
    push(d, d);
  }
  // A single date that is the start or end of a range already found is the
  // same date, not a second date — drop it.
  const rangeEnds = new Set<string>();
  for (const d of out) if (d.start !== d.end) { rangeEnds.add(d.start); rangeEnds.add(d.end); }
  return out.filter((d) => d.start !== d.end || !rangeEnds.has(d.start));
}

/** Postponement / cancellation wording near the event, or null. */
export function extractStatusFromText(window: string): "POSTPONED" | "CANCELLED" | null {
  if (/\b(cancelled|canceled|called off|will not (?:be (?:held|conducted)|take place|happen)|not being conducted|not happening)\b/i.test(window)) return "CANCELLED";
  if (/\b(postponed|deferred|rescheduled|moved to a later date)\b/i.test(window)) return "POSTPONED";
  return null;
}

export function extractFeeFromText(window: string): string | null {
  const m = window.match(/(?:registration fee|entry fee|participation fee|fee)[:\s]*₹?\s*(?:Rs\.?\s*)?([\d,]+(?:\s*-\s*₹?\s*[\d,]+)?)/i);
  return m ? `₹${m[1].replace(/\s+/g, "")}` : null;
}

function extractLabeled(window: string, labels: string[]): string | null {
  for (const label of labels) {
    const m = window.match(new RegExp(`${label}\\s*[:\\-]\\s*([^\\n,;|]{2,90})`, "i"));
    if (m) {
      const v = m[1].trim().replace(/\s+$/,"");
      if (v && !/tbc|tba|to be (?:announced|confirmed)/i.test(v)) return v;
    }
  }
  return null;
}

/** Read the material fields a source page states, within the event's window. */
export function observeFromText(text: string, record: Event2026Record, allowedFields: MaterialField[]): ObservedValues {
  const { window, found } = eventWindow(text, record.event_name);
  const obs: ObservedValues = {};
  const has = (f: MaterialField) => allowedFields.includes(f);
  if ((has("start_date") || has("end_date")) && found) {
    const dates = extractDatesFromText(window);
    // v1.4.13 guard 3: prefer the date nearest the stored record; a range
    // is only trusted when both ends sit near the stored dates (see
    // pickDatesNearestStored). The old "prefer any range" rule turned two
    // stray dates on a results page into a bogus 319-day event.
    const range = pickDatesNearestStored(dates, record);
    if (range) {
      if (has("start_date")) obs.start_date = range.start;
      if (has("end_date")) obs.end_date = range.end;
    }
  }
  if (has("event_status")) {
    const st = extractStatusFromText(window);
    if (st) obs.event_status = st;
  }
  if (has("venue")) {
    const v = extractLabeled(window, ["venue", "location"]);
    if (v) obs.venue = v;
  }
  if (has("city")) {
    const c = extractLabeled(window, ["city"]);
    if (c) obs.city = c;
  }
  if (has("price_or_registration_fee")) {
    const f = extractFeeFromText(window);
    if (f) obs.price_or_registration_fee = f;
  }
  if (has("registration_deadline")) {
    const m = window.match(/registration (?:deadline|closes|last date)[^0-9A-Za-z]{0,20}((?:\d{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]+\s+\d{4})|(?:[A-Za-z]+\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4})|(?:\d{4}-\d{2}-\d{2}))/i);
    if (m) obs.registration_deadline = parseDateLoose(m[1]) ?? m[1];
  }
  return obs;
}

/** A results page (e.g. a federation's calendar-results/.../result page)
 *  lists results for a race that already happened; it does not state the
 *  event's dates, so it must not set them (v1.4.13). */
export function isResultsPage(url: string): boolean {
  let p = "";
  try { p = new URL(url).pathname.toLowerCase(); } catch { return false; }
  return /(?:^|\/)(?:calendar-results|results?)(?:\/|$)/.test(p);
}

export type CheckerKind = "calendar" | "event_page" | "registration" | "results";

/** Which fields a checker may speak for, by source kind. */
export function fieldsForChecker(kind: CheckerKind): MaterialField[] {
  if (kind === "registration") return ["price_or_registration_fee", "registration_deadline"];
  if (kind === "results") return ["venue", "city", "state_or_union_territory", "event_status"];
  if (kind === "calendar") return ["start_date", "end_date", "venue", "city", "state_or_union_territory", "event_status"];
  return ["start_date", "end_date", "venue", "city", "state_or_union_territory", "event_status", "price_or_registration_fee", "registration_deadline"];
}

export function checkerKindFor(url: string, record: Partial<Event2026Record>): CheckerKind | null {
  if (isWeakSource(url)) return null;
  // Exact registration link first — but never classify by host alone: a
  // federation's calendar and registration pages usually share a host.
  if (record.registration_url && url === record.registration_url) return "registration";
  if (isResultsPage(url)) return "results";
  if (isFederationCalendar(url, record)) return "calendar";
  if (/regist|entry|sign-?up|participat/i.test(url)) return "registration";
  return "event_page";
}

// ---------------------------------------------------------------------------
// Fetching
// ---------------------------------------------------------------------------

export interface PageFetchResult { ok: boolean; status: number; text: string; error?: string }

export type PageFetcher = (url: string) => Promise<PageFetchResult>;

export async function fetchHtmlSafely(url: string, timeoutMs = 10000): Promise<PageFetchResult> {
  const res = await fetchWithCircuitBreaker(url, {
    timeoutMs,
    headers: { Accept: "text/html,application/xhtml+xml,text/plain,*/*" },
  });
  return { ok: res.ok, status: res.status, text: res.text, error: res.error };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface WatcherRunSummary {
  runId: string;
  runNumber: number;
  startedAt: string;
  finishedAt: string;
  sourcesChecked: number;
  sourcesUnchecked: number;
  degradedSources: string[];
  alertsCreated: number;
  alertsUpdated: number;
  alertsHeldOverCap: number;
  signalsCreated: number;
  signalsPromoted: number;
  signalsExpired: number;
  alertsExpired: number;
  queueChecked: number;
  queueVerifiable: number;
  discoveries: number;
  uncheckedReasons: string[];
  error: string | null;
}

interface QueueRecord {
  queue_event_id: string;
  event_name: string;
  reason: string;
  notes?: string;
  source_urls?: string[];
  verdict?: string;
}

function loadRecheckQueue(): QueueRecord[] {
  try {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const p = path.join(here, "data", "recheck-queue-2026.json");
    return JSON.parse(fs.readFileSync(p, "utf8")) as QueueRecord[];
  } catch {
    return [];
  }
}

export class EventsWatcher {
  private isRunning = false;
  private lastHostAt = new Map<string, number>();
  private fetcher: PageFetcher;
  private hostPauseMs: number;

  constructor(opts: { fetcher?: PageFetcher; hostPauseMs?: number } = {}) {
    this.fetcher = opts.fetcher ?? fetchHtmlSafely;
    this.hostPauseMs = opts.hostPauseMs ?? HOST_PAUSE_MS;
  }

  get running(): boolean { return this.isRunning; }

  private async politeFetch(url: string): Promise<PageFetchResult> {
    const host = sourceHost(url) || url;
    const last = this.lastHostAt.get(host) ?? 0;
    const wait = this.hostPauseMs - (Date.now() - last);
    if (wait > 0) await sleep(wait);
    this.lastHostAt.set(host, Date.now());
    let res = await this.fetcher(url);
    // One retry with back-off on rate-limit / server errors.
    if (!res.ok && (res.status === 429 || res.status >= 500)) {
      await sleep(2000);
      this.lastHostAt.set(host, Date.now());
      res = await this.fetcher(url);
    }
    return res;
  }

  async runWatcher(opts: { manual?: boolean } = {}): Promise<WatcherRunSummary> {
    if (this.isRunning) {
      throw new Error("Watcher run already in progress.");
    }
    this.isRunning = true;
    const runNumber = eventsStorage.nextWatcherRunNumber();
    const runId = `watcher-${runNumber}-${istToday()}`;
    const startedAt = istNowIso();
    const summary: WatcherRunSummary = {
      runId, runNumber, startedAt, finishedAt: startedAt,
      sourcesChecked: 0, sourcesUnchecked: 0, degradedSources: [],
      alertsCreated: 0, alertsUpdated: 0, alertsHeldOverCap: 0,
      signalsCreated: 0, signalsPromoted: 0, signalsExpired: 0, alertsExpired: 0,
      queueChecked: 0, queueVerifiable: 0, discoveries: 0,
      uncheckedReasons: [], error: null,
    };
    try {
      // Housekeeping first: expiry never changes an event record.
      summary.alertsExpired = eventsStorage.expireDueAlerts(startedAt);
      summary.signalsExpired = eventsStorage.expireOldSignals(runNumber, SIGNAL_MAX_RUNS);

      const { items: events } = eventsStorage.list({ limit: 1000 });
      for (const ev of events) {
        await this.checkEvent(ev, runId, runNumber, summary);
      }
      await this.checkRecheckQueue(runNumber, summary);

      summary.finishedAt = istNowIso();
      eventsStorage.recordWatcherRun({
        run_id: runId, run_number: runNumber, started_at: startedAt,
        finished_at: summary.finishedAt,
        sources_checked: summary.sourcesChecked,
        sources_unchecked: summary.sourcesUnchecked,
        degraded_sources: JSON.stringify(summary.degradedSources),
        alerts_created: summary.alertsCreated,
        alerts_updated: summary.alertsUpdated,
        alerts_held_over_cap: summary.alertsHeldOverCap,
        signals_created: summary.signalsCreated,
        signals_promoted: summary.signalsPromoted,
        signals_expired: summary.signalsExpired,
        alerts_expired: summary.alertsExpired,
        queue_checked: summary.queueChecked,
        queue_verifiable: summary.queueVerifiable,
        discoveries: summary.discoveries,
        error: summary.error,
        summary_json: JSON.stringify(summary),
      });
      console.log(`[events-watcher] Run ${runId} finished: ${summary.alertsCreated} alerts, ${summary.signalsCreated} signals, ${summary.sourcesChecked} sources checked.`);
      return summary;
    } catch (err: any) {
      // A failed run is a quiet run: keep already-confirmed alerts, create
      // nothing half-checked, report the failure in the run record.
      summary.error = err?.message || String(err);
      summary.finishedAt = istNowIso();
      console.warn("[events-watcher] Run failed:", summary.error);
      try {
        eventsStorage.recordWatcherRun({
          run_id: runId, run_number: runNumber, started_at: startedAt,
          finished_at: summary.finishedAt,
          sources_checked: summary.sourcesChecked,
          sources_unchecked: summary.sourcesUnchecked,
          degraded_sources: JSON.stringify(summary.degradedSources),
          alerts_created: summary.alertsCreated,
          alerts_updated: summary.alertsUpdated,
          alerts_held_over_cap: summary.alertsHeldOverCap,
          signals_created: summary.signalsCreated,
          signals_promoted: summary.signalsPromoted,
          signals_expired: summary.signalsExpired,
          alerts_expired: summary.alertsExpired,
          queue_checked: summary.queueChecked,
          queue_verifiable: summary.queueVerifiable,
          discoveries: summary.discoveries,
          error: summary.error,
          summary_json: JSON.stringify(summary),
        });
      } catch { /* run record itself must not mask the original failure */ }
      return summary;
    } finally {
      this.isRunning = false;
    }
  }

  private async checkEvent(ev: Event2026Record, runId: string, runNumber: number, summary: WatcherRunSummary): Promise<void> {
    let sources: string[] = [];
    try { sources = JSON.parse(ev.source_urls || "[]"); } catch { sources = []; }
    if (ev.official_event_url && !sources.includes(ev.official_event_url)) sources.unshift(ev.official_event_url);
    if (ev.registration_url && !sources.includes(ev.registration_url)) sources.push(ev.registration_url);
    sources = sources.filter(Boolean).slice(0, MAX_SOURCES_PER_EVENT);

    if (!sources.length) {
      summary.sourcesUnchecked++;
      return;
    }

    const allChanges: AlertChange[] = [];
    let bestEvidence: { evidence_status: "CROSS-VERIFIED" | "CONFIRMED"; corroborating?: string; source: string; confirmedAt: string; confidence: "high" | "medium" | "low" } | null = null;
    let evidenceNote = "";

    for (const url of sources) {
      const health = eventsStorage.getSourceHealth(url);
      if (health?.state === "degraded") {
        if (!summary.degradedSources.includes(url)) summary.degradedSources.push(url);
        summary.sourcesUnchecked++;
        continue;
      }
      const kind = checkerKindFor(url, ev);
      if (!kind) {
        summary.sourcesUnchecked++;
        summary.uncheckedReasons.push(`${ev.event_id}: no suitable checker for ${url}`);
        continue;
      }
      const res = await this.politeFetch(url);
      if (!res.ok || !res.text) {
        const state = eventsStorage.recordSourceFailure(url, res.error || `HTTP ${res.status}`);
        if (state === "degraded" && !summary.degradedSources.includes(url)) summary.degradedSources.push(url);
        summary.sourcesUnchecked++;
        continue;
      }
      eventsStorage.recordSourceSuccess(url);
      summary.sourcesChecked++;
      const text = stripHtml(res.text);
      const { window, found } = eventWindow(text, ev.event_name);

      // Removal check (calendar pages only): event absent while the calendar
      // itself reads fine and lists other dated entries.
      if (kind === "calendar" && !found) {
        const otherEntries = extractDatesFromText(text).length;
        if (otherEntries >= 2 && text.length > 1000) {
          const removal = await this.handleRemovalCandidate(ev, url, text, runId, runNumber, summary);
          if (removal) return;
        } else {
          // Empty/unreadable page is NEVER evidence of removal.
          summary.sourcesUnchecked++;
        }
        continue;
      }
      if (!found) {
        summary.sourcesUnchecked++;
        continue;
      }

      const allowed = fieldsForChecker(kind);
      const observed = observeFromText(text, ev, allowed);
      // v1.4.13 guards 1–2: placeholder dates and span explosions are
      // dropped here, before the confirming re-fetch.
      const changes = rejectImplausibleDateChanges(ev, computeMaterialChanges(ev, observed), istToday());
      if (!changes.length) {
        if (kind === "calendar") this.scanCalendarForDiscoveries(text, url, ev, runId, runNumber, summary);
        continue;
      }

      // Confirming re-fetch: the difference must still be there.
      const confirm = await this.politeFetch(url);
      if (!confirm.ok || !confirm.text) {
        eventsStorage.recordSourceFailure(url, confirm.error || `HTTP ${confirm.status}`);
        continue;
      }
      const confirmText = stripHtml(confirm.text);
      const confirmObserved = observeFromText(confirmText, ev, allowed);
      const confirmedChanges = rejectImplausibleDateChanges(ev, computeMaterialChanges(ev, confirmObserved).filter((c) =>
        changes.some((o) => o.field_name === c.field_name && (o.new_value ?? null) === (c.new_value ?? null))), istToday());
      if (!confirmedChanges.length) continue; // single-reading glitch: drop it
      const confirmedAt = istNowIso();

      // Corroboration: a second independent source agreeing, or the
      // federation's/organiser's own page or calendar as primary source.
      const official = isOfficialSource(url, ev);
      let corroborating: string | undefined;
      for (const other of sources.filter((s) => s !== url)) {
        if (isWeakSource(other)) continue;
        const otherRes = await this.politeFetch(other);
        if (!otherRes.ok || !otherRes.text) continue;
        const otherText = stripHtml(otherRes.text);
        const otherKind = checkerKindFor(other, ev);
        if (!otherKind) continue;
        const otherObs = observeFromText(otherText, ev, fieldsForChecker(otherKind));
        const otherChanges = computeMaterialChanges(ev, otherObs);
        if (otherChanges.some((c) => confirmedChanges.some((cc) => cc.field_name === c.field_name && (cc.new_value ?? null) === (c.new_value ?? null)))) {
          corroborating = other;
          break;
        }
      }
      // v1.4.13 guard 4: a big date move from one official source is not
      // independently confirmed — the re-fetch reads the same page with the
      // same parser. Without a second source it becomes a quiet signal
      // (promotable if another source agrees), never an alert.
      const dateChanges = confirmedChanges.filter((c) => c.field_name === "start_date" || c.field_name === "end_date");
      const bigDateMove = dateChanges.length > 0 && isBigDateMove(ev, dateChanges);
      let effectiveChanges = confirmedChanges;
      if (bigDateMove && !corroborating) {
        for (const c of dateChanges) {
          this.fileSignal(ev.event_id, c.field_name, c.new_value, url, `Big date move seen on a single official source: ${c.old_value ?? "—"} → ${c.new_value ?? "—"}. A move this large needs a second source before it can become an alert.`, runNumber, summary);
        }
        effectiveChanges = confirmedChanges.filter((c) => !dateChanges.includes(c));
      }
      const evidenceStatus: "CROSS-VERIFIED" | "CONFIRMED" | null =
        effectiveChanges.length === 0 ? null :
        corroborating ? "CROSS-VERIFIED" : official ? "CONFIRMED" : null;
      // v1.4.13 guard 4: confidence reflects the change, not the
      // text-window length — a big date move can never be "high", even
      // when a second source corroborates it.
      const confidence: "high" | "medium" | "low" =
        window.length < 3200 && effectiveChanges.length > 0 && !bigDateMove ? "high" : "medium";

      for (const c of effectiveChanges) {
        if (!allChanges.some((a) => a.field_name === c.field_name)) allChanges.push(c);
      }
      if (evidenceStatus) {
        if (!bestEvidence || evidenceStatus === "CROSS-VERIFIED") {
          bestEvidence = { evidence_status: evidenceStatus, corroborating, source: url, confirmedAt, confidence };
        }
        evidenceNote = `Seen on ${url}${corroborating ? `, corroborated by ${corroborating}` : " (federation/organiser's own source)"}. Confirmed on re-fetch ${confirmedAt}.`;
      } else if (effectiveChanges.length) {
        // Weak: unconfirmed signal, never an alert.
        for (const c of effectiveChanges) {
          this.fileSignal(ev.event_id, c.field_name, c.new_value, url, `Uncorroborated change seen on a single non-official source: ${c.old_value ?? "—"} → ${c.new_value ?? "—"}.`, runNumber, summary);
        }
      }
      if (kind === "calendar") this.scanCalendarForDiscoveries(text, url, ev, runId, runNumber, summary);
    }

    if (allChanges.length && bestEvidence) {
      this.fileAlert(ev, allChanges, bestEvidence, evidenceNote, runId, runNumber, summary);
    }
  }

  /** Positive-evidence removal: also missing from a second saved source, or a cancellation notice. */
  private async handleRemovalCandidate(ev: Event2026Record, url: string, text: string, runId: string, runNumber: number, summary: WatcherRunSummary): Promise<boolean> {
    let sources: string[] = [];
    try { sources = JSON.parse(ev.source_urls || "[]"); } catch { sources = []; }
    let secondMissing = false;
    for (const other of sources.filter((s) => s !== url)) {
      if (isWeakSource(other)) continue;
      const res = await this.politeFetch(other);
      if (!res.ok || !res.text) continue;
      const otherText = stripHtml(res.text);
      if (!eventWindow(otherText, ev.event_name).found && extractDatesFromText(otherText).length >= 2) {
        secondMissing = true;
        break;
      }
    }
    const cancelledNotice = extractStatusFromText(text) === "CANCELLED";
    if (!secondMissing && !cancelledNotice) {
      this.fileSignal(ev.event_id, "event_status", null, url, `Event absent from its federation calendar (${url}) while the calendar reads fine; single-source so far — needs a second check before any removal is proposed.`, runNumber, summary);
      return false;
    }
    const change: AlertChange = {
      field_name: "event_status",
      alert_type: cancelledNotice ? "cancellation" : "removal",
      old_value: ev.event_status,
      new_value: cancelledNotice ? "CANCELLED" : "CANCELLED",
    };
    const evidence = cancelledNotice
      ? `Federation calendar states the event is cancelled: ${url}`
      : `Event missing from its federation calendar (${url}) while other events from the same calendar read successfully, and also missing from a second saved source.`;
    this.fileAlert(ev, [change], {
      evidence_status: secondMissing ? "CROSS-VERIFIED" : "CONFIRMED",
      corroborating: secondMissing ? sources.find((s) => s !== url) : undefined,
      source: url, confirmedAt: istNowIso(), confidence: "medium",
    }, evidence, runId, runNumber, summary);
    return true;
  }

  /** Phase 2 discovery: federation calendars listing events not in the DB. */
  private scanCalendarForDiscoveries(text: string, url: string, contextEvent: Event2026Record, runId: string, runNumber: number, summary: WatcherRunSummary): void {
    const { items: known } = eventsStorage.list({ limit: 1000 });
    const knownNames = new Set(known.map((e) => tidyText(e.event_name)));
    // Candidate lines: a dated entry with a plausible event name.
    const lines = text.split(/(?<=[.!?])\s+|\n/).map((l) => l.trim()).filter((l) => l.length > 25 && l.length < 220);
    for (const line of lines) {
      const dates = extractDatesFromText(line);
      if (!dates.length) continue;
      if (!/championship|tournament|games|marathon|league|cup|open|meet|triathlon|regatta/i.test(line)) continue;
      // A calendar listing reads like an entry ("Name — City, 12–15 Nov 2026"),
      // not a prose sentence ("The championships run 12–15 November 2026").
      if (/^(the|this|it|our|these|those)\b/i.test(line)) continue;
      if (!/ – | — | \| |:\s/.test(line) && !/,\s*[A-Z][a-z]+,?\s*\d{1,2}/.test(line)) continue;
      if (tidyText(line).includes(tidyText(contextEvent.event_name).slice(0, 30))) continue;
      const name = line.replace(/\s*(?:\d{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]+\s+\d{4}|\d{4}-\d{2}-\d{2}).*$/, "").trim();
      if (!name || tidyText(name).length < 8) continue;
      if (knownNames.has(tidyText(name))) continue;
      if (eventsStorage.findDismissedChange(null, "new_event", tidyText(name))) continue;
      summary.discoveries++;
      const proposed = this.buildProposedRecord(name, dates[0], contextEvent, url);
      const alertType = "new_event";
      if (isOfficialSource(url, contextEvent)) {
        // Federation calendar itself is the CONFIRMED primary source.
        this.fileAlert(null, [{ field_name: "new_event", alert_type: alertType, old_value: null, new_value: name }], {
          evidence_status: "CONFIRMED", source: url, confirmedAt: istNowIso(), confidence: "medium",
        }, `Found on a federation calendar (${url}) and not in the database. Proposed record is the full candidate entry.`, runId, runNumber, summary, proposed);
      } else {
        this.fileSignal(null, "new_event", name, url, `Candidate new event seen on a listing/calendar: ${line.slice(0, 200)}`, runNumber, summary);
      }
    }
  }

  private buildProposedRecord(name: string, dates: ExtractedDates, contextEvent: Event2026Record, url: string): string {
    const record: Event2026Record = {
      event_id: `watcher-${tidyText(name).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "new-event"}`,
      event_name: name,
      official_event_name: name,
      sport: contextEvent.sport,
      discipline: null,
      sport_category: contextEvent.sport_category,
      event_type: null,
      competition_level: "National",
      gender_category: "Open",
      age_category: null,
      para_sport: 0,
      international_or_domestic: "Domestic",
      start_date: dates.start,
      end_date: dates.end,
      date_precision: "EXACT",
      date_status: "CONFIRMED",
      country: "India",
      state_or_union_territory: contextEvent.state_or_union_territory,
      city: contextEvent.city,
      district: null,
      venue: null,
      venue_address: null,
      latitude: 0,
      longitude: 0,
      organizer: contextEvent.organizer,
      governing_federation: contextEvent.governing_federation,
      event_description: null,
      competition_format: null,
      registration_url: null,
      official_event_url: url,
      source_urls: JSON.stringify([url]),
      verification_status: "CONFIRMED",
      last_verified_at: istNowIso(),
      event_status: "UPCOMING",
      price_or_registration_fee: null,
      registration_deadline: null,
      recurring_event: 1,
      expected_participants: null,
      national_or_international_significance: null,
      data_completeness: 0.5,
      last_updated_at: istNowIso(),
    };
    return JSON.stringify(record);
  }

  /** Phase 2 re-check queue: 23 held records, re-checked cheaply each run. */
  private async checkRecheckQueue(runNumber: number, summary: WatcherRunSummary): Promise<void> {
    const queue = loadRecheckQueue();
    for (const q of queue) {
      if (QUEUE_CLOSED_IDS.has(q.queue_event_id)) continue;
      if (NOT_HAPPENING_RE.test(`${q.reason || ""} ${q.notes || ""}`)) continue; // closed, not a candidate
      if ((q.verdict || "").toUpperCase() !== "DROP") continue;
      summary.queueChecked++;
      const urls = (q.source_urls || []).filter(Boolean).slice(0, 2);
      let found: { url: string; excerpt: string } | null = null;
      for (const url of urls) {
        const res = await this.politeFetch(url);
        if (!res.ok || !res.text) continue;
        const text = stripHtml(res.text);
        const nameWords = tidyText(q.event_name).split(" ").filter((w) => w.length > 3);
        const nameHit = nameWords.length >= 2 && tidyText(text).includes(nameWords.slice(0, 3).join(" "));
        const dateHit = extractDatesFromText(text).length > 0;
        if (nameHit && dateHit) {
          const idx = tidyText(text).indexOf(nameWords[0]);
          found = { url, excerpt: text.slice(Math.max(0, idx - 120), idx + 240) };
          break;
        }
      }
      if (found) {
        // Verifiable now? File a signal, never an alert straight from the
        // queue — promotion needs corroboration on a later run.
        summary.queueVerifiable++;
        this.fileSignal(null, "queue_record", q.event_name, found.url,
          `Held record ${q.queue_event_id} "${q.event_name}" was held because: ${q.reason} It now appears at ${found.url} with a 2026 date. Excerpt: ${found.excerpt.slice(0, 300)}`,
          runNumber, summary);
      }
      // Still unverifiable: stay silent.
    }
  }

  private fileAlert(
    ev: Event2026Record | null,
    changes: AlertChange[],
    evidence: { evidence_status: "CROSS-VERIFIED" | "CONFIRMED"; corroborating?: string; source: string; confirmedAt: string; confidence: "high" | "medium" | "low" },
    evidenceNote: string,
    runId: string,
    runNumber: number,
    summary: WatcherRunSummary,
    proposedRecord?: string,
  ): void {
    // Dismissed-change memory: do not re-alert the same dismissed change
    // unless the proposed value has changed.
    if (ev) {
      for (const c of changes) {
        if (eventsStorage.findDismissedChange(ev.event_id, c.field_name, c.new_value)) return;
      }
    }
    if (summary.alertsCreated + summary.alertsUpdated >= WATCHER_MAX_ALERTS_PER_RUN) {
      summary.alertsHeldOverCap++;
      return;
    }
    const existing = ev ? eventsStorage.findPendingAlertForEvent(ev.event_id) : undefined;
    const now = istNowIso();
    const expiresAt = ev
      ? new Date(Math.min(new Date(`${ev.start_date}T00:00:00Z`).getTime(), Date.now() + ALERT_MAX_RUNS * 7 * 24 * 60 * 60 * 1000)).toISOString()
      : new Date(Date.now() + ALERT_MAX_RUNS * 7 * 24 * 60 * 60 * 1000).toISOString();
    if (existing) {
      // Dedupe across weeks: merge new changes, refresh evidence + check time.
      const merged: AlertChange[] = JSON.parse(existing.changes_json || "[]");
      for (const c of changes) {
        const i = merged.findIndex((m) => m.field_name === c.field_name);
        if (i >= 0) merged[i] = c; else merged.push(c);
      }
      eventsStorage.updateAlert(existing.id, {
        changes_json: JSON.stringify(merged),
        field_name: merged[0]?.field_name ?? existing.field_name,
        old_value: merged[0]?.old_value ?? existing.old_value,
        new_value: merged[0]?.new_value ?? existing.new_value,
        alert_type: classifyAlertType(merged),
        evidence: [existing.evidence, evidenceNote].filter(Boolean).join(" "),
        evidence_status: evidence.evidence_status === "CROSS-VERIFIED" ? "CROSS-VERIFIED" : existing.evidence_status,
        corroborating_source_url: evidence.corroborating ?? existing.corroborating_source_url,
        confirmed_on_refetch_at: evidence.confirmedAt,
        source_checked_at: now,
        run_id: runId,
        run_number: runNumber,
        expires_at: expiresAt,
      });
      summary.alertsUpdated++;
      return;
    }
    eventsStorage.createAlert({
      event_id: ev?.event_id ?? null,
      alert_type: changes.some((c) => c.field_name === "new_event") ? "new_event" : classifyAlertType(changes),
      status: "pending",
      confidence: evidence.confidence,
      evidence_status: evidence.evidence_status,
      corroborating_source_url: evidence.corroborating ?? null,
      confirmed_on_refetch_at: evidence.confirmedAt,
      group_key: `${ev?.event_id ?? "new"}:${runId}`,
      field_name: changes[0]?.field_name ?? null,
      old_value: changes[0]?.old_value ?? null,
      new_value: changes[0]?.new_value ?? null,
      changes_json: JSON.stringify(changes),
      proposed_record: proposedRecord ?? null,
      source_url: evidence.source,
      evidence: evidenceNote,
      source_checked_at: now,
      run_id: runId,
      run_number: runNumber,
      reviewed_by: null,
      reviewed_at: null,
      review_note: null,
      audit_log_id: null,
      expires_at: expiresAt,
    });
    summary.alertsCreated++;
  }

  private fileSignal(
    eventId: string | null,
    fieldName: string | null,
    proposedValue: string | null,
    sourceUrl: string,
    evidence: string,
    runNumber: number,
    summary: WatcherRunSummary,
  ): void {
    const existing = eventsStorage.findOpenSignal(eventId, fieldName, sourceUrl);
    if (existing) {
      eventsStorage.updateSignal(existing.id, {
        last_seen_run: runNumber,
        check_count: existing.check_count + 1,
        evidence,
      });
      this.maybePromoteSignal(existing, runNumber, summary);
      return;
    }
    const id = eventsStorage.createSignal({
      event_id: eventId,
      field_name: fieldName,
      proposed_value: proposedValue,
      source_url: sourceUrl,
      evidence,
      first_seen_run: runNumber,
      last_seen_run: runNumber,
      check_count: 1,
      status: "open",
    });
    const created = eventsStorage.getSignal(id);
    if (created) this.maybePromoteSignal(created, runNumber, summary);
    summary.signalsCreated++;
  }

  /**
   * Promotion: the same proposed value for the same event + field, seen from
   * a second independent source, becomes an approval alert showing both
   * sources. Promotion happens only here, in the watcher — never by hand.
   */
  private maybePromoteSignal(signal: { id: number; event_id: string | null; field_name: string | null; proposed_value: string | null; source_url: string | null }, runNumber: number, summary: WatcherRunSummary): void {
    if (!signal.event_id || !signal.field_name || signal.proposed_value == null) return;
    const { items } = eventsStorage.listSignals({ status: "open", limit: 200 });
    const twin = items.find((s) =>
      s.id !== signal.id &&
      s.event_id === signal.event_id &&
      s.field_name === signal.field_name &&
      (s.proposed_value ?? null) === (signal.proposed_value ?? null) &&
      (s.source_url ?? null) !== (signal.source_url ?? null));
    if (!twin) return;
    const ev = eventsStorage.getById(signal.event_id);
    if (!ev) return;
    const change: AlertChange = {
      field_name: signal.field_name,
      alert_type: FIELD_ALERT_TYPE[signal.field_name as MaterialField] ?? "date_change",
      old_value: (ev as any)[signal.field_name] ?? null,
      new_value: signal.proposed_value,
    };
    const runId = `watcher-${runNumber}-${istToday()}`;
    this.fileAlert(ev, [change], {
      evidence_status: "CROSS-VERIFIED",
      corroborating: twin.source_url ?? undefined,
      source: signal.source_url ?? "",
      confirmedAt: istNowIso(),
      confidence: "medium",
    }, `Promoted from unconfirmed signals: seen at ${signal.source_url} and corroborated by ${twin.source_url}.`, runId, runNumber, summary);
    eventsStorage.updateSignal(signal.id, { status: "promoted" });
    eventsStorage.updateSignal(twin.id, { status: "promoted" });
    summary.signalsPromoted++;
  }
}

export const eventsWatcher = new EventsWatcher();
