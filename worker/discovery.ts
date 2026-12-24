import { PUBLIC_ARTICLE_WHERE, decodeHtmlEntities } from "../shared/article-guards";
import { ARTICLES } from "../client/src/data";
import { OPEN_FACILITIES, isIndexableFacility } from "../client/src/data/rise";
import {
  CORE_STATIC_SITEMAP_PATHS,
  LEGACY,
  NOINDEX_STATIC_PATHS,
  indexablePeopleSlugs,
  isEditorialArticle,
} from "../client/src/lib/seo";
import { isIndexableAthlete } from "../shared/athlete-seo";
import { editorialImage } from "../client/src/lib/editorial";
import { clipSeoText, eventCanonicalPath } from "../shared/events-directory";
import { activeEvent, contentTimestamp, searchHubs, sitemapEvents, sportKey } from "../shared/search-policy";
import { localPlaceSummary } from "../shared/events-hubs";
import { eventBrief, phase, tier, type CoveredEvent } from "../shared/coverage";
import { todayIst } from "../shared/time-ist";
import { SITE_NAME, SITE_ORIGIN } from "../shared/brand";
import { indexNowKeyFor } from "./notify";
import { getKiygMeta } from "./khelo-india";
import { sharedRows } from "./snapshots";
import { getEventsSnapshot } from "./cache";
import type { Env } from "./types";

export function escapeText(value: string) {
  return String(value).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "").replace(/&/g, "&amp;")
    .replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

interface Story {
  slug: string; title: string; published_at: string; updated_at?: string;
  dek?: string; image?: string; sport?: string; seeded?: boolean;
}

function timestamp(value: string, now: number) {
  const raw = value.length === 10 ? value + "T00:00:00+05:30" : value;
  return Date.parse(contentTimestamp(raw, now) ?? "");
}

function maxIsoDate(values: (string | undefined)[]): string | undefined {
  let best = "";
  let bestMs = 0;
  for (const v of values) {
    if (!v) continue;
    const ms = Date.parse(v);
    if (Number.isFinite(ms) && ms > bestMs) {
      bestMs = ms;
      best = v;
    }
  }
  return best || undefined;
}

function toIstOffsetIso(raw?: string | null, now = Date.now()): string | undefined {
  const utc = contentTimestamp(raw, now);
  if (!utc) return undefined;
  return new Date(Date.parse(utc) + 330 * 60000).toISOString().replace("Z", "+05:30");
}

function storyEdit(s: Story, now = Date.now()) {
  if (s.seeded) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(s.published_at)) {
      return toIstOffsetIso(s.published_at + "T00:00:00+05:30", now);
    }
    return toIstOffsetIso(s.published_at, now);
  }
  const published = toIstOffsetIso(s.published_at, now);
  const updated = toIstOffsetIso(s.updated_at, now);
  return updated && (!published || updated >= published) ? updated : published;
}

export function mergeNews(rows: Story[], now = Date.now()): Story[] {
  const bySlug = new Map(rows.map(row => [row.slug, row]));
  for (const article of ARTICLES) {
    bySlug.delete(article.slug);
    if (isEditorialArticle(article)) {
      bySlug.set(article.slug, { slug: article.slug, title: article.title, published_at: article.date, dek: article.dek || article.body, image: article.img, seeded: true });
    }
  }
  return [...bySlug.values()].filter(row => /^[\w-]+$/.test(row.slug))
    .map(row => ({ row, time: timestamp(row.published_at, now) }))
    .filter(({ time }) => time <= now)
    .sort((a, b) => b.time - a.time)
    .map(({ row }) => row);
}

type PublishedStory = Story & { published_seconds: number | null; excerpt: string };

