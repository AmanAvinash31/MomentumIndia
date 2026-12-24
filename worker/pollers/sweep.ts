import {
  currentEventRows,
  purgeAfterMutation,
  isVerifiedEventRow,
} from "../cache";
import { todayIst } from "../../shared/time-ist";
import type { Env, D1PreparedStatement } from "../types";
import { mapping, schedule, type Event } from "./registry";
import { Network } from "./http";
import { changes } from "./changes";
import { read, type Source } from "./adapter_registry";
import { discover, revisions } from "./wikipedia";
import { broadcasts } from "./lichess";
import { locate } from "./geocoder";
import { publish } from "../snapshots";

export async function invalidate(env: Env) {
  await purgeAfterMutation();
  if (!env.CF_ZONE_ID || !env.CF_CACHE_PURGE_TOKEN) return false;
  const r = await fetch(
    "https://api.cloudflare.com/client/v4/zones/" +
      env.CF_ZONE_ID +
      "/purge_cache",
    {
      method: "POST",
      headers: {
        Authorization: "Bearer " + env.CF_CACHE_PURGE_TOKEN,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        tags: ["events-live", "events-map", "events-dir", "sitemaps"],
      }),
      signal: AbortSignal.timeout(8000),
    },
  );
  if (!r.ok || !((await r.json()) as any).success)
    throw Error("tag purge HTTP " + r.status);
  return true;
}
export const refreshEvent = (env: Env, slug: string) => sweep(env, slug);
export async function sweep(env: Env, slug = "", n = new Network()) {
  const db = env.DB,
    today = todayIst(),
    now = new Date().toISOString();
  const run = await db
    .prepare(
      "INSERT INTO poll_runs(started_at,cron_expr) SELECT ?,? WHERE NOT EXISTS(SELECT 1 FROM poll_runs WHERE started_at>? AND finished_at IS NULL) RETURNING id",
    )
    .bind(
      now,
      slug ? "retry" : "0 */6 * * *",
      new Date(Date.now() - 900000).toISOString(),
    )
    .first<{ id: number }>();
  if (!run) throw Error("poll already running");
  const runId = run.id;
  const stats = {
    events_due: 0,
    events_checked: 0,
    events_updated: 0,
    events_unchanged: 0,
    events_failed: 0,
    cache_purged: 0,
  };
  const notes: string[] = [];
  const log = (x: unknown) => {
    console.warn(String(x));
    if (notes.length < 12) notes.push(String(x).slice(0, 180));
  };
  try {
    const snapshot = await currentEventRows(db);
    const events = new Map(
      snapshot.rows
        .filter(isVerifiedEventRow)
        .map((r) => [r.event_id, r as unknown as Event]),
    );
    if (!slug) {
      // Tier boundaries do not wait for a previous, slower poll interval.
      const groups = new Map<string, string[]>();
      for (const e of events.values()) {
        const { tier } = schedule(e, today);
        if (!groups.has(tier)) groups.set(tier, []);
        groups.get(tier)!.push(e.event_id);
      }
      for (const [tier, ids] of groups)
        await db
          .prepare(
            "UPDATE event_sources SET tier=?,next_poll_at='' WHERE event_id IN (SELECT value FROM json_each(?)) AND tier<>?",
          )
          .bind(tier, JSON.stringify(ids), tier)
          .run();
    }
    const due: Source[] = [];
    if (slug) {
      const row = await db
        .prepare("SELECT * FROM event_sources WHERE slug=?")
        .bind(slug)
        .first<Source>();
      if (!row) throw Error("unknown slug");
      due.push(row);
    } else
      for (const [tier, limit] of Object.entries({
        live: 100,
        upcoming_7d: 100,
        upcoming_30d: 80,
        catalog: 60,
        archive: 16,
      })) {
        const rows = await db
          .prepare(
            "SELECT * FROM event_sources WHERE tier=? AND next_poll_at<=? ORDER BY next_poll_at LIMIT ?",
          )
          .bind(tier, now, limit)
          .all<Source>();
        due.push(...(rows.results || []));
      }
    stats.events_due = due.length;
    let searches = 0,
      tours: any[] | undefined;
    for (const s of due) {
      const e = events.get(s.event_id);
      if (!e) continue;
      if (!s.venue_key) {
        const m = mapping(e, today);
        await db
          .prepare(
            "UPDATE event_sources SET " +
              Object.keys(m)
                .map((k) => k + "=?")
                .join(",") +
              ",payload_hash=NULL,last_revid=NULL,etag=NULL,last_modified=NULL WHERE event_id=?",
          )
          .bind(...Object.values(m), s.event_id)
          .run();
        Object.assign(s, m, {
          last_revid: null,
          etag: null,
          last_modified: null,
          payload_hash: null,
        });
      }
      Object.assign(s, schedule(e, today));
      if (s.discover_after > now) continue;
      try {
        if (/chess/i.test(e.sport) && s.primary_source_type !== "lichess") {
          tours ??= await broadcasts(n);
          const matches = tours.filter(
            (x) =>
              (x.name === e.event_name || x.group === e.event_name) &&
              x.dates?.[0] &&
              todayIst(new Date(x.dates[0])) === e.start_date,
          );
          if (matches.length === 1) {
            s.external_id = matches[0].id;
            s.secondary_source_types = JSON.stringify([
              s.primary_source_type,
              ...JSON.parse(s.secondary_source_types),
            ]);
            s.primary_source_type = "lichess";
          }
        }
        if (
          !n.blocked.has("wiki") &&
          !s.wiki_title &&
          searches < 8 &&
          e.start_date &&
          ["official_portal", "news_rss"].includes(s.primary_source_type)
        ) {
          searches++;
          s.wiki_title = await discover(
            n,
            e.event_name,
            e.sport,
            e.start_date.slice(0, 4),
          );
          if (s.wiki_title) {
            s.secondary_source_types = JSON.stringify([
              s.primary_source_type,
              ...JSON.parse(s.secondary_source_types),
            ]);
            s.primary_source_type = "wikipedia";
          }
          s.discover_after = new Date(Date.now() + 30 * 86400000).toISOString();
        }
      } catch (err) {
        s.discover_after = new Date(Date.now() + 86400000).toISOString();
        log(s.event_id + " discovery " + err);
      }
    }
    let ids = new Map<string, number>();
    try {
      ids = await revisions(
        n,
        due.flatMap((s) => (s.wiki_title ? [s.wiki_title] : [])),
      );
    } catch (err) {
      log(err);
    }
    const writes: D1PreparedStatement[] = [];
    const changed: Event[] = [];
    let geo = false;
    // Rotate equal-priority rows to avoid permanently starving RSS-only
    // events behind broken official links.
    const queue = due.slice();
    for (const tier of [
      "live",
      "upcoming_7d",
      "upcoming_30d",
      "catalog",
      "archive",
    ]) {
      const bucket = queue.filter((r) => r.tier === tier);
      const shift = bucket.length ? (runId * 7) % bucket.length : 0;
      const rotated = bucket.slice(shift).concat(bucket.slice(0, shift));
      let i = 0;
      queue.forEach((r, j) => {
        if (r.tier === tier) queue[j] = rotated[i++];
      });
    }
    async function poll() {
      while (queue.length) {
        const s = queue.shift()!;
        const e = events.get(s.event_id);
        if (!e) continue;
        stats.events_checked++;
        try {
          if (await locate(db, n, e)) geo = true;
        } catch (err) {
          log(s.event_id + " " + err);
        }
        let ok = false,
          updated = false;
        const errors: string[] = [];
        for (const key of [
          s.primary_source_type,
          ...JSON.parse(s.secondary_source_types),
        ]) {
          try {
            const copy = { ...s };
            const result = await read(
              { env, n, e, s: copy, run: runId, ids },
              key,
            );
            if (!result) {
              ok = true;
              break;
            }
            const { values, fields } = changes(e, s, key, result.patch, now);
            if (fields.length) {
              const sql =
                "UPDATE events_2026 SET " +
                Object.keys(values)
                  .map((k) => k + "=?")
                  .join(",") +
                " WHERE event_id=? AND last_updated_at IS ? AND coverage_json IS ?";
              writes.push(
                db
                  .prepare(sql)
                  .bind(
                    ...Object.values(values),
                    s.event_id,
                    e.last_updated_at ?? null,
                    e.coverage_json ?? null,
                  ),
                db
                  .prepare(
                    "INSERT OR REPLACE INTO event_source_links(event_id,source_type,source_url,source_title,retrieved_at,used_for_fields) SELECT ?,?,?,?,?,? WHERE changes()=1",
                  )
                  .bind(
                    s.event_id,
                    key,
                    result.url,
                    e.event_name,
                    now,
                    JSON.stringify(fields),
                  ),
              );
              Object.assign(e, values);
              changed.push(e);
              s.data_verified_at = now;
              updated = true;
            }
            s.payload_hash = copy.payload_hash;
            s.last_revid = copy.last_revid;
            s.etag = copy.etag;
            s.last_modified = copy.last_modified;
            ok = true;
            break;
          } catch (err) {
            errors.push(key + " " + err);
            log(s.event_id + " " + errors.at(-1));
          }
        }
        if (updated) stats.events_updated++;
        else if (ok) stats.events_unchanged++;
        else stats.events_failed++;
        const limited = errors.some((x) => /429|503|circuit open/.test(x));
        const next = new Date(
          Math.max(
            Math.floor(Date.parse(now) / 21600000) * 21600000 +
              s.poll_interval_mins * 60000,
            ...(limited ? n.retry.values() : []),
          ),
        ).toISOString();
        writes.push(
          db
            .prepare(
              `UPDATE event_sources SET primary_source_type=?,secondary_source_types=?,wiki_title=?,external_id=?,discover_after=?,poll_interval_mins=?,last_checked_at=?,next_poll_at=?,last_status=?,last_error=?,consecutive_failures=CASE WHEN ? THEN consecutive_failures+1 ELSE 0 END,last_revid=?,etag=?,last_modified=?,payload_hash=?,data_verified_at=? WHERE event_id=?`,
            )
            .bind(
              s.primary_source_type,
              s.secondary_source_types,
              s.wiki_title,
              s.external_id,
              s.discover_after,
              s.poll_interval_mins,
              now,
              next,
              updated
                ? "updated"
                : ok
                  ? "unchanged"
                  : limited
                    ? "rate_limited"
                    : "failed",
              errors.join(" | ").slice(0, 600) || null,
              errors.length ? 1 : 0,
              s.last_revid,
              s.etag,
              s.last_modified,
              s.payload_hash,
              e.data_verified_at || s.data_verified_at,
              s.event_id,
            ),
        );
      }
    }
    await Promise.all([poll(), poll(), poll()]);
    const batch = db as typeof db & {
      batch(stmts: D1PreparedStatement[]): Promise<unknown>;
    };
    if (writes.length) await batch.batch(writes);
    if (changed.length || geo) {
      if (snapshot.revision !== undefined)
        await publish(
          db,
          "events",
          snapshot.revision + changed.length,
          JSON.stringify(snapshot.rows),
        );
      stats.cache_purged = Number(await invalidate(env));
    }
    return stats;
  } catch (err) {
    log(err);
    throw err;
  } finally {
    await db
      .prepare(
        "UPDATE poll_runs SET finished_at=?,wiki_batches=?,rss_requests=?,nominatim_requests=?,notes=?," +
          Object.keys(stats)
            .map((k) => k + "=?")
            .join(",") +
          " WHERE id=?",
      )
      .bind(
        new Date().toISOString(),
        n.wiki,
        n.rss,
        n.geo,
        notes.join("\n"),
        ...Object.values(stats),
        run.id,
      )
      .run();
  }
}
