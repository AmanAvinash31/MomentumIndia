import {publish} from "./snapshots";
import {Network} from "./pollers/http";
import {sweep,invalidate} from "./pollers/sweep";
import {league as leagueFeed} from "./pollers/thesportsdb";
import {currentEventRows,isVerifiedEventRow} from "./cache";
import {addDaysIso} from "../shared/events-directory";
import { decodeHtmlEntities } from "../shared/article-guards";
import { eventCanonicalPath, liveStatus } from "../shared/events-directory";
import { sportImage } from "../client/src/data";
import { inferCityTier, inferDistrict, normalizeIndianState } from "../shared/india-cities";
import {
  cleanRssSummary,
  classifyResultSportName,
  extractLiteralResultScore,
  hasIndiaSportsRelevance,
  hasOutcomeSignal,
  isMixedSportResultHeadline,
  isOffTopicSportsGossip,
  isPreviewOrNonResultHeadline,
} from "../shared/results-parser";
import { todayIst } from "../shared/time-ist";
import { getEventRouteIndex, invalidateResultsSnapshotCache, purgeAfterMutation } from "./cache";
import { syncKiygOfficial } from "./khelo-india";
import {
  BATCH_EMAIL_LIMIT,
  runFollowedEventReminders48h,
  runWeeklyBriefingDigest,
} from "./email";
import { pingDiscoveryHubs } from "./notify";
import type { Env } from "./types";

export const ARTICLE_DEDUPE_SQL = `
  SELECT 1 FROM articles WHERE slug = ?
  UNION ALL
  SELECT 1 FROM articles WHERE LOWER(title) = LOWER(?)
  LIMIT 1`;

const RSS_FEEDS: { name: string; sport: string; url: string }[] = [
  { name: "ESPN India", sport: "Multi-sport", url: "https://www.espn.in/espn/rss/news" },
  { name: "Sportstar (The Hindu)", sport: "Multi-sport", url: "https://sportstar.thehindu.com/feeder/default.rss" },
  { name: "Indian Express Sports", sport: "Multi-sport", url: "https://indianexpress.com/section/sports/feed/" },
  { name: "Times of India Sports", sport: "Multi-sport", url: "https://timesofindia.indiatimes.com/rssfeeds/4719148.cms" },
  { name: "Khel Now India", sport: "Football", url: "https://khelnow.com/feed" },
];

function extractTag(block: string, tag: string): string {
  const m = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i"));
  return m ? decodeHtmlEntities(m[1]) : "";
}

function parseRssItems(xml: string): { title: string; link: string; pubDate: string; summary: string; sourceName: string }[] {
  const items: { title: string; link: string; pubDate: string; summary: string; sourceName: string }[] = [];
  const itemMatches = xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi);
  for (const m of itemMatches) {
    const block = m[1];
    const title = extractTag(block, "title");
    const link = extractTag(block, "link");
    const pubDate = extractTag(block, "pubDate");
    const summary = cleanRssSummary(extractTag(block, "description"));
    const sourceName = extractTag(block, "source");
    if (title && link && /^https?:\/\//i.test(link)) {
      items.push({ title: title.slice(0, 260), link: link.slice(0, 600), pubDate, summary: summary.slice(0, 500), sourceName: sourceName.slice(0, 120) });
    }
    if (items.length >= 15) break;
  }
  return items;
}

const RESULT_GOOGLE_QUERIES: readonly { label: string; query: string }[] = [
  { label: "Cricket", query: "cricket India (won OR beat OR defeats OR ODI OR T20I OR Ranji OR Vijay Hazare) when:2d" },
  { label: "Team Sports", query: "(India OR ISL OR IWL OR PKL) (hockey OR football OR kabaddi OR volleyball OR basketball) (won OR beat OR final OR gold) when:2d" },
  { label: "Racket Sports", query: "India (badminton OR tennis OR table tennis OR squash) (won OR beat OR title OR final) when:2d" },
  { label: "Olympic & Combat", query: "India (shooting OR archery OR athletics OR boxing OR wrestling OR fencing OR weightlifting) (gold OR silver OR bronze OR medal OR final) when:2d" },
  { label: "Multi-sport & Games", query: "(\"Khelo India\" OR \"National Games\") (gold OR silver OR bronze OR medal OR won OR beat OR record) when:2d" },
];

function fnvHashHex(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

function makeRssDraftSlug(title: string, link: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 96);
  return `rss-${base || "story"}-${fnvHashHex(link).slice(0, 6)}`;
}

function rssGroupForSport(sport: string): string {
  const s = sport.toLowerCase();
  if (s.includes("olymp")) return "oly";
  if (s.includes("commonwealth") || s.includes("cwg")) return "cwg";
  return "asian";
}

function normalizeHeadline(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9\s]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);
}

const INDIAN_SPORTS_KEYWORDS: readonly { keyword: RegExp; sport: string }[] = [
  { keyword: /\b(cricket|ranji|ipl|wpl|bcci|t20|test match|odi)\b/i, sport: "Cricket" },
  { keyword: /\b(football|isl|iwl|aiff|durand|santosh|mohun bagan|east bengal)\b/i, sport: "Football" },
  { keyword: /\b(hockey|hil|fih|sreejesh|harmanpreet)\b/i, sport: "Hockey" },
  { keyword: /\b(badminton|bwf|sindhu|lakshya|satwik|chirag|india open)\b/i, sport: "Badminton" },
  { keyword: /\b(shoot|nrai|issf|rifle|pistol|trap|manu bhaker)\b/i, sport: "Shooting" },
  { keyword: /\b(athletics|javelin|neeraj|marathon|track and field|sprint|afi)\b/i, sport: "Athletics" },
  { keyword: /\b(chess|fide|gukesh|praggnanandhaa|koneru|aicf)\b/i, sport: "Chess" },
  { keyword: /\b(wrestl|freestyle|greco-roman|vinesh|bajrang|aman sehrawat)\b/i, sport: "Wrestling" },
  { keyword: /\b(boxing|nikhat|lovlina|amit panghal)\b/i, sport: "Boxing" },
  { keyword: /\b(kabaddi|pkl|pro kabaddi)\b/i, sport: "Kabaddi" },
  { keyword: /\b(table tennis|ittf|uttar|manika batra|sharath kamal)\b/i, sport: "Table Tennis" },
  { keyword: /\b(archery|recurve|compound|deepika kumari|sheetal devi)\b/i, sport: "Archery" },
  { keyword: /\b(tennis|atp|wta|davis cup|bopanna|sumit nagal)\b/i, sport: "Tennis" },
  { keyword: /\b(swim|aquatics|srihari nataraj|dhinidhi)\b/i, sport: "Swimming" },
  { keyword: /\b(khelo india|national games|asian games|commonwealth|olympic)\b/i, sport: "Multi-sport" },
];

