import { contentTimestamp, indexEvent, INDEX_ROBOTS, searchHubs, sitemapEvents } from "../shared/search-policy";
import { eventSchema } from "../shared/event-schema";
import { fileURLToPath as __fileURLToPath } from "node:url";
const __dirname = __fileURLToPath(new URL(".", import.meta.url));
import type { Express, Request, Response, NextFunction } from "express";
import fs from "node:fs";
import path from "node:path";
import {
  seoFor,
  sitemapEntries,
  newsSitemapArticles,
  recentNewsItems,
  isRealDateString,
  toIsoDate,
  buildFacilitySeo,
  CRAWL_NAV,
  SITE_NAME,
  TAGLINE,
  withSite,
  rosterProfileSeo,
  NOINDEX_STATIC_PATHS,
  type NewsSitemapItem,
  type Seo,
} from "../client/src/lib/seo";
import { ARTICLES, FAQS, SPORTS, TALLY26, GLASGOW_TOP } from "../client/src/data/index";
import {
  hasFixedStartDate,
  eventMetaTitle,
  eventMetaDescription,
  eventCanonicalSlug,
  eventCanonicalPath,
  eventHowToReach,
  isMajorEventMeta,
  liveStatus,
  laneOf,
  registerUrlFor,
} from "../shared/events-directory";
import { pickOngoingMajor, pickNextMajor } from "../shared/hero-lead";
import { eventFaqsFor, buildAutoEventFaqs } from "../shared/event-faqs";
import { relatedSiteLinks } from "../client/src/lib/related-links";
import { parseHubPath, resolveHubSlugs, filterHubEvents, hubTitle, hubDescription, hubCrumbs, hubItemListJsonLd, slugify } from "../shared/events-hubs";
import { isPublicArticleRow } from "@shared/article-guards";
import { articlesStorage, athletesStorage, ingestMeta, medalEditionsStorage, paralympicStorage } from "./storage";
import { eventsStorage, type Event2026Record } from "./events-storage";
import { isGoingAllowedForEvent, todayIst } from "./registration-overrides";
import { eventProvenance } from "../shared/provenance";
import { toIso8601Utc } from "../shared/time-ist";
import { CANONICAL_TALLY } from "../client/src/lib/tally-api";
import { primarySport, rosterProfileSummary, sportContext, sameSportRows, type RosterAthlete } from "../client/src/data/athletes-all-core";
import { responsiveSrcSet } from "../client/src/lib/image-fit";
import { articleImage, PEOPLE, findPerson } from "../client/src/data/index";
import { SAI, ACADEMIES, STATES, FAC_DATE, mapsDir, mapsSearch, OPEN_FACILITIES, findFacilityBySlug, REGIONS, type FacilityEntry } from "../client/src/data/rise";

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

function headTags(s: Seo & { canonicalPath?: string }, origin: string) {
  const canonPath = s.canonicalPath ?? s.path;
  const url = origin + (canonPath === "/" ? "/" : canonPath);
  const img = origin + s.image;
  const ld = [...(s.jsonld ?? [])];
  if (s.crumbs?.length) ld.push({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [["Home", "/"] as [string, string], ...s.crumbs, [s.h1, canonPath] as [string, string]].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) });
  return [
    `<title>${esc(s.title)}</title>`,
    `<meta name="title" content="${esc(s.title)}" />`,
    `<meta name="description" content="${esc(s.description)}" />`,
    s.keywords ? `<meta name="keywords" content="${esc(s.keywords)}" />` : "",
    `<meta name="robots" content="${s.noindex ? (s.nofollow ? "noindex, nofollow" : "noindex, follow") : INDEX_ROBOTS}" />`,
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

const NO_CRUMB_PATHS = [
  "/games/asian-games/aichi-nagoya-2026",
  "/games/commonwealth-games/glasgow-2026",
];

function shell(s: Seo, extraHtml = "") {
  const a = (l: string, h: string) => `<a href="${esc(h)}" style="color:#ff9933">${esc(l)}</a>`;
  return `<div class="seo-shell" style="max-width:920px;margin:0 auto;padding:28px 20px;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;line-height:1.6;color:#e8ecf5;background:#0a0f1e;min-height:100vh">
  <header style="border-bottom:1px solid #1e293b;padding-bottom:12px;margin-bottom:20px"><p style="margin:0"><a href="/" style="color:#ff9933;font-weight:800;text-decoration:none;letter-spacing:0.06em">${SITE_NAME}</a> · <span style="color:#a8b1c7">${esc(TAGLINE)}</span></p></header>
  <main>${s.crumbs?.length && !NO_CRUMB_PATHS.includes(s.path) ? `<nav aria-label="Breadcrumb"><p style="font-size:13px;color:#94a3b8">${[["Home", "/"], ...s.crumbs].map(([l, h]) => a(l, h)).join(" › ")}</p></nav>` : ""}
  <h1 style="font-size:2rem;line-height:1.15;margin:8px 0 16px;color:#ffffff">${esc(s.h1)}</h1>
  ${s.body.map(p => `<p style="margin:0 0 12px;color:#cbd5e1">${esc(p)}</p>`).join("\n  ")}
  ${extraHtml}
  ${s.links?.length ? `<section aria-label="Key links" style="margin-top:20px"><ul>${s.links.map(([l, h]) => `<li style="margin:4px 0">${a(l, h)}</li>`).join("")}</ul></section>` : ""}
  </main>
  <nav aria-label="Primary" style="margin-top:28px;border-top:1px solid #1e293b;padding-top:16px"><ul style="display:flex;flex-wrap:wrap;gap:8px 16px;list-style:none;padding:0;font-size:14px">${CRAWL_NAV.map(([l, h]) => `<li>${a(l, h)}</li>`).join("")}</ul></nav>
</div>`;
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

/** Kept for callers of the old split sitemap. */
export function rosterSitemapEntries(_buildIso?: string, _dbTimestamps?: ReadonlyMap<string, string>): SitemapRow[] {
  return [];
}

/** Use the same verified date and location rules as the Worker. */
export function buildEventSeo(ev: Event2026Record, pathname: string): Seo & { canonicalPath?: string } {
  const canonicalPath = eventCanonicalPath(ev);
  const d = eventMetaDescription(ev as never);
  const jsonld: Record<string, unknown>[] = [];
  const schema = eventSchema(ev, "/img/stadium.webp");
  if (schema && ["CONFIRMED", "CROSS-VERIFIED"].includes(ev.verification_status) &&
    !["POSTPONED", "CANCELLED"].includes(ev.event_status)) jsonld.push(schema);
  const bespokeFaqs = eventFaqsFor(ev.event_id) ?? eventFaqsFor(eventCanonicalSlug(ev.event_name));
  const faqList = bespokeFaqs?.faqs ?? buildAutoEventFaqs(ev as never);
  if (faqList.length > 0) {
    jsonld.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqList.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    });
  }
  const isRawIdUrl = pathname !== canonicalPath;
  const isMajorRoute = pathname.startsWith("/major-events/");
  return {
    path: canonicalPath,
    canonicalPath,
    ...((isRawIdUrl || !indexEvent(ev)) ? { noindex: true } : {}),
    title: eventMetaTitle(ev as never),
    description: d,
    image: "/img/stadium.webp",
    type: "website",
    status: 200,
    h1: ev.event_name,
    body: [d],
    crumbs: [[isMajorRoute ? "Major Events" : "Events", isMajorRoute ? "/major-events" : "/events"]],
    jsonld,
  };
}

