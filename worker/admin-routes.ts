import {
  PENDING_DRAFT_STATUS_WHERE,
  decodeHtmlEntities,
  normDraftText,
  validatePublishBody,
} from "../shared/article-guards";
import { currentEventRows, currentRouteRows, purgeAfterMutation, type RawEventRecord } from "./cache";
import {health} from "./pollers/health";
import {Network} from "./pollers/http";
import { runAutomatedEventsSync, runEventSourceWatcher, runNewsFetch, runResultsFetch } from "./crons";
import { sendTestBriefingEmail } from "./email";
import { pingDiscoveryHubs } from "./notify";
import {
  inferCityTier,
  inferDistrict,
  normalizeCityTier,
  normalizeIndianState,
} from "../shared/india-cities";

const DATASET_MAX_V_NUMBER = 570;
import {
  buildCsv,
  cleanText,
  clearSessionCookie,
  EMAIL_RE,
  extractBearerOrHeaderToken,
  isRequestAdminAuthed,
  jsonError,
  jsonOk,
  makeSessionCookie,
  normalizeEmail,
  readJsonBody,
  recordAuditLog,
  signSessionValue,
  timingSafeEqualStr,
  type Env,
} from "./types";

const VERIFICATION_STATUSES = ["CROSS-VERIFIED", "CONFIRMED"] as const;
const DATE_STATUSES = ["CONFIRMED", "TENTATIVE", "TBA"] as const;
const DATE_PRECISIONS = ["EXACT", "APPROXIMATE", "MONTH", "TBA"] as const;
const EVENT_STATUSES = ["UPCOMING", "ONGOING", "COMPLETED", "POSTPONED", "CANCELLED"] as const;
const COMPETITION_LEVELS = ["International", "National", "Regional", "State", "District", "Zonal", "Mass-Participation"] as const;
const GENDER_CATEGORIES = ["Open", "Men", "Women", "Mixed"] as const;
const AGE_CATEGORIES = ["Senior", "Junior", "Youth", "Sub-Junior", "Masters", "Open"] as const;
const FOLLOW_OR_PARTICIPATE_VALUES = ["follow", "participate", "both"] as const;
const INTERNATIONAL_OR_DOMESTIC = ["International", "Domestic"] as const;

interface AdminTableConfig {
  key: string;
  label: string;
  table: string;
  statuses: string[];
  hasDeletedAt: boolean;
  hasStatus: boolean;
  allowedWriteCols: string[];
}

const ADMIN_TABLES: AdminTableConfig[] = [
  { key: "submissions", label: "Event Submissions", table: "event_submissions", statuses: ["all", "pending", "approved", "rejected"], hasDeletedAt: false, hasStatus: true, allowedWriteCols: ["event_name", "sport", "discipline", "sport_category", "competition_level", "start_date", "end_date", "state_or_union_territory", "city", "district", "city_tier", "venue", "venue_address", "organizer", "watch_url", "registration_url", "official_event_url", "prize_pool", "price_or_registration_fee", "registration_deadline", "eligibility", "event_description", "reviewer_notes", "status"] },
  { key: "nominations", label: "Rising Stars", table: "nation_nominations", statuses: ["all", "pending", "approved", "rejected"], hasDeletedAt: true, hasStatus: true, allowedWriteCols: ["athlete", "sport", "district", "state", "age_band", "achievement", "link", "status"] },
  { key: "requests", label: "Backing Requests", table: "nation_requests", statuses: ["all", "pending", "approved", "rejected"], hasDeletedAt: true, hasStatus: true, allowedWriteCols: ["sport", "state", "age_band", "level", "need", "amount", "story", "status"] },
  { key: "offers", label: "Support Offers", table: "nation_offers", statuses: ["all", "pending", "approved", "rejected"], hasDeletedAt: true, hasStatus: true, allowedWriteCols: ["org", "kind", "budget", "sports", "states", "status"] },
  { key: "competitions", label: "Local Competitions", table: "nation_competitions", statuses: ["all", "pending", "approved", "rejected"], hasDeletedAt: true, hasStatus: true, allowedWriteCols: ["name", "sport", "city", "state", "date", "ages", "level", "link", "status"] },
  { key: "claims", label: "Listing Claims", table: "listing_claims", statuses: ["all", "pending", "approved", "rejected"], hasDeletedAt: true, hasStatus: true, allowedWriteCols: ["listing", "kind", "name", "role", "fees", "coaches", "website", "notes", "status"] },
  { key: "corrections", label: "Corrections", table: "corrections", statuses: ["all", "open", "accepted", "wont_fix", "duplicate"], hasDeletedAt: true, hasStatus: true, allowedWriteCols: ["page", "detail", "source", "status", "resolution"] },
  { key: "grounds", label: "Community Grounds", table: "grounds", statuses: ["all", "pending", "approved", "rejected"], hasDeletedAt: true, hasStatus: true, allowedWriteCols: ["name", "place", "district", "state", "sport", "need", "budget", "story", "status"] },
  { key: "gear", label: "Gear Exchange", table: "gear", statuses: ["all", "pending", "approved", "rejected"], hasDeletedAt: true, hasStatus: true, allowedWriteCols: ["item", "sport", "size", "condition", "city", "state", "status"] },
  { key: "messages", label: "Messages", table: "contact_messages", statuses: ["all"], hasDeletedAt: true, hasStatus: false, allowedWriteCols: [] },
  { key: "pledges", label: "Pledges", table: "nation_pledges", statuses: ["all"], hasDeletedAt: true, hasStatus: false, allowedWriteCols: [] },
  { key: "subscribers", label: "Subscribers", table: "subscribers", statuses: ["all"], hasDeletedAt: true, hasStatus: false, allowedWriteCols: [] },
  { key: "follows", label: "Follows", table: "follows", statuses: ["all"], hasDeletedAt: true, hasStatus: false, allowedWriteCols: [] },
];

const TABLE_MAP = new Map(ADMIN_TABLES.map((t) => [t.key, t]));

function asText(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s ? s : null;
}

function enumMatch<T extends readonly string[]>(v: unknown, allowed: T): T[number] | null {
  const s = asText(v);
  if (!s) return null;
  return allowed.find((a) => a.toLowerCase() === s.toLowerCase()) ?? null;
}

function isRealDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function isHttpUrl(s: string): boolean {
  return /^https?:\/\/[^\s]+$/i.test(s);
}

function slugifyTitle(s: string): string {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || `desk-${Date.now()}`
  );
}

async function computeNextEventId(env: Env, events?: RawEventRecord[]): Promise<string> {
  const [rows, auditRows] = await Promise.all([
    events ?? currentRouteRows(env.DB).then(index => index.rows),
    env.DB.prepare("SELECT details FROM audit_log WHERE target_table = 'events_2026'").all<{ details: string | null }>(),
  ]);
  let maxN = DATASET_MAX_V_NUMBER;
  for (const r of rows) {
    const m = /^v-(\d+)$/.exec(r.event_id ?? "");
    if (m) maxN = Math.max(maxN, Number(m[1]));
  }
  for (const r of auditRows.results ?? []) {
    if (!r.details) continue;
    const m = /v-(\d+)/.exec(r.details);
    if (m) maxN = Math.max(maxN, Number(m[1]));
  }
  return `v-${maxN + 1}`;
}

export async function handleAdminRoutes(request: Request, env: Env, url: URL): Promise<Response | null> {
  const result = await routeAdminRequest(request, env, url);
  if (result?.ok && request.method === "POST" &&
      /^\/api\/(?:admin-ingest|admin\/(?:desk-.*|qa-submit))$/.test(url.pathname)) {
    await purgeAfterMutation();
  }
  return result;
}

