import { toIso8601Utc } from "./time-ist";

/**
 * Shared provenance model (v1.4.185 §5.1; extended v1.4.189 with
 * the "disputed" level, the Provenance interface and the per-source
 * constructors the public APIs wire in).
 *
 * Every figure the site shows carries a confidence and, where it is
 * time-sensitive, a staleness rule. Pure: no imports, safe from
 * client, server and shared code.
 *
 * Confidence levels (standing rule: only 100% verified information
 * is published — anything below "verified" is shown as such, never
 * silently upgraded):
 * - verified:    checked against a primary source (official results,
 *                federation notice, the site's own verified datasets).
 * - reported:    from a reputable secondary report, not yet checked
 *                against the primary source.
 * - provisional: single-source or still moving (e.g. a live event in
 *                progress, a result awaiting confirmation).
 * - disputed:    the figure is contested or under reconciliation —
 *                shown as such, never as settled (v1.4.189).
 * - unverified:  no usable source yet; never shown as a fact.
 */

export type Confidence = "verified" | "reported" | "provisional" | "disputed" | "unverified";

export const CONFIDENCE_LABELS: Record<Confidence, string> = {
  verified: "Verified",
  reported: "Reported",
  provisional: "Provisional",
  disputed: "Disputed",
  unverified: "Unverified",
};

/** Stale thresholds in milliseconds, by data kind. null = never stale. */
export const STALE_THRESHOLDS_MS: Record<"live" | "news" | "archival", number | null> = {
  /** Live results: the 15-minute threshold from v1.4.184 §1. */
  live: 15 * 60 * 1000,
  /** News: the News page's own 7-day window. */
  news: 7 * 24 * 60 * 60 * 1000,
  /** Medal history: archival, changes only when a Games concludes. */
  archival: null,
};

/**
 * True when a timestamp is older than the threshold for its kind
 * (or unparseable — unknown freshness is treated as stale, never as
 * fresh, the same rule as live-state.ts isStale).
 */
export function isStaleFor(
  kind: "live" | "news" | "archival",
  updatedAt: string | Date | null | undefined,
  now: number = Date.now(),
): boolean {
  const threshold = STALE_THRESHOLDS_MS[kind];
  if (threshold === null) return false;
  if (!updatedAt) return true;
  const t = updatedAt instanceof Date ? updatedAt.getTime() : new Date(updatedAt).getTime();
  if (Number.isNaN(t)) return true;
  return now - t > threshold;
}

/**
 * The display string for a figure's provenance: "Verified · 7 Dec
 * 2026", "Reported", "Provisional — awaiting confirmation",
 * "Disputed — under review", or "Unverified". The date is the
 * verification date in IST when one is known; without a date the
 * label stands alone. Never invents a date.
 */
export function displayConfidence(
  confidence: Confidence,
  verifiedAt?: string | null,
): string {
  const label = CONFIDENCE_LABELS[confidence] ?? CONFIDENCE_LABELS.unverified;
  if (confidence === "provisional") return `${label} — awaiting confirmation`;
  if (confidence === "disputed") return `${label} — under review`;
  if (!verifiedAt) return label;
  const d = new Date(verifiedAt);
  if (Number.isNaN(+d)) return label;
  const date = d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
  return `${label} · ${date}`;
}

/**
 * Provenance (v1.4.189, CTO review §1 — the common interface for
 * every public dataset). `source` names where the data came from;
 * `sourceUrl` is the stored URL behind it, never a guessed link.
 * `ingestedAt` is the real ingest time (ingested_at, or the row's
 * own timestamp column where the migration has not run); `verifiedAt`
 * is the last verification date, only where one is stored. Fields
 * with no stored value are omitted, never invented — see
 * buildProvenance.
 */
export interface Provenance {
  source: string;
  sourceUrl?: string;
  ingestedAt?: string;
  verifiedAt?: string;
  confidence: Confidence;
  note?: string;
}

/**
 * Build a Provenance from stored values, omitting every field that
 * has no value. Returns undefined when there is no source at all —
 * a provenance object without a source names nothing, so callers
 * omit the field instead of emitting an empty claim. `confidence`
 * defaults to "unverified" only when the caller passes none: a
 * figure with a named source but no confidence assessment is
 * unverified, never silently upgraded.
 */