/**
 * v1.4.189 (dataset validation #20): the methodology sections
 * for /about/sources, in SSR (crawler-shell) form. The client
 * Sources page renders the interactive trust dashboard (Worker
 * D: hierarchy cards, completeness table, methodology
 * accordions, correction CTA); this is the new part — the same
 * methodology as plain readable text for crawlers and no-JS
 * visitors. Counts and sums come from the live tables through
 * the input, never hardcoded; the discrepancy paragraph is
 * computed from the stored sums against the pinned totals, so
 * it goes away on its own when the reconciliation lands. Pure
 * apart from its input, so unit-testable without HTTP.
 */
export interface SourcesMethodologyInput {
  verifiedEvents: number;
  eventsWithoutCoordinates: number;
  athletesInDirectoryApi: number;
  rosterRows: number;
  medalSums: { olympics: number; asianGames: number; commonwealthGames: number };
  canonicalPin: { olympics: number; asianGames: number; commonwealthGames: number };
  lastIngestAt: string | null;
}

export function sourcesMethodologyParagraphs(input: SourcesMethodologyInput): string[] {
  const paras: string[] = [
    "Source hierarchy — Official records first: the IOC, OCA and CGF official archives for Games results, federation and organiser notices for events, then reputable secondary reports. A figure from a secondary report is labelled reported, never verified; a figure with no usable source is never published as a fact.",
    "Medal counting rules — Medals are counted per event, so a team gold counts once. Birmingham 2022 figures reflect the 2023 disqualification of a para powerlifting gold. Manchester 2002 totals follow the Indian Olympic Association record. Edition totals sum the editions in the dataset; the pinned all-time totals are 41 Olympic, 864 Asian Games and 602 Commonwealth Games medals.",
    `Data completeness — The verified events directory holds ${input.verifiedEvents} events for 2026–27; ${input.eventsWithoutCoordinates} of them have no published coordinates, and none are invented — those events carry no map position. The athlete directory API lists ${input.athletesInDirectoryApi} curated profiles; the full roster of ${input.rosterRows} Games representatives, senior national-team players and chess grandmasters is published as static data.`,
  ];
  if (input.lastIngestAt) {
    paras.push(`Last successful checks — The latest successful feed ingest was ${input.lastIngestAt}. Medal history is archival and changes only when a Games concludes.`);
  }
  const gaps: string[] = [];
  if (input.medalSums.olympics !== input.canonicalPin.olympics) {
    gaps.push(`Olympic editions sum to ${input.medalSums.olympics} against the pinned ${input.canonicalPin.olympics}.`);
  }
  if (input.medalSums.asianGames !== input.canonicalPin.asianGames) {
    gaps.push(`Asian Games editions sum to ${input.medalSums.asianGames} against the pinned ${input.canonicalPin.asianGames} (the Hangzhou 2022 bronze count is under reconciliation: 107 in the editions table, 106 in the settled correction).`);
  }
  if (input.medalSums.commonwealthGames !== input.canonicalPin.commonwealthGames) {
    gaps.push(`Commonwealth Games editions sum to ${input.medalSums.commonwealthGames} against the pinned ${input.canonicalPin.commonwealthGames} (the editions table is missing the Glasgow 2026 rows).`);
  }
  paras.push(
    gaps.length
      ? `Known discrepancies — ${gaps.join(" ")} No total is changed to hide a gap; the reconciliation is stated wherever the total appears.`
      : "Known discrepancies — None: the stored edition sums match the pinned all-time totals.",
  );
  paras.push(
    "Correction policy — Mistakes are corrected in the open and logged at /about/corrections. Report an error through /contact and it is checked against the primary source before anything changes.",
  );
  return paras;
}

function buildMedalTableHtml(title: string, rows: { rank: number; nation: string; gold: number; silver: number; bronze: number; total: number }[]): string {
  const trs = rows.map((r) => `<tr${r.nation === "India" ? ' style="font-weight:700;background:rgba(255,153,51,0.14)"' : ""}><td>${r.rank}</td><td>${esc(r.nation)}</td><td>${r.gold}</td><td>${r.silver}</td><td>${r.bronze}</td><td>${r.total}</td></tr>`).join("");
  return `<section aria-label="${esc(title)}" style="margin-top:20px"><h2>${esc(title)}</h2><table style="width:100%;border-collapse:collapse;font-size:14px"><thead><tr><th align="left">Rank</th><th align="left">Nation</th><th align="left">Gold</th><th align="left">Silver</th><th align="left">Bronze</th><th align="left">Total</th></tr></thead><tbody>${trs}</tbody></table></section>`;
}

function buildKeyFactsTableHtml(title: string, rows: [string, string][]): string {
  const trs = rows.map(([k, v]) => `<tr><th align="left" style="padding:6px 12px 6px 0;color:#94a3b8">${esc(k)}</th><td style="padding:6px 0;color:#f8fafc">${esc(v)}</td></tr>`).join("");
  return `<section aria-label="${esc(title)}" style="margin-top:20px"><h2>${esc(title)}</h2><table style="width:100%;border-collapse:collapse;font-size:14px"><tbody>${trs}</tbody></table></section>`;
}

