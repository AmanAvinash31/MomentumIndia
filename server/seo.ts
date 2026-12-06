import type { Express, Request, Response, NextFunction } from "express";
import fs from "node:fs";
import path from "node:path";
import { seoFor, sitemapEntries, newsSitemapArticles, recentNewsItems, isRealDateString, sitemapLastmod, CRAWL_NAV, SITE_NAME, TAGLINE, withSite, rosterProfileSeo, type NewsSitemapItem, type Seo } from "../client/src/lib/seo";
import { ARTICLES } from "../client/src/data/index";
import { hasFixedStartDate, eventMetaTitle, eventMetaDescription } from "../shared/events-directory";
import { eventFaqsFor } from "../shared/event-faqs";
import { relatedSiteLinks } from "../client/src/lib/related-links";
import { parseHubPath, resolveHubSlugs, filterHubEvents, hubTitle, hubDescription, hubCrumbs, hubItemListJsonLd, enumerateFocusedHubs } from "../shared/events-hubs";
import { articlesStorage } from "./storage";
import { eventsStorage } from "./events-storage";
import type { RosterAthlete } from "../client/src/data/athletes-all-core";
/* v1.4.116: the LCP preloads reuse the client's own image helpers —
   responsiveSrcSet (the variant map) and articleImage (the Desk
   slug→photo rule) — so the preloaded file is the one the page renders. */
import { responsiveSrcSet } from "../client/src/lib/image-fit";
import { articleImage, PEOPLE, findPerson } from "../client/src/data/index";

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export const CANONICAL_ORIGIN = "https://themomentumindia.com";

/** ISO 3166-1 alpha-2 code for an event's verified country name
    (v1.4.113). The events table carries a free-text `country` field
    ("India", "Japan", "United Kingdom", "South Africa, Zimbabwe,
    Namibia", "TBC", ...). A compound value takes its FIRST country
    (the primary host listed in the verified data); "TBC", an empty
    value or an unrecognised name returns undefined, so the address
    carries no country rather than a guessed one. Before this, every
    event page was hardcoded "IN" — the Asian Games in Nagoya and the
    Glasgow Commonwealth Games were tagged India, and 33 of the 56
    2027 directory events sit outside India. */
export function eventCountryCode(country: string | null | undefined): string | undefined {
  if (!country) return undefined;
  const first = country.split(",")[0].trim();
  const map: Record<string, string> = {
    India: "IN", China: "CN", Japan: "JP", "United Kingdom": "GB",
    England: "GB", Scotland: "GB", Wales: "GB",
    Bangladesh: "BD", Nepal: "NP", France: "FR", Pakistan: "PK",
    Kazakhstan: "KZ", Uzbekistan: "UZ", Brazil: "BR", Hungary: "HU",
    "South Korea": "KR", Jordan: "JO", Serbia: "RS", USA: "US",
    "United States": "US", Azerbaijan: "AZ", Colombia: "CO",
    Armenia: "AM", Egypt: "EG", "South Africa": "ZA", Zimbabwe: "ZW",
    Namibia: "NA", Croatia: "HR", Romania: "RO", Malta: "MT",
    Qatar: "QA", Morocco: "MA",
  };
  return map[first];
}

/** v1.4.19 — permanent www → non-www redirect.
    The canonical origin is the bare host, but the server used to serve the
    same content on www.themomentumindia.com too, splitting the canonical.
    This middleware runs first (server/index.ts) and sends every www request
    to the same path + query on the bare host. Only the www host redirects:
    localhost, 127.0.0.1, *.onrender.com and any other host pass through
    untouched. GET/HEAD get a 301; other methods get a 308 so a POST body is
    never silently turned into a GET. The target is always the https
    canonical origin, never the request's own protocol, so the redirect
    cannot loop behind the proxy. The host is read via req.hostname, which
    honours X-Forwarded-Host under the app's trust-proxy setting and
    otherwise falls back to the Host header — the same source siteUrl()
    uses — and is lowercased so WWW. matches too. */
export function redirectWwwToCanonical(req: Request, res: Response, next: NextFunction) {
  const host = (req.hostname ?? "").toLowerCase();
  if (host !== "www.themomentumindia.com") return next();
  const status = req.method === "GET" || req.method === "HEAD" ? 301 : 308;
  return res.redirect(status, `${CANONICAL_ORIGIN}${req.originalUrl}`);
}

/** Public origin, e.g. https://themomentumindia.com. Set SITE_URL in production. */
export function siteUrl(req?: Request) {
  const env = process.env.SITE_URL?.replace(/\/+$/, "");
  if (env) return env;
  if (!req) return CANONICAL_ORIGIN;
  const host = req.get("host");
  if (!host || host.includes("localhost") || host.includes("127.0.0.1") || host.includes("onrender.com")) {
    return CANONICAL_ORIGIN;
  }
  return `${req.protocol}://${host}`;
}

const ABS_KEYS = new Set(["url", "image", "logo", "mainEntityOfPage", "item"]);
function absolutise(v: unknown, origin: string, key = ""): unknown {
  if (typeof v === "string") return ABS_KEYS.has(key) && v.startsWith("/") ? origin + v : v;
  if (Array.isArray(v)) return v.map(x => absolutise(x, origin, key));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, absolutise(x, origin, k)]));
  return v;
}