export function buildProvenance(input: {
  source?: string | null;
  sourceUrl?: string | null;
  ingestedAt?: string | null;
  verifiedAt?: string | null;
  confidence?: Confidence | null;
  note?: string | null;
}): Provenance | undefined {
  const source = (input.source ?? "").trim();
  if (!source) return undefined;
  const out: Provenance = {
    source,
    confidence: input.confidence ?? "unverified",
  };
  const sourceUrl = (input.sourceUrl ?? "").trim();
  if (sourceUrl) out.sourceUrl = sourceUrl;
  const ingestedAt = (input.ingestedAt ?? "").trim();
  if (ingestedAt) out.ingestedAt = ingestedAt;
  const verifiedAt = (input.verifiedAt ?? "").trim();
  if (verifiedAt) out.verifiedAt = verifiedAt;
  const note = (input.note ?? "").trim();
  if (note) out.note = note;
  return out;
}

/**
 * The Confidence for an events-directory verification_status
 * (events_2026.verification_status). Only the two verified states
 * map to "verified"; a partially verified row is "reported" (a
 * secondary report not yet fully checked against the primary
 * source); anything else — UNCONFIRMED, an unknown value, a blank —
 * is "unverified".
 */
export function confidenceForVerificationStatus(status: string | null | undefined): Confidence {
  if (status === "CROSS-VERIFIED" || status === "CONFIRMED") return "verified";
  if (status === "PARTIALLY VERIFIED") return "reported";
  return "unverified";
}

/** First URL in a stored source_urls JSON array, or undefined. */
export function firstSourceUrl(sourceUrls: string | null | undefined): string | undefined {
  if (!sourceUrls) return undefined;
  try {
    const parsed: unknown = JSON.parse(sourceUrls);
    if (Array.isArray(parsed)) {
      const first = parsed.find((x) => typeof x === "string" && x.trim());
      return typeof first === "string" ? first : undefined;
    }
  } catch {}
  return undefined;
}

/** Hostname of a URL, or undefined when it is not a parseable URL. */
export function urlHostname(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return undefined;
  }
}

/**
 * Provenance for one events-directory row (v1.4.189). The source
 * name is the governing federation, else the organiser, else the
 * hostname of the stored source URL — all values already in the row,
 * in that order. The source URL is the official event URL, else the
 * first stored source URL. verifiedAt is last_verified_at,
 * ingestedAt is last_updated_at, confidence follows the row's
 * verification_status. Undefined when the row names no source and
 * no URL (no row in the shipped directory does).
 */
export function eventProvenance(ev: {
  verification_status?: string | null;
  official_event_url?: string | null;
  source_urls?: string | null;
  organizer?: string | null;
  governing_federation?: string | null;
  last_verified_at?: string | null;
  last_updated_at?: string | null;
}): Provenance | undefined {
  const url = (ev.official_event_url ?? "").trim() || firstSourceUrl(ev.source_urls);
  const source =
    (ev.governing_federation ?? "").trim() ||
    (ev.organizer ?? "").trim() ||
    urlHostname(url) ||
    "";
  return buildProvenance({
    source,
    sourceUrl: url || undefined,
    ingestedAt: ev.last_updated_at ?? undefined,
    verifiedAt: ev.last_verified_at ?? undefined,
    confidence: confidenceForVerificationStatus(ev.verification_status),
  });
}

/**
 * Provenance for one ingested wire-feed row — fixtures, live
 * medals, agent news and agent results (v1.4.189). The whole feed
 * is reported-only (v1.4.184 §20: every score in it comes from the
 * reported fixtures feed, never from a headline), so confidence is
 * always "reported" — a property of the feed, stated in code, not
 * a per-row assessment. The provenance object itself is present
 * only when the row stores a source; without one the row still
 * carries the flat `confidence: "reported"` so the feed's standing
 * is never silent. sourceUrl is the stored source_url, else the
 * row's own url where the table carries one (agent news / results).
 */
export function feedRowProvenance(row: {
  source?: string | null;
  source_url?: string | null;
  url?: string | null;
  ingested_at?: string | null;
  created_at?: string | null;
  created?: string | null;
}): { confidence: Confidence; provenance?: Provenance } {
  const out: { confidence: Confidence; provenance?: Provenance } = { confidence: "reported" };
  const prov = buildProvenance({
    source: row.source ?? undefined,
    sourceUrl: row.source_url ?? row.url ?? undefined,
    /* v1.4.189 (#10): the feed's stored ingest times are naive
       SQLite datetimes — expose them as ISO 8601 with timezone. */
    ingestedAt: toIso8601Utc(row.ingested_at ?? row.created_at ?? row.created ?? undefined) ?? undefined,
    confidence: "reported",
  });
  if (prov) out.provenance = prov;
  return out;
}