function buildEventSsrHtml(ev: Event2026Record): string {
  const fixed = hasFixedStartDate(ev as never);
  const datesLabel = fixed && ev.start_date
    ? `${ev.start_date}${ev.end_date && ev.end_date !== ev.start_date ? ` to ${ev.end_date}` : ""}`
    : "Dates to be announced";
  const location = [ev.city, ev.state_or_union_territory, ev.country].filter((x) => x && x !== "Multiple" && x !== "TBC").join(", ") || (ev.country || "India");
  const htr = eventHowToReach(ev as never);
  const rows: [string, string][] = [
    ["Event", ev.event_name],
    ["Sport", ev.sport],
    ...(ev.discipline ? [["Disciplines", ev.discipline] as [string, string]] : []),
    ["Competition Level", ev.competition_level],
    ["Dates", datesLabel],
    ["Host City / State", location],
    ["Venue", ev.venue ?? (ev.city || "To be announced")],
    ["Organizer", ev.organizer ?? (ev.governing_federation || "Official federation")],
    ["Verification", ev.verification_status],
    ...(htr?.nearest_airport ? [["Nearest Airport", htr.nearest_airport] as [string, string]] : []),
    ...(htr?.nearest_railway ? [["Nearest Railway", htr.nearest_railway] as [string, string]] : []),
    ...(htr?.local_transit ? [["Local Transit", htr.local_transit] as [string, string]] : []),
  ];
  let html = buildKeyFactsTableHtml("Key Facts, Schedule & How to Reach", rows);
  if (htr?.google_maps_url) {
    html += `<p style="margin-top:8px"><a href="${esc(htr.google_maps_url)}" target="_blank" rel="noreferrer" style="color:#ff9933">Open venue in Google Maps →</a></p>`;
  }
  const bespokeFaqs = eventFaqsFor(ev.event_id) ?? eventFaqsFor(eventCanonicalSlug(ev.event_name));
  const faqList = bespokeFaqs?.faqs ?? buildAutoEventFaqs(ev as never);
  if (faqList.length > 0) {
    html += `<section aria-label="Frequently Asked Questions" style="margin-top:20px"><h2>Frequently Asked Questions</h2><dl>${faqList.map((f) => `<dt style="font-weight:700;margin-top:10px">${esc(f.q)}</dt><dd style="margin:4px 0 0 0;color:#cbd5e1">${esc(f.a)}</dd>`).join("")}</dl></section>`;
  }
  return html;
}

function buildFacilitySsrHtml(fac: FacilityEntry): string {
  const reg = fac.kind === "sai" && fac.sai.rg ? REGIONS[fac.sai.rg] : undefined;
  const rows: [string, string][] = [
    ["Facility", fac.name],
    ["Type", fac.kind === "sai" ? `SAI ${fac.type}` : "Khelo India Academy"],
    ["Location", fac.district ? `${fac.district}, ${fac.state}` : fac.state],
    ["Sports Offered", fac.sports.length ? fac.sports.join(", ") : "Check with academy / regional centre"],
    ...(reg ? [["Regional Office", `${reg.name} — ${reg.addr}`] as [string, string]] : []),
    ["Official Registry", FAC_DATE],
  ];
  return (
    buildKeyFactsTableHtml("Sports Facility Details & Location", rows) +
    `<p style="margin-top:10px"><a href="${esc(fac.mapsUrl)}" target="_blank" rel="noreferrer" style="color:#ff9933">Open directions in Google Maps →</a></p>`
  );
}

function buildDirectoryPayload() {
  const today = todayIst();
  const overrides = new Map(eventsStorage.listRegistrationOverrides().map((o) => [o.event_id, o]));
  const events = eventsStorage.listVerified().map((ev) => {
    const elig = isGoingAllowedForEvent(ev, overrides.get(ev.event_id) ?? null, today);
    const provenance = eventProvenance(ev);
    return {
      ...ev,
      live_status: liveStatus(ev, today),
      lane: laneOf(elig.allowed),
      going_allowed: elig.allowed,
      going_reason: elig.reason,
      register_url: registerUrlFor(ev),
      effective_registration_deadline: overrides.get(ev.event_id)?.deadline ?? ev.registration_deadline ?? null,
      ...(provenance ? { provenance } : {}),
    };
  });
  return { events, total: events.length, today };
}

function buildEventsHubSsrHtml(verified: Event2026Record[], today: string): string {
  const ongoing = verified.filter((ev) => ev.start_date && ev.end_date && ev.start_date <= today && today <= ev.end_date);
  const upcoming = verified.filter((ev) => ev.start_date && ev.start_date > today);
  const sportsCount = new Set(verified.map((ev) => ev.sport)).size;
  const statesCount = new Set(verified.map((ev) => ev.state_or_union_territory).filter(Boolean)).size;
  const stats = buildKeyFactsTableHtml("2026–27 Verified Directory Summary", [
    ["Total Verified Events", String(verified.length)],
    ["Ongoing Now", String(ongoing.length)],
    ["Upcoming Events", String(upcoming.length)],
    ["Sports Covered", String(sportsCount)],
    ["States & Union Territories", String(statesCount)],
  ]);
  const featured = [...ongoing.slice(0, 8), ...upcoming.slice(0, 17)];
  const rows = featured.map((ev) => {
    const fixed = hasFixedStartDate(ev as never);
    const when = fixed && ev.start_date ? `${ev.start_date}${ev.end_date && ev.end_date !== ev.start_date ? ` to ${ev.end_date}` : ""}` : "Dates TBA";
    return `<tr><td><a href="${esc(eventCanonicalPath(ev))}" style="color:#ff9933">${esc(ev.event_name)}</a></td><td>${esc(ev.sport)}</td><td>${esc([ev.city, ev.state_or_union_territory].filter(Boolean).join(", "))}</td><td>${esc(when)}</td></tr>`;
  }).join("");
  return `${stats}<section aria-label="Ongoing & Upcoming Events" style="margin-top:20px"><h2>Ongoing &amp; Upcoming Verified Events</h2><table style="width:100%;border-collapse:collapse;font-size:14px"><thead><tr><th align="left">Event</th><th align="left">Sport</th><th align="left">Location</th><th align="left">Dates</th></tr></thead><tbody>${rows}</tbody></table></section>`;
}