function headTags(s: Seo, origin: string) {
  const url = origin + (s.path === "/" ? "/" : s.path);
  const img = origin + s.image;
  const ld = [...(s.jsonld ?? [])];
  if (s.crumbs?.length) ld.push({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [["Home", "/"] as [string, string], ...s.crumbs, [s.h1, s.path] as [string, string]].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) });
  return [
    `<title>${esc(s.title)}</title>`,
    `<meta name="title" content="${esc(s.title)}" />`,
    `<meta name="description" content="${esc(s.description)}" />`,
    s.keywords ? `<meta name="keywords" content="${esc(s.keywords)}" />` : "",
    `<meta name="robots" content="${s.noindex ? "noindex, follow" : "index, follow"}" />`,
    `<link rel="canonical" href="${esc(url)}" />`,
    `<meta property="og:type" content="${s.type === "article" ? "article" : s.type === "profile" ? "profile" : "website"}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:title" content="${esc(s.title)}" />`,
    `<meta property="og:description" content="${esc(s.description)}" />`,
    `<meta property="og:image" content="${esc(img)}" />`,
    `<meta property="og:locale" content="en_IN" />`,
    s.published ? `<meta property="article:published_time" content="${esc(s.published)}" />` : "",
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:url" content="${esc(url)}" />`,
    `<meta name="twitter:title" content="${esc(s.title)}" />`,
    `<meta name="twitter:description" content="${esc(s.description)}" />`,
    `<meta name="twitter:image" content="${esc(img)}" />`,
    ...ld.map(j => `<script type="application/ld+json">${JSON.stringify(absolutise(j, origin)).replace(/</g, "\\u003c")}</script>`),
  ].filter(Boolean).join("\n    ");
}

/** Branded first-paint splash (v1.4.8). Inline-styled only, so it paints
    before any stylesheet arrives; React replaces everything inside #root
    on mount, which removes it. The `mi-splash` class exists so the
    <noscript> block below can hide it when JavaScript is off. */
function splash() {
  return `<div class="mi-splash" style="min-height:100vh;min-height:100svh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:#0a0f1e;color:#f4f6fb;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;text-align:center;padding:24px;box-sizing:border-box">
  <style>@keyframes miSplashBar{0%{transform:translateX(-110%)}100%{transform:translateX(320%)}}.mi-splash-bar{animation:miSplashBar 1.4s ease-in-out infinite}</style>
  <p style="margin:0;font-size:13px;font-weight:800;letter-spacing:.28em;color:#ff9933">MOMENTUM INDIA</p>
  <p style="margin:0;font-size:15px;color:#a8b1c7">Celebrating the rise of a sporting nation</p>
  <div style="width:180px;height:3px;border-radius:99px;background:#1c2740;overflow:hidden"><div class="mi-splash-bar" style="width:56px;height:100%;border-radius:99px;background:#ff9933"></div></div>
  <p style="margin:0;font-size:12px;color:#78839f">Loading Indian sport&hellip;</p>
</div>`;
}

/** Plain HTML that crawlers and no-JS visitors can read. React replaces it on load.
    v1.4.8: the readable text lives inside <noscript>, so a JavaScript-enabled
    browser never paints it raw while the app is loading — the splash above is
    the only thing visible until React mounts. With JavaScript off, the
    <noscript> style hides the splash and this text renders instead. */
/** v1.4.168: the two 2026 Games pages render no breadcrumb pill
 * (Aman's call) — React Crumbs() hides it the same way. The
 * BreadcrumbList JSON-LD in headTags is untouched (invisible). */
const NO_CRUMB_PATHS = [
  "/games/asian-games/aichi-nagoya-2026",
  "/games/commonwealth-games/glasgow-2026",
];

function shell(s: Seo) {
  const a = (l: string, h: string) => `<a href="${esc(h)}">${esc(l)}</a>`;
  return `${splash()}<noscript><style>.mi-splash{display:none!important}</style><div class="seo-shell" style="max-width:860px;margin:0 auto;padding:24px 20px;font-family:system-ui,sans-serif;line-height:1.55;color:#e8e6e1;background:#070a14">
  <header><p><a href="/" style="color:#ff9933;font-weight:700;text-decoration:none">${SITE_NAME}</a> · ${esc(TAGLINE)}</p>
  <nav aria-label="Primary"><ul style="display:flex;flex-wrap:wrap;gap:6px 14px;list-style:none;padding:0">${CRAWL_NAV.map(([l, h]) => `<li>${a(l, h)}</li>`).join("")}</ul></nav></header>
  <main>${s.crumbs?.length && !NO_CRUMB_PATHS.includes(s.path) ? `<nav aria-label="Breadcrumb"><p>${[["Home", "/"], ...s.crumbs].map(([l, h]) => a(l, h)).join(" › ")}</p></nav>` : ""}
  <h1>${esc(s.h1)}</h1>
  ${s.body.map(p => `<p>${esc(p)}</p>`).join("\n  ")}
  ${s.links?.length ? `<ul>${s.links.map(([l, h]) => `<li>${a(l, h)}</li>`).join("")}</ul>` : ""}
  </main></div></noscript>`;
}