const GENERIC_EVENT_TOKENS = new Set([
  "india",
  "indian",
  "world",
  "style",
  "sport",
  "sports",
  "open",
  "league",
  "national",
  "games",
  "annual",
  "inter",
  "state",
  "super",
  "cup",
  "finals",
  "final",
  "series",
  "championship",
  "championships",
  "tournament",
  "women",
  "womens",
  "junior",
  "senior",
  "under",
]);

function hasWholeWord(hay: string, word: string): boolean {
  return new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(hay);
}

function inferDraftMatchMeta(
  title: string,
  summary: string,
  defaultSport: string,
  knownCities: readonly string[],
  knownEvents: readonly { event_name: string; sport: string; city: string }[],
): { sport: string; tags: string[] } {
  const hay = `${title} ${summary}`.toLowerCase();
  let sport = defaultSport;
  for (const rule of INDIAN_SPORTS_KEYWORDS) {
    if (rule.keyword.test(hay)) {
      sport = rule.sport;
      break;
    }
  }
  const tags = new Set<string>([sport]);
  for (const city of knownCities) {
    if (city.length >= 4 && hasWholeWord(hay, city)) {
      tags.add(city);
      if (tags.size >= 4) break;
    }
  }
  for (const ev of knownEvents) {
    const words = ev.event_name
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 5 && !GENERIC_EVENT_TOKENS.has(w));
    if (words.length >= 2 && words.filter((w) => hasWholeWord(hay, w)).length >= 2) {
      tags.add(ev.event_name.slice(0, 42));
      break;
    }
  }
  return { sport, tags: [...tags] };
}

export async function runNewsFetch(env: Env, sportFilter?: string): Promise<{ inserted: number; draftsQueued: number; checked: number; errors: string[] }> {
  let inserted = 0;
  let draftsQueued = 0;
  let checked = 0;
  const errors: string[] = [];
  const nowIso = new Date().toISOString();

  const knownEvents = await getEventRouteIndex(env.DB)
    .then(index => index.verifiedRows.map(row => ({
      event_name: row.event_name, sport: row.sport ?? "", city: row.city ?? "",
    }))).catch(() => []);
  const knownCities = [...new Set(knownEvents.map((e) => String(e.city ?? "").trim()).filter((c) => c.length >= 4 && !/multiple|tbc/i.test(c)))];

  const feeds = sportFilter && sportFilter !== "all"
    ? RSS_FEEDS.filter((f) => f.sport.toLowerCase() === sportFilter.toLowerCase())
    : RSS_FEEDS;
  const targetFeeds = feeds.length ? feeds : RSS_FEEDS;
  checked = targetFeeds.length;

  const settled = await Promise.allSettled(
    targetFeeds.map(async (feed) => {
      const resp = await fetch(feed.url, {
        headers: { "User-Agent": "MomentumIndiaBot/1.0 (+https://themomentumindia.com)" },
        signal: AbortSignal.timeout(8000),
      });
      if (!resp.ok) {
        throw new Error(`${feed.name}: HTTP ${resp.status}`);
      }
      const xml = await resp.text();
      return { feed, items: parseRssItems(xml) };
    }),
  );

  for (const entry of settled) {
    if (entry.status === "rejected") {
      errors.push(entry.reason instanceof Error ? entry.reason.message : String(entry.reason));
      continue;
    }
    const { feed, items } = entry.value;
    for (const item of items) {
      if (isOffTopicSportsGossip(`${item.title} ${item.summary}`)) continue;
      const norm = normalizeHeadline(item.title);
      if (!norm) continue;
      const exists = await env.DB
        .prepare("SELECT 1 FROM agent_news WHERE url = ? OR normalized_title = ? LIMIT 1")
        .bind(item.link, norm)
        .first()
        .catch(() => null);
      if (exists) continue;
      const pubIso = item.pubDate && !Number.isNaN(Date.parse(item.pubDate))
        ? new Date(item.pubDate).toISOString()
        : nowIso;
      const { sport: taggedSport, tags } = inferDraftMatchMeta(item.title, item.summary, feed.sport, knownCities, knownEvents);

      await env.DB
        .prepare(
          `INSERT INTO agent_news (sport, title, summary, source, url, published_at, sentiment, key_points, normalized_title, source_url, fetched_at, ingested_at)
           VALUES (?, ?, ?, ?, ?, ?, 'neutral', ?, ?, ?, ?, ?)`,
        )
        .bind(taggedSport, item.title, item.summary || null, feed.name, item.link, pubIso, JSON.stringify(tags), norm, feed.url, nowIso, nowIso)
        .run()
        .catch(() => {});
      inserted += 1;

      // Strictly stage RSS stories into Pending Desk drafts (status = 'pending' — NEVER auto-published live).
      const draftSlug = makeRssDraftSlug(item.title, item.link);
      const dupArticle = await env.DB
        .prepare(ARTICLE_DEDUPE_SQL)
        .bind(draftSlug, item.title)
        .first()
        .catch(() => null);
      if (!dupArticle) {
        const summaryText = (item.summary || "").trim();
        const dek = summaryText.slice(0, 280);
        const draftParas = [
          summaryText || `${item.title} (${feed.name}).`,
          `Source draft wired from ${feed.name} — review facts and add Desk reporting before publishing.`,
        ];
        const draftBody = draftParas.join("\n\n");
        const img = sportImage(taggedSport);
        const safeImg = img && img.startsWith("/img/") ? img : "/img/crowd.webp";
        await env.DB
          .prepare(
            `INSERT OR IGNORE INTO articles
             (slug, g, title, dek, body, paras, author, status, image, sport, standfirst, reporting_mode, sources, ingested_at)
             VALUES (?, ?, ?, ?, ?, ?, 'Momentum India Desk', 'pending', ?, ?, ?, 'rss-draft', ?, ?)`,
          )
          .bind(
            draftSlug,
            rssGroupForSport(taggedSport),
            item.title.slice(0, 200),
            dek,
            draftBody,
            JSON.stringify(draftParas),
            safeImg,
            taggedSport,
            tags.join(" · "),
            `${feed.name} (${item.link})`,
            nowIso,
          )
          .run()
          .catch(() => {});
        draftsQueued += 1;
      }
    }
  }

  await env.DB
    .prepare("INSERT INTO agent_logs (event, details, ingested_at) VALUES (?, ?, ?)")
    .bind("cron_news_fetch", JSON.stringify({ checked, inserted, draftsQueued, errors }), nowIso)
    .run()
    .catch(() => {});

  return { inserted, draftsQueued, checked, errors };
}

