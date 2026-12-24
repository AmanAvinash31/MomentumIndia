import {
  coverageOf,
  medalTallyFor,
  type Coverage,
  type DailyScoreSummary,
  type Fixture,
  type MedalTally,
} from "../shared/coverage";
import { eventCanonicalPath, eventCanonicalSlug } from "../shared/events-directory";
import { dispatchMatchCentre } from "./crons";
import { purgeAfterMutation } from "./cache";
import { getEventSlugIndex, normSeasonSlug, slugifyEvent } from "./events";
import { pingDiscoveryHubs } from "./notify";
import { cleanText, isSnapshotAuthed, jsonError, jsonOk, readJsonBody, type Env } from "./types";

function sanitizeDailyScoreSummary(raw: unknown): DailyScoreSummary | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const src = raw as Record<string, unknown>;
  const seriesStatus = cleanText(src.seriesStatus, 180);
  const latestScoreline = cleanText(src.latestScoreline, 260);
  const asOfLabel = cleanText(src.asOfLabel, 100);
  if (!seriesStatus && !latestScoreline && !asOfLabel) return undefined;
  return {
    ...(seriesStatus ? { seriesStatus } : {}),
    ...(latestScoreline ? { latestScoreline } : {}),
    ...(asOfLabel ? { asOfLabel } : {}),
  };
}

function sanitizeMedalEntries(rows: unknown[]): { rank: number; team: string; gold: number; silver: number; bronze: number; total: number }[] {
  const out: { rank: number; team: string; gold: number; silver: number; bronze: number; total: number }[] = [];
  for (const r of rows) {
    if (!r || typeof r !== "object") continue;
    const item = r as Record<string, unknown>;
    const team = cleanText(item.team ?? item.state ?? item.name, 100);
    if (!team) continue;
    const gold = Math.max(0, Math.trunc(Number(item.gold ?? item.g) || 0));
    const silver = Math.max(0, Math.trunc(Number(item.silver ?? item.s) || 0));
    const bronze = Math.max(0, Math.trunc(Number(item.bronze ?? item.b) || 0));
    const totalRaw = Number(item.total ?? item.t);
    const total = Number.isFinite(totalRaw) && totalRaw >= 0 ? Math.trunc(totalRaw) : gold + silver + bronze;
    const rankRaw = Number(item.rank ?? item.pos);
    const rank = Number.isFinite(rankRaw) && rankRaw > 0 ? Math.trunc(rankRaw) : 0;
    out.push({ rank, team, gold, silver, bronze, total });
  }
  out.sort((a, b) => {
    if (a.rank && b.rank && a.rank !== b.rank) return a.rank - b.rank;
    return b.gold - a.gold || b.silver - a.silver || b.bronze - a.bronze || b.total - a.total;
  });
  return out.map((entry, idx) => ({ ...entry, rank: entry.rank || idx + 1 }));
}

function sanitizeMedalTally(raw: unknown, fallbackAsOf?: string): MedalTally | undefined {
  if (!raw) return undefined;
  if (Array.isArray(raw)) {
    const entries = sanitizeMedalEntries(raw);
    if (!entries.length) return undefined;
    return fallbackAsOf ? { asOfLabel: fallbackAsOf, entries } : entries;
  }
  if (typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    const rawList = Array.isArray(obj.entries) ? obj.entries : Array.isArray(obj.rows) ? obj.rows : [];
    const entries = sanitizeMedalEntries(rawList);
    if (!entries.length) return undefined;
    const asOfLabel = cleanText(obj.asOfLabel, 100) || fallbackAsOf;
    return {
      ...(asOfLabel ? { asOfLabel } : {}),
      entries,
    };
  }
  return undefined;
}

function sanitizeSchedule(raw: unknown): Fixture[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: Fixture[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const f = item as Record<string, unknown>;
    const date = cleanText(f.date, 20);
    const label = cleanText(f.label, 180);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !label) continue;
    const end = cleanText(f.end, 20);
    const time = cleanText(f.time, 20);
    const venue = cleanText(f.venue, 180);
    const result = cleanText(f.result, 220);
    out.push({
      date,
      label,
      ...(end && /^\d{4}-\d{2}-\d{2}$/.test(end) ? { end } : {}),
      ...(time ? { time } : {}),
      ...(venue ? { venue } : {}),
      ...(result ? { result } : {}),
    });
  }
  return out.length ? out : undefined;
}