/** v1.4.124 batch 3 — server-side roster loader (slug validation + sitemap).
    The roster JSON ships as a static asset, so the server reads it from
    disk instead of importing it: a top-level JSON import would crash the
    server in any environment where the file is absent. The path is
    resolved by trying, in order: dist/public (the built server, where
    __dirname is dist/), ../client/public (tsx dev, relative to server/),
    and client/public under the working directory. No candidate → the
    roster is empty and renderPage behaves exactly as before (roster
    slugs 404). Parsed once and cached; resetRosterCache() drops the
    cache so tests can re-read disk. */
let rosterCache: RosterAthlete[] | null = null;

function rosterJsonPath(): string | null {
  const candidates = [
    path.resolve(__dirname, "public", "athletes-all.json"),
    path.resolve(__dirname, "..", "client", "public", "athletes-all.json"),
    path.resolve(process.cwd(), "client", "public", "athletes-all.json"),
  ];
  return candidates.find((p) => fs.existsSync(p)) ?? null;
}

export function loadRosterRows(): RosterAthlete[] {
  if (rosterCache) return rosterCache;
  const file = rosterJsonPath();
  if (!file) {
    rosterCache = [];
    return rosterCache;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as { rows?: RosterAthlete[] };
    rosterCache = Array.isArray(parsed.rows) ? parsed.rows : [];
  } catch {
    rosterCache = [];
  }
  return rosterCache;
}

/** Test-only: drop the cached roster so a later load re-reads disk. */
export function resetRosterCache(): void {
  rosterCache = null;
}

/** The profile slug for a roster row: the site slug where the athlete is
    on site, else the roster slug. This one rule is what keeps retired
    slugs (ankush-panghal → ankush) and duplicate roster slugs
    (antim-panghal → antim) out of the sitemap and out of the valid set. */
export function rosterProfileSlug(r: RosterAthlete): string {
  return r.on_site && r.site_slug ? r.site_slug : r.slug;
}

/** The roster row whose merged profile slug is `slug`, if any. */
export function rosterProfileBySlug(slug: string): RosterAthlete | undefined {
  return loadRosterRows().find((r) => rosterProfileSlug(r) === slug);
}

/**
 * The merged profile slug for an athlete NAME (v1.4.144, items 2/10):
 * PEOPLE exact match first, then the roster by exact name, then a
 * UNIQUE first+last-word match ("Bhavina Patel" -> the roster's
 * "Bhavina Hasmukhbhai Patel"). Undefined when nothing — or nothing
 * unambiguous — matches, so the caller renders plain text, never a
 * wrong person's page. The client must never import the 2.2 MB
 * roster JSON, so this resolution happens server-side (the
 * /api/paralympics top-athletes list is resolved here, before it
 * reaches the page). The /para top five are not in PEOPLE (the
 * featured-profile set), which is why the page showed no athlete links
 * at all before this: all five have roster pages.
 */
export function rosterProfileSlugForName(name: string): string | undefined {
  const norm = name.trim().toLowerCase();
  if (!norm) return undefined;
  const person = PEOPLE.find((p) => p.name.toLowerCase() === norm);
  if (person) return person.slug;
  const rows = loadRosterRows();
  const exact = rows.find((r) => r.name.toLowerCase() === norm);
  if (exact) return rosterProfileSlug(exact);
  const words = norm.split(/\s+/);
  if (words.length < 2) return undefined;
  const first = words[0];
  const last = words[words.length - 1];
  const matches = rows.filter((r) => {
    const rw = r.name.toLowerCase().split(/\s+/);
    return rw.length >= 2 && rw[0] === first && rw[rw.length - 1] === last;
  });
  if (matches.length === 1) return rosterProfileSlug(matches[0]);
  return undefined;
}

/** Every valid athlete slug: the on-site PEOPLE slugs plus every merged
    roster slug. renderPage serves 200 only for slugs in this set. */
export function validAthleteSlugs(): Set<string> {
  const set = new Set(PEOPLE.map((p) => p.slug));
  for (const r of loadRosterRows()) set.add(rosterProfileSlug(r));
  return set;
}

/** The NEW merged profile slugs: merged roster slugs not already a
    PEOPLE slug — the sitemap additions (3,492 = 3,630 merged profiles
    minus the on-site PEOPLE profiles). Redirecting and duplicate roster
    slugs never appear here: the merged-slug rule maps them onto their
    on-site slug, which is already in PEOPLE. */
export function newRosterSlugs(): string[] {
  const people = new Set(PEOPLE.map((p) => p.slug));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const r of loadRosterRows()) {
    const s = rosterProfileSlug(r);
    if (!people.has(s) && !seen.has(s)) {
      seen.add(s);
      out.push(s);
    }
  }
  return out;
}