export async function runResultsFetch(env: Env): Promise<{ inserted: number; fixturesUpdated: number; checked: number; errors: string[] }> {
  let inserted = 0;
  let fixturesUpdated = 0;
  let checked = 0;
  const errors: string[] = [];
  const nowIso = new Date().toISOString();
  const nowMs = Date.now();
  const maxAgeMs = 4 * 24 * 60 * 60 * 1000;

  const insertResultRow = async (row: {
    sport: string;
    dateIst: string;
    headline: string;
    scoreText: string | null;
    source: string;
    url: string;
    publishedAt: string;
    sourceUrl: string;
  }) => {
    const norm = normalizeHeadline(row.headline);
    if (!norm || isMixedSportResultHeadline(row.headline) || isOffTopicSportsGossip(row.headline)) return false;
    const dup = await env.DB
      .prepare("SELECT 1 FROM results WHERE normalized_headline = ? AND date_ist = ? LIMIT 1")
      .bind(norm, row.dateIst)
      .first()
      .catch(() => null);
    if (dup) return false;
    await env.DB
      .prepare(
        `INSERT INTO results (sport, date_ist, headline, score_text, source, url, published_at, normalized_headline, source_url, fetched_at, ingested_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        row.sport,
        row.dateIst,
        row.headline.slice(0, 260),
        row.scoreText ? row.scoreText.slice(0, 160) : null,
        row.source.slice(0, 120),
        row.url.slice(0, 600),
        row.publishedAt,
        norm,
        row.sourceUrl.slice(0, 600),
        nowIso,
        nowIso,
      )
      .run();
    inserted += 1;
    return true;
  };

  // 1. Optional custom results feed URL
  const feedUrl = (env.RESULTS_FEED_URL ?? "").trim();
  if (feedUrl && /^https?:\/\//i.test(feedUrl)) {
    checked += 1;
    try {
      const resp = await fetch(feedUrl, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(8000) });
      if (resp.ok) {
        const data = (await resp.json()) as { results?: any[] };
        for (const r of data.results ?? []) {
          const headline = String(r.headline ?? "").trim().slice(0, 260);
          const dateIst = String(r.date_ist ?? nowIso.slice(0, 10)).slice(0, 10);
          if (!headline) continue;
          await insertResultRow({
            sport: String(r.sport ?? "Multi-sport"),
            dateIst,
            headline,
            scoreText: r.score_text ? String(r.score_text) : null,
            source: String(r.source ?? "Results Feed"),
            url: String(r.url ?? feedUrl),
            publishedAt: String(r.published_at ?? nowIso),
            sourceUrl: feedUrl,
          });
        }
      }
    } catch (err) {
      errors.push(`RESULTS_FEED_URL: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // 2. Promote verified Indian sports result headlines from recent publisher RSS wires (agent_news, 0 extra subrequests)
  try {
    const cutoffIso = new Date(nowMs - maxAgeMs).toISOString();
    const recentWire = await env.DB
      .prepare("SELECT sport, title, summary, source, url, published_at, source_url FROM agent_news WHERE published_at >= ? ORDER BY published_at DESC LIMIT 200")
      .bind(cutoffIso)
      .all<{ sport: string; title: string; summary: string | null; source: string; url: string; published_at: string; source_url: string | null }>();
    for (const w of recentWire.results ?? []) {
      const headline = String(w.title ?? "").trim();
      const summary = String(w.summary ?? "");
      if (!headline || headline.length < 10) continue;
      const full = `${headline} ${summary}`;
      if (isOffTopicSportsGossip(full) || isMixedSportResultHeadline(headline) || isPreviewOrNonResultHeadline(full)) continue;
      if (!hasIndiaSportsRelevance(full)) continue;
      const scoreText = extractLiteralResultScore(headline) || extractLiteralResultScore(summary);
      if (!scoreText && !hasOutcomeSignal(headline)) continue;
      const sport = classifyResultSportName(headline, summary);
      if (!sport) continue;
      const pubMs = Date.parse(String(w.published_at ?? ""));
      if (!Number.isFinite(pubMs) || nowMs - pubMs > maxAgeMs) continue;
      await insertResultRow({
        sport,
        dateIst: todayIst(new Date(pubMs)),
        headline,
        scoreText,
        source: String(w.source ?? "Wire Desk"),
        url: String(w.url ?? ""),
        publishedAt: new Date(pubMs).toISOString(),
        sourceUrl: String(w.source_url ?? w.url ?? ""),
      }).catch(() => false);
    }
  } catch (err) {
    errors.push(`WireResults: ${err instanceof Error ? err.message : String(err)}`);
  }

  // 3. Indian sports verified result headlines via Google News India RSS (Worker-safe subrequest budget)
  const resultFeeds = RESULT_GOOGLE_QUERIES.map((q) => ({
    label: q.label,
    url: `https://news.google.com/rss/search?q=${encodeURIComponent(q.query)}&hl=en-IN&gl=IN&ceid=IN:en`,
  }));
  checked += resultFeeds.length;
  const google=new Network();
  const gnewsSettled=await Promise.allSettled(resultFeeds.map(async f=>{
    const {text}=await google.request("rss",f.url);
    return {f,items:parseRssItems(text)};
  }));
  for (const entry of gnewsSettled) {
    if (entry.status === "rejected") {
      errors.push(entry.reason instanceof Error ? entry.reason.message : String(entry.reason));
      continue;
    }
    const { f, items } = entry.value;
    for (const item of items) {
      let sourceName = item.sourceName;
      let headline = item.title;
      if (item.title.includes(" - ")) {
        const parts = item.title.split(" - ");
        if (!sourceName && parts.length > 1) sourceName = parts[parts.length - 1].trim();
        headline = parts.slice(0, -1).join(" - ").trim();
      }
      if (!headline || headline.length < 10) continue;
      const full = `${headline} ${item.summary}`;
      if (isOffTopicSportsGossip(full) || isMixedSportResultHeadline(headline) || isPreviewOrNonResultHeadline(full)) continue;
      if (!hasIndiaSportsRelevance(full)) continue;
      const scoreText = extractLiteralResultScore(headline) || extractLiteralResultScore(item.summary);
      if (!scoreText && !hasOutcomeSignal(headline)) continue;
      const sport = classifyResultSportName(headline, item.summary);
      if (!sport) continue;
      if (!item.pubDate) continue;
      const pubMs = Date.parse(item.pubDate);
      if (!Number.isFinite(pubMs) || nowMs - pubMs > maxAgeMs) continue;
      const pubDateObj = new Date(pubMs);
      const dateIst = todayIst(pubDateObj);
      await insertResultRow({
        sport,
        dateIst,
        headline,
        scoreText,
        source: sourceName || "Wire Desk",
        url: item.link,
        publishedAt: pubDateObj.toISOString(),
        sourceUrl: f.url,
      }).catch(() => false);
    }
  }

  // 3. Free TheSportsDB ISL (league 4791) fixtures refresh (skip gracefully on HTTP 429)
  const key = (env.THESPORTSDB_API_KEY ?? "3").trim() || "3";
  try {
    if (new Date().getUTCMinutes()!==0 || new Date().getUTCHours()%6!==0) {
      const data = { events: await leagueFeed(new Network(),"4791",key) };
      for (const ev of data.events ?? []) {
        const extId = ev.idEvent ? `tsdb:${ev.idEvent}` : null;
        if (!extId || !ev.dateEvent || !ev.strHomeTeam || !ev.strAwayTeam) continue;
        const homeScore = ev.intHomeScore !== null && ev.intHomeScore !== undefined && ev.intHomeScore !== "" ? Number(ev.intHomeScore) : null;
        const awayScore = ev.intAwayScore !== null && ev.intAwayScore !== undefined && ev.intAwayScore !== "" ? Number(ev.intAwayScore) : null;
        const status = homeScore !== null && awayScore !== null ? "final" : "scheduled";
        await env.DB
          .prepare(
            `INSERT INTO fixtures (league, date, time, home, away, venue, home_score, away_score, status, ext_id, source, source_url, fetched_at, ingested_at)
             VALUES ('isl', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'TheSportsDB', 'https://www.thesportsdb.com', ?, ?)
             ON CONFLICT(ext_id) DO UPDATE SET
               date = excluded.date,
               time = excluded.time,
               home_score = excluded.home_score,
               away_score = excluded.away_score,
               status = excluded.status,
               fetched_at = excluded.fetched_at`,
          )
          .bind(
            String(ev.dateEvent).slice(0, 10),
            ev.strTime ? String(ev.strTime).slice(0, 8) : null,
            String(ev.strHomeTeam),
            String(ev.strAwayTeam),
            ev.strVenue ? String(ev.strVenue) : null,
            homeScore,
            awayScore,
            status,
            extId,
            nowIso,
            nowIso,
          )
          .run();
        fixturesUpdated += 1;
      }
    }
  } catch (err) {
    errors.push(`TheSportsDB: ${err instanceof Error ? err.message : String(err)}`);
  }

  if (inserted > 0) {
    invalidateResultsSnapshotCache();
  }
  if (inserted > 0 || fixturesUpdated > 0) {
    await pingDiscoveryHubs(env, ["/match-centre", "/live", "/feed.xml"], { pingWebSub: false }).catch(() => {});
  }

  await Promise.allSettled([
    env.DB
      .prepare("INSERT INTO feed_log (source, medals, fixtures, error, ingested_at) VALUES (?, 0, ?, ?, ?)")
      .bind("worker_cron", fixturesUpdated + inserted, errors.length ? errors.join("; ").slice(0, 500) : null, nowIso)
      .run(),
    env.DB
      .prepare("INSERT INTO agent_logs (event, details, ingested_at) VALUES (?, ?, ?)")
      .bind("cron_results_fetch", JSON.stringify({ checked, inserted, fixturesUpdated, errors }), nowIso)
      .run(),
  ]);

  return { inserted, fixturesUpdated, checked, errors };
}

export async function dispatchMatchCentre(
  env: Env,
  opts?: { force?: boolean; sport?: string },
): Promise<{
  news: { inserted: number; draftsQueued: number; checked: number; errors: string[] };
  results: { inserted: number; fixturesUpdated: number; checked: number; errors: string[]; skipped?: boolean };
}> {
  let runResults = Boolean(opts?.force);
  if (!runResults) {
    const lastRes = await env.DB
      .prepare("SELECT ingested_at FROM agent_logs WHERE event = 'cron_results_fetch' ORDER BY id DESC LIMIT 1")
      .first<{ ingested_at?: string | null }>()
      .catch(() => null);
    const lastMs = lastRes?.ingested_at ? Date.parse(lastRes.ingested_at) : 0;
    if (!Number.isFinite(lastMs) || Date.now() - lastMs >= 25 * 60 * 1000) {
      runResults = true;
    }
  }
  const [newsRes, resultsRes] = await Promise.all([
    runNewsFetch(env, opts?.sport),
    runResults
      ? runResultsFetch(env)
      : Promise.resolve({ inserted: 0, fixturesUpdated: 0, checked: 0, errors: [] as string[], skipped: true }),
  ]);
  return { news: newsRes, results: resultsRes };
}

export async function runRetentionCleanup(env: Env): Promise<void> {
  await Promise.all([
    env.DB.prepare("DELETE FROM web_vitals WHERE created_at < datetime('now', '-90 days')").run().catch(() => {}),
    env.DB.prepare("DELETE FROM agent_logs WHERE created_at < datetime('now', '-90 days')").run().catch(() => {}),
    env.DB.prepare("DELETE FROM feed_log WHERE created < datetime('now', '-90 days')").run().catch(() => {}),
  ]);
}

export async function runEventSourceWatcher(env: Env): Promise<{
  runId: string;
  checked: number;
  degraded: number;
}> {
  const nowIso = new Date().toISOString();
  const runId = `cf-${Date.now()}`;
  const lastRun = await env.DB.prepare("SELECT COALESCE(MAX(run_number), 0) AS n FROM events_watcher_runs").first<{ n: number }>();
  const runNumber = Number(lastRun?.n ?? 0) + 1;

  const evRows = await env.DB
    .prepare("SELECT event_id, official_event_url FROM events_2026 WHERE event_id LIKE 'v-%' AND official_event_url IS NOT NULL ORDER BY last_verified_at ASC LIMIT 12")
    .all<{ event_id: string; official_event_url: string }>();

  let checked = 0;
  let degraded = 0;
  const degradedUrls: string[] = [];

  for (const row of evRows.results ?? []) {
    const src = (row.official_event_url ?? "").trim();
    if (!/^https?:\/\//i.test(src)) continue;
    checked += 1;
    let ok = false;
    let errText: string | null = null;
    try {
      const resp = await fetch(src, { method: "HEAD", redirect: "follow" });
      ok = resp.ok || resp.status === 405 || resp.status === 403;
      if (!ok) errText = `HTTP ${resp.status}`;
    } catch (err) {
      errText = err instanceof Error ? err.message : String(err);
    }

    if (ok) {
      await env.DB
        .prepare(
          `INSERT INTO event_source_health (source_url, last_success_at, consecutive_failures, state, last_checked_at, last_error)
           VALUES (?, ?, 0, 'ok', ?, NULL)
           ON CONFLICT(source_url) DO UPDATE SET last_success_at = excluded.last_success_at, consecutive_failures = 0, state = 'ok', last_checked_at = excluded.last_checked_at, last_error = NULL`,
        )
        .bind(src, nowIso, nowIso)
        .run()
        .catch(() => {});
    } else {
      degraded += 1;
      degradedUrls.push(src);
      await env.DB
        .prepare(
          `INSERT INTO event_source_health (source_url, last_success_at, consecutive_failures, state, last_checked_at, last_error)
           VALUES (?, NULL, 1, 'degraded', ?, ?)
           ON CONFLICT(source_url) DO UPDATE SET consecutive_failures = consecutive_failures + 1, state = 'degraded', last_checked_at = excluded.last_checked_at, last_error = excluded.last_error`,
        )
        .bind(src, nowIso, errText)
        .run()
        .catch(() => {});
    }
  }

  const finishedIso = new Date().toISOString();
  await env.DB
    .prepare(
      `INSERT INTO events_watcher_runs (run_id, run_number, started_at, finished_at, sources_checked, degraded_sources, summary_json)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(runId, runNumber, nowIso, finishedIso, checked, JSON.stringify(degradedUrls), JSON.stringify({ checked, degraded }))
    .run()
    .catch(() => {});

  return { runId, checked, degraded };
}

const KNOWN_INDIAN_CITY_STATES: readonly { city: string; state: string; tokens: readonly string[] }[] = [
  { city: "Mumbai", state: "Maharashtra", tokens: ["mumbai", "wankhede", "brabourne", "dy patil", "navi mumbai", "andheri", "cooperage"] },
  { city: "Bengaluru", state: "Karnataka", tokens: ["bengaluru", "bangalore", "chinnaswamy", "kanteerava"] },
  { city: "Kolkata", state: "West Bengal", tokens: ["kolkata", "eden gardens", "salt lake", "vivekananda yuba", "kishore bharati"] },
  { city: "Chennai", state: "Tamil Nadu", tokens: ["chennai", "chidambaram", "chepauk", "nehru stadium, chennai", "radhakrishnan"] },
  { city: "Hyderabad", state: "Telangana", tokens: ["hyderabad", "uppal", "rajiv gandhi", "gachibowli"] },
  { city: "New Delhi", state: "Delhi", tokens: ["new delhi", "delhi", "arun jaitley", "feroz shah", "jawaharlal nehru stadium", "indira gandhi"] },
  { city: "Pune", state: "Maharashtra", tokens: ["pune", "balewadi", "mca stadium"] },
  { city: "Ahmedabad", state: "Gujarat", tokens: ["ahmedabad", "narendra modi stadium", "transstadia", "eka arena"] },
  { city: "Kochi", state: "Kerala", tokens: ["kochi", "cochin", "kaloor"] },
  { city: "Kozhikode", state: "Kerala", tokens: ["kozhikode", "calicut", "ems corporation"] },
  { city: "Thiruvananthapuram", state: "Kerala", tokens: ["thiruvananthapuram", "trivandrum", "greenfield"] },
  { city: "Bhubaneswar", state: "Odisha", tokens: ["bhubaneswar", "kalinga"] },
  { city: "Cuttack", state: "Odisha", tokens: ["cuttack", "barabati"] },
  { city: "Guwahati", state: "Assam", tokens: ["guwahati", "barsapara", "sarusajai", "indira gandhi athletic"] },
  { city: "Margao", state: "Goa", tokens: ["margao", "fatorda", "goa", "bambolim"] },
  { city: "Jamshedpur", state: "Jharkhand", tokens: ["jamshedpur", "jrd tata", "keenan"] },
  { city: "Ranchi", state: "Jharkhand", tokens: ["ranchi", "jsca"] },
  { city: "Jaipur", state: "Rajasthan", tokens: ["jaipur", "sawai mansingh"] },
  { city: "Lucknow", state: "Uttar Pradesh", tokens: ["lucknow", "ekana", "atal bihari"] },
  { city: "Mohali", state: "Punjab", tokens: ["mohali", "mullanpur", "new chandigarh", "is bindra"] },
  { city: "Chandigarh", state: "Chandigarh", tokens: ["chandigarh"] },
  { city: "Shillong", state: "Meghalaya", tokens: ["shillong", "jln shillong", "polo ground"] },
  { city: "Imphal", state: "Manipur", tokens: ["imphal", "khuman lampak"] },
  { city: "Aizawl", state: "Mizoram", tokens: ["aizawl", "lammual", "rajiv gandhi stadium, aizawl"] },
  { city: "Indore", state: "Madhya Pradesh", tokens: ["indore", "holkar"] },
  { city: "Dharamsala", state: "Himachal Pradesh", tokens: ["dharamsala", "dharamshala", "hpca"] },
  { city: "Visakhapatnam", state: "Andhra Pradesh", tokens: ["visakhapatnam", "vizag", "aca-vdca"] },
  { city: "Raipur", state: "Chhattisgarh", tokens: ["raipur", "shaheed veer narayan"] },
  { city: "Siliguri", state: "West Bengal", tokens: ["siliguri", "kanchanjunga"] },
  { city: "Srinagar", state: "Jammu and Kashmir", tokens: ["srinagar", "bakshi"] },
  { city: "Darbhanga", state: "Bihar", tokens: ["darbhanga"] },
  { city: "Patna", state: "Bihar", tokens: ["patna", "moin-ul-haq", "patliputra"] },
  { city: "Rajgir", state: "Bihar", tokens: ["rajgir"] },
];

const INDIAN_TSDB_LEAGUES: readonly { id: string; level: string; category: string }[] = [
  { id: "4791", level: "National", category: "Team Sports & Leagues" },
  { id: "4460", level: "International", category: "Team Sports & Leagues" },
  { id: "4792", level: "National", category: "Team Sports & Leagues" },
  { id: "4973", level: "National", category: "Team Sports & Leagues" },
];

function resolveIndianLocationFromHints(...hints: (string | null | undefined)[]): { city: string; state: string } | null {
  const joined = hints.filter(Boolean).join(" ").toLowerCase();
  if (!joined) return null;
  for (const loc of KNOWN_INDIAN_CITY_STATES) {
    if (loc.tokens.some((tok) => joined.includes(tok))) {
      return { city: loc.city, state: loc.state };
    }
  }
  return null;
}

function toDbEventStatus(live: string): string {
  if (live === "ongoing") return "ONGOING";
  if (live === "upcoming") return "UPCOMING";
  if (live === "completed") return "COMPLETED";
  return "UPCOMING";
}

export async function runAutomatedEventsSync(env: Env, network?:Network): Promise<{
  statusUpdated: number;
  discovered: number;
  inserted: number;
  updated: number;
  errors: string[];
}> {
  const today = todayIst();
  const nowIso = new Date().toISOString();
  let statusUpdated = 0;
  let discovered = 0;
  let inserted = 0;
  let updated = 0;
  const changedUrls: string[] = [];
  const errors: string[] = [];

  // 1. Continuously roll over UPCOMING -> ONGOING -> COMPLETED directly in D1
  try {
    const {rows,revision}=await currentEventRows(env.DB);
    for (const row of rows) {
      if (!isVerifiedEventRow(row)||row.date_precision!=="EXACT"||!row.start_date||["POSTPONED","CANCELLED","COMPLETED"].includes(String(row.event_status))) continue;
      const live = liveStatus(row as any, today);
      if (live === "tba" || (live==="completed" && (row.end_date||row.start_date)>=addDaysIso(today,-2))) continue;
      const targetStatus = toDbEventStatus(live);
      if (targetStatus !== row.event_status) {
        const result=await env.DB
          .prepare("UPDATE events_2026 SET event_status = ?, status_changed_at = ? WHERE event_id = ? AND event_status=?")
          .bind(targetStatus, nowIso, String(row.event_id),row.event_status)
          .run();
        if(result.meta?.changes){
          Object.assign(row,{event_status:targetStatus,status_changed_at:nowIso});
          statusUpdated += 1;
        }
      }
    }
    if(statusUpdated && revision!==undefined)await publish(env.DB,"events",revision+statusUpdated,JSON.stringify(rows));
  } catch (err) {
    errors.push(`status_rollover: ${err instanceof Error ? err.message : String(err)}`);
  }

  // Helper to upsert one verified external Indian competition without admin approval
  const upsertVerifiedEvent = async (item: {
    event_id: string;
    event_name: string;
    sport: string;
    sport_category: string;
    competition_level: string;
    start_date: string;
    end_date: string;
    city: string;
    state: string;
    venue: string | null;
    organizer: string;
    official_event_url: string;
    source_urls: string;
    description: string | null;
    prize_pool?: string | null;
    fee?: string | null;
    watch_url?: string | null;
    registration_url?: string | null;
  }) => {
    const cleanName = item.event_name.trim().slice(0, 180);
    if (["39th-national-games-of-india-2027-meghalaya","61st-national-cross-country-championships-2027-ranchi","54th-hfi-senior-mens-national-handball-championship-2026-kurukshetra"].includes(eventCanonicalPath(item).slice(8)))return;
    if (!cleanName || !/^\d{4}-\d{2}-\d{2}$/.test(item.start_date)) return;
    const dupByNameDate = await env.DB
      .prepare(
        "SELECT event_id FROM events_2026 WHERE LOWER(event_name) = LOWER(?) AND start_date = ? AND event_id != ? LIMIT 1",
      )
      .bind(cleanName, item.start_date, item.event_id)
      .first()
      .catch(() => null);
    if (dupByNameDate) return;

    const stateNorm = normalizeIndianState(item.state) ?? item.state;
    const district = inferDistrict(item.city, stateNorm);
    const cityTier = inferCityTier(item.city, stateNorm, "India") ?? "tier_2";
    const status = toDbEventStatus(
      liveStatus({ start_date: item.start_date, end_date: item.end_date, date_precision: "EXACT" } as any, today),
    );
    const preExisting = await env.DB
      .prepare("SELECT 1 FROM events_2026 WHERE event_id = ? LIMIT 1")
      .bind(item.event_id)
      .first()
      .catch(() => null);

    if (preExisting) return;
    await env.DB
      .prepare(
        `INSERT INTO events_2026 (
           event_id, event_name, official_event_name, sport, sport_category,
           competition_level, para_sport, international_or_domestic,
           start_date, end_date, date_precision, date_status,
           country, state_or_union_territory, city, district, city_tier, venue,
           organizer, event_description, official_event_url, registration_url, watch_url,
           price_or_registration_fee, prize_pool, source_urls, verification_status,
           last_verified_at, event_status, follow_or_participate, recurring_event,
           data_completeness, last_updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, 'EXACT', 'CONFIRMED', 'India', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'CONFIRMED', ?, ?, ?, 1, 0.85, ?)
         ON CONFLICT(event_id) DO NOTHING`,
      )
      .bind(
        item.event_id,
        cleanName,
        cleanName,
        item.sport,
        item.sport_category,
        item.competition_level,
        item.competition_level === "International" ? "International" : "Domestic",
        item.start_date,
        item.end_date,
        stateNorm,
        item.city,
        district,
        cityTier,
        item.venue,
        item.organizer,
        item.description,
        item.official_event_url,
        item.registration_url ?? null,
        item.watch_url ?? null,
        item.fee ?? null,
        item.prize_pool ?? null,
        item.source_urls,
        nowIso,
        status,
        item.registration_url ? "both" : "follow",
        nowIso,
      )
      .run();

    if (preExisting) updated += 1;
    else inserted += 1;
    changedUrls.push(eventCanonicalPath({ event_id: item.event_id, event_name: cleanName }));
  };

  // 2a. Optional verified JSON events feed (env.EVENTS_FEED_URL)
  const eventsFeedUrl = (env.EVENTS_FEED_URL ?? "").trim();
  if (eventsFeedUrl && /^https?:\/\//i.test(eventsFeedUrl)) {
    try {
      const resp = await fetch(eventsFeedUrl, { headers: { Accept: "application/json" } });
      if (resp.ok) {
        const data = (await resp.json()) as { events?: any[] };
        for (const ev of (data.events ?? []).slice(0, 50)) {
          const name = String(ev.event_name ?? "").trim();
          const sport = String(ev.sport ?? "").trim();
          const start = String(ev.start_date ?? "").slice(0, 10);
          const end = String(ev.end_date ?? start).slice(0, 10);
          const city = String(ev.city ?? "").trim();
          const state = normalizeIndianState(String(ev.state_or_union_territory ?? ev.state ?? "").trim());
          const srcUrl = String(ev.official_event_url ?? eventsFeedUrl).trim();
          if (!name || !sport || !/^\d{4}-\d{2}-\d{2}$/.test(start) || !city || !state) continue;
          discovered += 1;
          const id = `v-feed-${fnvHashHex(`${name}|${start}|${city}`).slice(0, 10)}`;
          await upsertVerifiedEvent({
            event_id: id,
            event_name: name,
            sport,
            sport_category: String(ev.sport_category ?? "National Championships"),
            competition_level: String(ev.competition_level ?? "National"),
            start_date: start,
            end_date: /^\d{4}-\d{2}-\d{2}$/.test(end) ? end : start,
            city,
            state,
            venue: ev.venue ? String(ev.venue).slice(0, 160) : null,
            organizer: String(ev.organizer ?? "Verified National Calendar").slice(0, 140),
            official_event_url: /^https?:\/\//i.test(srcUrl) ? srcUrl : eventsFeedUrl,
            source_urls: JSON.stringify([/^https?:\/\//i.test(srcUrl) ? srcUrl : eventsFeedUrl]),
            description: ev.event_description ? String(ev.event_description).slice(0, 600) : null,
            prize_pool: ev.prize_pool ? String(ev.prize_pool).slice(0, 100) : null,
            fee: ev.price_or_registration_fee ? String(ev.price_or_registration_fee).slice(0, 120) : null,
            watch_url: ev.watch_url && /^https?:\/\//i.test(String(ev.watch_url)) ? String(ev.watch_url) : null,
            registration_url: ev.registration_url && /^https?:\/\//i.test(String(ev.registration_url)) ? String(ev.registration_url) : null,
          });
        }
      }
    } catch (err) {
      errors.push(`EVENTS_FEED_URL: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // 2b. Public verified Indian league schedule via TheSportsDB (isolated per league with timeout)
  const tsdbKey = (env.THESPORTSDB_API_KEY ?? "123").trim() || "123";
  if(network)for (const league of INDIAN_TSDB_LEAGUES) {
    let events;
    try { events=await leagueFeed(network,league.id,tsdbKey) }
    catch(err){errors.push("TheSportsDB("+league.id+"): "+err);continue}
    for (const ev of events.slice(0, 12)) {
      const idEvent = String(ev.idEvent ?? "").trim();
      const title = String(ev.strEvent ?? "").trim();
      const dateEvent = String(ev.dateEvent ?? "").slice(0, 10);
      if (!idEvent || !title || !/^\d{4}-\d{2}-\d{2}$/.test(dateEvent)) continue;
      const country = String(ev.strCountry ?? "").trim();
      if (country && !country.toLowerCase().includes("india")) continue;
      const loc = resolveIndianLocationFromHints(ev.strCity, ev.strVenue);
      if (!loc) continue;
      discovered += 1;
      const rawSport = String(ev.strSport ?? "Multi-sport").trim();
      const sport = rawSport.toLowerCase() === "soccer" ? "Football" : rawSport;
      const officialUrl = `https://www.thesportsdb.com/event/${encodeURIComponent(idEvent)}`;
      await upsertVerifiedEvent({
        event_id: `v-tsdb-${idEvent}`,
        event_name: `${ev.strLeague ? `${ev.strLeague}: ` : ""}${title}`,
        sport,
        sport_category: league.category,
        competition_level: league.level,
        start_date: dateEvent,
        end_date: dateEvent,
        city: loc.city,
        state: loc.state,
        venue: ev.strVenue ? String(ev.strVenue).slice(0, 160) : null,
        organizer: String(ev.strLeague ?? "TheSportsDB Verified Schedule").slice(0, 140),
        official_event_url: officialUrl,
        source_urls: JSON.stringify([officialUrl]),
        description: ev.strLeague ? `${title} in ${ev.strLeague} (${loc.city}, ${loc.state}).` : null,
      }).catch(error => errors.push(`TheSportsDB(${league.id}): ${String(error)}`));
    }
  }

  if (statusUpdated > 0 || inserted > 0 || updated > 0) {
    await purgeAfterMutation();
    await pingDiscoveryHubs(
      env,
      [...changedUrls, "/live", "/events", "/major-events", "/feed.xml", "/sitemap-events.xml"],
      { pingWebSub: statusUpdated > 0 || inserted > 0 },
    ).catch(() => {});
  }

  await env.DB
    .prepare(
      `INSERT INTO events_sync_audit (source, discovered_count, inserted_count, updated_count, status, error_message, executed_at)
       VALUES ('worker_auto_sync', ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      discovered,
      inserted,
      statusUpdated + updated,
      errors.length ? "partial" : "ok",
      errors.length ? errors.join("; ").slice(0, 500) : null,
      nowIso,
    )
    .run()
    .catch(() => {});

  return { statusUpdated, discovered, inserted, updated, errors };
}

export async function runDailyEmailAutomations(env: Env, now = new Date()): Promise<{
  remindersSent: number;
  digestSent: number;
}> {
  const rem = await runFollowedEventReminders48h(env, { now, remainingQuota: BATCH_EMAIL_LIMIT });
  const remainingQuota = Math.max(0, BATCH_EMAIL_LIMIT - rem.sent);
  const digest = await runWeeklyBriefingDigest(env, { now, remainingQuota });
  return { remindersSent: rem.sent, digestSent: digest.sent };
}

export async function runScheduledCron(cronExpr: string, env: Env): Promise<void> {
  if (cronExpr === "*/15 * * * *") {
    await Promise.allSettled([dispatchMatchCentre(env)]);
    return;
  }
  if (cronExpr === "0 */6 * * *" || cronExpr === "0 */2 * * *") {
    const network = new Network();
    let shouldInvalidate = false;

    try {
      const kiyg = await syncKiygOfficial(env);
      if (kiyg.ok) shouldInvalidate = true;
    } catch (err) {
      console.warn("KIYG sync error:", err);
    }

    try {
      const sync = await runAutomatedEventsSync(env, network);
      if (sync.errors.length) console.warn(sync.errors);
      if (sync.statusUpdated || sync.inserted || sync.updated) shouldInvalidate = true;
    } catch (err) {
      console.warn("Automated events sync error:", err);
    }

    try {
      await sweep(env, "", network);
    } catch (err) {
      console.warn("Poller sweep error:", err);
    }

    if (shouldInvalidate) {
      await invalidate(env).catch(console.error);
    }
    return;
  }
  if (cronExpr === "0 0 * * *") {
    await Promise.allSettled([runRetentionCleanup(env), runDailyEmailAutomations(env)]);
    return;
  }
  if (cronExpr === "0 2 * * 0" || cronExpr === "30 2 * * 0") {
    await Promise.allSettled([runWeeklyBriefingDigest(env, { force: true })]);
    return;
  }
  if (cronExpr === "0 6 * * 1") {
    await Promise.allSettled([runNewsFetch(env)]);
    return;
  }
  await Promise.allSettled([runAutomatedEventsSync(env), runNewsFetch(env)]);
}