async function routeAdminRequest(request: Request, env: Env, url: URL): Promise<Response | null> {
  const path = url.pathname;
  const method = request.method;
  const isHttps = url.protocol === "https:";

  // Public auth endpoints (session, login, logout)
  if (path === "/api/admin/session" && method === "GET") {
    const configured = Boolean((env.ADMIN_TOKEN ?? "").trim());
    const authed = configured ? await isRequestAdminAuthed(request, env) : false;
    return jsonOk({ authed, authenticated: authed, configured });
  }

  if (path === "/api/admin/login" && method === "POST") {
    const configuredToken = (env.ADMIN_TOKEN ?? "").trim();
    if (!configuredToken) {
      return jsonError("ADMIN_TOKEN is not configured on the Worker.", 503);
    }
    const body = await readJsonBody<{ token?: unknown; password?: unknown }>(request);
    const supplied = cleanText(body?.token ?? body?.password ?? extractBearerOrHeaderToken(request), 300);
    if (!supplied || !timingSafeEqualStr(supplied, configuredToken)) {
      return jsonError("Invalid admin token.", 401);
    }
    const expMs = Date.now() + 12 * 60 * 60 * 1000;
    const signed = await signSessionValue(configuredToken, expMs);
    return jsonOk(
      { ok: true, authed: true },
      200,
      { "Set-Cookie": makeSessionCookie(signed, 12 * 60 * 60, isHttps) },
    );
  }

  if (path === "/api/admin/logout" && method === "POST") {
    return jsonOk({ ok: true, authed: false }, 200, { "Set-Cookie": clearSessionCookie(isHttps) });
  }

  // Protected admin-only routes gate
  const isAdminPath =
    path.startsWith("/api/admin") ||
    path === "/api/agent/health" ||
    path === "/api/agent/news/fetch" ||
    path === "/api/agent/results/fetch";

  if (!isAdminPath) return null;

  const authed = await isRequestAdminAuthed(request, env);
  if (!authed) {
    return jsonError("Unauthorized — sign in with a valid admin token.", 401);
  }

  if(path==="/api/admin/source-health"&&method==="GET")return jsonOk(await health(env),200,{"X-Robots-Tag":"noindex, nofollow"});
  // 1. Agent admin controls
  if (path === "/api/agent/health" && method === "GET") {
    const [logsRes, newsCnt, resCnt] = await Promise.all([
      env.DB.prepare("SELECT * FROM agent_logs ORDER BY id DESC LIMIT 20").all(),
      env.DB.prepare("SELECT COUNT(*) AS n FROM agent_news").first<{ n: number }>(),
      env.DB.prepare("SELECT COUNT(*) AS n FROM results").first<{ n: number }>(),
    ]);
    return jsonOk({
      ok: true,
      newsCount: Number(newsCnt?.n ?? 0),
      resultsCount: Number(resCnt?.n ?? 0),
      logs: logsRes.results ?? [],
    });
  }

  if (path === "/api/agent/news/fetch" && method === "POST") {
    const b = await readJsonBody<{ sport?: unknown }>(request);
    const result = await runNewsFetch(env, cleanText(b?.sport, 60) || undefined);
    return jsonOk({ ok: true, ...result });
  }

  if (path === "/api/agent/results/fetch" && method === "POST") {
    const result = await runResultsFetch(env);
    return jsonOk({ ok: true, ...result });
  }

  if (path === "/api/admin/email/test" && method === "POST") {
    const b = await readJsonBody<{ email?: unknown }>(request);
    const email = normalizeEmail(b?.email);
    if (!EMAIL_RE.test(email)) {
      return jsonError("Please provide a valid recipient email.", 400);
    }
    const result = await sendTestBriefingEmail(env, email);
    const status = result.ok || result.skipped ? 200 : 502;
    return jsonOk({ to: email, ...result }, status);
  }

  if (path === "/api/admin-feed" && method === "GET") {
    const rows = await env.DB.prepare("SELECT * FROM feed_log ORDER BY id DESC LIMIT 30").all();
    return jsonOk({
      url: Boolean((env.RESULTS_FEED_URL ?? "").trim()),
      log: rows.results ?? [],
    });
  }

  if (path === "/api/admin-ingest" && method === "POST") {
    const b = await readJsonBody<{ medals?: unknown[]; fixtures?: unknown[]; source?: unknown }>(request);
    let medalsInserted = 0;
    let fixturesInserted = 0;
    const src = cleanText(b?.source, 120) || "admin-ingest";
    for (const m of Array.isArray(b?.medals) ? b!.medals! : []) {
      const row = m as Record<string, unknown>;
      const athlete = cleanText(row.athlete, 140);
      const sport = cleanText(row.sport, 80);
      const event = cleanText(row.event, 160);
      const medal = cleanText(row.medal, 2).toUpperCase();
      if (!athlete || !sport || !event || !["G", "S", "B"].includes(medal)) continue;
      await env.DB
        .prepare("INSERT OR IGNORE INTO live_medals (games, date, athlete, sport, event, medal, state, ext_id, source) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(
          cleanText(row.games, 30) || "apg2026",
          cleanText(row.date, 20) || new Date().toISOString().slice(0, 10),
          athlete,
          sport,
          event,
          medal,
          cleanText(row.state, 60) || null,
          cleanText(row.ext_id, 120) || null,
          src,
        )
        .run();
      medalsInserted += 1;
    }
    for (const f of Array.isArray(b?.fixtures) ? b!.fixtures! : []) {
      const row = f as Record<string, unknown>;
      const league = cleanText(row.league, 40) || "isl";
      const date = cleanText(row.date, 20);
      const home = cleanText(row.home, 120);
      const away = cleanText(row.away, 120);
      if (!date || !home || !away) continue;
      await env.DB
        .prepare("INSERT OR IGNORE INTO fixtures (league, date, time, home, away, venue, status, source) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(league, date, cleanText(row.time, 20) || null, home, away, cleanText(row.venue, 160) || null, cleanText(row.status, 30) || "scheduled", src)
        .run();
      fixturesInserted += 1;
    }
    await env.DB.prepare("INSERT INTO feed_log (source, medals, fixtures) VALUES (?, ?, ?)").bind(src, medalsInserted, fixturesInserted).run();
    return jsonOk({ ok: true, medalsInserted, fixturesInserted }, 201);
  }

  // 2. Overview & Backup
  if (path === "/api/admin/overview" && method === "GET") {
    const tablesOut = await Promise.all(
      ADMIN_TABLES.map(async (t) => {
        const delClause = t.hasDeletedAt ? "deleted_at IS NULL" : "1=1";
        const totalRow = await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${t.table} WHERE ${delClause}`).first<{ n: number }>();
        let pending = 0;
        if (t.hasStatus) {
          const pendStatus = t.key === "corrections" ? "open" : "pending";
          const pRow = await env.DB
            .prepare(`SELECT COUNT(*) AS n FROM ${t.table} WHERE ${delClause} AND status = ?`)
            .bind(pendStatus)
            .first<{ n: number }>();
          pending = Number(pRow?.n ?? 0);
        }
        return {
          key: t.key,
          label: t.label,
          statuses: t.statuses,
          total: Number(totalRow?.n ?? 0),
          pending,
        };
      }),
    );
    return jsonOk({ tables: tablesOut, db: "cloudflare-d1:momentum-db" });
  }

  if (path === "/api/admin-backup" && method === "GET") {
    const [eventsCnt, tablesSnap] = await Promise.all([
      env.DB.prepare("SELECT COUNT(*) AS n FROM events_2026").first<{ n: number }>(),
      Promise.all(
        ADMIN_TABLES.map(async (t) => {
          const rows = await env.DB.prepare(`SELECT * FROM ${t.table} ORDER BY id DESC LIMIT 200`).all();
          return [t.key, rows.results ?? []] as const;
        }),
      ),
    ]);
    const snapshot = {
      exported_at: new Date().toISOString(),
      database: "momentum-db",
      events_2026_count: Number(eventsCnt?.n ?? 0),
      tables: Object.fromEntries(tablesSnap),
    };
    return new Response(JSON.stringify(snapshot, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="momentum-india-${new Date().toISOString().slice(0, 10)}.json"`,
      },
    });
  }

  // 3. Events Admin endpoints (MUST come before /api/admin/:table!)
  if (path === "/api/admin/events/meta" && method === "GET") {
    const { rows } = await currentRouteRows(env.DB);
    const distinct = (key: "sport_category" | "state_or_union_territory") =>
      [...new Set(rows.map(row => row[key]).filter((value): value is string => value != null))].sort();
    return jsonOk({
      sportCategories: distinct("sport_category"),
      states: distinct("state_or_union_territory"),
      nextEventId: await computeNextEventId(env, rows),
    });
  }

  if (path === "/api/admin/events/audit" && method === "GET") {
    const limit = Math.max(1, Math.min(100, Number(url.searchParams.get("limit") ?? 20) || 20));
    const res = await env.DB
      .prepare("SELECT * FROM audit_log WHERE target_table = 'events_2026' ORDER BY id DESC LIMIT ?")
      .bind(limit)
      .all<any>();
    const rows = (res.results ?? []).map((r: any) => {
      let summary = r.action;
      let event_id: string | null = null;
      if (r.details) {
        try {
          const d = JSON.parse(r.details);
          event_id = d.event_id ?? null;
          summary = d.event_name ? `${d.event_id}: ${d.event_name}` : (d.event_id ?? r.action);
        } catch {
          summary = String(r.details);
        }
      }
      return {
        id: r.id,
        actor: r.actor,
        role: r.role,
        action: r.action,
        created_at: r.created_at,
        event_id,
        summary,
      };
    });
    return jsonOk({ rows, entries: rows });
  }

  if (path === "/api/admin/events" && method === "GET") {
    const search = cleanText(url.searchParams.get("search"), 120).toLowerCase();
    const limit = Math.max(1, Math.min(100, Number(url.searchParams.get("limit") ?? 30) || 30));
    if (!search) {
      const { rows } = await currentRouteRows(env.DB);
      const events = rows.sort((a, b) => Number(/^v-/i.test(b.event_id)) - Number(/^v-/i.test(a.event_id)) ||
        (a.event_id < b.event_id ? 1 : a.event_id > b.event_id ? -1 : 0))
        .slice(0, limit).map(({ event_id, event_name, sport, start_date, end_date, city,
          state_or_union_territory, verification_status, event_status, last_verified_at }) => ({
          event_id, event_name, sport, start_date, end_date, city, state_or_union_territory,
          verification_status, event_status, last_verified_at,
        }));
      return jsonOk({ events, total: rows.length });
    }
    // Retain SQLite LIKE wildcard and case semantics for explicit searches.
    const where = "WHERE LOWER(event_id) LIKE ? OR LOWER(event_name) LIKE ? OR LOWER(sport) LIKE ? OR LOWER(city) LIKE ? OR LOWER(state_or_union_territory) LIKE ?";
    const pat = `%${search}%`;
    const binds = [pat, pat, pat, pat, pat];
    const [listRes, totalRow] = await Promise.all([
      env.DB.prepare(
        `SELECT event_id, event_name, sport, start_date, end_date, city, state_or_union_territory,
                verification_status, event_status, last_verified_at
         FROM events_2026 ${where}
         ORDER BY CASE WHEN event_id LIKE 'v-%' THEN 0 ELSE 1 END, event_id DESC LIMIT ?`,
      ).bind(...binds, limit).all(),
      env.DB.prepare(`SELECT COUNT(*) AS n FROM events_2026 ${where}`).bind(...binds).first<{ n: number }>(),
    ]);
    return jsonOk({ events: listRes.results ?? [], total: Number(totalRow?.n ?? 0) });
  }

  if (path === "/api/admin/events" && method === "POST") {
    const input = await readJsonBody<Record<string, unknown>>(request);
    if (!input) return jsonError("Request body must be JSON.", 400);

    const errors: { field: string; message: string }[] = [];
    const err = (field: string, message: string) => errors.push({ field, message });

    if (input.event_id !== undefined && input.event_id !== null && String(input.event_id).trim() !== "") {
      err("event_id", "The event ID is assigned by the server — do not send one.");
    }
    const event_name = asText(input.event_name);
    if (!event_name) err("event_name", "Event name is required.");
    const sport = asText(input.sport);
    if (!sport) err("sport", "Sport is required.");
    const sport_category = asText(input.sport_category);
    if (!sport_category) err("sport_category", "Sport category is required.");

    const start_date = asText(input.start_date);
    if (!start_date) err("start_date", "Start date is required.");
    else if (!isRealDate(start_date)) err("start_date", "Start date must be a real date, YYYY-MM-DD.");
    const endRaw = asText(input.end_date);
    const end_date = endRaw ?? start_date ?? null;
    if (end_date && !isRealDate(end_date)) err("end_date", "End date must be a real date, YYYY-MM-DD.");
    if (start_date && end_date && isRealDate(start_date) && isRealDate(end_date) && end_date < start_date) {
      err("end_date", "End date must be on or after the start date.");
    }

    const date_precision = enumMatch(input.date_precision ?? "EXACT", DATE_PRECISIONS);
    if (!date_precision) err("date_precision", `Date precision must be one of: ${DATE_PRECISIONS.join(", ")}.`);
    const date_status = enumMatch(input.date_status ?? "CONFIRMED", DATE_STATUSES);
    if (!date_status) err("date_status", `Date status must be one of: ${DATE_STATUSES.join(", ")}.`);
    const event_status = enumMatch(input.event_status ?? "UPCOMING", EVENT_STATUSES);
    if (!event_status) err("event_status", `Event status must be one of: ${EVENT_STATUSES.join(", ")}.`);

    const verification_status = enumMatch(input.verification_status, VERIFICATION_STATUSES);
    if (!verification_status) {
      err("verification_status", "Verification status is required and must be CROSS-VERIFIED or CONFIRMED.");
    }

    const competition_level = enumMatch(input.competition_level ?? "National", COMPETITION_LEVELS);
    if (!competition_level) err("competition_level", `Competition level must be one of: ${COMPETITION_LEVELS.join(", ")}.`);

    const genderRaw = asText(input.gender_category);
    let gender_category: string | null = null;
    if (genderRaw) {
      if (genderRaw === "Girls") gender_category = "Women";
      else if (genderRaw === "Boys and Girls" || genderRaw === "Men and Women") gender_category = "Mixed";
      else {
        gender_category = enumMatch(genderRaw, GENDER_CATEGORIES);
        if (!gender_category) err("gender_category", `Gender category must be one of: ${GENDER_CATEGORIES.join(", ")}.`);
      }
    }

    const ageRaw = asText(input.age_category);
    let age_category: string | null = null;
    if (ageRaw) {
      age_category = enumMatch(ageRaw, AGE_CATEGORIES);
      if (!age_category) err("age_category", `Age category must be one of: ${AGE_CATEGORIES.join(", ")}.`);
    }

    const para_sport = input.para_sport === true || input.para_sport === 1 || String(input.para_sport ?? "").toLowerCase() === "true" ? 1 : 0;
    const international_or_domestic = enumMatch(input.international_or_domestic ?? "Domestic", INTERNATIONAL_OR_DOMESTIC);
    if (!international_or_domestic) err("international_or_domestic", "Must be International or Domestic.");

    const stateRaw = asText(input.state_or_union_territory);
    const cityRaw = asText(input.city);
    const state_or_union_territory = stateRaw ?? "Multiple";
    const city = cityRaw ?? (stateRaw ? "TBC" : "Multiple");

    let latitude = 0;
    let longitude = 0;
    const latRaw = asText(input.latitude);
    const lngRaw = asText(input.longitude);
    if (latRaw !== null) {
      const n = Number(latRaw);
      if (!Number.isFinite(n) || n < -90 || n > 90) err("latitude", "Latitude must be between -90 and 90.");
      else latitude = n;
    }
    if (lngRaw !== null) {
      const n = Number(lngRaw);
      if (!Number.isFinite(n) || n < -180 || n > 180) err("longitude", "Longitude must be between -180 and 180.");
      else longitude = n;
    }

    const source_url = asText(input.source_url);
    if (!source_url) err("source_url", "A source URL is required.");
    else if (!isHttpUrl(source_url)) err("source_url", "Source URL must start with http:// or https://.");

    const registration_url = asText(input.registration_url);
    if (registration_url && !isHttpUrl(registration_url)) err("registration_url", "Registration URL must start with http:// or https://.");
    const official_event_url = asText(input.official_event_url);
    if (official_event_url && !isHttpUrl(official_event_url)) err("official_event_url", "Official event URL must start with http:// or https://.");

    const registration_deadline = asText(input.registration_deadline);
    if (registration_deadline && !isRealDate(registration_deadline)) err("registration_deadline", "Registration deadline must be YYYY-MM-DD.");

    const follow_or_participate = enumMatch(asText(input.follow_or_participate ?? "follow"), FOLLOW_OR_PARTICIPATE_VALUES);
    if (!follow_or_participate) err("follow_or_participate", "Lane must be follow, participate, or both.");

    const watch_url = asText(input.watch_url);
    if (watch_url && !isHttpUrl(watch_url)) err("watch_url", "Watch URL must start with http:// or https://.");

    const district = asText(input.district) ?? inferDistrict(city, state_or_union_territory);
    const city_tier = normalizeCityTier(asText(input.city_tier)) ?? inferCityTier(city, state_or_union_territory, "India") ?? "tier_3";
    const prize_pool = asText(input.prize_pool);
    const eligibility = asText(input.eligibility);

    if (errors.length > 0) {
      return jsonError("The event could not be added — see errors.", 400, { errors });
    }

    const eventId = await computeNextEventId(env);
    const nowIso = new Date().toISOString();

    await env.DB
      .prepare(
        `INSERT INTO events_2026 (
           event_id, event_name, official_event_name, sport, discipline, sport_category, event_type,
           competition_level, gender_category, age_category, para_sport, international_or_domestic,
           start_date, end_date, date_precision, date_status, country, state_or_union_territory, city,
           district, city_tier, venue, venue_address, latitude, longitude, organizer, governing_federation,
           event_description, competition_format, registration_url, official_event_url, watch_url, source_urls,
           verification_status, last_verified_at, event_status, price_or_registration_fee, prize_pool,
           registration_deadline, eligibility, follow_or_participate, recurring_event, expected_participants,
           national_or_international_significance, data_completeness, last_updated_at
         ) VALUES (
           ?, ?, NULL, ?, NULL, ?, NULL,
           ?, ?, ?, ?, ?,
           ?, ?, ?, ?, 'India', ?, ?,
           ?, ?, ?, NULL, ?, ?, ?, ?,
           ?, NULL, ?, ?, ?, ?,
           ?, ?, ?, ?, ?,
           ?, ?, ?, 1, NULL,
           NULL, 1.0, ?
         )`,
      )
      .bind(
        eventId,
        event_name,
        sport,
        sport_category,
        competition_level,
        gender_category,
        age_category,
        para_sport,
        international_or_domestic,
        start_date,
        end_date,
        date_precision,
        date_status,
        normalizeIndianState(state_or_union_territory) ?? state_or_union_territory,
        city,
        district,
        city_tier,
        asText(input.venue),
        latitude,
        longitude,
        asText(input.organizer),
        asText(input.governing_federation),
        asText(input.event_description),
        registration_url,
        official_event_url,
        watch_url,
        JSON.stringify([source_url]),
        verification_status,
        nowIso,
        event_status,
        asText(input.price_or_registration_fee),
        prize_pool,
        registration_deadline,
        eligibility,
        follow_or_participate,
        nowIso,
      )
      .run();

    await purgeAfterMutation();
    await recordAuditLog(env.DB, {
      actor: "admin",
      action: "event_add",
      target_table: "events_2026",
      details: JSON.stringify({ event_id: eventId, event_name, sport, start_date }),
    });

    const created = await env.DB.prepare("SELECT * FROM events_2026 WHERE event_id = ? LIMIT 1").bind(eventId).first();
    return jsonOk({ ok: true, event: created, message: `Added ${eventId} — ${event_name}` }, 201);
  }

  if (path.startsWith("/api/admin/events/") && method === "DELETE") {
    const eventId = decodeURIComponent(path.slice("/api/admin/events/".length)).replace(/\/+$/, "").trim();
    const b = await readJsonBody<{ confirm?: unknown }>(request);
    if (!b?.confirm) {
      return jsonError("Delete confirmation required.", 400);
    }
    const existing = await env.DB.prepare("SELECT event_id, event_name, sport, start_date FROM events_2026 WHERE event_id = ? LIMIT 1").bind(eventId).first<any>();
    if (!existing) return jsonError("Event not found.", 404);

    await env.DB.prepare("DELETE FROM events_2026 WHERE event_id = ?").bind(eventId).run();
    await Promise.all([
      purgeAfterMutation(),
      env.DB.prepare("DELETE FROM event_follows WHERE event_id = ?").bind(eventId).run(),
      env.DB.prepare("DELETE FROM event_going WHERE event_id = ?").bind(eventId).run(),
      env.DB.prepare("DELETE FROM event_registration_overrides WHERE event_id = ?").bind(eventId).run(),
    ]);
    await recordAuditLog(env.DB, {
      actor: "admin",
      action: "event_delete",
      target_table: "events_2026",
      details: JSON.stringify(existing),
    });
    return jsonOk({ ok: true, deleted: existing });
  }

  // 4. Admin Data Quality
  if (path === "/api/admin/data-quality" && method === "GET") {
    const rows = (await currentEventRows(env.DB)).rows.filter(row => /^v-/i.test(row.event_id));
    const total = rows.length;
    let crossVerified = 0;
    let confirmed = 0;
    let other = 0;
    let oneSource = 0;
    let noOfficialUrl = 0;
    let enumViolations = 0;
    let withCoords = 0;
    let venueCoords = 0;
    let cityCoords = 0;
    let noneCoords = 0;
    let minVer = "";
    let maxVer = "";
    let outdated = 0;
    const cutoff = new Date(Date.now() - 30 * 86400000).toISOString();

    const fieldCols = [
      "event_name", "sport", "sport_category", "start_date", "end_date",
      "city", "state_or_union_territory", "venue", "organizer",
      "governing_federation", "official_event_url", "registration_url",
    ];
    const presentCounts: Record<string, number> = Object.fromEntries(fieldCols.map((f) => [f, 0]));

    for (const r of rows) {
      if (r.verification_status === "CROSS-VERIFIED") crossVerified += 1;
      else if (r.verification_status === "CONFIRMED") confirmed += 1;
      else other += 1;

      let srcCount = 0;
      try {
        const parsed = typeof r.source_urls === "string" ? JSON.parse(r.source_urls) : r.source_urls;
        if (Array.isArray(parsed)) srcCount = parsed.length;
      } catch {}
      if (srcCount < 2) oneSource += 1;
      if (!r.official_event_url) noOfficialUrl += 1;

      if (!VERIFICATION_STATUSES.includes(String(r.verification_status) as any) || !EVENT_STATUSES.includes(String(r.event_status) as any)) {
        enumViolations += 1;
      }
      const hasCoords = Number(r.latitude ?? 0) !== 0 && Number(r.longitude ?? 0) !== 0;
      if (hasCoords) {
        withCoords += 1;
        if (String(r.coordinate_source ?? "").toLowerCase().includes("venue") || r.venue) venueCoords += 1;
        else cityCoords += 1;
      } else {
        noneCoords += 1;
      }

      const lv = String(r.last_verified_at ?? "");
      if (lv) {
        if (!minVer || lv < minVer) minVer = lv;
        if (!maxVer || lv > maxVer) maxVer = lv;
        if (lv < cutoff) outdated += 1;
      }

      for (const col of fieldCols) {
        const val = r[col];
        if (val !== null && val !== undefined && String(val).trim() !== "" && String(val) !== "Multiple" && String(val) !== "TBC") {
          presentCounts[col] += 1;
        }
      }
    }

    const fieldCoverage = fieldCols.map((col) => ({
      field: col,
      published: presentCounts[col],
      total,
      pct: total ? Math.round((presentCounts[col] / total) * 100) : 0,
    }));

    return jsonOk({
      total,
      verification: { crossVerified, confirmed, other },
      sources: { oneSource, noOfficialUrl },
      enumViolations,
      enumViolationDetails: [],
      coordinates: { withCoords, venue: venueCoords, city: cityCoords, none: noneCoords },
      lastVerified: { min: minVer || "—", max: maxVer || "—", outdated },
      fieldCoverage,
    });
  }

async function loadRecentFeedTexts(db: Env["DB"]): Promise<Set<string>> {
  const texts = new Set<string>();
  try {
    const res = await db
      .prepare("SELECT title, summary FROM agent_news ORDER BY id DESC LIMIT 400")
      .all<{ title?: string | null; summary?: string | null }>();
    for (const row of res.results ?? []) {
      if (row.title) texts.add(normDraftText(String(row.title)));
      if (row.summary) texts.add(normDraftText(String(row.summary)));
    }
  } catch {}
  return texts;
}

  // 5. Desk CMS Drafts & Publishing
  if (path === "/api/admin/desk-pending" && method === "GET") {
    const res = await env.DB
      .prepare(`SELECT * FROM articles WHERE deleted_at IS NULL AND ${PENDING_DRAFT_STATUS_WHERE} ORDER BY id DESC`)
      .all<Record<string, unknown>>();
    const drafts = (res.results ?? []).map((d) => {
      const standfirst = typeof d.standfirst === "string" ? d.standfirst : "";
      const tagList = standfirst
        ? standfirst.split(/\s*·\s*/).map((s) => s.trim()).filter(Boolean)
        : [String(d.sport ?? "").trim()].filter(Boolean);
      return {
        ...d,
        title: decodeHtmlEntities(String(d.title ?? "")),
        dek: decodeHtmlEntities(String(d.dek ?? "")),
        body: typeof d.body === "string" ? decodeHtmlEntities(d.body) : "",
        matchedTags: [...new Set(tagList)].slice(0, 4),
      };
    });
    return jsonOk({ drafts });
  }

  if (path === "/api/admin/desk-drafts" && method === "GET") {
    const res = await env.DB.prepare("SELECT * FROM articles WHERE deleted_at IS NULL ORDER BY id DESC LIMIT 60").all();
    return jsonOk({ drafts: res.results ?? [] });
  }

  if (path === "/api/admin/desk-submit" && method === "POST") {
    const b = await readJsonBody<Record<string, unknown>>(request);
    const title = cleanText(b?.title, 200);
    if (!title) return jsonError("Article title is required.", 400);
    const slug = cleanText(b?.slug, 120) || slugifyTitle(title);
    const dek = cleanText(b?.dek, 500);
    const paras = Array.isArray(b?.paras) ? b!.paras : cleanText(b?.body, 8000).split(/\n{2,}/).filter(Boolean);
    await env.DB
      .prepare(
        `INSERT INTO articles (slug, g, title, dek, body, paras, author, status, sport, reporting_mode, standfirst)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)
         ON CONFLICT(slug) DO UPDATE SET title = excluded.title, dek = excluded.dek, body = excluded.body, paras = excluded.paras, updated_at = datetime('now')`,
      )
      .bind(
        slug,
        cleanText(b?.g, 30) || "asian",
        title,
        dek,
        cleanText(b?.body, 10000),
        JSON.stringify(paras),
        cleanText(b?.author, 100) || "Momentum India Desk",
        cleanText(b?.sport, 60) || null,
        cleanText(b?.reporting_mode, 60) || null,
        cleanText(b?.standfirst, 400) || null,
      )
      .run();
    return jsonOk({ ok: true, slug, status: "pending" }, 201);
  }

  if (path === "/api/admin/desk-published" && method === "GET") {
    const res = await env.DB
      .prepare(
        `SELECT id, slug, g, title, dek, body, paras, author, status, image, image_type, image_credit, sport, standfirst, reporting_mode, published_at, updated_at
         FROM articles
         WHERE deleted_at IS NULL AND status = 'published'
         ORDER BY COALESCE(published_at, updated_at) DESC, id DESC
         LIMIT 100`,
      )
      .all<Record<string, unknown>>();
    const articles = (res.results ?? []).map((a) => ({
      ...a,
      title: decodeHtmlEntities(String(a.title ?? "")),
      dek: decodeHtmlEntities(String(a.dek ?? "")),
      bodyLength: String(a.body ?? "").trim().length,
    }));
    return jsonOk({ articles });
  }

  if (path === "/api/admin/desk-article-action" && method === "POST") {
    const b = await readJsonBody<{
      id?: unknown;
      slug?: unknown;
      action?: unknown;
      image?: unknown;
      image_type?: unknown;
    }>(request);
    const id = Number(b?.id ?? 0) || 0;
    const rawSlug = cleanText(b?.slug, 140);
    const action = cleanText(b?.action, 30);
    if (!id && !rawSlug) return jsonError("Provide article id or slug.", 400);

    if (action === "unpublish") {
      await env.DB
        .prepare(
          id
            ? "UPDATE articles SET status = 'pending', updated_at = datetime('now') WHERE id = ?"
            : "UPDATE articles SET status = 'pending', updated_at = datetime('now') WHERE slug = ?",
        )
        .bind(id || rawSlug)
        .run();
      return jsonOk({ ok: true, id, slug: rawSlug, status: "pending" });
    }

    if (action === "delete") {
      await env.DB
        .prepare(id ? "DELETE FROM articles WHERE id = ?" : "DELETE FROM articles WHERE slug = ?")
        .bind(id || rawSlug)
        .run();
      return jsonOk({ ok: true, id, slug: rawSlug, deleted: true });
    }

    if (action === "set-image") {
      const nextImg = b?.image === null || b?.image === "" ? null : cleanText(b?.image, 400);
      const nextType = cleanText(b?.image_type, 40) || (nextImg ? "photo" : "editorial");
      if (nextImg && !/^(\/img\/[a-z0-9._-]+\.(?:webp|png|jpg|jpeg|avif)|https:\/\/\S+)$/i.test(nextImg)) {
        return jsonError("Image must be a verified /img/ path or https:// URL.", 400);
      }
      await env.DB
        .prepare(
          id
            ? "UPDATE articles SET image = ?, image_type = ?, updated_at = datetime('now') WHERE id = ?"
            : "UPDATE articles SET image = ?, image_type = ?, updated_at = datetime('now') WHERE slug = ?",
        )
        .bind(nextImg, nextType, id || rawSlug)
        .run();
      return jsonOk({ ok: true, id, slug: rawSlug, image: nextImg, image_type: nextType });
    }

    return jsonError("Unknown action.", 400);
  }

  if (path === "/api/admin/desk-refresh" && method === "POST") {
    const result = await runNewsFetch(env);
    return jsonOk({ ok: true, ...result });
  }

  if (path === "/api/admin/events/auto-sync" && method === "POST") {
    const [evRes, newsRes] = await Promise.allSettled([
      runAutomatedEventsSync(env,new Network()),
      runNewsFetch(env),
    ]);
    return jsonOk({
      ok: true,
      eventsSync: evRes.status === "fulfilled" ? evRes.value : { error: String(evRes.reason) },
      newsFetch: newsRes.status === "fulfilled" ? newsRes.value : { error: String(newsRes.reason) },
    });
  }

  if (path === "/api/admin/desk-publish" && method === "POST") {
    const b = await readJsonBody<{
      slug?: unknown;
      id?: unknown;
      draftId?: unknown;
      title?: unknown;
      dek?: unknown;
      body?: unknown;
      paras?: unknown;
      image?: unknown;
      image_type?: unknown;
      source_name?: unknown;
      sources?: unknown;
      sport?: unknown;
      action?: unknown;
    }>(request);
    const id = Number(b?.id ?? b?.draftId ?? 0) || 0;
    const rawSlug = cleanText(b?.slug, 140) || (b?.title ? slugifyTitle(String(b.title)) : "");
    const action = cleanText(b?.action, 30);
    const status = action === "reject" ? "rejected" : action === "unpublish" ? "pending" : action === "delete" ? "deleted" : "published";

    const rawImage = cleanText(b?.image, 400);
    if (rawImage && !/^(\/img\/[a-z0-9._-]+\.(?:webp|png|jpg|jpeg|avif)|https:\/\/\S+)$/i.test(rawImage)) {
      return jsonError("Image must come from the site library (/img/...) or an https:// URL.", 400);
    }

    const titleVal = cleanText(b?.title, 200);
    const dekVal = b?.dek !== undefined ? cleanText(b.dek, 500) : null;
    const bodyVal = b?.body !== undefined ? cleanText(b.body, 10000) : null;
    const parasVal = Array.isArray(b?.paras)
      ? JSON.stringify(b.paras)
      : bodyVal !== null
        ? JSON.stringify(bodyVal.split(/\n{2,}/).filter(Boolean))
        : null;
    const sourcesVal = b?.sources !== undefined || b?.source_name !== undefined
      ? (cleanText(b?.sources ?? b?.source_name, 400) || null)
      : undefined;
    const sportVal = b?.sport !== undefined ? (cleanText(b.sport, 60) || null) : undefined;
    const imgVal = b?.image !== undefined ? (rawImage || null) : undefined;
    const imgTypeVal = b?.image_type !== undefined ? (cleanText(b.image_type, 40) || null) : (imgVal === null ? "editorial" : undefined);

    if (status === "deleted") {
      if (!id && !rawSlug) return jsonError("Provide an article id or slug.", 400);
      await env.DB
        .prepare(id ? "DELETE FROM articles WHERE id = ?" : "DELETE FROM articles WHERE slug = ?")
        .bind(id || rawSlug)
        .run();
      return jsonOk({ ok: true, id, slug: rawSlug, deleted: true });
    }

    if (status === "rejected" || status === "pending") {
      if (id) {
        await env.DB
          .prepare("UPDATE articles SET status = ?, updated_at = datetime('now') WHERE id = ?")
          .bind(status, id)
          .run();
        return jsonOk({ ok: true, id, slug: rawSlug, status });
      }
      if (rawSlug) {
        await env.DB
          .prepare("UPDATE articles SET status = ?, updated_at = datetime('now') WHERE slug = ?")
          .bind(status, rawSlug)
          .run();
        return jsonOk({ ok: true, slug: rawSlug, status });
      }
      return jsonError("Provide an article id or slug.", 400);
    }

    const existing = id
      ? await env.DB.prepare("SELECT id, slug, title, dek, body, reporting_mode FROM articles WHERE id = ? LIMIT 1").bind(id).first<{ id: number; slug: string; title?: string | null; dek?: string | null; body?: string | null; reporting_mode?: string | null }>()
      : rawSlug
        ? await env.DB.prepare("SELECT id, slug, title, dek, body, reporting_mode FROM articles WHERE slug = ? LIMIT 1").bind(rawSlug).first<{ id: number; slug: string; title?: string | null; dek?: string | null; body?: string | null; reporting_mode?: string | null }>()
        : null;

    const effectiveBody = bodyVal !== null ? bodyVal : String(existing?.body ?? "");
    const effectiveTitle = titleVal || String(existing?.title ?? "");
    const effectiveDek = dekVal !== null ? dekVal : String(existing?.dek ?? "");
    const feedTexts = await loadRecentFeedTexts(env.DB);
    const bodyError = validatePublishBody({
      body: effectiveBody,
      title: effectiveTitle,
      dek: effectiveDek,
      reportingMode: existing?.reporting_mode ?? null,
      feedTexts,
    });
    if (bodyError) return jsonError(bodyError, 400);
    if (
      existing &&
      String(existing.reporting_mode ?? "") === "rss-draft" &&
      (bodyVal === null || normDraftText(effectiveBody) === normDraftText(String(existing.body ?? "")))
    ) {
      return jsonError("Replace the RSS draft summary with original Desk reporting before publishing.", 400);
    }

    if (existing) {
      const nextSlug = rawSlug && rawSlug !== existing.slug
        ? (await env.DB.prepare("SELECT 1 FROM articles WHERE slug = ? AND id != ? LIMIT 1").bind(rawSlug, existing.id).first()
            ? existing.slug
            : rawSlug)
        : existing.slug;
      await env.DB
        .prepare(
          `UPDATE articles SET
             slug = ?,
             title = COALESCE(NULLIF(?, ''), title),
             dek = COALESCE(?, dek),
             body = COALESCE(NULLIF(?, ''), body),
             paras = COALESCE(?, paras),
             image = CASE WHEN ? THEN ? ELSE image END,
             image_type = CASE WHEN ? THEN ? ELSE image_type END,
             sources = CASE WHEN ? THEN ? ELSE sources END,
             sport = CASE WHEN ? THEN ? ELSE sport END,
             reporting_mode = CASE WHEN reporting_mode = 'rss-draft' THEN 'desk-reported' ELSE reporting_mode END,
             status = 'published',
             published_at = datetime('now'),
             updated_at = datetime('now')
           WHERE id = ?`,
        )
        .bind(
          nextSlug,
          titleVal,
          dekVal,
          bodyVal,
          parasVal,
          imgVal !== undefined ? 1 : 0,
          imgVal ?? null,
          imgTypeVal !== undefined ? 1 : 0,
          imgTypeVal ?? null,
          sourcesVal !== undefined ? 1 : 0,
          sourcesVal ?? null,
          sportVal !== undefined ? 1 : 0,
          sportVal ?? null,
          existing.id,
        )
        .run();
      await pingDiscoveryHubs(env, [`/news/${nextSlug}`, "/news", "/rss.xml"], { pingWebSub: true });
      return jsonOk({ ok: true, id: existing.id, slug: nextSlug, status: "published" });
    }

    if (rawSlug && titleVal) {
      const bodyStr = bodyVal ?? "";
      const parasStr = parasVal ?? JSON.stringify(bodyStr.split(/\n{2,}/).filter(Boolean));
      const res = await env.DB
        .prepare(
          `INSERT INTO articles (slug, g, title, dek, body, paras, author, status, reporting_mode, image, image_type, sport, sources, published_at, updated_at)
           VALUES (?, 'asian', ?, ?, ?, ?, 'Momentum India Desk', 'published', 'desk-reported', ?, ?, ?, ?, datetime('now'), datetime('now'))`,
        )
        .bind(rawSlug, titleVal, dekVal ?? "", bodyStr, parasStr, imgVal ?? null, imgTypeVal ?? (imgVal ? "photo" : "editorial"), sportVal ?? null, sourcesVal ?? null)
        .run();
      await pingDiscoveryHubs(env, [`/news/${rawSlug}`, "/news", "/rss.xml"], { pingWebSub: true });
      return jsonOk({ ok: true, id: Number(res.meta?.last_row_id ?? 0), slug: rawSlug, status: "published" }, 201);
    }

    return jsonError("Provide an article id or slug with title.", 400);
  }

  if (path === "/api/admin/desk-publish-bulk" && method === "POST") {
    const b = await readJsonBody<{ slugs?: unknown[]; ids?: unknown[]; action?: unknown; approved?: unknown }>(request);
    const status = b?.action === "reject" ? "rejected" : "published";
    if (status === "published" && b?.approved !== true) {
      return jsonError("Bulk publishing requires explicit approval.", 400);
    }
    const feedTexts = status === "published" ? await loadRecentFeedTexts(env.DB) : new Set<string>();
    const published: string[] = [];
    const rejected: { slug: string; reason: string }[] = [];
    const seen = new Set<number>();
    let updated = 0;

    const processRow = async (
      row: { id: number; slug: string; title?: string | null; dek?: string | null; body?: string | null; status?: string | null; reporting_mode?: string | null } | null,
      fallbackLabel: string,
    ) => {
      if (!row) {
        rejected.push({ slug: fallbackLabel, reason: "Not found." });
        return;
      }
      if (seen.has(row.id)) return;
      seen.add(row.id);

      if (status === "rejected") {
        await env.DB
          .prepare("UPDATE articles SET status = 'rejected', updated_at = datetime('now') WHERE id = ?")
          .bind(row.id)
          .run();
        updated += 1;
        published.push(row.slug);
        return;
      }

      if (!["pending", "draft"].includes(String(row.status ?? ""))) {
        rejected.push({ slug: row.slug, reason: `Not pending (status: ${String(row.status ?? "unknown")}).` });
        return;
      }
      if (String(row.reporting_mode ?? "") === "rss-draft") {
        rejected.push({ slug: row.slug, reason: "RSS wire drafts must be edited with original Desk reporting before publishing." });
        return;
      }
      const err = validatePublishBody({
        body: String(row.body ?? ""),
        title: String(row.title ?? ""),
        dek: String(row.dek ?? ""),
        reportingMode: row.reporting_mode ?? null,
        feedTexts,
      });
      if (err) {
        rejected.push({ slug: row.slug, reason: err });
        return;
      }

      await env.DB
        .prepare("UPDATE articles SET status = 'published', published_at = datetime('now'), updated_at = datetime('now') WHERE id = ?")
        .bind(row.id)
        .run();
      updated += 1;
      published.push(row.slug);
    };

    for (const id of Array.isArray(b?.ids) ? b!.ids! : []) {
      const numId = Number(id);
      if (!numId) continue;
      const row = await env.DB
        .prepare("SELECT id, slug, title, dek, body, status, reporting_mode FROM articles WHERE id = ? LIMIT 1")
        .bind(numId)
        .first<{ id: number; slug: string; title?: string | null; dek?: string | null; body?: string | null; status?: string | null; reporting_mode?: string | null }>();
      await processRow(row, String(numId));
    }
    for (const rawSlug of Array.isArray(b?.slugs) ? b!.slugs! : []) {
      const s = String(rawSlug ?? "").trim();
      if (!s) continue;
      const row = await env.DB
        .prepare("SELECT id, slug, title, dek, body, status, reporting_mode FROM articles WHERE slug = ? LIMIT 1")
        .bind(s)
        .first<{ id: number; slug: string; title?: string | null; dek?: string | null; body?: string | null; status?: string | null; reporting_mode?: string | null }>();
      await processRow(row, s);
    }
    if (status === "published" && published.length > 0) {
      await pingDiscoveryHubs(
        env,
        [...published.map((s) => `/news/${s}`), "/news", "/rss.xml"],
        { pingWebSub: true },
      );
    }
    return jsonOk({ ok: true, updated, status, published, rejected });
  }

  if (path === "/api/admin/qa-submit" && method === "POST") {
    const b = await readJsonBody<Record<string, unknown>>(request);
    if (!b?.week_of || !b?.questions) return jsonError("week_of and questions are required.", 400);
    await env.DB
      .prepare("INSERT INTO qa_sets (week_of, week_label, next_refresh, per_page, questions) VALUES (?, ?, ?, ?, ?)")
      .bind(
        cleanText(b.week_of, 40),
        cleanText(b.week_label, 80) || String(b.week_of),
        cleanText(b.next_refresh, 40) || "Next Sunday",
        Number(b.per_page ?? 10) || 10,
        typeof b.questions === "string" ? b.questions : JSON.stringify(b.questions),
      )
      .run();
    return jsonOk({ ok: true }, 201);
  }

  // 6. Event Watcher, Alerts, Signals, Source Health & Audit Logs
  if (path === "/api/admin/event-alerts/count" && method === "GET") {
    const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM event_change_alerts WHERE status = 'pending'").first<{ n: number }>();
    const pending = Number(row?.n ?? 0);
    return jsonOk({ pending, count: pending });
  }

  if (path === "/api/admin/event-alerts" && method === "GET") {
    const status = cleanText(url.searchParams.get("status"), 30) || "pending";
    const res = await env.DB
      .prepare(
        status === "all"
          ? "SELECT * FROM event_change_alerts ORDER BY id DESC LIMIT 100"
          : "SELECT * FROM event_change_alerts WHERE status = ? ORDER BY id DESC LIMIT 100",
      )
      .bind(...(status === "all" ? [] : [status]))
      .all();
    return jsonOk({ alerts: res.results ?? [] });
  }

  const alertActionMatch = path.match(/^\/api\/admin\/event-alerts\/(\d+)\/(approve|dismiss)$/);
  if (alertActionMatch && method === "POST") {
    const id = Number(alertActionMatch[1]);
    const action = alertActionMatch[2];
    const b = await readJsonBody<{ note?: unknown }>(request);
    const alert = await env.DB.prepare("SELECT * FROM event_change_alerts WHERE id = ? LIMIT 1").bind(id).first<any>();
    if (!alert) return jsonError("Alert not found.", 404);
    const newStatus = action === "approve" ? "approved" : "dismissed";
    if (action === "approve" && alert.event_id && alert.field_name && alert.new_value !== null) {
      const allowedPatchCols = new Set(["start_date", "end_date", "event_status", "date_status", "venue", "city", "registration_url", "registration_deadline"]);
      if (allowedPatchCols.has(alert.field_name)) {
        await env.DB
          .prepare(`UPDATE events_2026 SET ${alert.field_name} = ?, last_verified_at = datetime('now'), last_updated_at = datetime('now') WHERE event_id = ?`)
          .bind(alert.new_value, alert.event_id)
          .run();
        await purgeAfterMutation();
      }
    }
    const auditId = await recordAuditLog(env.DB, {
      actor: "admin",
      action: `event_alert_${newStatus}`,
      target_table: "event_change_alerts",
      target_id: id,
      details: JSON.stringify({ event_id: alert.event_id, field_name: alert.field_name, note: b?.note ?? null }),
    });
    await env.DB
      .prepare("UPDATE event_change_alerts SET status = ?, reviewed_by = 'admin', reviewed_at = datetime('now'), review_note = ?, audit_log_id = ? WHERE id = ?")
      .bind(newStatus, cleanText(b?.note, 400) || null, auditId, id)
      .run();
    return jsonOk({ ok: true, id, status: newStatus });
  }

  if (path === "/api/admin/event-signals" && method === "GET") {
    const status = cleanText(url.searchParams.get("status"), 30) || "open";
    const res = await env.DB.prepare("SELECT * FROM event_unconfirmed_signals WHERE status = ? ORDER BY id DESC LIMIT 100").bind(status).all();
    return jsonOk({ signals: res.results ?? [] });
  }

  if (path === "/api/admin/event-source-health" && method === "GET") {
    const state = cleanText(url.searchParams.get("state"), 30);
    const res = await env.DB
      .prepare(
        state
          ? "SELECT * FROM event_source_health WHERE state = ? ORDER BY consecutive_failures DESC, last_checked_at DESC LIMIT 100"
          : "SELECT * FROM event_source_health ORDER BY consecutive_failures DESC, last_checked_at DESC LIMIT 100",
      )
      .bind(...(state ? [state] : []))
      .all();
    return jsonOk({ sources: res.results ?? [] });
  }

  const clearSourceMatch = path.match(/^\/api\/admin\/event-source-health\/(.+)\/clear$/);
  if (clearSourceMatch && method === "POST") {
    const srcUrl = decodeURIComponent(clearSourceMatch[1]);
    await env.DB
      .prepare("UPDATE event_source_health SET state = 'ok', consecutive_failures = 0, last_error = NULL WHERE source_url = ?")
      .bind(srcUrl)
      .run();
    return jsonOk({ ok: true, source_url: srcUrl });
  }

  if (path === "/api/admin/event-watcher/run" && method === "POST") {
    const result = await runEventSourceWatcher(env);
    return jsonOk({ ok: true, ...result });
  }

  if (path === "/api/admin/audit-logs" && method === "GET") {
    const limit = Math.max(1, Math.min(200, Number(url.searchParams.get("limit") ?? 100) || 100));
    const res = await env.DB.prepare("SELECT * FROM audit_log ORDER BY id DESC LIMIT ?").bind(limit).all();
    const logs = res.results ?? [];
    return jsonOk({ logs, rows: logs });
  }

  // 7. CSV Export
  if (path.startsWith("/api/admin/export/") && method === "GET") {
    const key = decodeURIComponent(path.slice("/api/admin/export/".length)).replace(/\/+$/, "").trim();
    const cfg = TABLE_MAP.get(key);
    if (!cfg) return jsonError("Unknown export table.", 404);
    const delClause = cfg.hasDeletedAt ? "WHERE deleted_at IS NULL" : "";
    const res = await env.DB.prepare(`SELECT * FROM ${cfg.table} ${delClause} ORDER BY id DESC LIMIT 5000`).all<Record<string, unknown>>();
    const rows = res.results ?? [];
    const headers = rows.length ? Object.keys(rows[0]) : ["id"];
    const csv = buildCsv(headers, rows);
    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${cfg.key}.csv"`,
      },
    });
  }

  // 7b. Event Submissions Moderation Queue (/api/admin/submissions*)
  if (path === "/api/admin/submissions" && method === "GET") {
    const status = cleanText(url.searchParams.get("status"), 30);
    const clauses: string[] = [];
    const binds: unknown[] = [];
    if (status && status !== "all") {
      clauses.push("status = ?");
      binds.push(status);
    }
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    const res = await env.DB
      .prepare(`SELECT * FROM event_submissions ${where} ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END, id DESC LIMIT 200`)
      .bind(...binds)
      .all();
    return jsonOk({ rows: res.results ?? [], table: "submissions" });
  }

  const subApprove = path.match(/^\/api\/admin\/submissions\/(\d+)\/approve$/);
  if (subApprove && method === "POST") {
    const id = Number(subApprove[1]);
    const sub = await env.DB.prepare("SELECT * FROM event_submissions WHERE id = ? LIMIT 1").bind(id).first<any>();
    if (!sub) return jsonError("Submission not found.", 404);
    const edits = (await readJsonBody<Record<string, unknown>>(request)) ?? {};

    const event_name = asText(edits.event_name) ?? sub.event_name;
    const sport = asText(edits.sport) ?? sub.sport;
    const state_or_union_territory = normalizeIndianState(asText(edits.state_or_union_territory) ?? sub.state_or_union_territory) ?? sub.state_or_union_territory;
    const city = asText(edits.city) ?? sub.city;
    const district = asText(edits.district) ?? sub.district ?? inferDistrict(city, state_or_union_territory);
    const city_tier = normalizeCityTier(asText(edits.city_tier) ?? sub.city_tier) ?? inferCityTier(city, state_or_union_territory, "India") ?? "tier_3";
    const start_date = asText(edits.start_date) ?? sub.start_date ?? null;
    const end_date = asText(edits.end_date) ?? sub.end_date ?? start_date;
    const registration_deadline = asText(edits.registration_deadline) ?? sub.registration_deadline ?? null;
    const watch_url = asText(edits.watch_url) ?? sub.watch_url ?? null;
    const registration_url = asText(edits.registration_url) ?? sub.registration_url ?? null;
    const official_event_url = asText(edits.official_event_url) ?? sub.official_event_url ?? null;
    const venue = asText(edits.venue) ?? sub.venue ?? null;
    const venue_address = asText(edits.venue_address) ?? sub.venue_address ?? null;
    const organizer = asText(edits.organizer) ?? sub.organizer;
    const prize_pool = asText(edits.prize_pool) ?? sub.prize_pool ?? null;
    const price_or_registration_fee = asText(edits.price_or_registration_fee) ?? sub.price_or_registration_fee ?? null;
    const eligibility = asText(edits.eligibility) ?? sub.eligibility ?? null;
    const event_description = asText(edits.event_description) ?? sub.event_description ?? null;
    const sport_category = asText(edits.sport_category) ?? sub.sport_category ?? "Regional & Local Sports";
    const competition_level = asText(edits.competition_level) ?? sub.competition_level ?? "District";
    const reviewer_notes = asText(edits.reviewer_notes) ?? sub.reviewer_notes ?? null;

    if (start_date && !isRealDate(start_date)) return jsonError("Start date must be YYYY-MM-DD.", 400);
    if (end_date && !isRealDate(end_date)) return jsonError("End date must be YYYY-MM-DD.", 400);
    if (watch_url && !isHttpUrl(watch_url)) return jsonError("Watch URL must be http(s)://.", 400);
    if (registration_url && !isHttpUrl(registration_url)) return jsonError("Registration URL must be http(s)://.", 400);
    if (official_event_url && !isHttpUrl(official_event_url)) return jsonError("Official URL must be http(s)://.", 400);

    const eventId = sub.approved_event_id || (await computeNextEventId(env));
    const nowIso = new Date().toISOString();
    const today = nowIso.slice(0, 10);
    const event_status = start_date && end_date && end_date < today
      ? "COMPLETED"
      : start_date && start_date <= today && (!end_date || end_date >= today)
        ? "ONGOING"
        : "UPCOMING";
    const date_precision = start_date ? "EXACT" : "TBA";
    const date_status = start_date ? "CONFIRMED" : "TENTATIVE";
    const sources = [official_event_url, registration_url, watch_url].filter(Boolean);

    await env.DB
      .prepare(
        `INSERT INTO events_2026 (
           event_id, event_name, official_event_name, sport, discipline, sport_category,
           event_type, competition_level, gender_category, age_category, para_sport,
           international_or_domestic, start_date, end_date, date_precision, date_status,
           country, state_or_union_territory, city, district, city_tier, venue, venue_address,
           organizer, governing_federation, event_description, competition_format,
           registration_url, official_event_url, watch_url, source_urls, verification_status,
           last_verified_at, event_status, price_or_registration_fee, prize_pool,
           registration_deadline, eligibility, follow_or_participate, recurring_event,
           data_completeness, last_updated_at
         ) VALUES (
           ?, ?, ?, ?, ?, ?,
           'Community & District Event', ?, ?, ?, 0,
           'Domestic', ?, ?, ?, ?,
           'India', ?, ?, ?, ?, ?, ?,
           ?, NULL, ?, NULL,
           ?, ?, ?, ?, 'CONFIRMED',
           ?, ?, ?, ?,
           ?, ?, 'both', 0,
           0.8, ?
         ) ON CONFLICT(event_id) DO UPDATE SET
           event_name = excluded.event_name,
           sport = excluded.sport,
           state_or_union_territory = excluded.state_or_union_territory,
           city = excluded.city,
           district = excluded.district,
           city_tier = excluded.city_tier,
           start_date = excluded.start_date,
           end_date = excluded.end_date,
           venue = excluded.venue,
           organizer = excluded.organizer,
           watch_url = excluded.watch_url,
           registration_url = excluded.registration_url,
           official_event_url = excluded.official_event_url,
           prize_pool = excluded.prize_pool,
           price_or_registration_fee = excluded.price_or_registration_fee,
           registration_deadline = excluded.registration_deadline,
           eligibility = excluded.eligibility,
           event_description = excluded.event_description,
           last_updated_at = excluded.last_updated_at`,
      )
      .bind(
        eventId,
        event_name,
        event_name,
        sport,
        asText(edits.discipline) ?? sub.discipline ?? null,
        sport_category,
        competition_level,
        sub.gender_category ?? null,
        sub.age_category ?? null,
        start_date,
        end_date,
        date_precision,
        date_status,
        state_or_union_territory,
        city,
        district,
        city_tier,
        venue,
        venue_address,
        organizer,
        event_description,
        registration_url,
        official_event_url,
        watch_url,
        JSON.stringify(sources),
        nowIso,
        event_status,
        price_or_registration_fee,
        prize_pool,
        registration_deadline,
        eligibility,
        nowIso,
      )
      .run();

    await purgeAfterMutation();
    await env.DB
      .prepare(
        `UPDATE event_submissions
         SET status = 'approved',
             approved_event_id = ?,
             reviewer_notes = ?,
             reviewed_at = ?,
             event_name = ?,
             sport = ?,
             state_or_union_territory = ?,
             city = ?,
             district = ?,
             city_tier = ?,
             start_date = ?,
             end_date = ?,
             venue = ?,
             organizer = ?,
             watch_url = ?,
             registration_url = ?,
             official_event_url = ?,
             prize_pool = ?,
             price_or_registration_fee = ?,
             registration_deadline = ?,
             eligibility = ?,
             event_description = ?
         WHERE id = ?`,
      )
      .bind(
        eventId,
        reviewer_notes,
        nowIso,
        event_name,
        sport,
        state_or_union_territory,
        city,
        district,
        city_tier,
        start_date,
        end_date,
        venue,
        organizer,
        watch_url,
        registration_url,
        official_event_url,
        prize_pool,
        price_or_registration_fee,
        registration_deadline,
        eligibility,
        event_description,
        id,
      )
      .run();

    await recordAuditLog(env.DB, {
      actor: "admin",
      action: "event_submission_approve",
      target_table: "events_2026",
      target_id: id,
      details: JSON.stringify({ event_id: eventId, event_name, submission_id: id }),
    });

    const created = await env.DB.prepare("SELECT * FROM events_2026 WHERE event_id = ? LIMIT 1").bind(eventId).first();
    return jsonOk({ ok: true, id, event_id: eventId, event: created });
  }

  const subReject = path.match(/^\/api\/admin\/submissions\/(\d+)\/reject$/);
  if (subReject && method === "POST") {
    const id = Number(subReject[1]);
    const b = (await readJsonBody<{ reviewer_notes?: unknown }>(request)) ?? {};
    const nowIso = new Date().toISOString();
    await env.DB
      .prepare("UPDATE event_submissions SET status = 'rejected', reviewer_notes = ?, reviewed_at = ? WHERE id = ?")
      .bind(asText(b.reviewer_notes) ?? null, nowIso, id)
      .run();
    await recordAuditLog(env.DB, {
      actor: "admin",
      action: "event_submission_reject",
      target_table: "event_submissions",
      target_id: id,
      details: asText(b.reviewer_notes),
    });
    return jsonOk({ ok: true, id, status: "rejected" });
  }

  // 8. Generic Admin Table CRUD (/api/admin/:table*)
  const parts = path.slice("/api/admin/".length).split("/").filter(Boolean);
  if (parts.length >= 1) {
    const cfg = TABLE_MAP.get(parts[0]);
    if (!cfg) return null;

    if (parts.length === 1 && method === "GET") {
      const status = cleanText(url.searchParams.get("status"), 30);
      const clauses: string[] = [];
      const binds: unknown[] = [];
      if (cfg.hasDeletedAt) clauses.push("deleted_at IS NULL");
      if (cfg.hasStatus && status && status !== "all") {
        clauses.push("status = ?");
        binds.push(status);
      }
      const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
      const res = await env.DB.prepare(`SELECT * FROM ${cfg.table} ${where} ORDER BY id DESC LIMIT 200`).bind(...binds).all();
      return jsonOk({ rows: res.results ?? [], table: cfg.key });
    }

    if (parts.length === 1 && method === "POST") {
      const b = await readJsonBody<Record<string, unknown>>(request);
      if (!b) return jsonError("JSON body required.", 400);
      const cols = cfg.allowedWriteCols.filter((c) => b[c] !== undefined);
      if (cols.length === 0) return jsonError("No writable fields supplied.", 400);
      const placeholders = cols.map(() => "?").join(", ");
      const vals = cols.map((c) => b[c] ?? null);
      const res = await env.DB.prepare(`INSERT INTO ${cfg.table} (${cols.join(", ")}) VALUES (${placeholders})`).bind(...vals).run();
      await purgeAfterMutation();
      const id = Number(res.meta?.last_row_id ?? 0);
      await recordAuditLog(env.DB, { actor: "admin", action: "admin_create", target_table: cfg.table, target_id: id });
      return jsonOk({ ok: true, id }, 201);
    }

    if (parts.length === 2 && /^\d+$/.test(parts[1]) && method === "PATCH") {
      const id = Number(parts[1]);
      const b = await readJsonBody<Record<string, unknown>>(request);
      if (!b) return jsonError("JSON body required.", 400);
      const cols = cfg.allowedWriteCols.filter((c) => b[c] !== undefined);
      if (cols.length === 0) return jsonError("No editable fields supplied.", 400);
      const sets = cols.map((c) => `${c} = ?`).join(", ");
      const vals = [...cols.map((c) => b[c] ?? null), id];
      await env.DB.prepare(`UPDATE ${cfg.table} SET ${sets} WHERE id = ?`).bind(...vals).run();
      await purgeAfterMutation();
      await recordAuditLog(env.DB, { actor: "admin", action: "admin_patch", target_table: cfg.table, target_id: id });
      return jsonOk({ ok: true, id });
    }

    if (parts.length === 3 && /^\d+$/.test(parts[1]) && parts[2] === "status" && method === "POST") {
      if (!cfg.hasStatus) return jsonError("This table does not have a status column.", 400);
      const id = Number(parts[1]);
      const b = await readJsonBody<{ status?: unknown }>(request);
      const status = cleanText(b?.status, 40);
      if (!cfg.statuses.includes(status) || status === "all") {
        return jsonError(`Status must be one of: ${cfg.statuses.filter((s) => s !== "all").join(", ")}`, 400);
      }
      await env.DB.prepare(`UPDATE ${cfg.table} SET status = ? WHERE id = ?`).bind(status, id).run();
      await purgeAfterMutation();
      await recordAuditLog(env.DB, { actor: "admin", action: `status_${status}`, target_table: cfg.table, target_id: id });
      return jsonOk({ ok: true, id, status });
    }

    if (parts.length === 2 && /^\d+$/.test(parts[1]) && method === "DELETE") {
      const id = Number(parts[1]);
      if (cfg.hasDeletedAt) {
        await env.DB.prepare(`UPDATE ${cfg.table} SET deleted_at = datetime('now') WHERE id = ?`).bind(id).run();
      } else {
        await env.DB.prepare(`DELETE FROM ${cfg.table} WHERE id = ?`).bind(id).run();
      }
      await purgeAfterMutation();
      await recordAuditLog(env.DB, { actor: "admin", action: "admin_delete", target_table: cfg.table, target_id: id });
      return jsonOk({ ok: true, id });
    }
  }

  return null;
}