/** Sitemap entries for the NEW roster profile pages (pure apart from the
    cached roster read, so unit-testable without HTTP). lastmod follows
    the athleteLastmod convention in client/src/lib/seo.ts: 31 December
    of the max known year across the row's Games years, capped at the
    build date (buildIso — today at request time in the live route); no
    known years → the build date. Priority 0.4, like the non-featured
    on-site athlete pages. */
export function rosterSitemapEntries(
  buildIso: string = new Date().toISOString().slice(0, 10),
): { path: string; lastmod: string; priority: number }[] {
  const people = new Set(PEOPLE.map((p) => p.slug));
  const seen = new Set<string>();
  const entries: { path: string; lastmod: string; priority: number }[] = [];
  for (const r of loadRosterRows()) {
    const slug = rosterProfileSlug(r);
    if (people.has(slug) || seen.has(slug)) continue;
    seen.add(slug);
    const years = Object.values(r.years ?? {}).flat();
    const maxY = years.length ? Math.max(...years) : 0;
    const yearEnd = maxY ? `${maxY}-12-31` : "";
    const lastmod = !maxY ? buildIso : yearEnd < buildIso ? yearEnd : buildIso;
    entries.push({ path: `/athletes/${slug}`, lastmod, priority: 0.4 });
  }
  return entries;
}

/** SEO for one event detail page (v1.4.144: extracted pure so the TBA
 * rule is unit-testable without HTTP).
 *
 * A record with no fixed start date — date_status TBA with a non-EXACT
 * precision — has no publishable date: its stored window is the
 * import's documented placeholder month window (v-322: 1 Dec 2026–
 * 31 Jan 2027). The description says "Dates to be announced" and the SportsEvent JSON-LD carries NO
 * startDate/endDate — a placeholder dressed up as a date is how the
 * wrong 14–21 Dec 2026 dates got into Google's index for the Khelo
 * India Para Games. Events with an event-FAQ entry (shared/event-
 * faqs.ts) also carry FAQPage JSON-LD for the same questions the page
 * renders. */