function buildDeskWireList(): { slug: string; title: string; excerpt: string; g: string; image: string | null; published_at: string }[] {
  try {
    const rows = articlesStorage.list("published", 50) as any[];
    return rows.map((r) => ({
      slug: String(r.slug ?? ""),
      title: String(r.title ?? ""),
      excerpt: String(r.dek ?? r.standfirst ?? r.body ?? "").slice(0, 220),
      g: String(r.g ?? "asian"),
      image: r.image ?? null,
      published_at: String(r.published_at ?? r.updated_at ?? "").slice(0, 10),
    })).filter((r) => r.slug && r.title);
  } catch {
    return [];
  }
}

function buildNewsSsrHtml(deskArticles: { slug: string; title: string; excerpt: string; published_at: string }[] = []): string {
  const bySlug = new Map<string, { slug: string; title: string; date: string; dek: string }>();
  for (const a of ARTICLES) {
    bySlug.set(a.slug, { slug: a.slug, title: a.title, date: a.date, dek: a.dek || a.body.slice(0, 180) });
  }
  for (const d of deskArticles) {
    const existing = bySlug.get(d.slug);
    if (!existing) {
      bySlug.set(d.slug, { slug: d.slug, title: d.title, date: d.published_at, dek: d.excerpt });
    }
  }
  const items = [...bySlug.values()]
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.slug.localeCompare(b.slug)))
    .slice(0, 20);
  const listHtml = items.map((a) => `<article style="margin:12px 0;padding-bottom:12px;border-bottom:1px solid #1e293b"><h3 style="margin:0 0 4px"><a href="/news/${esc(a.slug)}" style="color:#ff9933">${esc(a.title)}</a></h3><p style="margin:0;font-size:13px;color:#94a3b8">${esc(a.date)}</p><p style="margin:4px 0 0;color:#cbd5e1">${esc(a.dek)}</p></article>`).join("");
  return `<section aria-label="Latest Desk Stories" style="margin-top:20px"><h2>Momentum India Desk — Latest Stories (${bySlug.size} published)</h2>${listHtml}</section>`;
}

function buildGamesOrMedalsSsrHtml(pathname: string): { extraHtml: string; ssrData?: unknown } {
  if (pathname === "/games/asian-games/aichi-nagoya-2026") {
    const rows = TALLY26.slice(0, 12).map((r) => ({ rank: r[0], nation: r[1], gold: r[2], silver: r[3], bronze: r[4], total: r[5] }));
    return {
      extraHtml: buildKeyFactsTableHtml("Aichi-Nagoya 2026 Asian Games Overview", [
        ["Dates", "19 September – 4 October 2026"],
        ["Host City", "Aichi-Nagoya, Japan"],
        ["India Rank & Tally", "4th — 85 medals (21 Gold, 27 Silver, 37 Bronze)"],
      ]) + buildMedalTableHtml("Aichi-Nagoya 2026 Asian Games Medal Table", rows),
    };
  }
  if (pathname === "/games/commonwealth-games/glasgow-2026") {
    const rows = GLASGOW_TOP.map((r) => ({ rank: r[0], nation: r[1], gold: r[2], silver: r[3], bronze: r[4], total: r[2] + r[3] + r[4] }));
    return {
      extraHtml: buildKeyFactsTableHtml("Glasgow 2026 Commonwealth Games Overview", [
        ["Dates", "23 July – 2 August 2026"],
        ["Host City", "Glasgow, Scotland"],
        ["India Rank & Tally", "4th — 39 medals (13 Gold, 17 Silver, 9 Bronze)"],
      ]) + buildMedalTableHtml("Glasgow 2026 Commonwealth Games Medal Table", rows),
    };
  }
  if (pathname === "/games/ahmedabad-2030") {
    return {
      extraHtml: buildKeyFactsTableHtml("Ahmedabad 2030 Commonwealth Games Key Facts", [
        ["Edition", "24th (Centenary) Commonwealth Games"],
        ["Host City", "Ahmedabad (Amdavad), Gujarat, India"],
        ["Window", "October 2030 (exact dates TBA)"],
        ["Confirmed Sports", "Athletics, Swimming, Table Tennis, Bowls, Weightlifting, Artistic Gymnastics, Netball, Boxing"],
      ]),
    };
  }
  if (pathname === "/para") {
    let paraPayload: any = null;
    try {
      const list = paralympicStorage.list();
      const active = list.find((p) => p.year === 2026) || list[0];
      let table: any[] = [];
      let topAthletes: any[] = [];
      try {
        if (active?.table_json) table = JSON.parse(active.table_json);
        if (active?.top_athletes_json) topAthletes = JSON.parse(active.top_athletes_json);
      } catch {}
      topAthletes = topAthletes.map((a: any) => ({ ...a, profileSlug: rosterProfileSlugForName(a?.name ?? "") ?? null }));
      paraPayload = {
        active: active ? { ...active, table, topAthletes } : null,
        editions: list.map((p) => ({ id: p.id, name: p.games_name, year: p.year, host: p.host, dates: p.dates, indiaRank: p.india_rank, gold: p.gold, silver: p.silver, bronze: p.bronze, total: p.total, source: p.source })),
        source: active?.source ?? "International Paralympic Committee (IPC) & PCI",
      };
      const rows = Array.isArray(table) && table.length > 0 ? table : [{ rank: 4, nation: "India", gold: 30, silver: 35, bronze: 49, total: 114 }];
      return {
        extraHtml: buildKeyFactsTableHtml("5th Asian Para Games (Aichi-Nagoya 2026)", [
          ["Dates", "18 – 24 October 2026"],
          ["Host", "Aichi-Nagoya, Japan"],
          ["India Result", "4th — 114 medals (30 Gold, 35 Silver, 49 Bronze)"],
        ]) + buildMedalTableHtml("Asian Para Games 2026 Medal Table", rows),
        ssrData: { kind: "para", paralympics: paraPayload },
      };
    } catch {}
  }
  return { extraHtml: "" };
}

