import { summariseQuality } from "../server/data-quality";
import {
  buildCountdownsResponse,
  buildLeagueDetail,
  leagueMetaFor,
  buildLeaguesResponse,
  buildScheduleResponse,
  parseScheduleWindow,
  type FixtureRow,
} from "../server/schedule-data";
import qaSeedData from "../server/data/qa-weekly-seed.json";
import { PUBLIC_ARTICLE_WHERE, decodeHtmlEntities } from "../shared/article-guards";
import { tier, phase, type CoveredEvent } from "../shared/coverage";
import { addDaysIso, dedupePlaceParts, eventCanonicalPath, liveStatus } from "../shared/events-directory";
import { hubSportOf, slugify } from "../shared/events-hubs";
import { INDIA_STATES_AND_UTS } from "../shared/india-cities";
import { feedRowProvenance } from "../shared/provenance";
import { isMixedSportResultHeadline, isOffTopicSportsGossip } from "../shared/results-parser";
import { todayIst, toIso8601Utc } from "../shared/time-ist";
import { sharedRows } from "./snapshots";
import { getEventsSnapshot, getResultsSnapshot } from "./cache";
import { handleUnsubscribeRequest, sendSubscribeWelcomeEmail } from "./email";
import {
  cleanText,
  EMAIL_RE,
  jsonError,
  jsonOk,
  publicJson,
  makeRef,
  normalizeEmail,
  readJsonBody,
  sha256Hex,
  type Env,
  type WorkerExecutionContext,
} from "./types";

const OLYMPICS_EDITIONS_FALLBACK = [
  { id: "oly-2024", games_type: "olympics", year: 2024, host: "Paris", gold: 0, silver: 1, bronze: 5, total: 6 },
  { id: "oly-2020", games_type: "olympics", year: 2020, host: "Tokyo", gold: 1, silver: 2, bronze: 4, total: 7 },
  { id: "oly-2016", games_type: "olympics", year: 2016, host: "Rio de Janeiro", gold: 0, silver: 1, bronze: 1, total: 2 },
  { id: "oly-2012", games_type: "olympics", year: 2012, host: "London", gold: 0, silver: 2, bronze: 4, total: 6 },
  { id: "oly-2008", games_type: "olympics", year: 2008, host: "Beijing", gold: 1, silver: 0, bronze: 2, total: 3 },
];

const FALLBACK_PARALYMPIC_EDITIONS = [
  { id: "para-2024", games_name: "Paris 2024 Paralympic Games", year: 2024, host: "Paris", dates: "28 Aug – 8 Sep 2024", india_rank: 18, gold: 7, silver: 9, bronze: 13, total: 29, source: "IPC & Wikipedia CC BY-SA" },
  { id: "para-2020", games_name: "Tokyo 2020 Paralympic Games", year: 2020, host: "Tokyo", dates: "24 Aug – 5 Sep 2021", india_rank: 24, gold: 5, silver: 8, bronze: 6, total: 19, source: "IPC & Wikipedia CC BY-SA" },
  { id: "para-2016", games_name: "Rio 2016 Paralympic Games", year: 2016, host: "Rio de Janeiro", dates: "7–18 Sep 2016", india_rank: 43, gold: 2, silver: 1, bronze: 1, total: 4, source: "IPC & Wikipedia CC BY-SA" },
];

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== "string" || !raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function formatArticleRow(r: Record<string, unknown>) {
  const pubRaw = typeof r.published_at === "string" ? r.published_at : null;
  const updRaw = typeof r.updated_at === "string" ? r.updated_at : null;
  const pubIso = toIso8601Utc(pubRaw) ?? pubRaw;
  const updIso = toIso8601Utc(updRaw) ?? updRaw;
  return {
    id: r.id,
    slug: r.slug,
    g: r.g ?? "asian",
    title: r.title,
    dek: r.dek ?? "",
    excerpt: r.dek ?? "",
    body: r.body ?? "",
    paras: safeJsonParse<string[]>(r.paras, []),
    author: r.author ?? "Momentum India Desk",
    byline: "Momentum India Desk",
    lead: Boolean(r.lead),
    status: r.status ?? "published",
    published_at: pubIso,
    updated_at: updIso,
    image: r.image ?? null,
    standfirst: r.standfirst ?? null,
    sport: r.sport ?? null,
    reporting_mode: r.reporting_mode ?? null,
    sources: safeJsonParse<unknown[]>(r.sources, []),
    image_type: r.image_type ?? null,
    image_credit: r.image_credit ?? null,
    correction_state: r.correction_state ?? null,
    provenance: {
      source: "Momentum India Desk",
      confidence: "verified" as const,
      ...(pubRaw ? { verifiedAt: pubRaw.slice(0, 10) } : {}),
    },
  };
}

async function nationSummary(env: Env) {
  const [pledgeRes, nomRes, compRes, reqRes, offerCountRes, nomCountRes] = await Promise.all([
    env.DB.prepare("SELECT role, COUNT(*) AS n FROM nation_pledges WHERE deleted_at IS NULL GROUP BY role").all<{ role: string; n: number }>(),
    env.DB
      .prepare("SELECT id, athlete, sport, district, state, age_band, achievement, created FROM nation_nominations WHERE deleted_at IS NULL AND status = 'approved' ORDER BY id DESC LIMIT 40")
      .all<any>(),
    env.DB
      .prepare("SELECT id, name, sport, city, state, date, ages, level, link FROM nation_competitions WHERE deleted_at IS NULL AND status = 'approved' ORDER BY id DESC LIMIT 40")
      .all<any>(),
    env.DB
      .prepare(
        `SELECT r.id, r.sport, r.state, r.age_band, r.level, r.need, r.amount, r.story, r.created,
                (SELECT COUNT(*) FROM nation_offers o WHERE o.request_id = r.id AND o.deleted_at IS NULL AND o.status = 'approved') AS backers
         FROM nation_requests r
         WHERE r.deleted_at IS NULL AND r.status = 'approved'
         ORDER BY r.id DESC LIMIT 40`,
      )
      .all<any>(),
    env.DB.prepare("SELECT COUNT(*) AS n FROM nation_offers WHERE deleted_at IS NULL AND status = 'approved'").first<{ n: number }>(),
    env.DB.prepare("SELECT COUNT(*) AS n FROM nation_nominations WHERE deleted_at IS NULL AND status = 'approved'").first<{ n: number }>(),
  ]);

  const stars = (nomRes.results ?? []).map((n: any) => ({
    id: Number(n.id),
    first: String(n.athlete ?? "").trim().split(/\s+/)[0] || "Athlete",
    sport: String(n.sport ?? ""),
    district: String(n.district ?? ""),
    state: String(n.state ?? ""),
    age_band: String(n.age_band ?? ""),
    achievement: String(n.achievement ?? ""),
    created: String(n.created ?? ""),
  }));

  return {
    pledges: (pledgeRes.results ?? []).map((r) => ({ role: r.role, n: Number(r.n ?? 0) })),
    stars,
    competitions: compRes.results ?? [],
    requests: (reqRes.results ?? []).map((r: any) => ({ ...r, amount: Number(r.amount ?? 0), backers: Number(r.backers ?? 0) })),
    offers: Number(offerCountRes?.n ?? 0),
    nominations: Number(nomCountRes?.n ?? 0),
  };
}