export function buildEventSeo(ev: {
  event_id: string; event_name: string; sport: string; city: string | null;
  state_or_union_territory: string | null; start_date: string | null;
  end_date: string | null; date_precision: string | null; date_status: string | null;
  event_description: string | null; organizer: string | null; venue: string | null;
  country: string | null;
}, pathname: string): Seo {
  const fixed = hasFixedStartDate(ev as never);
  const d = eventMetaDescription(ev as never);
  // v1.4.113: the event's own verified country, not a hardcoded
  // "IN" (the Nagoya and Glasgow events were tagged India, and
  // 33 of the 56 2027 events sit outside India). The image is
  // absolute (canonical origin) — Google's Events report flags
  // a relative image as missing. No competitor/performer field:
  // the event data carries no verified competitor lists, so the
  // field is omitted rather than filled with guesses. The url
  // is the event's own page.
  const cc = eventCountryCode(ev.country);
  const jsonld: Record<string, unknown>[] = [{ "@context": "https://schema.org", "@type": "SportsEvent", name: ev.event_name, ...(fixed ? { startDate: ev.start_date, endDate: ev.end_date } : {}), eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode", ...(ev.event_description ? { description: ev.event_description } : {}), ...(ev.organizer ? { organizer: { "@type": "Organization", name: ev.organizer } } : {}), image: `${CANONICAL_ORIGIN}/img/stadium.webp`, location: { "@type": "Place", name: ev.venue ?? ev.city, address: { "@type": "PostalAddress", addressLocality: ev.city, addressRegion: ev.state_or_union_territory, ...(cc ? { addressCountry: cc } : {}) } }, url: pathname }];
  const faqs = eventFaqsFor(ev.event_id);
  if (faqs) {
    jsonld.push({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) });
  }
  return { path: pathname, title: eventMetaTitle(ev as never), description: d, image: "/img/stadium.webp", type: "website", status: 200, h1: ev.event_name, body: [d], crumbs: [["Events", "/events"]], jsonld };
}

export function renderPage(template: string, pathname: string, req: Request) {
  // Event detail pages: real data from the events DB, not the generic
  // /events page, so a crawler landing on /events/<id> gets that event.
  let s = seoFor(pathname);
  const evm = pathname.match(/^\/events\/([^/]+)$/);
  if (evm) {
    try {
      const ev = eventsStorage.getById(evm[1]);
      if (ev) {
        s = buildEventSeo(ev, pathname);
      }
    } catch {}
  }
  // Roster athlete pages (v1.4.124 batch 3): server-side slug validation.
  // seoFor() above only knows the on-site PEOPLE records, so a roster
  // slug falls through to its 404. A slug in the valid set (PEOPLE +
  // merged roster slugs) gets a 200 with the shared rosterProfileSeo();
  // an unknown slug keeps seoFor's 404 — never a blanket 200, so
  // mistyped athlete URLs stay soft-404-free and unindexed. The site
  // sport comes from the PEOPLE record where one exists (it is the
  // sport of the athlete's verified medals); roster-only rows pass
  // nothing and take their first-listed sport. Redirecting slugs such
  // as /athletes/ankush-panghal match no merged slug, so they stay 404
  // here — the 301 itself lives in server/static.ts (LEGACY table).
  const am = pathname.match(/^\/athletes\/([^/]+)$/);
  if (am && !findPerson(am[1])) {
    const row = rosterProfileBySlug(am[1]);
    if (row) {
      const site = row.on_site && row.site_slug ? findPerson(row.site_slug) : undefined;
      s = rosterProfileSeo(row, site?.sport);
      // v1.4.182 — thin-content fix: the crawler shell carries the same
      // verified summary + Q&A the page renders, and links to 12
      // same-sport athletes. Guarded: a failure leaves the lean shell.
      try {
        const rows = loadRosterRows();
        const sum = rosterProfileSummary(row, sportContext(rows, row));
        s.body = [...s.body, ...sum.paragraphs, ...sum.faq.map(([q, a]) => `${q} ${a}`)];
        const peers = sameSportRows(rows, row, 12);
        if (peers.length) s.links = peers.map((x): [string, string] => [x.sport ? `${x.name}, ${x.sport.split(";")[0]}` : x.name, `/athletes/${rosterProfileSlug(x)}`]);
      } catch {}
    }
  }
  // Desk-published (DB) articles (v1.4.141): seoFor() only knows the
  // code-seeded ARTICLES, so a desk slug fell through to its 404 even
  // though the article renders via the API — crawlers saw "Page not
  // found" for every published Desk story. A published DB row gets a
  // 200 with the same shape as a code-seeded article (deskArticleSeo);
  // an unpublished / pending / deleted row keeps seoFor's 404 — never
  // a blanket 200, so drafts stay unindexed. articlesStorage.get() does
  // not filter by status, so the published check here is the gate.
  const nm = pathname.match(/^\/news\/([^/]+)$/);
  if (nm && s.status === 404) {
    try {
      const row: any = articlesStorage.get(nm[1]);
      if (row && row.status === "published") {
        s = seoFor(pathname, row);
      }
    } catch {}
  }
  // Events hub pages (v1.4.54): real data from the verified directory,
  // not the generic seoFor() title — a crawler landing on a hub gets the
  // counted title, a body listing the hub's events, and an ItemList.
  // A hub whose slugs match nothing in the data, or whose combination
  // has zero events, is not a hub at all: it 404s (seoFor() alone would
  // return a generic 200, because it has no event data to check).
  const hubSlugs = parseHubPath(pathname);
  if (hubSlugs) {
    try {
      const all = eventsStorage.listVerified();
      const hub = resolveHubSlugs(hubSlugs, all);
      const hubEvents = hub ? filterHubEvents(all, hub) : [];
      if (hub && hubEvents.length > 0) {
        const title = hubTitle(hub);
        const desc = hubDescription(hub, hubEvents.length);
        const sorted = [...hubEvents].sort((a, b) => (a.start_date ?? "").localeCompare(b.start_date ?? "") || a.event_name.localeCompare(b.event_name));
        const body = [desc, ...sorted.map((ev) => `${ev.event_name} — ${ev.sport}, ${ev.city}, ${ev.state_or_union_territory}, ${hasFixedStartDate(ev) ? `${ev.start_date}${ev.start_date === ev.end_date ? "" : " to " + ev.end_date}` : "Dates TBA"}.`)];
        s = { path: pathname, title: withSite(title), description: desc, image: "/img/stadium.webp", type: "website", status: 200, h1: title, body, crumbs: hubCrumbs(hub),
          jsonld: [hubItemListJsonLd(hub, sorted)] };
      } else {
        s = { path: pathname, title: withSite("Page not found"), description: "This page doesn't exist.", image: "/img/stadium.webp", type: "website", status: 404, noindex: true, h1: "Page not found", body: [] };
      }
    } catch {}
  }
  // News articles (v1.4.144, item 12): the crawler shell links the
  // story to the athlete profiles and event pages it is about — the
  // same matcher the article page renders for readers, so the shell
  // and the page can never disagree. Verified links only: the matcher
  // fires on full-name / full-event-name phrases, and a name with no
  // matching page renders no link.
  const nmm = pathname.match(/^\/news\/([^/]+)$/);
  if (nmm && s.status === 200) {
    try {
      const art = ARTICLES.find((x) => x.slug === nmm[1]);
      let text = "";
      if (art) {
        text = [art.title, ...(art.paras ?? []), art.body ?? ""].join("\n");
      } else {
        const row: any = articlesStorage.get(nmm[1]);
        if (row) {
          let paras: string[] = [];
          try {
            const parsed = typeof row.paras === "string" ? JSON.parse(row.paras || "[]") : row.paras;
            if (Array.isArray(parsed)) paras = parsed.filter((p) => typeof p === "string");
          } catch {}
          text = [row.title ?? "", row.dek ?? "", row.body ?? "", ...paras].join("\n");
        }
      }
      if (text) {
        const rel = relatedSiteLinks(
          text,
          PEOPLE.map((p) => ({ name: p.name, slug: p.slug })),
          eventsStorage.listVerified().map((e) => ({ event_id: e.event_id, event_name: e.event_name, city: e.city ?? null })),
        );
        const links: [string, string][] = [
          ...rel.athletes.map((a): [string, string] => [a.name, `/athletes/${a.slug}`]),
          ...rel.events.map((e): [string, string] => [e.event_name, `/events/${e.event_id}`]),
        ];
        if (links.length > 0) s.links = links;
      }
    } catch {}
  }
  // v1.4.182 — /athletes links to EVERY profile page in the crawler
  // shell. Until now it listed only the first 80 on-site athletes, so
  // the ~3,500 roster profiles had no internal link at all and were
  // reachable only through the sitemap — Search Console "Discovered -
  // currently not indexed" ×4,348 (5 Dec 2026). Sorted by name so the
  // list is stable; every slug is a real, 200-serving profile.
  if (pathname === "/athletes") {
    try {
      const seenSlugs = new Set<string>();
      const all: [string, string][] = [];
      for (const p of PEOPLE) {
        if (!seenSlugs.has(p.slug)) { seenSlugs.add(p.slug); all.push([`${p.name}, ${p.sport}`, `/athletes/${p.slug}`]); }
      }
      for (const r of loadRosterRows()) {
        const slug = rosterProfileSlug(r);
        if (seenSlugs.has(slug)) continue;
        seenSlugs.add(slug);
        all.push([r.sport ? `${r.name}, ${r.sport.split(";")[0]}` : r.name, `/athletes/${slug}`]);
      }
      if (all.length > 0) s.links = all.sort((x, y) => x[0].localeCompare(y[0]));
    } catch {}
  }
  // /events (v1.4.144, item 4): the meta description carries the live
  // directory count from the data, never a hardcoded number — the
  // count moves when the directory grows (566 after the v1.4.146
  // federation fold) and the description must move
  // with it. The static seoFor text stays count-free for client-side
  // navigation; crawlers get the counted one from this shell.
  if (pathname === "/events") {
    try {
      const n = eventsStorage.listVerified().length;
      if (n > 0) {
        s.description = `The verified directory of ${n} Indian sporting events for 2026–27 across all 28 States and 8 Union Territories — an interactive national map, calendar, and entries you can follow or take part in.`;
        s.body = [s.description, ...s.body];
      }
    } catch {}
  }
  // Homepage shell: enrich the crawler-readable body with live directory
  // stats (v1.4.16 — SSR assessment, item 7). The shell already carries
  // the per-page H1, nav, breadcrumbs and structured data; this keeps its
  // body current instead of one static sentence. Guarded: any failure, or
  // an empty directory, leaves the static body alone.
  // v1.4.21: count the verified directory only (listVerified() — the
  // 566 CROSS-VERIFIED / CONFIRMED rows, v-1..v-566, after the v1.4.146
  // federation fold). The unfiltered
  // list() also returned the 68 older seed rows, so the shell said
  // 634 verified / 12 under way while the rendered pages said 566 / 9.
  /* v1.4.116 (home CLS 0.29 + LCP preloads). Two per-route injections,
     both computed from the same verified data the client renders:
     - window.__MI_HERO__: the next major — the same rule heroLead uses
       (earliest start_date with end_date >= today, IST) — so the hero
       renders the major lead on first paint instead of flipping from
       the story fallback when the directory query resolves. home.tsx
       reads it once; the query later confirms the same event. Absent
       when no event qualifies (then the old behaviour applies).
     - An LCP preload for the route's hero image, with its right-sized
       srcset, so the browser discovers it with the HTML instead of
       after the JS bundle renders it. Home: crowd; /events: stadium;
       /news: the first Desk card's photo (the newest windowed article
       via articleImage — the same rule the card uses; on a same-date
       tie the client keeps seed order and this keeps slug order, so a
       tied day can preload a sibling card's photo instead — a wasted
       small fetch, never a wrong image on the page, because the preload
       only hints the browser and the card renders its own src). */
  let heroScript = "";
  let lcpPreload = "";
  const lcpLink = (img: string, sizes: string): string => {
    const srcset = responsiveSrcSet(img);
    if (!srcset) return `<link rel="preload" as="image" href="${esc(img)}" fetchpriority="high" />`;
    const largest = srcset.split(",").map((e) => e.trim().split(" ")[0]).pop()!;
    return `<link rel="preload" as="image" href="${esc(largest)}" imagesrcset="${esc(srcset)}" imagesizes="${esc(sizes)}" fetchpriority="high" />`;
  };
  if (pathname === "/") {
    try {
      const items = eventsStorage.listVerified();
      if (items.length > 0) {
        const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
        const underway = items.filter(ev => ev.start_date !== null && ev.start_date <= today && ev.end_date !== null && today <= ev.end_date).length;
        s.body = [...s.body, `The 2026–27 directory lists ${items.length} verified Indian sporting events, ${underway} of them under way today.`];
        const next = [...items]
          .filter((ev) => (ev.end_date ?? "") >= today)
          .sort((a, b) => (a.start_date ?? "").localeCompare(b.start_date ?? "") || a.event_name.localeCompare(b.event_name))[0];
        if (next) {
          const hero = { event_id: next.event_id, event_name: next.event_name, sport: next.sport, city: next.city, state_or_union_territory: next.state_or_union_territory, venue: next.venue ?? null, start_date: next.start_date, end_date: next.end_date };
          heroScript = `<script>window.__MI_HERO__=${JSON.stringify(hero).replace(/</g, "\\u003c")}</script>`;
        }
      }
    } catch {}
    lcpPreload = lcpLink("/img/crowd.webp", "100vw");
  } else if (pathname === "/events") {
    lcpPreload = lcpLink("/img/stadium.webp", "100vw");
  } else if (pathname === "/news") {
    try {
      const first = recentNewsItems(newsSitemapArticles(), [])[0];
      if (first) lcpPreload = lcpLink(articleImage({ slug: first.slug, title: first.title }), "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px");
    } catch {}
  }
  const origin = siteUrl(req);
  let html = template
    .replace(/<title>[\s\S]*?<\/title>\s*/i, "")
    .replace(/<!--\s*(?:Primary Search Engine Tags|Open Graph \/ Social Preview|Twitter \/ X Card|Google Knowledge Graph Schema[^>]*)-->\s*/gi, "")
    .replace(/<meta\s+(?:name|property)="(?:title|description|keywords|robots|og:[^"]+|twitter:[^"]+)"[^>]*>\s*/gi, "")
    .replace(/<link\s+rel="canonical"[^>]*>\s*/gi, "")
    .replace(/<script\s+type="application\/ld\+json">[\s\S]*?<\/script>\s*/gi, "");
  html = html.replace(/<head>/i, `<head>\n    <base href="/" />\n    ${headTags(s, origin)}\n    ${lcpPreload}\n    <script>window.__MI_PATH__=1</script>${heroScript}`);
  html = html.replace(/<div id="root"><\/div>/, `<div id="root">${shell(s)}</div>`);
  return { html, status: s.status };
}

/** Google News sitemap XML for the given (already window-filtered) items.
    publication_date is the publication date at midnight UTC — Desk dates
    are day-granularity, so midnight is the honest reading of the stored
    date. Pure: unit-tested in tests/unit/v1-4-25.test.ts. v1.4.174: items
    whose date is not a real calendar date are skipped, not fed to
    `new Date()` — "2026-13-01" used to throw (RangeError, the whole
    route 500s) and "2026-02-30" used to roll over silently to 2 Mar. */
export function buildNewsSitemapXml(items: NewsSitemapItem[]): string {
  const rows = items.filter((a) => isRealDateString(a.date)).map(a => {
    const pub = new Date(`${a.date}T00:00:00Z`).toISOString();
    return `  <url><loc>${esc(CANONICAL_ORIGIN + "/news/" + a.slug)}</loc><news:news><news:publication><news:name>The Momentum India</news:name><news:language>en</news:language></news:publication><news:publication_date>${esc(pub)}</news:publication_date><news:title>${esc(a.title)}</news:title></news:news></url>`;
  }).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n${rows}\n</urlset>\n`;
}

/** v1.4.182 — every sitemap entry, split into the core pages (static
    pages, news, events, hubs, on-site athletes) and the roster athlete
    profiles added in v1.4.124. /sitemap.xml still serves both together
    (unchanged); /sitemap-core.xml and /sitemap-athletes.xml serve the
    two halves so Search Console reports them separately and Google
    reaches the core pages first. */
export function collectSitemapEntries(): { core: SitemapRow[]; athletes: SitemapRow[]; todayIso: string } {
    // v1.4.174: every lastmod in this route goes through sitemapLastmod
    // (real YYYY-MM-DD date or today's date) and the emitted rows are
    // validated once more at the bottom — no database row, whatever
    // shape its timestamp holds, can put an invalid date into the
    // sitemap again (Search Console "Invalid date" ×314, 3 Dec 2026).
    const todayIso = new Date().toISOString().slice(0, 10);
    const baseEntries = sitemapEntries();
    const existing = new Set(baseEntries.map(e => e.path));
    const entries = [...baseEntries];
    try {
      const dbArticles = articlesStorage.sitemap();
      for (const a of dbArticles) {
        const p = `/news/${a.slug}`;
        if (!existing.has(p)) {
          entries.push({ path: p, lastmod: sitemapLastmod(a.updated_at, todayIso), priority: 0.7 });
          existing.add(p);
        }
      }
    } catch {}
    // One sitemap entry per event in the 2026–27 directory, so each
    // event is indexed separately (previously only /events itself).
    try {
      const { items } = eventsStorage.list({ limit: 1000 });
      for (const ev of items) {
        const pth = `/events/${ev.event_id}`;
        if (!existing.has(pth)) {
          entries.push({ path: pth, lastmod: sitemapLastmod(ev.last_updated_at, todayIso), priority: 0.6 });
          existing.add(pth);
        }
      }
    } catch {}
    // One sitemap entry per FOCUSED events hub (v1.4.60) — only the
    // published set (popular sports, major IT cities, Dec 2026–May
    // 2027 and their pairwise combinations). The generator still
    // enumerates every hub, but the shelved ones are NOT listed here,
    // so the sitemap and the published hub set can never drift apart.
    // lastmod is the newest last_updated_at among the hub's events.
    try {
      const hubs = enumerateFocusedHubs(eventsStorage.listVerified());
      const fallbackMod = todayIso;
      for (const h of hubs) {
        if (!existing.has(h.path)) {
          entries.push({ path: h.path, lastmod: sitemapLastmod(h.lastmod, fallbackMod), priority: 0.6 });
          existing.add(h.path);
        }
      }
    } catch {}
    // One sitemap entry per NEW roster profile page (v1.4.124 batch 3):
    // the 3,497 merged roster slugs not already a PEOPLE slug (the
    // on-site profiles are already listed by sitemapEntries() above).
    // Redirecting/duplicate roster slugs never appear: rosterProfileSlug
    // maps them onto their on-site slug. Well within the 50,000-URL /
    // 50 MB sitemap limits (the total goes from ~838 to ~4,335 URLs).
    const coreCount = entries.length;
    try {
      for (const e of rosterSitemapEntries()) {
        if (!existing.has(e.path)) {
          entries.push(e);
          existing.add(e.path);
        }
      }
    } catch {}
    // v1.4.174: the last guard — every emitted lastmod is re-validated
    // here, so a future entry source cannot smuggle an invalid date
    // into the XML either. Every entry carries a lastmod (no entry is
    // built without one), so the tag is no longer conditional.
    return { core: entries.slice(0, coreCount), athletes: entries.slice(coreCount), todayIso };
}

type SitemapRow = { path: string; lastmod: string; priority: number };

function sitemapXml(rows: SitemapRow[], todayIso: string): string {
  const o = CANONICAL_ORIGIN;
  const body = rows.map(e => `  <url><loc>${esc(o + e.path)}</loc><lastmod>${sitemapLastmod(e.lastmod, todayIso)}</lastmod><priority>${e.priority.toFixed(1)}</priority></url>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

export function registerSeoRoutes(app: Express) {
  app.get("/robots.txt", (_req, res) => {
    res.type("text/plain").set("Cache-Control", "public, max-age=3600").send(
      `User-agent: OAI-SearchBot\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nUser-agent: ChatGPT-User\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nUser-agent: PerplexityBot\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nUser-agent: Perplexity-User\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nUser-agent: Claude-Web\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nUser-agent: anthropic-ai\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nUser-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${CANONICAL_ORIGIN}/sitemap.xml\nSitemap: ${CANONICAL_ORIGIN}/sitemap-core.xml\nSitemap: ${CANONICAL_ORIGIN}/sitemap-athletes.xml\nSitemap: ${CANONICAL_ORIGIN}/news-sitemap.xml\n`);
  });
  // Google News sitemap: Desk articles from the last 7 days (v1.4.112 —
  // the 2-day window emptied the sitemap whenever the deployed build was
  // more than 2 days past its newest article, which is the normal state
  // between deploys, and Search Console flags an empty <urlset>; Google
  // ignores items older than 2 days for News, the dates stay true).
  // v1.4.25: the Desk articles now come from the same source as the
  // main sitemap (content.json ARTICLES via newsSitemapArticles()), not
  // only the DB articles table — the table holds 7 rows, newest 5 Oct
  // 2026, so the feed was always empty while Desk articles existed. DB
  // articles are still merged in (deduped by slug, Desk wins), so a
  // fresh DB article keeps appearing too. The window is judged by
  // publication *date* (the granularity the Desk stores), not by
  // timestamp, and capped at today, so a preview dated tomorrow never
  // claims a future publication_date. When the window is empty,
  // recentNewsItems() falls back to the newest 10 articles rather than
  // emitting an empty sitemap.
  app.get("/news-sitemap.xml", (_req, res) => {
    let items: NewsSitemapItem[] = [];
    try {
      const db = articlesStorage.sitemap();
      items = recentNewsItems(
        newsSitemapArticles(),
        // v1.4.174: a DB row whose updated_at is not a real date yields
        // "" here and is dropped by recentNewsItems — a news
        // publication_date must be the article's true date, never
        // today's date as a stand-in. The article still appears in the
        // main sitemap, where the fallback is today.
        db.map(a => ({ slug: a.slug, title: a.title ?? "", date: sitemapLastmod(a.updated_at, "") })),
      );
    } catch {}
    res.type("application/xml").set("Cache-Control", "public, max-age=3600").send(buildNewsSitemapXml(items));
  });
  app.get("/sitemap.xml", (_req, res) => {
    const { core, athletes, todayIso } = collectSitemapEntries();
    res.type("application/xml").set("Cache-Control", "public, max-age=3600").send(sitemapXml([...core, ...athletes], todayIso));
  });
  app.get("/sitemap-core.xml", (_req, res) => {
    const { core, todayIso } = collectSitemapEntries();
    res.type("application/xml").set("Cache-Control", "public, max-age=3600").send(sitemapXml(core, todayIso));
  });
  app.get("/sitemap-athletes.xml", (_req, res) => {
    const { athletes, todayIso } = collectSitemapEntries();
    res.type("application/xml").set("Cache-Control", "public, max-age=3600").send(sitemapXml(athletes, todayIso));
  });
}