export async function handleInternalRoutes(request: Request, env: Env, url: URL): Promise<Response | null> {
  const path = url.pathname;
  if (!path.startsWith("/api/internal/")) return null;

  const authed = await isSnapshotAuthed(request, env);
  if (!authed) {
    return jsonError("Unauthorized — provide a valid Bearer SNAPSHOT_API_KEY token.", 401);
  }

  if (path === "/api/internal/daily-snapshot" && request.method === "POST") {
    const body = await readJsonBody<{
      slug?: unknown;
      event_id?: unknown;
      dailyScoreSummary?: unknown;
      medalTally?: unknown;
      medalTallyAsOf?: unknown;
      schedule?: unknown;
      result?: unknown;
    }>(request);

    if (!body) return jsonError("Invalid JSON payload.", 400);

    const rawEventId = cleanText(body.event_id, 140);
    const rawSlugInput = cleanText(body.slug, 180).replace(/^\/+events\//i, "").replace(/\/+$/, "");
    if (!rawEventId && !rawSlugInput) {
      return jsonError("Provide either event_id or slug.", 400);
    }

    let resolvedId = rawEventId;
    if (!resolvedId && rawSlugInput) {
      const idx = await getEventSlugIndex(env.DB);
      const cleanSlug = decodeURIComponent(rawSlugInput).toLowerCase();
      resolvedId =
        idx.byKey.get(cleanSlug) ??
        idx.byKey.get(normSeasonSlug(cleanSlug)) ??
        idx.byKey.get(slugifyEvent(cleanSlug)) ??
        "";
    }

    const row = resolvedId
      ? await env.DB
          .prepare("SELECT event_id, event_name, coverage_json, last_updated_at FROM events_2026 WHERE event_id = ? LIMIT 1")
          .bind(resolvedId)
          .first<{ event_id: string; event_name: string; coverage_json: string | null; last_updated_at: string | null }>()
      : await env.DB
          .prepare("SELECT event_id, event_name, coverage_json, last_updated_at FROM events_2026 WHERE LOWER(event_id) = LOWER(?) LIMIT 1")
          .bind(rawSlugInput)
          .first<{ event_id: string; event_name: string; coverage_json: string | null; last_updated_at: string | null }>();

    if (!row) {
      return jsonError(`Event not found for "${rawEventId || rawSlugInput}".`, 404);
    }

    const dailyScoreSummary = sanitizeDailyScoreSummary(body.dailyScoreSummary);
    const medalTallyAsOf = cleanText(body.medalTallyAsOf, 100) || undefined;
    const medalTally = sanitizeMedalTally(body.medalTally, medalTallyAsOf);
    const schedule = sanitizeSchedule(body.schedule);
    const resultText = body.result !== undefined ? cleanText(body.result, 240) : undefined;

    if (!dailyScoreSummary && !medalTally && !schedule && resultText === undefined) {
      return jsonError("Provide at least one valid dailyScoreSummary, medalTally, schedule, or result field.", 400);
    }

    const prevCoverage = coverageOf({ coverage_json: row.coverage_json });
    const nextCoverage: Coverage = { ...prevCoverage };
    if (dailyScoreSummary) nextCoverage.dailyScoreSummary = dailyScoreSummary;
    if (medalTally) {
      nextCoverage.medalTally = medalTally;
      if (medalTallyAsOf) nextCoverage.medalTallyAsOf = medalTallyAsOf;
    }
    if (schedule) nextCoverage.schedule = schedule;
    if (resultText !== undefined) {
      if (resultText) nextCoverage.result = resultText;
      else delete nextCoverage.result;
    }

    if(JSON.stringify(nextCoverage)===JSON.stringify(prevCoverage))return jsonOk({ok:true,unchanged:true});
    const nowIso = new Date().toISOString();
    await env.DB
      .prepare("UPDATE events_2026 SET coverage_json = ?, last_updated_at = ?, data_verified_at=?, match_changed_at=? WHERE event_id = ?")
      .bind(JSON.stringify(nextCoverage), nowIso,nowIso,nowIso,row.event_id)
      .run();

    await purgeAfterMutation();

    const canonicalPath = eventCanonicalPath({ event_id: row.event_id, event_name: row.event_name });
    const canonicalSlug = eventCanonicalSlug(row.event_name) || row.event_id;

    await env.DB
      .prepare("INSERT INTO agent_logs (event, details, ingested_at) VALUES (?, ?, ?)")
      .bind(
        "daily_snapshot_upsert",
        JSON.stringify({
          event_id: row.event_id,
          slug: canonicalSlug,
          hasDailyScoreSummary: Boolean(dailyScoreSummary),
          medalTallyRows: medalTallyFor(nextCoverage)?.entries.length ?? 0,
        }),
        nowIso,
      )
      .run()
      .catch(() => {});

    await pingDiscoveryHubs(env, [canonicalPath, "/live", "/feed.xml", "/sitemap-events.xml"], { pingWebSub: false }).catch(() => {});

    return jsonOk({
      ok: true,
      event_id: row.event_id,
      event_name: row.event_name,
      slug: canonicalSlug,
      canonicalPath,
      last_updated_at: nowIso,
      updated_at: nowIso,
      coverage: nextCoverage,
    });
  }

  if (path === "/api/internal/dispatch-match-centre" && request.method === "POST") {
    const body = await readJsonBody<{ sport?: unknown }>(request);
    const sport = cleanText(body?.sport, 60) || undefined;
    const out = await dispatchMatchCentre(env, { force: true, sport });
    await purgeAfterMutation();
    return jsonOk({ ok: true, ...out });
  }

  return jsonError(`Internal route not found: ${request.method} ${path}`, 404);
}