export function renderPage(template: string, pathname: string, req: Request) {
  const rawUrl = (req as { originalUrl?: string } | undefined)?.originalUrl ?? "";
  const queryPart = rawUrl.includes("?") ? rawUrl.slice(rawUrl.indexOf("?") + 1).split("#")[0] : "";
  const hasQuery = queryPart.length > 0;

  let s: Seo & { canonicalPath?: string } = seoFor(hasQuery ? `${pathname}?${queryPart}` : pathname);
  let extraHtml = "";
  let ssrData: unknown = null;

  const evm = pathname.match(/^\/events\/([^/]+)$/) ?? pathname.match(/^\/major-events\/([^/]+)$/);
  if (evm) {
    try {
      const ev = eventsStorage.getById(evm[1]);
      if (ev) {
        s = buildEventSeo(ev, pathname);
        extraHtml = buildEventSsrHtml(ev);
        ssrData = { kind: "event-detail", event: ev, directory: buildDirectoryPayload().events };
      }
    } catch {}
  }
  const fm = pathname.match(/^\/facilities\/([^/]+)$/);
  if (fm) {
    const fac = findFacilityBySlug(fm[1]);
    if (fac) {
      s = buildFacilitySeo(fac);
      extraHtml = buildFacilitySsrHtml(fac);
      ssrData = { kind: "facility-detail", facility: fac };
    }
  }
  // Roster athlete pages (v1.4.124 batch 3): server-side slug validation.
  // seoFor() above only knows the on-site PEOPLE records, so a roster
  // slug falls through to its 404. A slug in the valid set (PEOPLE +
  // merged roster slugs) gets a 200 with the shared rosterProfileSeo();
  // an unknown slug keeps seoFor's 404 — never a blanket 200, so
  // mistyped athlete URLs stay soft-404-free and unindexed. The site
  // sport comes from the PEOPLE record where one exists (it is the
  // sport of the athlete's verified medals); roster-only rows pass
  // nothing and take their first-listed sport.
  const am = pathname.match(/^\/athletes\/([^/]+)$/);
  if (am && !findPerson(am[1])) {
    const row = rosterProfileBySlug(am[1]);
    if (row) {
      const site = row.on_site && row.site_slug ? findPerson(row.site_slug) : undefined;
      s = rosterProfileSeo(row, site?.sport);
      // v1.4.189 (CTO review): Person only when identity data is
      // verified — a name plus at least one verified anchor (a
      // sport or a Games appearance). A row with neither gets no
      // Person block. No shipped row lacks both (verified 8 Dec
      // 2026: 0 of 3,619 roster rows), so this is a guard for
      // future roster imports, not a change to any live page.
      try {
        const sport = primarySport(row, site?.sport);
        if (!sport && !(row.games ?? []).length) {
          s.jsonld = (s.jsonld ?? []).filter((j) => j["@type"] !== "Person");
        }
      } catch {}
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
      if (isPublicArticleRow(row)) {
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
      const isMonthArchive = !!hubSlugs.month && !hubSlugs.sport && !hubSlugs.state && !hubSlugs.city;
      if (hub && hubEvents.length > 0) {
        const title = hubTitle(hub);
        const desc = hubDescription(hub, hubEvents.length);
        const sorted = [...hubEvents].sort((a, b) => (a.start_date ?? "").localeCompare(b.start_date ?? "") || a.event_name.localeCompare(b.event_name));
        const body = [desc, ...sorted.map((ev) => `${ev.event_name} — ${ev.sport}, ${ev.city}, ${ev.state_or_union_territory}, ${hasFixedStartDate(ev) ? `${ev.start_date}${ev.start_date === ev.end_date ? "" : " to " + ev.end_date}` : "Dates TBA"}.`)];
        s = { path: pathname, title: withSite(title), description: desc, image: "/img/stadium.webp", type: "website", status: 200, noindex: true, h1: title, body, crumbs: hubCrumbs(hub),
          jsonld: [hubItemListJsonLd(hub, sorted)] };
        ssrData = { kind: "event-hub", directory: buildDirectoryPayload() };
      } else if (isMonthArchive && hub) {
        const title = hubTitle(hub);
        const desc = hubDescription(hub, 0);
        s = { path: pathname, title: withSite(title), description: desc, image: "/img/stadium.webp", type: "website", status: 200, noindex: true, h1: title, body: [desc, "No events are scheduled for this calendar month. Browse all verified events."], links: [["All verified events", "/events"]], crumbs: hubCrumbs(hub) };
        ssrData = { kind: "event-hub", directory: buildDirectoryPayload() };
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
          ...rel.events.map((e): [string, string] => [e.event_name, eventCanonicalPath(e)]),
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
      if (all.length > 0) {
        s.links = all.sort((x, y) => x[0].localeCompare(y[0]));
        const first24 = s.links.slice(0, 24).map(([label]) => label);
        s.body = [
          `The directory opens with: ${first24.join("; ")}. ${all.length.toLocaleString("en-IN")} athletes and teams in all — every Indian who represented India at the Olympics, Paralympics, Asian Games, Asian Para Games or Commonwealth Games, plus senior national-team players and chess grandmasters.`,
          ...s.body,
        ];
        ssrData = {
          kind: "athletes",
          total: all.length,
          sample: s.links.slice(0, 24).map(([label, href]) => ({ label, href })),
        };
      }
    } catch {}
  }
  if (pathname === "/events" || pathname === "/major-events" || pathname === "/local-events") {
    try {
      const dir = buildDirectoryPayload();
      const allItems = dir.events;
      const items = pathname === "/major-events"
        ? allItems.filter((ev) => isMajorEventMeta(ev))
        : pathname === "/local-events"
          ? allItems.filter((ev) => !isMajorEventMeta(ev))
          : allItems;
      if (allItems.length > 0) {
        const n = items.length;
        if (pathname === "/events") {
          s.description = `The verified directory of ${n} Indian sporting events for 2026–27 across all 28 States and 8 Union Territories — an interactive national map, calendar, and entries you can follow or take part in.`;
        }
        s.body = [`Showing ${n} verified competitions from the ${allItems.length}-event 2026–27 directory.`, ...s.body];
        const today = dir.today;
        s.links = items.map((ev): [string, string] => {
          const fixed = hasFixedStartDate(ev as never);
          const dateText = fixed ? `${ev.start_date}${ev.start_date === ev.end_date ? "" : " to " + ev.end_date}` : "Dates TBA";
          const status = !fixed ? "Dates TBA"
            : (ev.start_date ?? "") <= today && today <= (ev.end_date ?? "") ? "Ongoing"
            : (ev.start_date ?? "") > today ? "Upcoming" : "Concluded";
          const parts = [ev.sport, [ev.city, ev.state_or_union_territory].filter(Boolean).join(", "), dateText].filter(Boolean);
          if (status !== dateText) parts.push(status);
          return [`${ev.event_name} — ${parts.join(", ")}`, eventCanonicalPath(ev)];
        });
        s.jsonld = [...(s.jsonld ?? []), { "@context": "https://schema.org", "@type": "ItemList", name: s.h1, numberOfItems: items.length, itemListElement: items.map((ev, i) => ({ "@type": "ListItem", position: i + 1, name: ev.event_name, url: eventCanonicalPath(ev) })) }];
        extraHtml = buildEventsHubSsrHtml(items as unknown as Event2026Record[], today);
        ssrData = {
          kind: pathname === "/major-events" ? "major-events" : pathname === "/local-events" ? "local-events" : "events",
          directory: dir,
        };
      }
    } catch {}
  }
  // v1.4.188 (F) — /facilities: the same crawler-shell listing as
  // /athletes and /events. The page is a live route with real SAI
  // data (117 SAI centres, 99 open; 214 Khelo India academies —
  // client/src/data/facilities.json, official lists as of FAC_DATE),
  // so the shell lists every open centre and academy with the same
  // link the page renders (Google Maps directions / map search —
  // facilities have no detail page of their own, so there is no
  // internal URL to point at). Sorted the way the page sorts the SAI
  // list (type, then state); academies keep file order, as the page
  // does. The counted body line follows the /events pattern above.
  // Guarded: a failure, or an empty dataset, leaves the lean shell
  // (an empty dataset shows the honest static description, never a
  // blank page).
  if (pathname === "/facilities") {
    try {
      const saiOpen = SAI.filter((x) => x.st === "open").sort((a, b) => a.t.localeCompare(b.t) || a.s.localeCompare(b.s));
      const total = saiOpen.length + ACADEMIES.length;
      if (total > 0) {
        s.body = [`The directory lists ${saiOpen.length} open SAI centres and ${ACADEMIES.length} Khelo India academies across ${STATES.length} states and Union Territories. Official lists as of ${FAC_DATE}.`, ...s.body];
        s.links = [
          ...saiOpen.map((x): [string, string] => [`${x.n} (${x.t}), ${x.s} — ${x.d.join(", ")}`, mapsDir(x)]),
          ...ACADEMIES.map((x): [string, string] => [`${x.n}, ${x.dist}, ${x.s} — ${x.d.join(", ")}`, mapsSearch(`${x.n.replace(/\(.*?\)/g, "")} ${x.dist} ${x.s}`)]),
        ];
        // v1.4.189 (CTO review): SportsActivityLocation, only for
        // verified locations — the open SAI centres and the Khelo
        // India academies from the official lists (FAC_DATE). Closed
        // SAI centres get no entry: they are not places to train.
        // One ItemList, compact fields (name / state / district /
        // sports), the same set the shell links above.
        const locations: Record<string, unknown>[] = [
          ...saiOpen.map((x) => ({ "@type": "SportsActivityLocation", name: `${x.n} (${x.t})`, address: { "@type": "PostalAddress", addressRegion: x.s }, sport: x.d })),
          ...ACADEMIES.map((x) => ({ "@type": "SportsActivityLocation", name: x.n, address: { "@type": "PostalAddress", addressLocality: x.dist, addressRegion: x.s }, sport: x.d })),
        ];
        s.jsonld = [...(s.jsonld ?? []), { "@context": "https://schema.org", "@type": "ItemList", name: "Sports facilities in India", numberOfItems: locations.length, itemListElement: locations.map((item, i) => ({ "@type": "ListItem", position: i + 1, item })) }];
        extraHtml = `<section aria-label="Facility Directory Pages" style="margin-top:20px"><h2>All ${OPEN_FACILITIES.length} Open Facility Profiles</h2><ul>${OPEN_FACILITIES.slice(0, 50).map((f) => `<li><a href="/facilities/${esc(f.slug)}" style="color:#ff9933">${esc(f.name)}</a> — ${esc(f.district ? `${f.district}, ${f.state}` : f.state)}</li>`).join("")}</ul></section>`;
        ssrData = { kind: "facilities", openSai: saiOpen.length, academies: ACADEMIES.length, total, statesCount: STATES.length };
      }
    } catch {}
  }
  // v1.4.189 (#20) — /about/sources: the methodology sections
  // in SSR form (source hierarchy, medal counting rules, data
  // completeness, last successful checks, known discrepancies,
  // correction policy). The client page renders Worker D's trust
  // dashboard; this shell carries the same methodology as plain
  // text for crawlers and no-JS visitors. Guarded: a failure
  // leaves the lean shell.
  if (pathname === "/about/sources") {
    try {
      const verified = eventsStorage.listVerified();
      const editions = medalEditionsStorage.getAll();
      const sums = { olympics: 0, asianGames: 0, commonwealthGames: 0 };
      for (const e of editions) {
        if (e.games_type === "olympics") sums.olympics += e.total;
        else if (e.games_type === "asian-games") sums.asianGames += e.total;
        else if (e.games_type === "commonwealth") sums.commonwealthGames += e.total;
      }
      s.body = [
        ...s.body,
        ...sourcesMethodologyParagraphs({
          verifiedEvents: verified.length,
          eventsWithoutCoordinates: verified.filter((ev) => ev.latitude == null || ev.longitude == null).length,
          athletesInDirectoryApi: athletesStorage.list({ limit: 1 }).total,
          rosterRows: loadRosterRows().length,
          medalSums: sums,
          canonicalPin: { olympics: CANONICAL_TALLY.olympics, asianGames: CANONICAL_TALLY.asianGames, commonwealthGames: CANONICAL_TALLY.commonwealthGames },
          lastIngestAt: toIso8601Utc(ingestMeta.lastIngestAt()),
        }),
      ];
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
     - window.__MI_HERO__: the hero lead — the IDENTICAL rule heroLead
       uses (shared/hero-lead.ts): the ongoing major first (tier-ranked
       pick among eligible EXACT-date rows running today), else the
       next upcoming major (earliest start_date with end_date >= today,
       IST, EXACT-date rows only), so the hero renders the lead on
       first paint instead of flipping from the story fallback when
       the directory query resolves. home.tsx reads it once; the query
       later confirms the same event. Absent when no event qualifies
       (then the old behaviour applies). v1.4.192: the seed carries
       the rule fields (event_type, competition_level, age_category,
       date_precision, verification_status) alongside the display
       fields, so heroLead([seed]) classifies the seed exactly as the
       server did — without them the seed would fail the eligibility
       filter and the hero would flip on first paint. The seed reads
       eventsStorage.listVerified() (566 v- rows) and the client
       directory endpoint serves the same listVerified() set, so the
       two agree by construction; the Dec 2026–Mar 2027 sweep was
       also run against the full 634-row table and produced identical
       picks, so the 68 legacy slug rows change nothing either.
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
      const dir = buildDirectoryPayload();
      const items = dir.events;
      const deskArticles = buildDeskWireList();
      if (items.length > 0) {
        const today = dir.today;
        const underway = items.filter(ev => ev.start_date !== null && ev.start_date <= today && ev.end_date !== null && today <= ev.end_date).length;
        s.body = [...s.body, `The 2026–27 directory lists ${items.length} verified Indian sporting events, ${underway} of them under way today.`];
        const next = pickOngoingMajor(items, today) ?? pickNextMajor(items, today);
        if (next) {
          const hero = { event_id: next.event_id, event_name: next.event_name, sport: next.sport, city: next.city, state_or_union_territory: next.state_or_union_territory, venue: next.venue ?? null, start_date: next.start_date, end_date: next.end_date, event_type: next.event_type, competition_level: next.competition_level, age_category: next.age_category, date_precision: next.date_precision, verification_status: next.verification_status };
          heroScript = `<script>window.__MI_HERO__=${JSON.stringify(hero).replace(/</g, "\\u003c")}</script>`;
        }
      }
      ssrData = { kind: "home", eventsTotal: dir.total, directory: dir, deskArticles };
    } catch {}
    lcpPreload = lcpLink("/img/crowd.webp", "100vw");
  } else if (pathname === "/events" || pathname === "/major-events" || pathname === "/local-events") {
    lcpPreload = lcpLink("/img/stadium.webp", "100vw");
  } else if (pathname === "/news") {
    try {
      const deskArticles = buildDeskWireList();
      const first = recentNewsItems(newsSitemapArticles(), deskArticles.map((d) => ({ slug: d.slug, title: d.title, date: d.published_at })))[0];
      if (first) lcpPreload = lcpLink(articleImage({ slug: first.slug, title: first.title }), "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px");
      extraHtml = buildNewsSsrHtml(deskArticles);
      const verifiedCount = eventsStorage.listVerified().length;
      ssrData = { kind: "news", eventsTotal: verifiedCount, deskArticles };
    } catch {}
  } else {
    const gm = buildGamesOrMedalsSsrHtml(pathname);
    if (gm.extraHtml) extraHtml = gm.extraHtml;
    if (gm.ssrData) ssrData = gm.ssrData;
  }
  // v1.4.189 (CTO review — structured data, server side only; the
  // client seoFor() in client/src/lib/seo.ts is untouched):
  // (a) FAQPage for evergreen Q&A only. seoFor() builds the /faq
  // FAQPage from the 8 standing FAQs AND the 50 weekly Desk
  // questions; the weekly set is dated content (its own "next
  // update" line goes stale between refreshes), so the served
  // JSON-LD keeps the 8 standing FAQs only. The page itself still
  // renders the weekly set — this changes the structured data,
  // not the page.
  if (pathname === "/faq" && s.jsonld) {
    const faq = s.jsonld.find((j) => j["@type"] === "FAQPage") as Record<string, unknown> | undefined;
    if (faq) {
      faq.mainEntity = FAQS.map(([q, ans]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: ans } }));
    }
  }
  // (b) BreadcrumbList on all pages. headTags() already builds one
  // from s.crumbs; the top-level pages without crumbs (/legacy,
  // /about, /contact, /facilities, ...) had none. A 200 page with
  // no crumbs and no BreadcrumbList already in jsonld gets Home →
  // this page (the h1 as the name). The homepage is skipped (a
  // one-item breadcrumb is noise) and so are non-200 pages.
  if (pathname !== "/" && s.status === 200 && !(s.crumbs?.length) && !(s.jsonld ?? []).some((j) => j["@type"] === "BreadcrumbList")) {
    s.jsonld = [...(s.jsonld ?? []), { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Home", item: "/" }, { "@type": "ListItem", position: 2, name: s.h1, item: pathname }] }];
  }
  // Only the privacy notice includes a stated revision date.
  if (pathname === "/about" || pathname.startsWith("/about/") || pathname === "/privacy") {
    const dateModified = pathname === "/privacy" || pathname === "/about/privacy" ? "2026-11-21" : undefined;
    s.jsonld = [...(s.jsonld ?? []), { "@context": "https://schema.org", "@type": "WebPage", name: s.h1, url: pathname, ...(dateModified ? { dateModified } : {}) }];
  }
  // Sitemap selection is narrower than the searchable archive.
  if (s.status !== 200 || NOINDEX_STATIC_PATHS.has(pathname) || am ||
    (s.canonicalPath && s.canonicalPath !== pathname)) s.noindex = true;
  const origin = siteUrl(req);
  const canonUrl = origin + ((s.canonicalPath ?? s.path) === "/" ? "/" : (s.canonicalPath ?? s.path));
  const ssrSeoScript = `<script id="__MI_SSR_SEO__" type="application/json">${JSON.stringify({ path: pathname, noindex: !!s.noindex, nofollow: !!s.nofollow, canonical: canonUrl, title: s.title, description: s.description }).replace(/</g, "\\u003c")}</script>`;
  const ssrDataScript = ssrData
    ? `<script id="__MI_SSR_DATA__" type="application/json">${JSON.stringify(ssrData).replace(/</g, "\\u003c")}</script><script>try{var _d=document.getElementById("__MI_SSR_DATA__");if(_d&&_d.textContent)window.__MI_SSR_DATA__=JSON.parse(_d.textContent)}catch{}</script>`
    : "";
  let html = template
    .replace(/<title>[\s\S]*?<\/title>\s*/i, "")
    .replace(/<!--\s*(?:Primary Search Engine Tags|Open Graph \/ Social Preview|Twitter \/ X Card|Google Knowledge Graph Schema[^>]*)-->\s*/gi, "")
    .replace(/<meta\s+(?:name|property)="(?:title|description|keywords|robots|og:[^"]+|twitter:[^"]+)"[^>]*>\s*/gi, "")
    .replace(/<link\s+rel="canonical"[^>]*>\s*/gi, "")
    .replace(/<script\s+type="application\/ld\+json">[\s\S]*?<\/script>\s*/gi, "");
  html = html.replace(/<head>/i, `<head>\n    <base href="/" />\n    ${headTags(s, origin)}\n    ${lcpPreload}\n    ${ssrSeoScript}${ssrDataScript}\n    <script>window.__MI_PATH__=1</script>${heroScript}`);
  html = html.replace(/<div id="root"><\/div>/, `<div id="root">${shell(s, extraHtml)}</div>`);
  return { html, status: s.status, noindex: !!s.noindex, nofollow: !!s.nofollow };
}

/** Google News sitemap XML for the given (already window-filtered) items.
    publication_date is the publication date at midnight UTC — Desk dates
    are day-granularity, so midnight is the honest reading of the stored
    date. Pure: unit-tested in tests/unit/v1-4-25.test.ts. v1.4.174: items
    whose date is not a real calendar date are skipped, not fed to
    `new Date()` — "2026-13-01" used to throw (RangeError, the whole
    route 500s) and "2026-02-30" used to roll over silently to 2 Mar. */
export function buildNewsSitemapXml(items: NewsSitemapItem[]): string {
  const rows = items.map(a => {
    const iso = toIsoDate(a.date, "");
    if (!iso || !isRealDateString(iso)) return "";
    const pub = new Date(`${iso}T00:00:00Z`).toISOString();
    return `  <url><loc>${esc(CANONICAL_ORIGIN + "/news/" + a.slug)}</loc><news:news><news:publication><news:name>The Momentum India</news:name><news:language>en</news:language></news:publication><news:publication_date>${esc(pub)}</news:publication_date><news:title>${esc(a.title)}</news:title></news:news></url>`;
  }).filter(Boolean).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n${rows}\n</urlset>\n`;
}

/** Local Express rendering follows the same content rules as the Worker. */
export function collectSitemapEntries(): { core: SitemapRow[]; athletes: SitemapRow[]; todayIso: string } {
  const todayIso = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const entries = new Map<string, SitemapRow>();
  for (const row of sitemapEntries()) entries.set(row.path, row);
  const events = eventsStorage.listVerified();
  for (const ev of sitemapEvents(events, todayIso)) {
    const path = eventCanonicalPath(ev);
    entries.set(path, { path, lastmod: contentTimestamp(ev.last_updated_at) ?? "", priority: 0.7 });
  }
  const news = articlesStorage.list("published", 50) as { slug: string; updated_at: string; published_at: string }[];
  for (const item of news.filter(x => contentTimestamp(x.published_at)).slice(0, 6)) {
    const path = "/news/" + item.slug;
    const lastmod = contentTimestamp(item.updated_at) ?? contentTimestamp(item.published_at) ?? "";
    entries.set(path, { path, lastmod, priority: 0.7 });
  }
  const { sports } = searchHubs(events, todayIso);
  for (const [, path] of sports) {
    if (seoFor(path).status === 200) entries.set(path, { path, lastmod: "", priority: 0.7 });
  }
  return { core: [...entries.values()], athletes: [], todayIso };
}

export function getSitemapPathSet(): Set<string> {
  const { core } = collectSitemapEntries();
  return new Set(core.map((e) => e.path));
}

type SitemapRow = { path: string; lastmod: string; priority: number };

function sitemapXml(rows: SitemapRow[]): string {
  const o = CANONICAL_ORIGIN;
  const body = rows.map((e) => {
    const lm = toIsoDate(e.lastmod, "");
    const lastmodTag = lm && isRealDateString(lm) ? `<lastmod>${lm}</lastmod>` : "";
    return `  <url><loc>${esc(o + e.path)}</loc>${lastmodTag}<priority>${e.priority.toFixed(1)}</priority></url>`;
  }).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

export function registerSeoRoutes(app: Express) {
  app.get("/privacy.txt", (_req, res) => {
    const candidates = [
      path.resolve(__dirname, "public", "privacy.txt"),
      path.resolve(__dirname, "..", "client", "public", "privacy.txt"),
      path.resolve(process.cwd(), "client", "public", "privacy.txt"),
    ];
    const file = candidates.find((p) => fs.existsSync(p));
    if (!file) return res.status(404).type("text/plain").send("Privacy policy not found");
    res.type("text/plain").set("Cache-Control", "public, max-age=3600").send(fs.readFileSync(file, "utf8"));
  });
  app.get("/robots.txt", (_req, res) => {
    res.type("text/plain").set("Cache-Control", "public, max-age=3600").send(
      `User-agent: OAI-SearchBot\nAllow: /\nDisallow: /api/\n\nUser-agent: ChatGPT-User\nAllow: /\nDisallow: /api/\n\nUser-agent: PerplexityBot\nAllow: /\nDisallow: /api/\n\nUser-agent: Perplexity-User\nAllow: /\nDisallow: /api/\n\nUser-agent: Claude-Web\nAllow: /\nDisallow: /api/\n\nUser-agent: anthropic-ai\nAllow: /\nDisallow: /api/\n\nUser-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${CANONICAL_ORIGIN}/sitemap.xml\n`);
  });
  app.get("/news-sitemap.xml", (_req, res) => {
    let items: NewsSitemapItem[] = [];
    try {
      const db = articlesStorage.list("published", 500) as { slug: string; title: string; published_at: string }[];
      items = recentNewsItems(
        newsSitemapArticles(),
        db.map(a => ({ slug: a.slug, title: a.title ?? "", date: toIsoDate(a.published_at, "") })),
      );
    } catch {}
    res.type("application/xml").set("Cache-Control", "public, max-age=3600").send(buildNewsSitemapXml(items));
  });
  app.get("/sitemap.xml", (_req, res) => {
    const { core } = collectSitemapEntries();
    res.type("application/xml").set("Cache-Control", "public, max-age=3600").send(sitemapXml(core));
  });
  app.get("/sitemap-core.xml", (_req, res) => {
    res.redirect(301, "/sitemap.xml");
  });
  app.get("/sitemap-athletes.xml", (_req, res) => {
    res.status(410).type("text/plain").set("Cache-Control", "public, max-age=3600").send("Gone: athlete roster stubs removed from sitemap.");
  });
}
