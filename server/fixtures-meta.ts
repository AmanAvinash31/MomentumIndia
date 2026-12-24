/**
 * Fixtures response metadata (v1.4.189, dataset validation #21).
 *
 * /api/fixtures used to return only { fixtures, reported_only },
 * so a client could not tell a valid empty feed (no fixtures
 * scheduled) from a failed one (the feed never ran, or its last
 * run errored). The metadata below makes the distinction
 * explicit. Pure: the route supplies the rows + feed_log rows.
 */

import { toIso8601Utc } from "../shared/time-ist";

export type FixturesStatus = "ok" | "empty" | "error";

export interface FixturesMeta {
  /** ok: rows served; empty: no rows and the feed is healthy; error: the latest feed run failed. */
  status: FixturesStatus;
  /** Where the served rows came from. */
  source: string;
  /** Newest ingest time across the served fixtures (ISO 8601, UTC), or null when no row carries one. */
  ingested_at: string | null;
  /**
   * True when freshness cannot be vouched for: no successful feed
   * ingest was ever recorded, the last success is older than 24
   * hours, or the latest feed run errored. A stale feed still
   * serves its stored rows (status stays ok) — staleness is a
   * freshness warning, not an outage.
   */
  stale: boolean;
  /** Last successful feed ingest (ISO 8601, UTC), or null when none was ever recorded. */
  last_success: string | null;
  /** The latest feed run's error, or null when the latest run succeeded (or no run was ever recorded). */
  error: string | null;
  /** Whether a results-feed URL is configured at all. */
  feed_configured: boolean;
}

export interface FeedLogRowLike {
  error?: string | null;
  created?: string | null;
}

export interface FixtureRowLike {
  ingested_at?: string | null;
  created?: string | null;
}

const STALE_AFTER_MS = 24 * 60 * 60 * 1000;

export function buildFixturesMeta(input: {
  fixtures: FixtureRowLike[];
  /** Newest feed_log rows first (live.lastFeed() order). */
  feedLog: FeedLogRowLike[];
  feedConfigured: boolean;
  now?: number;
}): FixturesMeta {
  const now = input.now ?? Date.now();
  const latest = input.feedLog[0];
  const lastSuccessRow = input.feedLog.find((r) => !r.error);
  const lastSuccess = lastSuccessRow?.created ? toIso8601Utc(lastSuccessRow.created) : null;
  const error = latest?.error ? String(latest.error) : null;

  let ingestedAt: string | null = null;
  for (const f of input.fixtures) {
    const t = toIso8601Utc(f.ingested_at ?? f.created ?? null);
    if (t && (!ingestedAt || t > ingestedAt)) ingestedAt = t;
  }

  const lastSuccessMs = lastSuccess ? new Date(lastSuccess).getTime() : NaN;
  const stale = error !== null || Number.isNaN(lastSuccessMs) || now - lastSuccessMs > STALE_AFTER_MS;

  let status: FixturesStatus = "ok";
  if (error !== null) status = "error";
  else if (input.fixtures.length === 0) status = "empty";

  return {
    status,
    source: input.feedConfigured ? "results feed (ingested fixtures)" : "seeded fixtures (no results feed configured)",
    ingested_at: ingestedAt,
    stale,
    last_success: lastSuccess,
    error,
    feed_configured: input.feedConfigured,
  };
}