export async function handlePublicRoutes(
  request: Request,
  env: Env,
  url: URL,
  ctx?: WorkerExecutionContext,
): Promise<Response | null> {
  const path = url.pathname;
  const method = request.method;

  if (path === "/api/translate" && method === "POST") {
    const body = await readJsonBody<{ texts?: unknown; source?: unknown; target?: unknown }>(request);
    const texts = Array.isArray(body?.texts)
      ? body.texts.map((text) => cleanText(typeof text === "string" ? text : "", 4000)).filter(Boolean).slice(0, 80)
      : [];
    const target = body?.target === "hi" ? "hi" : body?.target === "en" ? "en" : "";
    const source = body?.source === "en" ? "en" : "";
    if (!texts.length || !target || (target === "hi" && source !== "en")) {
      return jsonError("Provide English text and a valid target language.", 400);
    }
    if (!env.AI) {
      return jsonError("Translation service is not configured.", 503);
    }
    try {
      const result = await env.AI.run("@cf/meta/m2m100-1.2b", {
        text: texts,
        source_lang: source,
        target_lang: target,
      }) as unknown;
      let translations: string[] = [];
      if (Array.isArray(result)) {
        translations = result.map((item: any) => String(item?.translated_text ?? item?.translation_text ?? item?.text ?? ""));
      } else if (result && typeof result === "object") {
        const payload = result as any;
        if (Array.isArray(payload.translated_text)) translations = payload.translated_text.map(String);
        else if (typeof payload.translated_text === "string") translations = [payload.translated_text];
        else if (Array.isArray(payload.result)) translations = payload.result.map((item: any) => String(item?.translated_text ?? item?.text ?? ""));
        else if (typeof payload.result === "string") translations = [payload.result];
        else if (typeof payload.response === "string") translations = [payload.response];
      }
      if (translations.length !== texts.length) translations = texts;
      return jsonOk({ translations }, 200, { "Cache-Control": "public, max-age=86400" });
    } catch (error) {
      return jsonError("Translation is temporarily unavailable.", 503, { detail: String(error) });
    }
  }

  // 1. SSE Event Stream for Live / Match Centre
  if (path === "/api/v1/stream" && method === "GET") {
    const payload = JSON.stringify({
      type: "connected",
      timestamp: new Date().toISOString(),
      source: "cloudflare-worker",
    });
    return new Response(`retry: 30000\nevent: connected\ndata: ${payload}\n\n: keepalive\n\n`, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  }

  // 2. Sporting Nation endpoints
  if (path === "/api/nation/summary" && method === "GET") {
    try {
      return jsonOk(await nationSummary(env));
    } catch {
      return jsonOk({ pledges: [], stars: [], competitions: [], requests: [], offers: 0, nominations: 0 });
    }
  }

  if (path === "/api/nation/pledge" && method === "POST") {
    const body = await readJsonBody<{ role?: unknown; actions?: unknown; state?: unknown; website?: unknown }>(request);
    if (body?.website) return jsonOk({ ok: true });
    const role = cleanText(body?.role, 40);
    if (!["parent", "school", "community", "company", "fan"].includes(role)) {
      return jsonError("Please select a valid role.", 400);
    }
    const acts = Array.isArray(body?.actions) ? body.actions.map((a) => cleanText(a, 180)).filter(Boolean) : [];
    const state = cleanText(body?.state, 80) || null;
    await env.DB
      .prepare("INSERT INTO nation_pledges (role, actions, state) VALUES (?, ?, ?)")
      .bind(role, JSON.stringify(acts), state)
      .run();
    return jsonOk({ ok: true, ...(await nationSummary(env)) }, 201);
  }

  if (path === "/api/nation/nominate" && method === "POST") {
    const b = await readJsonBody<Record<string, unknown>>(request);
    if (b?.website) return jsonOk({ ok: true, id: 0, ref: "MN-00000" });
    const athlete = cleanText(b?.athlete, 120);
    const sport = cleanText(b?.sport, 80);
    const district = cleanText(b?.district, 80);
    const state = cleanText(b?.state, 80);
    const age_band = cleanText(b?.age_band, 40);
    const achievement = cleanText(b?.achievement, 500);
    const link = cleanText(b?.link, 500) || null;
    const nominator = cleanText(b?.nominator, 120);
    const email = normalizeEmail(b?.email);
    if (!athlete || !sport || !district || !state || !age_band || !achievement || !nominator || !EMAIL_RE.test(email)) {
      return jsonError("Please fill in all the required fields and enter a valid email address.", 400);
    }
    const res = await env.DB
      .prepare(
        `INSERT INTO nation_nominations (athlete, sport, district, state, age_band, achievement, link, nominator, email, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      )
      .bind(athlete, sport, district, state, age_band, achievement, link, nominator, email)
      .run();
    const id = Number(res.meta?.last_row_id ?? 0);
    return jsonOk({ ok: true, id, ref: makeRef("MN", id) }, 201);
  }

  if (path === "/api/nation/competitions" && method === "POST") {
    const b = await readJsonBody<Record<string, unknown>>(request);
    if (b?.website) return jsonOk({ ok: true, id: 0, ref: "MK-00000" });
    const name = cleanText(b?.name, 160);
    const sport = cleanText(b?.sport, 80);
    const city = cleanText(b?.city, 80);
    const state = cleanText(b?.state, 80);
    const date = cleanText(b?.date, 60);
    const ages = cleanText(b?.ages, 80);
    const level = cleanText(b?.level, 60);
    const link = cleanText(b?.link, 500) || null;
    const email = normalizeEmail(b?.email);
    if (!name || !sport || !city || !state || !date || !ages || !level || !EMAIL_RE.test(email)) {
      return jsonError("Please complete every required competition field.", 400);
    }
    const res = await env.DB
      .prepare(
        `INSERT INTO nation_competitions (name, sport, city, state, date, ages, level, link, email, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      )
      .bind(name, sport, city, state, date, ages, level, link, email)
      .run();
    const id = Number(res.meta?.last_row_id ?? 0);
    return jsonOk({ ok: true, id, ref: makeRef("MK", id) }, 201);
  }

  if (path === "/api/nation/offers" && method === "POST") {
    const b = await readJsonBody<Record<string, unknown>>(request);
    if (b?.website) return jsonOk({ ok: true, id: 0, ref: "MO-00000" });
    const org = cleanText(b?.org, 160);
    const kind = cleanText(b?.kind, 80);
    const budget = cleanText(b?.budget, 80);
    const sports = cleanText(b?.sports, 200);
    const states = cleanText(b?.states, 200);
    const request_id = b?.request_id ? Number(b.request_id) || null : null;
    const contact = cleanText(b?.contact, 120);
    const email = normalizeEmail(b?.email);
    const csr = b?.csr === true || b?.csr === 1 ? 1 : 0;
    if (!org || !kind || !budget || !sports || !states || !contact || !EMAIL_RE.test(email)) {
      return jsonError("Please complete all required support offer fields.", 400);
    }
    const res = await env.DB
      .prepare(
        `INSERT INTO nation_offers (org, kind, budget, sports, states, request_id, contact, email, csr, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      )
      .bind(org, kind, budget, sports, states, request_id, contact, email, csr)
      .run();
    const id = Number(res.meta?.last_row_id ?? 0);
    return jsonOk({ ok: true, id, ref: makeRef("MO", id) }, 201);
  }

  if (path === "/api/nation/requests" && method === "POST") {
    const b = await readJsonBody<Record<string, unknown>>(request);
    if (b?.website) return jsonOk({ ok: true, id: 0, ref: "MR-00000" });
    const sport = cleanText(b?.sport, 80);
    const state = cleanText(b?.state, 80);
    const age_band = cleanText(b?.age_band, 40);
    const level = cleanText(b?.level, 60);
    const need = cleanText(b?.need, 160);
    const amount = Number(b?.amount);
    const story = cleanText(b?.story, 1200);
    const name = cleanText(b?.name, 120);
    const email = normalizeEmail(b?.email);
    const phone = cleanText(b?.phone, 40);
    if (!sport || !state || !age_band || !level || !need || !Number.isFinite(amount) || amount <= 0 || !story || !name || !EMAIL_RE.test(email) || !phone) {
      return jsonError("Please fill in all required backing request fields.", 400);
    }
    const res = await env.DB
      .prepare(
        `INSERT INTO nation_requests (sport, state, age_band, level, need, amount, story, name, email, phone, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      )
      .bind(sport, state, age_band, level, need, Math.round(amount), story, name, email, phone)
      .run();
    const id = Number(res.meta?.last_row_id ?? 0);
    return jsonOk({ ok: true, id, ref: makeRef("MR", id) }, 201);
  }

  // 3. Data Quality (/about/sources)
  if (path === "/api/data-quality" && method === "GET") {
    try {
      const [evSnap, medRes, bcastRes, athRes] = await Promise.all([
        getEventsSnapshot(env.DB),
        env.DB.prepare("SELECT * FROM medal_editions").all<Record<string, unknown>>(),
        env.DB.prepare("SELECT * FROM broadcast_schedule").all<Record<string, unknown>>(),
        env.DB.prepare("SELECT * FROM athletes").all<Record<string, unknown>>(),
      ]);
      const summary = summariseQuality({
        events: evSnap.verifiedRows,
        medals: medRes.results ?? [],
        broadcast: bcastRes.results ?? [],
        athletes: athRes.results ?? [],
      });
      return jsonOk(summary, 200, { "Cache-Control": "public, max-age=60, s-maxage=300" });
    } catch (err) {
      return jsonError("Could not compute data quality summary.", 500, { detail: String(err) });
    }
  }

  // 4. Community Forms: Subscribe, Follow, Contact, Claims, Corrections
  if (path === "/api/unsubscribe" && (method === "GET" || method === "POST")) {
    return handleUnsubscribeRequest(request, env, url);
  }

  if (path === "/api/subscribe" && method === "POST") {
    const b = await readJsonBody<{ email?: unknown; interests?: unknown; lang?: unknown; website?: unknown }>(request);
    if (b?.website) return jsonOk({ ok: true });
    const email = normalizeEmail(b?.email);
    if (!EMAIL_RE.test(email)) return jsonError("Please enter a valid email address.", 400);
    const interests = typeof b?.interests === "string" ? b.interests : JSON.stringify(Array.isArray(b?.interests) ? b.interests : []);
    const lang = cleanText(b?.lang, 16) || "en";
    const existingRow = await env.DB
      .prepare("SELECT id, deleted_at FROM subscribers WHERE email = ? LIMIT 1")
      .bind(email)
      .first<{ id: number; deleted_at: string | null }>()
      .catch(() => null);
    const existed = Boolean(existingRow && !existingRow.deleted_at);
    await env.DB
      .prepare(
        `INSERT INTO subscribers (email, interests, lang, deleted_at)
         VALUES (?, ?, ?, NULL)
         ON CONFLICT(email) DO UPDATE SET interests = excluded.interests, lang = excluded.lang, deleted_at = NULL`,
      )
      .bind(email, interests, lang)
      .run();
    const emailTask = sendSubscribeWelcomeEmail(env, email, interests).catch((err) => {
      console.error("Subscribe confirmation email error", err);
    });
    if (ctx?.waitUntil) {
      ctx.waitUntil(emailTask);
    }
    return jsonOk({ ok: true, email, existed }, 201);
  }

  if (path === "/api/follow" && method === "POST") {
    const b = await readJsonBody<{ email?: unknown; items?: unknown }>(request);
    const email = normalizeEmail(b?.email);
    const items = Array.isArray(b?.items) ? b.items : [];
    if (!EMAIL_RE.test(email) || items.length === 0) {
      return jsonError("Enter a valid email and select at least one item to follow.", 400);
    }
    let saved = 0;
    for (const raw of items.slice(0, 20)) {
      const it = raw as { kind?: unknown; key?: unknown; label?: unknown };
      const kind = cleanText(it?.kind, 40);
      const key = cleanText(it?.key, 120);
      const label = cleanText(it?.label, 160);
      if (!kind || !key || !label) continue;
      await env.DB
        .prepare(
          `INSERT INTO follows (email, kind, key, label, deleted_at)
           VALUES (?, ?, ?, ?, NULL)
           ON CONFLICT(email, kind, key) DO UPDATE SET label = excluded.label, deleted_at = NULL`,
        )
        .bind(email, kind, key, label)
        .run();
      saved += 1;
    }
    return jsonOk({ ok: true, saved }, 201);
  }

  if (path === "/api/contact" && method === "POST") {
    const b = await readJsonBody<{ name?: unknown; email?: unknown; message?: unknown; website?: unknown }>(request);
    if (b?.website) return jsonOk({ ok: true, id: 0, ref: "MSG-00000" });
    const name = cleanText(b?.name, 120);
    const email = normalizeEmail(b?.email);
    const message = cleanText(b?.message, 2000);
    if (name.length < 2 || !EMAIL_RE.test(email) || message.length < 10) {
      return jsonError("Please enter your name, a valid email, and a message (at least 10 characters).", 400);
    }
    const res = await env.DB
      .prepare("INSERT INTO contact_messages (name, email, message) VALUES (?, ?, ?)")
      .bind(name, email, message)
      .run();
    const id = Number(res.meta?.last_row_id ?? 0);
    return jsonOk({ ok: true, id, ref: makeRef("MSG", id) }, 201);
  }

  if (path === "/api/claims" && method === "POST") {
    const b = await readJsonBody<Record<string, unknown>>(request);
    if (b?.website) return jsonOk({ ok: true, id: 0, ref: "MI-00000" });
    const listing = cleanText(b?.listing, 160);
    const kind = cleanText(b?.kind, 60);
    const name = cleanText(b?.name, 120);
    const role = cleanText(b?.role, 80);
    const email = normalizeEmail(b?.email);
    const phone = cleanText(b?.phone, 40);
    if (!listing || !kind || !name || !role || !EMAIL_RE.test(email) || !phone) {
      return jsonError("Please fill in all required claim fields.", 400);
    }
    const res = await env.DB
      .prepare(
        `INSERT INTO listing_claims (listing, kind, name, role, email, phone, fees, coaches, website, notes, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      )
      .bind(
        listing,
        kind,
        name,
        role,
        email,
        phone,
        cleanText(b?.fees, 200) || null,
        cleanText(b?.coaches, 400) || null,
        cleanText(b?.website_url ?? b?.link, 300) || null,
        cleanText(b?.notes, 1000) || null,
      )
      .run();
    const id = Number(res.meta?.last_row_id ?? 0);
    return jsonOk({ ok: true, id, ref: makeRef("MI", id) }, 201);
  }

  if (path === "/api/corrections" && method === "GET") {
    const statusParam = cleanText(url.searchParams.get("status"), 30);
    const rows = await env.DB
      .prepare(
        `SELECT id, page, detail, source, status, created, resolution, resolved_at
         FROM corrections
         WHERE deleted_at IS NULL
         ${statusParam ? "AND status = ?" : ""}
         ORDER BY id DESC LIMIT 100`,
      )
      .bind(...(statusParam ? [statusParam] : []))
      .all<any>();
    const countsRes = await env.DB
      .prepare("SELECT status, COUNT(*) AS n FROM corrections WHERE deleted_at IS NULL GROUP BY status")
      .all<{ status: string; n: number }>();
    const counts: Record<string, number> = { open: 0, accepted: 0, wont_fix: 0, duplicate: 0 };
    for (const c of countsRes.results ?? []) counts[c.status] = Number(c.n ?? 0);
    return jsonOk({ corrections: rows.results ?? [], counts });
  }

  if (path === "/api/corrections" && method === "POST") {
    const b = await readJsonBody<Record<string, unknown>>(request);
    if (b?.website) return jsonOk({ ok: true, id: 0, ref: "MC-00000" });
    const page = cleanText(b?.page, 300);
    const detail = cleanText(b?.detail, 2000);
    const source = cleanText(b?.source, 500) || null;
    const email = normalizeEmail(b?.email);
    const target_type = cleanText(b?.target_type, 60) || null;
    if (!page || detail.length < 5 || !EMAIL_RE.test(email)) {
      return jsonError("Please enter the page/item, a clear correction note, and a valid email address.", 400);
    }
    const res = await env.DB
      .prepare(
        `INSERT INTO corrections (page, detail, source, email, status, target_type)
         VALUES (?, ?, ?, ?, 'open', ?)`,
      )
      .bind(page, detail, source, email, target_type)
      .run();
    const id = Number(res.meta?.last_row_id ?? 0);
    return jsonOk({ ok: true, id, ref: makeRef("MC", id) }, 201);
  }

  // 5. Community / Grounds / Gear
  if (path === "/api/community" && method === "GET") {
    const [succRes, clubCnt, groundCnt, gearCnt] = await Promise.all([
      env.DB.prepare("SELECT * FROM successes WHERE deleted_at IS NULL AND status = 'published' ORDER BY backed_year DESC, id DESC LIMIT 40").all(),
      env.DB.prepare("SELECT COUNT(*) AS n FROM clubs WHERE deleted_at IS NULL AND status = 'approved'").first<{ n: number }>(),
      env.DB.prepare("SELECT COUNT(*) AS n FROM grounds WHERE deleted_at IS NULL AND status = 'approved'").first<{ n: number }>(),
      env.DB.prepare("SELECT COUNT(*) AS n FROM gear WHERE deleted_at IS NULL AND status = 'approved'").first<{ n: number }>(),
    ]);
    return publicJson({
      successes: succRes.results ?? [],
      clubs: Number(clubCnt?.n ?? 0),
      grounds: Number(groundCnt?.n ?? 0),
      gear: Number(gearCnt?.n ?? 0),
      districts: [],
    });
  }

  if (path === "/api/grounds" && method === "GET") {
    const rows = await env.DB
      .prepare(
        `SELECT g.*, (SELECT COUNT(*) FROM adoptions a WHERE a.ground_id = g.id AND a.deleted_at IS NULL AND a.status = 'approved') AS adoptions
         FROM grounds g WHERE g.deleted_at IS NULL AND g.status = 'approved' ORDER BY g.id DESC LIMIT 50`,
      )
      .all();
    return jsonOk({ grounds: rows.results ?? [] });
  }

  if (path === "/api/grounds" && method === "POST") {
    const b = await readJsonBody<Record<string, unknown>>(request);
    if (b?.website) return jsonOk({ ok: true, id: 0, ref: "MT-00000" });
    const name = cleanText(b?.name, 160);
    const place = cleanText(b?.place, 120);
    const district = cleanText(b?.district, 120);
    const state = cleanText(b?.state, 80);
    const sport = cleanText(b?.sport, 80);
    const need = cleanText(b?.need, 200);
    const budget = Number(b?.budget);
    const story = cleanText(b?.story, 1200);
    const contact_name = cleanText(b?.contact_name, 120);
    const email = normalizeEmail(b?.email);
    const phone = cleanText(b?.phone, 40);
    if (!name || !place || !district || !state || !sport || !need || !Number.isFinite(budget) || !story || !contact_name || !EMAIL_RE.test(email) || !phone) {
      return jsonError("Please fill in all required ground nomination fields.", 400);
    }
    const res = await env.DB
      .prepare(
        `INSERT INTO grounds (name, place, district, state, sport, need, budget, story, users, contact_name, email, phone, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      )
      .bind(name, place, district, state, sport, need, Math.round(budget), story, cleanText(b?.users, 120) || null, contact_name, email, phone)
      .run();
    const id = Number(res.meta?.last_row_id ?? 0);
    return jsonOk({ ok: true, id, ref: makeRef("MT", id) }, 201);
  }

  const adoptMatch = path.match(/^\/api\/grounds\/(\d+)\/adopt$/);
  if (adoptMatch && method === "POST") {
    const groundId = Number(adoptMatch[1]);
    const b = await readJsonBody<Record<string, unknown>>(request);
    const org = cleanText(b?.org, 160);
    const kind = cleanText(b?.kind, 80);
    const amount = cleanText(b?.amount, 80);
    const contact = cleanText(b?.contact, 120);
    const email = normalizeEmail(b?.email);
    if (!org || !kind || !amount || !contact || !EMAIL_RE.test(email)) {
      return jsonError("Please fill in all adoption offer fields.", 400);
    }
    const res = await env.DB
      .prepare("INSERT INTO adoptions (ground_id, org, kind, amount, contact, email, status) VALUES (?, ?, ?, ?, ?, ?, 'pending')")
      .bind(groundId, org, kind, amount, contact, email)
      .run();
    const id = Number(res.meta?.last_row_id ?? 0);
    return jsonOk({ ok: true, id, ref: makeRef("MA", id) }, 201);
  }

  if (path === "/api/gear" && method === "GET") {
    const rows = await env.DB.prepare("SELECT * FROM gear WHERE deleted_at IS NULL AND status = 'approved' ORDER BY id DESC LIMIT 50").all();
    return jsonOk({ gear: rows.results ?? [] });
  }

  if (path === "/api/gear" && method === "POST") {
    const b = await readJsonBody<Record<string, unknown>>(request);
    if (b?.website) return jsonOk({ ok: true, id: 0, ref: "MR-00000" });
    const item = cleanText(b?.item, 160);
    const sport = cleanText(b?.sport, 80);
    const condition = cleanText(b?.condition, 60);
    const city = cleanText(b?.city, 80);
    const state = cleanText(b?.state, 80);
    const donor = cleanText(b?.donor, 120);
    const email = normalizeEmail(b?.email);
    const phone = cleanText(b?.phone, 40);
    if (!item || !sport || !condition || !city || !state || !donor || !EMAIL_RE.test(email) || !phone) {
      return jsonError("Please fill in all required gear listing fields.", 400);
    }
    const res = await env.DB
      .prepare(
        `INSERT INTO gear (item, sport, size, condition, city, state, donor, email, phone, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      )
      .bind(item, sport, cleanText(b?.size, 60) || null, condition, city, state, donor, email, phone)
      .run();
    const id = Number(res.meta?.last_row_id ?? 0);
    return jsonOk({ ok: true, id, ref: makeRef("MR", id) }, 201);
  }

  const gearReqMatch = path.match(/^\/api\/gear\/(\d+)\/request$/);
  if (gearReqMatch && method === "POST") {
    const gearId = Number(gearReqMatch[1]);
    const b = await readJsonBody<Record<string, unknown>>(request);
    const name = cleanText(b?.name, 120);
    const email = normalizeEmail(b?.email);
    const phone = cleanText(b?.phone, 40);
    const note = cleanText(b?.note, 600);
    if (!name || !EMAIL_RE.test(email) || !phone || !note) {
      return jsonError("Please complete all required gear request fields.", 400);
    }
    const res = await env.DB
      .prepare("INSERT INTO gear_requests (gear_id, name, email, phone, note, status) VALUES (?, ?, ?, ?, ?, 'pending')")
      .bind(gearId, name, email, phone, note)
      .run();
    const id = Number(res.meta?.last_row_id ?? 0);
    return jsonOk({ ok: true, id, ref: makeRef("MG", id) }, 201);
  }

  // 6. News Desk & Q&A Weekly
  if (path === "/api/desk-wire" && method === "GET") {
    const res = await env.DB
      .prepare(`SELECT * FROM articles WHERE ${PUBLIC_ARTICLE_WHERE} ORDER BY published_at DESC LIMIT 50`)
      .all<Record<string, unknown>>();
    const articles = (res.results ?? []).map(formatArticleRow);
    return publicJson({
      articles,
      stories: articles,
      lead: articles.find((a) => a.lead) ?? articles[0] ?? null,
      updatedAt: articles[0]?.published_at ?? new Date().toISOString(),
    });
  }

  if (path.startsWith("/api/articles/") && method === "GET") {
    const slug = decodeURIComponent(path.slice("/api/articles/".length)).replace(/\/+$/, "").trim();
    const row = await env.DB
      .prepare(`SELECT * FROM articles WHERE slug = ? AND ${PUBLIC_ARTICLE_WHERE} LIMIT 1`)
      .bind(slug)
      .first<Record<string, unknown>>();
    if (!row) return jsonError("Article not found", 404);
    return publicJson({ article: formatArticleRow(row) });
  }

  if (path === "/api/qa-weekly" && method === "GET") {
    const latest = await env.DB.prepare("SELECT * FROM qa_sets ORDER BY id DESC LIMIT 1").first<any>();
    if (latest) {
      return publicJson({
        week_of: latest.week_of,
        week_label: latest.week_label,
        next_refresh: latest.next_refresh,
        per_page: Number(latest.per_page ?? 10),
        questions: safeJsonParse(latest.questions, []),
      });
    }
    return publicJson(qaSeedData);
  }

  // 7. Agent News, Results, Query
  if (path === "/api/agent/news" && method === "GET") {
    const sport = cleanText(url.searchParams.get("sport"), 60);
    const limit = Math.max(1, Math.min(200, Number(url.searchParams.get("limit") ?? 50) || 50));
    const cursor = Number(url.searchParams.get("cursor") ?? 0) || 0;
    const clauses: string[] = [];
    const binds: unknown[] = [];
    if (sport && sport !== "all") {
      clauses.push("LOWER(sport) = LOWER(?)");
      binds.push(sport);
    }
    if (cursor > 0) {
      clauses.push("id < ?");
      binds.push(cursor);
    }
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    const [res, logRow] = await Promise.all([
      env.DB
        .prepare(`SELECT * FROM agent_news ${where} ORDER BY id DESC LIMIT ?`)
        .bind(...binds, limit)
        .all<Record<string, unknown>>(),
      env.DB
        .prepare("SELECT ingested_at FROM agent_logs WHERE event IN ('cron_news_fetch', 'cron_match_centre_dispatch') ORDER BY id DESC LIMIT 1")
        .first<{ ingested_at?: string | null }>()
        .catch(() => null),
    ]);
    const allFetched = res.results ?? [];
    const rawRows = allFetched.filter((r) => !isOffTopicSportsGossip(String(r.title ?? "")));
    const items: Record<string, unknown>[] = rawRows.map((r) => ({
      ...r,
      title: decodeHtmlEntities(String(r.title ?? "")),
      summary: r.summary ? decodeHtmlEntities(String(r.summary)) : null,
      key_points: safeJsonParse(r.key_points, []),
      ...feedRowProvenance(r as any),
    }));
    const lastId = Number(allFetched[allFetched.length - 1]?.id ?? 0);
    const nextCursor = allFetched.length === limit && lastId > 0 ? lastId : null;
    const lastUpdated =
      logRow?.ingested_at ??
      (rawRows[0]?.fetched_at ? String(rawRows[0].fetched_at) : null) ??
      (rawRows[0]?.published_at ? String(rawRows[0].published_at) : null);
    return publicJson({
      sport: sport || "all",
      count: items.length,
      limit,
      nextCursor,
      articles: items,
      news: items,
      total: items.length,
      lastUpdated,
    });
  }

  if (path === "/api/agent/results" && method === "GET") {
    const sport = cleanText(url.searchParams.get("sport"), 60);
    const date = cleanText(url.searchParams.get("date_ist") ?? url.searchParams.get("date"), 20);
    const limit = Math.max(1, Math.min(500, Number(url.searchParams.get("limit") ?? 100) || 100));
    const cursor = Number(url.searchParams.get("cursor") ?? 0) || 0;
    const sportLower = sport && sport !== "all" ? sport.toLowerCase() : null;
    const dateExact = date && date !== "all" ? date : null;

    const snap = await getResultsSnapshot(env.DB);
    const sliceFromSnap = snap.rows
      .filter((r) => {
        if (sportLower && String(r.sport ?? "").toLowerCase() !== sportLower) return false;
        if (dateExact && r.date_ist !== dateExact) return false;
        if (cursor > 0 && !(Number(r.id) < cursor)) return false;
        return true;
      })
      .slice(0, limit);

    let allResRows: Record<string, unknown>[] = sliceFromSnap;
    let lastUpdatedLog: string | null = snap.lastCronIngestedAt;

    if (!snap.isComplete && (cursor > 0 || (sliceFromSnap.length < limit && (sportLower || dateExact)))) {
      const clauses: string[] = [];
      const binds: unknown[] = [];
      if (sportLower) {
        clauses.push("LOWER(sport) = LOWER(?)");
        binds.push(sport);
      }
      if (dateExact) {
        clauses.push("date_ist = ?");
        binds.push(dateExact);
      }
      if (cursor > 0) {
        clauses.push("id < ?");
        binds.push(cursor);
      }
      const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
      const res = await env.DB
        .prepare(`SELECT * FROM results ${where} ORDER BY date_ist DESC, published_at DESC, id DESC LIMIT ?`)
        .bind(...binds, limit)
        .all<Record<string, unknown>>();
      allResRows = res.results ?? [];
    }

    const filtered = allResRows.filter((r) => {
      const h = String(r.headline ?? "");
      return !isMixedSportResultHeadline(h) && !isOffTopicSportsGossip(h);
    });
    const rows: Record<string, unknown>[] = filtered.map((r) => ({ ...r, ...feedRowProvenance(r as any) }));
    const lastId = Number(allResRows[allResRows.length - 1]?.id ?? 0);
    const nextCursor = allResRows.length === limit && lastId > 0 ? lastId : null;
    const lastUpdated =
      lastUpdatedLog ??
      (filtered[0]?.fetched_at ? String(filtered[0].fetched_at) : null) ??
      (filtered[0]?.published_at ? String(filtered[0].published_at) : null);
    return publicJson({
      sport: sport || "all",
      date_ist: date || "all",
      count: rows.length,
      limit,
      nextCursor,
      results: rows,
      total: rows.length,
      today: todayIst(),
      lastUpdated,
    });
  }

  if (path === "/api/agent/results/dates" && method === "GET") {
    const snap = await getResultsSnapshot(env.DB);
    if (snap.isComplete) {
      return publicJson({ dates: snap.dateCounts });
    }
    // The latest 1,000 results can end halfway through a date.
    const dates = await sharedRows(env.DB, "result_dates", async () => {
      const res = await env.DB
        .prepare("SELECT date_ist AS date, COUNT(*) AS count FROM results GROUP BY date_ist ORDER BY date_ist DESC LIMIT 90")
        .all<{ date: string; count: number }>();
      return res.results ?? [];
    });
    return publicJson({ dates: dates.rows });
  }

  if (path === "/api/agent/query" && method === "POST") {
    const b = await readJsonBody<{ query?: unknown }>(request);
    const q = cleanText(b?.query, 240);
    if (!q) return jsonError("Please enter a query.", 400);
    const lowerQ = q.toLowerCase();
    const KNOWN_SPORTS = [
      "Cricket", "Football", "Hockey", "Badminton", "Shooting", "Athletics", "Chess",
      "Wrestling", "Boxing", "Kabaddi", "Table Tennis", "Archery", "Tennis", "Swimming",
      "Squash", "Volleyball", "Basketball", "Weightlifting", "Cycling", "Fencing", "Golf", "Rowing", "Judo",
    ];
    const detectedSport = KNOWN_SPORTS.find((s) => lowerQ.includes(s.toLowerCase())) ?? null;
    const QUERY_STOPWORDS = new Set([
      "who", "won", "win", "what", "when", "where", "did", "india", "indian", "today", "latest",
      "recent", "results", "result", "updates", "update", "news", "score", "scores", "medals",
      "medal", "were", "reported", "any", "the", "in", "on", "at", "for", "of", "to", "a",
    ]);
    const searchTokens = lowerQ
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length >= 3 && !QUERY_STOPWORDS.has(t));
    const keyword = searchTokens[0] || detectedSport?.toLowerCase() || "";
    const pattern = keyword ? `%${keyword}%` : "%";

    const [evSnap, newsRes, resSnap] = await Promise.all([
      getEventsSnapshot(env.DB),
      env.DB
        .prepare(
          detectedSport
            ? "SELECT id, sport, title, summary, source, url, published_at, fetched_at FROM agent_news WHERE LOWER(sport) = LOWER(?) OR LOWER(title) LIKE ? ORDER BY published_at DESC LIMIT 8"
            : keyword
              ? "SELECT id, sport, title, summary, source, url, published_at, fetched_at FROM agent_news WHERE LOWER(title) LIKE ? OR LOWER(sport) LIKE ? ORDER BY published_at DESC LIMIT 8"
              : "SELECT id, sport, title, summary, source, url, published_at, fetched_at FROM agent_news ORDER BY published_at DESC LIMIT 8",
        )
        .bind(...(detectedSport ? [detectedSport, pattern] : keyword ? [pattern, pattern] : []))
        .all<Record<string, unknown>>(),
      getResultsSnapshot(env.DB),
    ]);

    const kwLower = keyword.toLowerCase();
    const detectedLower = detectedSport ? detectedSport.toLowerCase() : null;
    const evRes = {
      results: evSnap.allRows
        .filter((e) => {
          if (!String(e.event_id ?? "").startsWith("v-")) return false;
          if (!kwLower) return true;
          return (
            String(e.event_name ?? "").toLowerCase().includes(kwLower) ||
            String(e.sport ?? "").toLowerCase().includes(kwLower) ||
            String(e.city ?? "").toLowerCase().includes(kwLower)
          );
        })
        .slice(0, 8)
        .map((e) => ({
          event_id: e.event_id,
          event_name: e.event_name,
          sport: e.sport,
          start_date: e.start_date,
          city: e.city,
          state_or_union_territory: e.state_or_union_territory,
        })),
    };
    const resRows = {
      results: resSnap.rows
        .filter((r) => {
          const rSport = String(r.sport ?? "").toLowerCase();
          const rHead = String(r.headline ?? "").toLowerCase();
          if (detectedLower) return rSport === detectedLower || (kwLower ? rHead.includes(kwLower) : false);
          if (kwLower) return rHead.includes(kwLower) || rSport.includes(kwLower);
          return true;
        })
        .slice(0, 8),
    };

    const relatedResults: Record<string, unknown>[] = (resRows.results ?? [])
      .filter((r) => !isMixedSportResultHeadline(String(r.headline ?? "")) && !isOffTopicSportsGossip(String(r.headline ?? "")))
      .slice(0, 4)
      .map((r) => ({ ...r, ...feedRowProvenance(r as any) }));
    const relatedNews: Record<string, unknown>[] = (newsRes.results ?? [])
      .filter((n) => !isOffTopicSportsGossip(String(n.title ?? "")))
      .slice(0, 4)
      .map((n) => ({
        ...n,
        title: decodeHtmlEntities(String(n.title ?? "")),
        summary: n.summary ? decodeHtmlEntities(String(n.summary)) : null,
        ...feedRowProvenance(n as any),
      }));

    let answer = "### 🏆 Momentum India Wire Desk & Results\n\n";
    if (relatedResults.length > 0) {
      answer += "**Latest verified & reported results:**\n\n";
      for (const r of relatedResults) {
        answer += `- **[${String(r.sport)}]** ${String(r.headline)}\n`;
        if (r.score_text) answer += `  • Score / Mark: \`${String(r.score_text)}\`\n`;
        answer += `  • Date: ${String(r.date_ist)} IST · Source: ${String(r.source)}\n`;
        if (r.url) answer += `  • [Read source](${String(r.url)})\n\n`;
      }
    } else {
      answer += `No recent match results matched "${q}" yet.\n\n`;
    }
    if (relatedNews.length > 0) {
      answer += "**Latest Dispatches:**\n\n";
      for (const n of relatedNews) {
        answer += `- **[${String(n.sport)}]** ${String(n.title)} (${String(n.source)})\n`;
        if (n.summary) answer += `  ${String(n.summary)}\n`;
        if (n.url) answer += `  [Read Full Article](${String(n.url)})\n\n`;
      }
    }

    return jsonOk({
      query: q,
      answer,
      relatedResults,
      relatedNews,
      events: evRes.results ?? [],
      news: relatedNews,
      results: relatedResults,
    });
  }

  // 8. Live, Watch Schedule, Fixtures, Schedule, Leagues, Coming-Up, Standings, Providers
  if (path === "/api/watch/schedule" && method === "GET") {
    const res = await env.DB
      .prepare("SELECT * FROM broadcast_schedule ORDER BY is_live DESC, start_time_ist ASC LIMIT 80")
      .all<Record<string, unknown>>();
    const rows = res.results ?? [];
    return publicJson({
      broadcasts: rows,
      updated_at: rows[0]?.updated_at ?? new Date().toISOString(),
      source: "Broadcast Schedules & D1",
    });
  }

  if (path === "/api/fixtures" && method === "GET") {
    const res = await env.DB
      .prepare("SELECT * FROM fixtures WHERE deleted_at IS NULL ORDER BY date DESC, id DESC LIMIT 100")
      .all<Record<string, unknown>>();
    const fixtures = (res.results ?? []).map((r) => ({
      ...r,
      score: safeJsonParse(r.score_json, null),
    }));
    return publicJson({ fixtures });
  }

  if (path.startsWith("/api/live/") && method === "GET") {
    const games = decodeURIComponent(path.slice("/api/live/".length)).replace(/\/+$/, "").trim() || "apg2026";
    const [medRes, tableRow] = await Promise.all([
      env.DB.prepare("SELECT * FROM live_medals WHERE games = ? AND deleted_at IS NULL ORDER BY date DESC, id DESC LIMIT 60").bind(games).all(),
      env.DB.prepare("SELECT * FROM medal_tables WHERE games_id = ? LIMIT 1").bind(games).first<any>(),
    ]);
    return publicJson({
      games,
      medals: medRes.results ?? [],
      table: tableRow ? safeJsonParse(tableRow.table_data, []) : [],
      india: tableRow
        ? {
            rank: tableRow.india_rank,
            gold: tableRow.india_gold,
            silver: tableRow.india_silver,
            bronze: tableRow.india_bronze,
            total: tableRow.india_total,
          }
        : null,
      updated_at: tableRow?.updated_at ?? new Date().toISOString(),
    });
  }

  if (path === "/api/schedule/countdowns" && method === "GET") {
    const evSnap = await getEventsSnapshot(env.DB);
    const matching = evSnap.allRows
      .filter((r) => String(r.event_id ?? "").startsWith("v-") && r.start_date)
      .sort((a, b) => String(a.start_date ?? "").localeCompare(String(b.start_date ?? "")))
      .slice(0, 300);
    const entries = matching.map((r) => ({
      t: String(r.event_name ?? ""),
      where: dedupePlaceParts(r.city ?? null, r.state_or_union_territory ?? null).join(", ") || "India",
      d: String(r.start_date ?? ""),
      at: r.start_date ? `${r.start_date}T00:00:00+05:30` : null,
    }));
    return publicJson(buildCountdownsResponse(entries, todayIst()));
  }

  if (path === "/api/schedule" && method === "GET") {
    const res = await env.DB.prepare("SELECT * FROM fixtures WHERE deleted_at IS NULL ORDER BY date ASC, id ASC").all<any>();
    const window = parseScheduleWindow(url.searchParams.get("window"));
    const league = cleanText(url.searchParams.get("league"), 40) || null;
    const sport = cleanText(url.searchParams.get("sport"), 40) || null;
    const status = cleanText(url.searchParams.get("status"), 30) || null;
    return publicJson(buildScheduleResponse((res.results ?? []) as FixtureRow[], { window, league: league ?? undefined, sport: sport ?? undefined, status: status ?? undefined }, todayIst()));
  }

  if (path === "/api/leagues" && method === "GET") {
    const res = await env.DB.prepare("SELECT * FROM fixtures WHERE deleted_at IS NULL ORDER BY date ASC, id ASC").all<any>();
    return publicJson(buildLeaguesResponse((res.results ?? []) as FixtureRow[], todayIst()));
  }

  if (path.startsWith("/api/leagues/") && method === "GET") {
    const slug = decodeURIComponent(path.slice("/api/leagues/".length)).replace(/\/+$/, "").trim();
    if (!leagueMetaFor(slug)) return jsonError("League not found", 404);
    const res = await env.DB.prepare("SELECT * FROM fixtures WHERE deleted_at IS NULL ORDER BY date ASC, id ASC").all<any>();
    const detail = buildLeagueDetail((res.results ?? []) as FixtureRow[], slug, todayIst());
    if (!detail) return jsonError("League not found", 404);
    return publicJson(detail);
  }

  if (path === "/api/calendar/coming-up" && method === "GET") {
    const limit = Math.max(1, Math.min(30, Number(url.searchParams.get("limit") ?? 10) || 10));
    const today = todayIst();
    const evSnap = await getEventsSnapshot(env.DB);
    const events = evSnap.verifiedRows
      .filter((r) => r.date_precision === "EXACT" && r.start_date && r.start_date >= today)
      .sort((a, b) => String(a.start_date ?? "").localeCompare(String(b.start_date ?? "")))
      .slice(0, limit)
      .map((r) => ({
        id: r.event_id,
        name: r.event_name,
        short_name: r.event_name,
        start_date: r.start_date ?? null,
        end_date: r.end_date ?? r.start_date ?? null,
        location: (r.city && r.city !== "Multiple" ? r.city : r.state_or_union_territory) ?? null,
        venue: r.venue ?? null,
        source: "Momentum India Verified Calendar",
        source_url: r.official_event_url ?? "",
        featured: 1,
      }));
    return publicJson({ events, today });
  }

  if (path === "/api/standings/football" && method === "GET") {
    const fixturesRes = await env.DB
      .prepare("SELECT * FROM fixtures WHERE deleted_at IS NULL AND LOWER(league) IN ('isl', 'indian super league') ORDER BY date DESC")
      .all<any>();
    return publicJson({
      league: "Indian Super League",
      season: "2026-27",
      standings: [],
      fixtures: fixturesRes.results ?? [],
      source: "TheSportsDB / D1 fixtures",
      note: "Official points table updates appear here as season fixtures conclude.",
    });
  }

  if (path === "/api/providers/status" && method === "GET") {
    const [healthRes, logRes] = await Promise.all([
      env.DB.prepare("SELECT COUNT(*) AS total, SUM(CASE WHEN state = 'degraded' THEN 1 ELSE 0 END) AS degraded FROM event_source_health").first<{ total: number; degraded: number }>(),
      env.DB.prepare("SELECT source, medals, fixtures, error, created FROM feed_log ORDER BY id DESC LIMIT 10").all(),
    ]);
    return publicJson({
      ok: true,
      mode: "cloudflare-workers-d1",
      providers: [
        { name: "D1 Events Directory", status: "ok", sourcesTracked: Number(healthRes?.total ?? 0), degraded: Number(healthRes?.degraded ?? 0) },
        { name: "News RSS Ingest Cron", status: "ok", schedule: "*/15 * * * *" },
        { name: "TheSportsDB & Results Cron", status: "ok", schedule: "0 */2 * * *" },
      ],
      recentFeeds: logRes.results ?? [],
    });
  }

  // 9. Medals, Paralympics & Athletes
  if (path === "/api/medals/overview" && method === "GET") {
    const res = await env.DB.prepare("SELECT games_type, SUM(gold) AS gold, SUM(silver) AS silver, SUM(bronze) AS bronze, SUM(total) AS total FROM medal_editions GROUP BY games_type").all<any>();
    const map = new Map<string, any>((res.results ?? []).map((r: any) => [r.games_type, r]));
    const overview = [
      { key: "oly", gold: Number(map.get("olympics")?.gold ?? 10), silver: Number(map.get("olympics")?.silver ?? 10), bronze: Number(map.get("olympics")?.bronze ?? 21), total: Number(map.get("olympics")?.total ?? 41) },
      { key: "asian", gold: Number(map.get("asian")?.gold ?? 204), silver: Number(map.get("asian")?.silver ?? 266), bronze: Number(map.get("asian")?.bronze ?? 394), total: Number(map.get("asian")?.total ?? 864) },
      { key: "cwg", gold: Number(map.get("cwg")?.gold ?? 203), silver: Number(map.get("cwg")?.silver ?? 190), bronze: Number(map.get("cwg")?.bronze ?? 209), total: Number(map.get("cwg")?.total ?? 602) },
    ];
    return publicJson({ overview });
  }

  if (path.startsWith("/api/medals/history/") && method === "GET") {
    const gamesType = decodeURIComponent(path.slice("/api/medals/history/".length)).replace(/\/+$/, "").trim();
    const res = await env.DB.prepare("SELECT * FROM medal_editions WHERE games_type = ? ORDER BY year DESC").bind(gamesType).all();
    const rows = res.results ?? [];
    return publicJson({ games_type: gamesType, editions: rows.length ? rows : gamesType === "olympics" ? OLYMPICS_EDITIONS_FALLBACK : [] });
  }

  if (path === "/api/paralympics" && method === "GET") {
    const res = await env.DB.prepare("SELECT * FROM paralympic_telemetry ORDER BY year DESC").all<any>();
    const rows = res.results ?? [];
    const editions = rows.length ? rows : FALLBACK_PARALYMPIC_EDITIONS;
    const apg = editions.find((e: any) => String(e.id).includes("apg") || Number(e.year) === 2026) ?? null;
    return publicJson({
      editions,
      active: apg
        ? {
            ...apg,
            topAthletes: safeJsonParse(apg.top_athletes_json, []),
            table: safeJsonParse(apg.table_json, []),
          }
        : null,
      source: "IPC & Official Games Records",
      updated_at: new Date().toISOString(),
    });
  }

  if (path === "/api/athletes" && method === "GET") {
    const res = await env.DB.prepare("SELECT * FROM athletes ORDER BY featured DESC, name ASC LIMIT 200").all<any>();
    return publicJson({ athletes: res.results ?? [] });
  }

  if (path.startsWith("/api/athletes/") && method === "GET") {
    const slug = decodeURIComponent(path.slice("/api/athletes/".length)).replace(/\/+$/, "").trim();
    const row = await env.DB.prepare("SELECT * FROM athletes WHERE slug = ? LIMIT 1").bind(slug).first<any>();
    if (!row && url.searchParams.get("fallback") === "roster") return publicJson({ athlete: null });
    if (!row) return jsonError("Athlete not found", 404);
    return publicJson({
      athlete: {
        ...row,
        isTeam: Boolean(row.is_team),
        featured: Boolean(row.featured),
        img: row.img_url ?? "",
        games: safeJsonParse(row.games, []),
        career: safeJsonParse(row.career_json, []),
        honours: safeJsonParse(row.honours_json, []),
      },
    });
  }

  // 10. Web Vitals beacon
  if (path === "/api/vitals" && method === "POST") {
    const b = await readJsonBody<{ name?: unknown; value?: unknown; rating?: unknown; path?: unknown }>(request);
    if (b?.name && Number.isFinite(Number(b.value))) {
      await env.DB
        .prepare("INSERT INTO web_vitals (name, value, rating, path, user_agent) VALUES (?, ?, ?, ?, ?)")
        .bind(
          cleanText(b.name, 40),
          Number(b.value),
          cleanText(b.rating, 30) || "good",
          cleanText(b.path, 200) || "/",
          cleanText(request.headers.get("User-Agent"), 180) || null,
        )
        .run()
        .catch(() => {});
    }
    return new Response(null, { status: 204 });
  }

  // 11. Hash privacy endpoint
  if (path === "/api/privacy/hash" && method === "POST") {
    const b = await readJsonBody<{ value?: unknown }>(request);
    return jsonOk({ hash: await sha256Hex(cleanText(b?.value, 200)) });
  }

  // 12. Read-only Unified Search (?q= & ?filter=)
  if (path === "/api/search" && method === "GET") {
    const rawQ = cleanText(url.searchParams.get("q"), 120);
    const q = rawQ.toLowerCase();
    const filter = cleanText(url.searchParams.get("filter"), 24).toLowerCase();
    const today = todayIst();
    const limit14 = addDaysIso(today, 14);

    if (!q) {
      const [evSnap, athRes] = await Promise.all([
        getEventsSnapshot(env.DB),
        env.DB
          .prepare("SELECT slug, name, sport, tagline, featured FROM athletes ORDER BY featured DESC, name ASC LIMIT 12")
          .all<{ slug: string; name: string; sport: string; tagline?: string | null; featured?: number }>(),
      ]);

      const candidateEvents = evSnap.verifiedRows
        .filter((ev) => {
          const st = String(ev.event_status ?? "");
          if (st === "CANCELLED" || st === "POSTPONED") return false;
          const sd = String(ev.start_date ?? "");
          const ed = String(ev.end_date ?? ev.start_date ?? "");
          const nm = String(ev.event_name ?? "").toLowerCase();
          return (
            (sd && ed && sd <= today && ed >= today) ||
            (sd && sd >= today && sd <= limit14) ||
            nm.includes("khelo india") ||
            nm.includes("national games")
          );
        })
        .sort((a, b) =>
          String(a.start_date ?? "").localeCompare(String(b.start_date ?? "")) ||
          String(a.event_id ?? "").localeCompare(String(b.event_id ?? "")),
        )
        .slice(0, 30) as unknown as CoveredEvent[];

      const formattedEvents = candidateEvents
        .map((ev) => {
          const st = phase(ev, today);
          const t = tier(ev);
          return {
            event_id: ev.event_id,
            event_name: ev.event_name,
            sport: ev.sport,
            city: ev.city,
            state: ev.state_or_union_territory,
            start_date: ev.start_date,
            end_date: ev.end_date,
            status: st,
            tier: t,
            canonicalPath: eventCanonicalPath(ev),
          };
        })
        .filter((e) => {
          if (filter === "live") return e.status === "ongoing";
          if (filter === "upcoming") return e.status === "upcoming" || e.status === "tba";
          return e.status === "ongoing" || e.status === "upcoming" || e.tier >= 2;
        })
        .sort((a, b) => {
          const r = (s: string) => (s === "ongoing" ? 0 : s === "upcoming" ? 1 : 2);
          return r(a.status) - r(b.status) || b.tier - a.tier || String(a.start_date || "9999").localeCompare(String(b.start_date || "9999"));
        })
        .slice(0, 8);

      return jsonOk(
        {
          query: "",
          trendingEvents: formattedEvents,
          featuredAthletes: (athRes.results ?? []).slice(0, 8),
        },
        200,
        { "Cache-Control": "public, max-age=60" },
      );
    }

    const pattern = `%${q}%`;
    const [evSnap, athRes, deskRes, wireRes] = await Promise.all([
      getEventsSnapshot(env.DB),
      env.DB
        .prepare(
          "SELECT slug, name, sport, tagline, featured FROM athletes WHERE LOWER(name) LIKE ? OR LOWER(sport) LIKE ? OR LOWER(COALESCE(tagline,'')) LIKE ? ORDER BY featured DESC, name ASC LIMIT 10",
        )
        .bind(pattern, pattern, pattern)
        .all<{ slug: string; name: string; sport: string; tagline?: string | null; featured?: number }>(),
      env.DB
        .prepare(
          `SELECT slug, title, dek, image, sport, published_at FROM articles WHERE ${PUBLIC_ARTICLE_WHERE}
             AND (LOWER(title) LIKE ? OR LOWER(COALESCE(dek,'')) LIKE ? OR LOWER(COALESCE(sport,'')) LIKE ?)
           ORDER BY published_at DESC LIMIT 6`,
        )
        .bind(pattern, pattern, pattern)
        .all<{ slug: string; title: string; dek?: string | null; image?: string | null; sport?: string | null; published_at?: string | null }>(),
      env.DB
        .prepare(
          "SELECT id, sport, title, summary, source, url, published_at FROM agent_news WHERE LOWER(title) LIKE ? OR LOWER(sport) LIKE ? ORDER BY id DESC LIMIT 8",
        )
        .bind(pattern, pattern)
        .all<{ id: number; sport: string; title: string; summary?: string | null; source: string; url: string; published_at: string }>(),
    ]);

    const matchingEvents = evSnap.verifiedRows
      .filter((ev) => {
        return (
          String(ev.event_name ?? "").toLowerCase().includes(q) ||
          String(ev.sport ?? "").toLowerCase().includes(q) ||
          String(ev.city ?? "").toLowerCase().includes(q) ||
          String(ev.state_or_union_territory ?? "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => String(a.start_date ?? "").localeCompare(String(b.start_date ?? "")))
      .slice(0, 35) as unknown as CoveredEvent[];

    const events = matchingEvents
      .map((ev) => {
        const ls = liveStatus(ev, today);
        const ph = phase(ev, today);
        const statusRank = ls === "ongoing" ? 0 : ls === "upcoming" ? 1 : ph === "tba" ? 2 : 3;
        return {
          event_id: ev.event_id,
          event_name: ev.event_name,
          sport: ev.sport,
          city: ev.city,
          state: ev.state_or_union_territory,
          start_date: ev.start_date,
          end_date: ev.end_date,
          status: ls,
          statusRank,
          tier: tier(ev),
          canonicalPath: eventCanonicalPath(ev),
        };
      })
      .sort((a, b) => a.statusRank - b.statusRank || b.tier - a.tier || String(a.start_date || "9999").localeCompare(String(b.start_date || "9999")))
      .slice(0, 8);

    const placeLinks = new Map<string, { kind: "city" | "state" | "sport"; label: string; href: string }>();
    for (const st of INDIA_STATES_AND_UTS) {
      if (st.name.toLowerCase().includes(q) && placeLinks.size < 6) {
        placeLinks.set(`state:${st.name}`, { kind: "state", label: `${st.name} Events`, href: `/events/state/${slugify(st.name)}` });
      }
    }
    for (const ev of events) {
      const cityName = String(ev.city ?? "").trim();
      if (cityName && !/multiple|tba/i.test(cityName) && cityName.toLowerCase().includes(q)) {
        placeLinks.set(`city:${cityName}`, { kind: "city", label: `${cityName} Events`, href: `/events/city/${slugify(cityName)}` });
      }
      const sp = hubSportOf(ev.sport);
      if (sp && (ev.sport.toLowerCase().includes(q) || sp.toLowerCase().includes(q))) {
        placeLinks.set(`sport:${sp}`, { kind: "sport", label: `${sp} Events`, href: `/events/sport/${slugify(sp)}` });
      }
    }

    const newsOut: { slug: string; title: string; subtitle: string; href: string; external?: boolean; image?: string | null; published_at?: string | null }[] = [];
    for (const d of deskRes.results ?? []) {
      newsOut.push({
        slug: d.slug,
        title: d.title,
        subtitle: d.dek || "Momentum India Desk",
        href: `/news/${d.slug}`,
        image: d.image || null,
        published_at: toIso8601Utc(d.published_at) ?? d.published_at ?? null,
      });
    }
    for (const w of wireRes.results ?? []) {
      const title = decodeHtmlEntities(String(w.title ?? ""));
      if (!title || isOffTopicSportsGossip(title)) continue;
      if (newsOut.some((n) => n.title.toLowerCase() === title.toLowerCase())) continue;
      newsOut.push({
        slug: `wire-${w.id}`,
        title,
        subtitle: `${w.sport} · ${w.source}`,
        href: w.url,
        external: true,
        published_at: w.published_at,
      });
    }

    return jsonOk(
      {
        query: rawQ,
        events,
        athletes: athRes.results ?? [],
        citiesAndSports: [...placeLinks.values()].slice(0, 6),
        news: newsOut.slice(0, 6),
      },
      200,
      { "Cache-Control": "public, max-age=30" },
    );
  }

  return null;
}