// Reuse the same publication-guarded projection across sitemaps, feeds and
// per-event news. A scheduled story can become visible without a DB write.
export async function publishedStories(env: Env): Promise<PublishedStory[]> {
  const query = `SELECT slug, title, published_at, updated_at, image, sport, dek,
    unixepoch(published_at) AS published_seconds, substr(body,1,300) AS excerpt
    FROM articles WHERE ${PUBLIC_ARTICLE_WHERE}`;
  const { rows } = await sharedRows(env.DB, "stories", async () => {
    const result = await env.DB.prepare(query + " ORDER BY published_at DESC LIMIT 5001").all<PublishedStory>();
    return result.results ?? [];
  });
  if (rows.length > 5000) {
    // Future-dated items must not displace entries from the original window.
    const result = await env.DB.prepare(query + " AND datetime(published_at) <= datetime('now') ORDER BY published_at DESC LIMIT 5000")
      .all<PublishedStory>();
    return result.results ?? [];
  }
  const now = Math.floor(Date.now() / 1000);
  return rows.filter(row => row.published_seconds != null && row.published_seconds <= now);
}

export async function newsRows(env: Env) {
  const stories = await publishedStories(env);
  return mergeNews(stories.map(({ excerpt, published_seconds, ...story }) => ({ ...story, dek: story.dek || excerpt })));
}

function xml(body: string, rss = false) {
  return new Response('<?xml version="1.0" encoding="UTF-8"?>\n' + body, {
    headers: {
      "Content-Type": (rss ? "application/rss+xml" : "application/xml") + "; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      ...(rss ? {
        "X-Robots-Tag": "max-image-preview:large",
        Link: '<' + SITE_ORIGIN + '/feed.xml>; rel="alternate"; type="application/rss+xml"',
      } : {}),
    },
  });
}

const urlset = '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';
function newsUrl(s: Story) { return SITE_ORIGIN + "/news/" + s.slug; }

function lastmod(iso?: string) {
  return iso ? "<lastmod>" + iso + "</lastmod>" : "";
}

export function newsSitemap(rows: Story[], now = Date.now()) {
  const items = rows.filter(row => {
    const ms = timestamp(row.published_at, now);
    return Number.isFinite(ms) && ms <= now && ms >= now - 48 * 3600000;
  }).slice(0, 1000).map(row => {
    const pubIso = toIstOffsetIso(
      row.published_at.length === 10 ? row.published_at + "T00:00:00+05:30" : row.published_at,
      now,
    ) || contentTimestamp(row.published_at, now) || row.published_at;
    return '<url><loc>' + escapeText(newsUrl(row)) + '</loc>' + lastmod(storyEdit(row, now)) +
      '<news:news><news:publication><news:name>' + SITE_NAME +
      '</news:name><news:language>en</news:language></news:publication><news:publication_date>' +
      escapeText(pubIso) + '</news:publication_date><news:title>' +
      escapeText(row.title) + '</news:title></news:news></url>';
  });
  return xml(urlset + ' xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n' + items.join("\n") + '\n</urlset>');
}

export async function searchEvents(env: Env) {
  const snap = await getEventsSnapshot(env.DB);
  return snap.verifiedRows as unknown as CoveredEvent[];
}

function feedItem(title: string, url: string, description: string, image: string, date: string, category: string) {
  const link = escapeText(url);
  return '<item><title>' + escapeText(decodeHtmlEntities(title)) + '</title><link>' + link +
    '</link><guid isPermaLink="true">' + link + '</guid><pubDate>' + new Date(date).toUTCString() +
    '</pubDate><description>' + escapeText(clipSeoText(decodeHtmlEntities(description) || title, 300)) +
    '</description><category>' + escapeText(category) + '</category><media:content medium="image" type="image/webp" url="' +
    escapeText(SITE_ORIGIN + image) + '"/></item>';
}

export async function liveEventsFeed(env: Env, path = "/feed.xml") {
  const [news, events] = await Promise.all([newsRows(env), searchEvents(env)]);
  const today = todayIst();
  // Day-only archive entries have no publication instant for an RFC 822 pubDate.
  const stories = news.filter(s => contentTimestamp(s.published_at)).slice(0, 30).map(s =>
    feedItem(s.title, newsUrl(s), s.dek || s.title, editorialImage(s.title, s.image, s.sport),
      contentTimestamp(s.published_at)!, "Indian sports news"));
  const updates = events.filter(e => activeEvent(e, today) && tier(e) && contentTimestamp(e.data_verified_at))
    .sort((a, b) => Number(phase(b, today) === "ongoing") - Number(phase(a, today) === "ongoing") ||
      (a.start_date || "9999").localeCompare(b.start_date || "9999"))
    .slice(0, 20).map(e => feedItem(e.event_name, SITE_ORIGIN + eventCanonicalPath(e),
      eventBrief(e, today).description, editorialImage(e.event_name, null, e.sport),
      contentTimestamp(e.data_verified_at)!, "Event update"));
  return xml('<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/"><channel>' +
    '<title>' + SITE_NAME + '</title><link>' + SITE_ORIGIN + '/</link>' +
    '<description>Indian sports news, live competitions and tournament updates</description><language>en-IN</language>' +
    '<atom:link rel="hub" href="https://pubsubhubbub.appspot.com/" />' +
    '<atom:link rel="self" href="' + SITE_ORIGIN + path + '" type="application/rss+xml" />\n' +
    [...stories, ...updates].join("\n") + '\n</channel></rss>', true);
}

const redirects = new Set(LEGACY.map(([from]) => from));

async function qualifiedRosterSlugs(env: Env): Promise<string[]> {
  try {
    if (!env.ASSETS?.fetch) return [];
    const res = await env.ASSETS.fetch(new URL("/roster-meta/indexable.json", SITE_ORIGIN));
    if (!res.ok) return [];
    const parsed = await res.json();
    return Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === "string" && /^[\w-]+$/.test(s)) : [];
  } catch {
    return [];
  }
}

async function qualifiedDbAthleteSlugs(env: Env): Promise<string[]> {
  try {
    const res = await env.DB.prepare("SELECT slug, bio, tagline, is_team FROM athletes").all<{
      slug: string; bio?: string | null; tagline?: string | null; is_team?: number;
    }>();
    return (res.results ?? [])
      .filter((a) => a.slug && isIndexableAthlete({
        slug: a.slug, bio: a.bio, tagline: a.tagline, isTeam: a.is_team, verifiedDbBio: true,
      }))
      .map((a) => a.slug);
  } catch {
    return [];
  }
}

export async function discovery(path: string, env: Env): Promise<Response | null> {
  const indexKey = indexNowKeyFor(env);
  if (indexKey && path === `/${indexKey}.txt`) {
    return new Response(indexKey, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=86400" } });
  }
  if (path === "/robots.txt") return new Response([
    "User-agent: *",
    "Allow: /",
    "Disallow: /admin",
    "Sitemap: " + SITE_ORIGIN + "/sitemap.xml",
    "Sitemap: " + SITE_ORIGIN + "/news-sitemap.xml",
    "",
  ].join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });

  if (["/feed.xml", "/rss.xml", "/news.xml"].includes(path)) return liveEventsFeed(env, path);
  if (path === "/sitemap-news.xml" || path === "/news-sitemap.xml") return newsSitemap(await newsRows(env));
  const main = path === "/sitemap.xml";
  if (!main && !["/sitemap-core.xml", "/sitemap-events.xml", "/sitemap-athletes.xml"].includes(path)) return null;
  const urls = new Map<string, string | undefined>();
  const add = (route: string, date?: string) => {
    if (redirects.has(route) || NOINDEX_STATIC_PATHS.has(route) || urls.has(route)) return;
    urls.set(route, date);
  };
  const now = Date.now();
  if (path !== "/sitemap-athletes.xml") {
    const today = todayIst();
    const [events, news, kiygMeta] = await Promise.all([
      searchEvents(env),
      main || path === "/sitemap-core.xml" ? newsRows(env) : Promise.resolve([] as Story[]),
      main || path === "/sitemap-core.xml" ? getKiygMeta(env.DB) : Promise.resolve(null),
    ]);
    const kiygMod = toIstOffsetIso(kiygMeta?.last_synced_at, now);
    const latestEventMod = maxIsoDate(events.map((e) => toIstOffsetIso(e.data_verified_at, now)));
    const latestActiveEventMod = maxIsoDate(events.filter((e) => activeEvent(e, today)).map((e) => toIstOffsetIso(e.data_verified_at, now))) || latestEventMod;
    const latestNewsMod = maxIsoDate(news.map((s) => storyEdit(s, now)));
    const hubLastmod = (route: string): string | undefined => {
      if (route === "/" || route === "/live" || route === "/match-centre") return maxIsoDate([latestActiveEventMod, latestNewsMod, kiygMod]);
      if (route === "/khelo-india-medal-tally") return kiygMod;
      if (route === "/news") return latestNewsMod;
      if (route === "/events" || route === "/major-events" || route === "/local-events") return latestEventMod;
      if (route === "/games/asian-games/aichi-nagoya-2026") {
        return maxIsoDate(events.filter((e) => /aichi.?nagoya|asian games 2026/i.test(e.event_name) && !/para/i.test(e.event_name)).map((e) => toIstOffsetIso(e.data_verified_at, now)));
      }
      if (route === "/games/commonwealth-games/glasgow-2026") {
        return maxIsoDate(events.filter((e) => /glasgow.*commonwealth|commonwealth.*glasgow/i.test(e.event_name)).map((e) => toIstOffsetIso(e.data_verified_at, now)));
      }
      if (route === "/games/asian-para-games-2026") {
        return maxIsoDate(events.filter((e) => /asian para games 2026/i.test(e.event_name)).map((e) => toIstOffsetIso(e.data_verified_at, now)));
      }
      if (route === "/facilities" || route.startsWith("/facilities/")) {
        return toIstOffsetIso("2026-10-08T00:00:00+05:30", now);
      }
      return undefined;
    };

    if (main || path === "/sitemap-core.xml") {
      for (const route of CORE_STATIC_SITEMAP_PATHS) add(route, hubLastmod(route));
      // Retain ALL indexable published /news/* articles permanently (zero slice cap).
      for (const story of news) add("/news/" + story.slug, storyEdit(story, now));
      const { ranked } = searchHubs(events, today);
      const { states, cities } = localPlaceSummary(events, today);
      const placeMod = new Map<string, string | undefined>();
      for (const p of [...states, ...cities]) {
        placeMod.set(p.path, maxIsoDate(p.events.map((e) => toIstOffsetIso(e.data_verified_at, now))));
      }
      for (const [, href] of ranked) {
        if (href.startsWith("/sports/")) {
          const slug = href.slice("/sports/".length);
          const smod = maxIsoDate(events.filter((e) => sportKey(e.sport) === slug).map((e) => toIstOffsetIso(e.data_verified_at, now)));
          add(href, smod);
        } else {
          add(href, placeMod.get(href));
        }
      }
      for (const fac of OPEN_FACILITIES) {
        if (isIndexableFacility(fac)) add(`/facilities/${fac.slug}`, hubLastmod("/facilities"));
      }
    }
    if (main || path === "/sitemap-events.xml") {
      for (const ev of sitemapEvents(events, today)) {
        add(eventCanonicalPath(ev), toIstOffsetIso(ev.data_verified_at, now));
      }
    }
  }
  if (main || path === "/sitemap-athletes.xml") {
    const [rosterSlugs, dbSlugs] = await Promise.all([
      qualifiedRosterSlugs(env),
      qualifiedDbAthleteSlugs(env),
    ]);
    const qualifiedAthletes = new Set<string>([
      ...indexablePeopleSlugs(),
      ...dbSlugs,
      ...rosterSlugs,
    ]);
    for (const slug of [...qualifiedAthletes].sort()) {
      add("/athletes/" + slug);
    }
  }
  const items = [...urls].map(([route, date]) =>
    "<url><loc>" + escapeText(SITE_ORIGIN + route) + "</loc>" + lastmod(date) + "</url>");
  return xml(urlset + ">\n" + items.join("\n") + "\n</urlset>");
}
