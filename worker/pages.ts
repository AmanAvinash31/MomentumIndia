import {
  coveredSeo, CRAWL_NAV, LEGACY, deskArticleSeo, hasFilters, indexablePeopleSlugs, seoFor, shareTitleFor, withSite, canonicalUrl, type Crumb, type DeskArticle, type Seo,
} from "../client/src/lib/seo";
import { athleteEventMatches, isIndexableAthlete } from "../shared/athlete-seo";
import { cleanSportLabel } from "../shared/events-directory";
import { canonicalIndianCity, isOfficialIndianState } from "../shared/india-cities";
import { tournamentRows } from "./tournament";
import { tournamentUrl,youthGames,normal,medals,filters,selectResults,eventLabel,sportPath } from "../shared/tournament";
import { athleteDirectoryHref } from "../client/src/lib/seo";
import { AICHI_MEDALS, GLASGOW_MEDALS } from "../client/src/data/games-2026-medals";
import { CWG, PEOPLE, SPORTS, sportImage } from "../client/src/data";
import { OPEN_FACILITIES } from "../client/src/data/rise";
import { getAthleteExtras } from "../client/src/data/athlete-profile-extras";
import { ASIAN_PARA, protectedPages, robotsValue, sportKey } from "../shared/search-policy";
import { DiscoveryLinks } from "../client/src/components/discovery-links";
import { discoveryGroups } from "./search-links";
import { primaryTable, paraResults } from "./tables";
import { getKiygHomeTeaser, getKiygSummary, renderKiygSsrHtml } from "./khelo-india";
import { KIYG_ROUTE, applyKiygOverlayToEvent, kiygFaqs, type KiygTallySummary } from "../shared/khelo-india";
import { PUBLIC_ARTICLE_WHERE } from "../shared/article-guards";
import { SITE_NAME, SITE_ORIGIN } from "../shared/brand";
import { dedupePlaceParts, eventCanonicalPath, formatTitleWithCap, isLocalParticipationEvent, laneOf, liveStatus, registerUrlFor, clipSeoText } from "../shared/events-directory";
import {knownPlace} from "../shared/event-schema";
import {
  filterHubEvents, hubCrumbs, hubDescription, hubItemListJsonLd, hubSportOf, hubTitle,
  localPlaceSummary, parseHubPath, parseLocalPlacePath, resolveHubSlugs, slugify,
} from "../shared/events-hubs";
import { pageSchema } from "../shared/route-schema";
import { rosterShard } from "../shared/roster-shard";
import { INDIA_STATES_AND_UTS } from "../shared/india-cities";
import { todayIst } from "../shared/time-ist";
import { isGoingAllowedForEvent } from "../server/registration-overrides";
import { escapeText as esc, newsRows } from "./discovery";
import { getEventRouteIndex, getEventsSnapshot } from "./cache";
import { eventDetailRow, getEventSlugIndex, loadRegistrationOverridesMap, normaliseEventRow, type EventRow } from "./events";
import type { Env } from "./types";

import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {EventFacts,EventFaqsSection,LiveBoard,Spotlight, type Calendar} from "../client/src/components/events/coverage";
import {liveCalendar,enrich,applyTourStops} from "./live";
import {eventBrief,isMajorIndianMultiSport,medalTallyFor,type CoveredEvent} from "../shared/coverage";

const redirects = new Map(LEGACY);
const missing = (path: string): Seo => ({ ...seoFor("/404"), path });
const json = (obj: unknown) => JSON.stringify(obj).replace(/</g, "\\u003c");
const fullUrl = (path: string) => new URL(path, SITE_ORIGIN).href;
const dateText = (ev: EventRow) => ev.start_date && ev.date_precision === "EXACT"
  ? ev.start_date + (ev.end_date && ev.end_date !== ev.start_date ? " – " + ev.end_date : "")
    + (ev.date_status === "TENTATIVE" ? " (tentative)" : "")
  : "Dates to be confirmed";

export function eventSeo(ev: EventRow): Seo {
  const norm = normaliseEventRow(ev);
  const city = knownPlace(norm.city);
  const state = knownPlace(norm.state_or_union_territory);
  const links: Crumb[] = [];
  for (const person of PEOPLE.filter(p => !p.isTeam && p.sport === norm.sport).slice(0, 4)) {
    links.push([person.name + " · " + person.sport + " profile", "/athletes/" + person.slug]);
  }
  const dateLabel = dateText(norm);
  const b = eventBrief(norm as CoveredEvent, todayIst());
  const tally = medalTallyFor(norm as CoveredEvent);
  const tallySummaryLine = tally?.entries.length
    ? `Medal Tally (${tally.asOfLabel || "Latest"}): ${tally.entries.slice(0, 3).map(e => `#${e.rank} ${e.team} ${e.gold}G/${e.silver}S/${e.bronze}B (${e.total})`).join(" · ")}`
    : "";
  const qfLines = isMajorIndianMultiSport(norm as CoveredEvent)
    ? [
        ...(b.quickFacts.statusSummary ? [b.quickFacts.statusSummary] : []),
        `Host State: ${b.quickFacts.hostState}`,
        `Host Cities / Venues: ${b.quickFacts.hostCities}`,
        `Dates: ${b.quickFacts.datesLabel}`,
        `Total Sports / Disciplines: ${b.quickFacts.totalSports}`,
        `Defending Champion / Broadcast: ${b.quickFacts.defendingOrBroadcast}`,
        ...(b.quickFacts.sportsList.length ? [`Sports list: ${b.quickFacts.sportsList.join(", ")}`] : []),
        ...(tallySummaryLine ? [tallySummaryLine] : []),
      ]
    : tallySummaryLine
      ? [tallySummaryLine]
      : [];
  return {
    ...coveredSeo(norm), links,
    body: [
      ...qfLines,
      dedupePlaceParts(norm.sport, dateLabel, knownPlace(norm.venue), city, norm.district && norm.district.toLowerCase() !== (city || "").toLowerCase() ? norm.district + " district" : "", state).join(" · "),
      norm.event_description || "", norm.organizer ? "Organised by " + norm.organizer : "",
      norm.prize_pool ? "Prize pool — " + norm.prize_pool : "",
      norm.price_or_registration_fee ? "Entry or registration fee — " + norm.price_or_registration_fee : "",
      norm.registration_deadline ? "Registration deadline — " + norm.registration_deadline : "",
      norm.eligibility ? "Eligibility — " + norm.eligibility : "",
    ].filter(Boolean),
  };
}

export async function directoryBootstrap(env: Env) {
  const today = todayIst();
  const [evSnap, overrides, kiygSummary] = await Promise.all([
    getEventsSnapshot(env.DB),
    loadRegistrationOverridesMap(env.DB),
    getKiygSummary(env.DB),
  ]);
  const sortedRows = [...evSnap.verifiedRows].sort(
    (a, b) =>
      String(a.start_date ?? "").localeCompare(String(b.start_date ?? "")) ||
      String(a.event_name ?? "").localeCompare(String(b.event_name ?? "")),
  );
  const events = sortedRows.map((raw) => {
    const ev = applyKiygOverlayToEvent(normaliseEventRow(raw as unknown as EventRow), kiygSummary);
    const override = overrides.get(ev.event_id) ?? null;
    const elig = isGoingAllowedForEvent(ev, override, today);
    return {
      ...ev,
      live_status: liveStatus(ev, today),
      lane: laneOf(elig.allowed),
      going_allowed: elig.allowed,
      register_url: registerUrlFor(ev),
      effective_registration_deadline: override?.deadline ?? ev.registration_deadline ?? null,
    };
  });
  return { events, total: events.length, today };
}

export async function homeCalendar(env: Env) {
  // A compact projection makes the first page independent of the much larger
  // directory API, which also includes directions, source lists and profiles.
  const today = todayIst();
  const [evSnap, overrides, kiygSummary] = await Promise.all([
    getEventsSnapshot(env.DB),
    loadRegistrationOverridesMap(env.DB),
    getKiygSummary(env.DB),
  ]);
  const sortedRows = [...evSnap.verifiedRows].sort(
    (a, b) =>
      String(a.start_date ?? "").localeCompare(String(b.start_date ?? "")) ||
      String(a.event_name ?? "").localeCompare(String(b.event_name ?? "")),
  );
  const events = sortedRows.map(raw => {
    const ev = applyKiygOverlayToEvent(normaliseEventRow(raw as unknown as EventRow), kiygSummary);
    applyTourStops([ev],today);
    const {
      event_id, event_name, sport, city, district, city_tier, state_or_union_territory, gender_category, event_type, coverage_json,
      competition_level, start_date, end_date, event_status, date_status, date_precision, prize_pool, watch_url,
      last_updated_at, data_verified_at, last_checked_at, match_changed_at,
    } = ev as EventRow & Record<string, unknown>;
    return {
      live_status:liveStatus(ev,today),lane:laneOf(isGoingAllowedForEvent(ev,overrides.get(ev.event_id),today).allowed),
      effective_registration_deadline:overrides.get(ev.event_id)?.deadline??ev.registration_deadline,
      registration_url:ev.registration_url,register_url:registerUrlFor(ev),official_event_url:ev.official_event_url,
      country:ev.country,latitude:ev.latitude,longitude:ev.longitude,venue:ev.venue,coordinate_source:ev.coordinate_source,
      event_id, event_name, sport, city, district, city_tier, state_or_union_territory, gender_category, event_type, coverage_json,
      competition_level, start_date, end_date, event_status, date_status, date_precision, prize_pool, watch_url,
      last_updated_at, data_verified_at, last_checked_at, match_changed_at,
      going_allowed: isGoingAllowedForEvent(ev, overrides.get(ev.event_id), today).allowed,
    };
  });
  return { events, total: events.length, today };
}

const qualifiedLinkTargets = (() => {
  const qualifiedSet = new Set(indexablePeopleSlugs());
  const entries: { name: string; slug: string; re: RegExp }[] = [];
  const seenNames = new Set<string>();
  const addTarget = (name: string, slug: string) => {
    const clean = name.trim();
    if (clean.length < 6 || seenNames.has(clean.toLowerCase())) return;
    seenNames.add(clean.toLowerCase());
    const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    entries.push({ name: clean, slug, re: new RegExp(`\\b${escaped}\\b`, "i") });
  };
  for (const p of PEOPLE) {
    if (!p.isTeam && qualifiedSet.has(p.slug)) addTarget(p.name, p.slug);
  }
  // Ensure D1 verified para champions are also auto-linked across stories & /para.
  addTarget("Sheetal Devi", "sheetal-devi");
  addTarget("Sumit Antil", "sumit-antil");
  return entries.sort((a, b) => b.name.length - a.name.length);
})();

function autoLinkAthletesHtml(text: string, linkedSlugs: Set<string>): string {
  const matches: { start: number; end: number; name: string; slug: string }[] = [];
  for (const target of qualifiedLinkTargets) {
    if (linkedSlugs.has(target.slug)) continue;
    const m = target.re.exec(text);
    if (!m || m.index === undefined) continue;
    const start = m.index;
    const end = start + m[0].length;
    if (matches.some((prev) => start < prev.end && end > prev.start)) continue;
    matches.push({ start, end, name: m[0], slug: target.slug });
    linkedSlugs.add(target.slug);
    if (matches.length >= 6) break;
  }
  if (!matches.length) return esc(text);
  matches.sort((a, b) => a.start - b.start);
  let out = "";
  let pos = 0;
  for (const m of matches) {
    out += esc(text.slice(pos, m.start));
    out += `<a href="/athletes/${esc(m.slug)}">${esc(m.name)}</a>`;
    pos = m.end;
  }
  out += esc(text.slice(pos));
  return out;
}

async function athlete(slug: string, env: Env, path: string): Promise<Seo> {
  type Profile = { name: string; sport: string; bio?: string; tagline?: string; is_team: number };
  const row = await env.DB.prepare("SELECT name,sport,bio,tagline,is_team FROM athletes WHERE slug=?").bind(slug).first<Profile>();
  if (row) {
    const sportDisp = cleanSportLabel(row.sport);
    const description = [row.name, sportDisp, row.tagline, row.bio].filter(Boolean).join(" · ");
    const indexable = isIndexableAthlete({
      slug,
      bio: row.bio,
      tagline: row.tagline,
      isTeam: row.is_team,
      verifiedDbBio: true,
    });
    return {
      path, status: 200, h1: row.name, type: "profile", title: withSite(sportDisp ? row.name + " – " + sportDisp + " profile & medals" : row.name),
      description: clipSeoText(description, 155), body: [description], crumbs: [["Athletes", "/athletes"]],
      image: sportDisp ? sportImage(sportDisp) : "/img/relay-1200.webp", noindex: !indexable,
      jsonld: [
        { "@context": "https://schema.org", "@type": row.is_team ? "SportsTeam" : "Person", name: row.name, url: path, ...(row.is_team ? {} : { nationality: "Indian" }), ...(sportDisp ? { jobTitle: `${sportDisp} athlete` } : {}), description: clipSeoText(description, 155) },
      ],
    };
  }
  const res = await env.ASSETS.fetch(fullUrl(rosterShard(slug)));
  if (!res.ok) throw new Error("Roster metadata unavailable");
  const bucket = await res.json() as Record<string, Seo>;
  if (!Object.hasOwn(bucket, slug)) return missing(path);
  return { ...bucket[slug], path };
}

type PageResult = { page: Seo; data?: unknown };
async function resolvePage(path: string, env: Env, rawSearch: string = ""): Promise<PageResult> {
  if (path === ASIAN_PARA) {
    return { page: seoFor(path), data: { kind: "asian-para", results: await paraResults(env) } };
  }
  if (path==="/live") {
    const calendar=await liveCalendar(env);
    const page=seoFor(path);
    page.jsonld=[{"@context":"https://schema.org","@type":"ItemList",name:page.h1,itemListElement:calendar.events.map((e,i)=>({
      "@type":"ListItem",position:i+1,name:e.event_name,url:eventCanonicalPath(e)
    }))}];
    return {page,data:{kind:"live",calendar}};
  }
  const detail = path.match(/^\/(?:major-events|events)\/([^/]+)$/);
  if (detail) {
    // The API allows loose search. A public URL must match a real slug or
    // legacy key exactly, so arbitrary strings never become indexable pages.
    const idx = await getEventSlugIndex(env.DB);
    const id = idx.byKey.get(detail[1].toLowerCase());
    if (!id) return { page: missing(path) };
    const found=await eventDetailRow(env.DB,id);
    if(!found||!["CONFIRMED","CROSS-VERIFIED"].includes(String(found.verification_status)))return {page:missing(path)};
    const rawRow={...found} as unknown as EventRow;
    const row = rawRow.event_id === "v-302"
      ? applyKiygOverlayToEvent(rawRow, await getKiygSummary(env.DB))
      : rawRow;
    await enrich(env,[row],todayIst());
    const page = eventSeo(row);
    if(row.event_id==="v-302"){
      page.links=[["KIYG 2026 medal explorer",KIYG_ROUTE],...(page.links||[])];
    }
    if(found.links_json){
      const links=JSON.parse(found.links_json) as {url:string;fields:string[]}[];
      if(links.length)page.sources=[...(page.sources||[]),...links.map(l=>[l.fields.join(", "),l.url] as [string,string])];
    }
    // Link concluded 2026 archives prominently to their verified 2027 edition when present.
    let nextEdition: { label: string; href: string } | undefined;
    if (/2026/.test(page.path) && liveStatus(row, todayIst()) === "completed") {
      const targetSlug = page.path.slice("/events/".length).replace(/2026/g, "2027");
      const nextId = idx.byKey.get(targetSlug.toLowerCase());
      if (nextId && nextId !== id) {
        const evSnap = await getEventsSnapshot(env.DB);
        const nextRow = evSnap.byId.get(nextId);
        if (nextRow?.event_name) {
          nextEdition = { label: nextRow.event_name, href: eventCanonicalPath(nextRow as unknown as EventRow) };
          page.links = [
            [`${nextRow.event_name} (2027 edition)`, nextEdition.href],
            ...(page.links ?? []),
          ];
          page.body = [`Concluded / Final Results — see the next edition: ${nextRow.event_name}.`, ...page.body];
        }
      }
    }
    if (!id.startsWith("v-") && !idx.byKey.get(page.path.slice(8))?.startsWith("v-")) {
      page.noindex = true;
      page.path = path;
    }
    return { page, data: { kind: "event-detail", event: normaliseEventRow(row), ...(nextEdition ? { nextEdition } : {}) } };
  }
  const localParsed = parseLocalPlacePath(path);
  if (localParsed) {
    const routes = await getEventRouteIndex(env.DB);
    const candidates = routes.verifiedRows.some(row => {
      const name = localParsed.kind === "state"
        ? isOfficialIndianState(row.state_or_union_territory)
        : canonicalIndianCity(row.city?.replace(/\s+district$/i, ""));
      return name && slugify(name) === localParsed.slug &&
        (row.country?.trim() ? /^india$/i.test(row.country.trim()) : Boolean(isOfficialIndianState(row.state_or_union_territory)));
    });
    if (!candidates) return { page: missing(path) };
    const directory = await directoryBootstrap(env);
    const { states, cities } = localPlaceSummary(directory.events, directory.today);
    const entry = localParsed.kind === "state"
      ? states.find((s) => s.slug === localParsed.slug)
      : cities.find((c) => c.slug === localParsed.slug);
    if (!entry) return { page: missing(path) };
    const h1 = `Sports Events & Tournaments in ${entry.name} (2026–27)`;
    const topSportsLabel = entry.topSports.join(", ") || "Multi-sport";
    const title = formatTitleWithCap(
      h1,
      [`: ${topSportsLabel}`, ""],
      "| The Momentum India",
      105,
    );
    const activeTotal = entry.activeCount + entry.upcomingCount;
    const description = clipSeoText(
      `Discover ${entry.events.length} verified sports events & tournaments in ${entry.name} (2026–27) — ${topSportsLabel}.${activeTotal > 0 ? ` ${entry.activeCount} live & ${entry.upcomingCount} upcoming.` : ""}${entry.nextDate ? ` Next event: ${entry.nextDate}.` : ""} Dates, venues & entry.`,
      165,
    );
    const crumbs: Crumb[] = entry.kind === "city" && entry.state
      ? [["Local Events", "/local-events"], [entry.state, `/local-events/state/${slugify(entry.state)}`]]
      : [["Local Events", "/local-events"]];
    const links: Crumb[] = [
      ["Browse all Local & Domestic Events", "/local-events"],
      ...entry.events.map((ev): Crumb => [
        `${ev.event_name} · ${ev.sport} · ${dateText(ev)}`,
        eventCanonicalPath(ev),
      ]),
      ...(entry.kind === "state"
        ? cities.filter((c) => c.state?.toLowerCase() === entry.name.toLowerCase()).map((c): Crumb => [
            `Sports events in ${c.name} (${c.events.length})`,
            c.path,
          ])
        : []),
    ];
    return {
      page: {
        path: entry.path,
        title,
        h1,
        description,
        image: entry.topSports[0] ? sportImage(entry.topSports[0]) : "/img/hero-javelin.webp",
        type: "website",
        status: 200,
        noindex: !entry.indexable,
        crumbs,
        body: [
          description,
          `${entry.events.length} verified competitions in ${entry.name} across ${entry.topSports.join(", ") || "Indian sport"}.`,
        ],
        links,
        jsonld: [{
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: h1,
          numberOfItems: entry.events.length,
          itemListElement: entry.events.slice(0, 30).map((ev, idx) => ({
            "@type": "ListItem",
            position: idx + 1,
            name: ev.event_name,
            url: eventCanonicalPath(ev),
          })),
        }],
      },
      data: { kind: "local-place", place: entry, directory },
    };
  }
  const parsed = parseHubPath(path);
  if (parsed) {
    const candidates = (await getEventRouteIndex(env.DB)).verifiedRows as unknown as EventRow[];
    const match = resolveHubSlugs(parsed, candidates);
    if (!match || !filterHubEvents(candidates, match).length) return { page: missing(path) };
    const evSnap = await getEventsSnapshot(env.DB);
    const rows = [...evSnap.verifiedRows]
      .sort(
        (a, b) =>
          String(a.start_date ?? "").localeCompare(String(b.start_date ?? "")) ||
          String(a.event_id ?? "").localeCompare(String(b.event_id ?? "")),
      ) as unknown as EventRow[];
    const hub = resolveHubSlugs(parsed, rows);
    if (!hub) return { page: missing(path) };
    const events = filterHubEvents(rows, hub);
    if (!events.length) return { page: missing(path) };
    const title = hubTitle(hub);
    const description = hubDescription(hub, events.length);
    const today = todayIst();
    events.sort((a,b) => Number((a.end_date ?? "") < today) - Number((b.end_date ?? "") < today));
    const singleDim = Object.keys(parsed).length === 1 && !hub.month && Boolean(hub.state || hub.sport || hub.city);
    const nonIndiaOrThinPlace =
      (hub.state ? !isOfficialIndianState(hub.state) || events.length < 3 : false) ||
      (hub.city ? !canonicalIndianCity(hub.city) || events.filter(e => !e.country || /^india$/i.test(e.country.trim())).length < 5 : false);
    const singleEvent = hub.sport && events.length === 1 && !/khelo india/i.test(events[0].event_name);
    // These city and territory names coincide. Keep the city if its calendar diverges.
    const duplicateCity = !!hub.city && /^(Chandigarh|Puducherry)$/i.test(hub.city)
      && events.length > 0 && events.every(ev => ev.state_or_union_territory === hub.city)
      && filterHubEvents(rows, {state:hub.city}).length === events.length;
    const extraLinks: Crumb[] = [];
    if (hub.sport) {
      extraLinks.push([`Indian ${hub.sport} athletes`, `/athletes/sport/${slugify(hub.sport)}`]);
    }
    if (!hub.state) {
      for (const st of INDIA_STATES_AND_UTS.slice(0, 12)) {
        extraLinks.push([`${st.name} sports events`, `/events/state/${slugify(st.name)}`]);
      }
    }
    return { page: {
      path, title: withSite(title), h1: title, description, type: "website", status: 200,
      image: hub.sport ? sportImage(hub.sport) : "/img/relay.webp", crumbs: hubCrumbs(hub),
      noindex: !singleDim || events.length < 1 || nonIndiaOrThinPlace || !!singleEvent || duplicateCity,
      body: [description],
      links: [
        ...events.map(ev => [[
          ev.event_name,
          ev.sport,
          dateText(ev),
          dedupePlaceParts(knownPlace(ev.venue), knownPlace(ev.city), ev.state_or_union_territory).join(", "),
        ].filter(Boolean).join(" · "), eventCanonicalPath(ev)] as Crumb),
        ...extraLinks,
      ],
      jsonld: [hubItemListJsonLd(hub, events)],
    } };
  }
  const sm = path.match(/^\/sports\/([^/]+)$/);
  if (sm) {
    const slugParam = sm[1].toLowerCase();
    const staticSp = SPORTS.find((s) => slugify(s.n) === slugParam);
    if (!staticSp && !(await getEventRouteIndex(env.DB)).verifiedRows.some(ev =>
      sportKey(ev.sport ?? "") === slugParam || slugify(ev.sport ?? "") === slugParam
    )) return { page: missing(path) };
    const today = todayIst();
    const evSnap = await getEventsSnapshot(env.DB);
    const evRows = [...evSnap.verifiedRows].sort(
      (a, b) =>
        String(a.start_date ?? "").localeCompare(String(b.start_date ?? "")) ||
        String(a.event_name ?? "").localeCompare(String(b.event_name ?? "")),
    ) as unknown as EventRow[];
    const matchingEvents = evRows.filter(
      (ev) => sportKey(ev.sport) === slugParam || slugify(ev.sport) === slugParam,
    );
    if (!staticSp && !matchingEvents.length) return { page: missing(path) };
    const tally=(await getKiygSummary(env.DB).catch(()=>null));
    const kiygSport=tally?.sports.find(s=>normal(s.name)===normal(slugParam));
    const medalLinks:Crumb[]=kiygSport?[
      ["KIYG 2026 · "+kiygSport.name,tournamentUrl(youthGames,{sport:kiygSport.name})],
      ...medals.filter(m=>kiygSport[m]).map((m):Crumb=>[kiygSport[m]+" "+m+" medals",tournamentUrl(youthGames,{sport:kiygSport.name,medal:m})])
    ]:[];
    const sportLabel = slugParam === "yogasana" ? "Yogasana" : staticSp?.n || hubSportOf(matchingEvents[0].sport) || matchingEvents[0].sport;
    const liveCount = matchingEvents.filter((ev) => liveStatus(ev, today) === "ongoing").length;
    const upcomingCount = matchingEvents.filter((ev) => liveStatus(ev, today) === "upcoming").length;
    const totalCount = matchingEvents.length;
    const sorted = [...matchingEvents].sort((a, b) => {
      const rank = (ev: EventRow) => {
        const st = liveStatus(ev, today);
        return st === "ongoing" ? 0 : st === "upcoming" ? 1 : 2;
      };
      return rank(a) - rank(b) || (a.start_date || "9999").localeCompare(b.start_date || "9999");
    });
    const activeUpcomingText = `${liveCount} live & ${upcomingCount} upcoming`;
    const title = formatTitleWithCap(
      `${sportLabel} in India (2026–27)`,
      [
        totalCount > 0 ? `: ${totalCount} Events (${liveCount + upcomingCount} Active)` : ": Athletes, Medals & Events",
        totalCount > 0 ? `: ${totalCount} Tournaments` : ": Medals & Events",
        "",
      ],
      "| The Momentum India",
      96,
    );
    const desc = clipSeoText(
      `${sportLabel} in India: ${activeUpcomingText} tournaments in 2026–27 (${totalCount} verified events)${staticSp ? ` — ${staticSp.t}` : ""}. Schedules, Indian athletes & results.`,
      165,
    );
    const eventHubSlug = slugify(hubSportOf(sportLabel));
    const page: Seo = {
      path,
      title,
      h1: `${sportLabel} in India`,
      description: desc,
      image: sportImage(sportLabel),
      type: "website",
      status: 200,
      crumbs: [["Sports", "/sports"]],
      noindex: liveCount + upcomingCount < 3,
      body: [
        desc,
        ...(kiygSport?[`At the 2026 Khelo India Youth Games, ${kiygSport.name} accounted for ${kiygSport.total} medals across ${kiygSport.event_count} medal events. The state breakdown lists ${kiygSport.gold} gold, ${kiygSport.silver} silver and ${kiygSport.bronze} bronze medals.`]:[]),
        ...(staticSp ? [`Games where India medals in ${sportLabel}: ${staticSp.gm.join(", ")}.`] : []),
      ],
      links: [
        ...medalLinks,
        ...(totalCount > 0 ? [[`All ${sportLabel} 2026–27 events (${totalCount})`, `/events/sport/${eventHubSlug}`] as Crumb] : []),
        [`Indian ${sportLabel} athletes`, `/athletes/sport/${slugify(sportLabel)}`],
        ["India's All-Time Medal Tally", "/medals"],
        ...sorted.slice(0, 15).map((ev): Crumb => [
          `${ev.event_name} · ${dedupePlaceParts(ev.city, ev.state_or_union_territory).join(", ") || "India"} · ${dateText(ev)}`,
          eventCanonicalPath(normaliseEventRow(ev)),
        ]),
      ],
      jsonld: sorted.length
        ? [{
            "@context": "https://schema.org",
            "@type": "ItemList",
            name: `${sportLabel} Events & Tournaments in India (2026–27)`,
            numberOfItems: sorted.length,
            itemListElement: sorted.slice(0, 20).map((ev, i) => ({
              "@type": "ListItem",
              position: i + 1,
              name: ev.event_name,
              url: eventCanonicalPath(normaliseEventRow(ev)),
            })),
          }]
        : [],
    };
    return {
      page,
      data: {
        kind: "sport-hub",
        sport: sportLabel,
        counts: { live: liveCount, upcoming: upcomingCount, total: totalCount },
        events: sorted.slice(0, 25).map(normaliseEventRow),
      },
    };
  }
  let page = seoFor(path + rawSearch);
  if (page.status === 404) {
    const profile = path.match(/^\/athletes\/([\w-]+)$/);
    if (profile) page = await athlete(profile[1], env, path);
    const article = path.match(/^\/news\/([\w-]+)$/);
    if (article) {
      const row = await env.DB.prepare(`SELECT slug,title,dek,body,paras,image,published_at,updated_at,author,sport,sources FROM articles
        WHERE slug=? AND ${PUBLIC_ARTICLE_WHERE} AND datetime(published_at)<=datetime('now')`)
        .bind(article[1]).first<DeskArticle>();
      if (row) page = deskArticleSeo(path, row);
    }
  }
  const aspMatch = path.match(/^\/athletes\/sport\/([^/]+)$/);
  if (aspMatch && page.status === 200) {
    const evSnap = await getEventsSnapshot(env.DB);
    const asset = await env.ASSETS.fetch("https://themomentumindia.com/athletes-by-sport.json");
    if (asset.ok) {
      const groups = await asset.json() as Record<string,{profiles:{name:string;slug:string}[]}>;
      const profiles = groups[aspMatch[1]]?.profiles ?? [];
      const links = page.links ??= [];
      for (const person of profiles) {
        const href = "/athletes/" + person.slug;
        if (!links.some(([, url]) => url === href)) links.push([person.name,href]);
      }
    }
    const sportEvents = [...evSnap.verifiedRows]
      .sort(
        (a, b) =>
          String(a.start_date ?? "").localeCompare(String(b.start_date ?? "")) ||
          String(a.event_id ?? "").localeCompare(String(b.event_id ?? "")),
      )
      .slice(0, 200) as unknown as EventRow[];
    const matchingEvents = sportEvents.filter(ev => slugify(hubSportOf(ev.sport)) === aspMatch[1] || slugify(ev.sport) === aspMatch[1]).slice(0, 8);
    if (matchingEvents.length) {
      page.links = [
        ...(page.links ?? []),
        ...matchingEvents.map(ev => [`${ev.event_name} (${ev.city || ev.state_or_union_territory || ev.sport})`, eventCanonicalPath(normaliseEventRow(ev))] as Crumb),
      ];
    }
  }
  if (path.startsWith("/athletes/") && !path.startsWith("/athletes/sport/") && path !== "/athletes/compare" && page.status === 200) {
    const slug = path.slice("/athletes/".length);
    const person = PEOPLE.find(p => p.slug === slug);
    const sportName = page.sport?.split(",")[0]?.trim() || person?.sport?.split(",")[0]?.trim() || page.title.match(/:\s*([^|]+)\s+profile/i)?.[1]?.trim() || "";
    const athleteState = person ? getAthleteExtras(person.slug)?.state : undefined;
    const links: Crumb[] = [...(page.links ?? [])];
    if(person?.career.length){
      for(const c of person.career.filter(x=>x.medal&&x.event).slice(0,5)){
        const result=[c.games,c.year,c.event,({G:"Gold",S:"Silver",B:"Bronze"} as Record<string,string>)[c.medal||""]].filter(Boolean).join(" · ");
        if(!page.body.some(line=>line.includes(result)))page.body.push(result);
      }
    }
    if (sportName) {
      const sp=(await getKiygSummary(env.DB).catch(()=>null))?.sports.find(s=>normal(s.name)===normal(sportName));
      if(sp)links.push(["KIYG 2026 · "+sp.name+" results",tournamentUrl(youthGames,{sport:sp.name})]);
      const hubSp = hubSportOf(sportName);
      if (!links.some(([, u]) => u === `/events/sport/${slugify(hubSp)}`)) {
        links.push([sportName + " events", "/events/sport/" + slugify(hubSp)]);
      }
      if (!links.some(([, u]) => u === `/athletes/sport/${slugify(sportName)}`)) {
        links.push([`More ${sportName} athletes`, `/athletes/sport/${slugify(sportName)}`]);
      }
    }
    if (athleteState && !links.some(([, u]) => u === `/events/state/${slugify(athleteState)}`)) {
      links.push([athleteState + " sports events", "/events/state/" + slugify(athleteState)]);
    }
    if (sportName || athleteState) {
      const evSnap = await getEventsSnapshot(env.DB);
      const spLow = sportName.toLowerCase();
      const stLow = athleteState?.toLowerCase() ?? "";
      const athleteGender = person?.gender || page.gender || "";
      const relEvents = evSnap.verifiedRows
        .filter((ev) => {
          const evSp = String(ev.sport ?? "").toLowerCase();
          const evSt = String(ev.state_or_union_territory ?? "").toLowerCase();
          if (!((spLow && evSp === spLow) || (stLow && evSt === stLow))) return false;
          return athleteEventMatches(
            { event_name: String(ev.event_name ?? ""), gender_category: ev.gender_category ? String(ev.gender_category) : null },
            { gender: athleteGender, isYouth: false },
          );
        })
        .sort((a, b) => {
          const aSport = spLow && String(a.sport ?? "").toLowerCase() === spLow ? 1 : 0;
          const bSport = spLow && String(b.sport ?? "").toLowerCase() === spLow ? 1 : 0;
          if (aSport !== bSport) return bSport - aSport;
          return String(b.start_date ?? "").localeCompare(String(a.start_date ?? ""));
        })
        .slice(0, 4) as unknown as EventRow[];
      for (const ev of relEvents) {
        const href = eventCanonicalPath(normaliseEventRow(ev));
        if (!links.some(([, u]) => u === href)) links.push([`${ev.event_name} (${ev.sport})`, href]);
      }
    }
    if (links.length) page.links = links;
  }
  if (path === "/athletes") {
    const qp = new URLSearchParams(rawSearch.startsWith("?") ? rawSearch.slice(1) : rawSearch);
    const pageNum = Math.max(1, Number.parseInt(qp.get("page") ?? "1", 10) || 1);
    const perPage = 30;
    const slice = PEOPLE.slice((pageNum - 1) * perPage, pageNum * perPage);
    const pageLinks: Crumb[] = slice.map(x => [`${x.name}, ${x.sport}`, `/athletes/${x.slug}`]);
    if (pageNum > 1) pageLinks.push(["Previous athletes page", pageNum === 2 ? "/athletes" : `/athletes?page=${pageNum - 1}`]);
    if (pageNum * perPage < PEOPLE.length) pageLinks.push([`Next athletes page (Page ${pageNum + 1})`, `/athletes?page=${pageNum + 1}`]);
    const sportsSet = [...new Set(PEOPLE.filter(p => !p.isTeam && p.sport).map(p => p.sport.split(",")[0].trim()))].sort();
    for (const sp of sportsSet.slice(0, 24)) {
      pageLinks.push([`${sp} athletes`, `/athletes/sport/${slugify(sp)}`]);
    }
    page.links = pageLinks;
  }
  if(path==="/states"){
    const tally=await getKiygSummary(env.DB).catch(()=>null);
    if(tally){
      page.body.push("Khelo India Youth Games 2026 in Telangana ranked states by gold medals, then silver and bronze. The edition table tracks "+tally.meta.total_medals+" medals across "+tally.meta.total_sports+" sports.");
      page.links=tally.states.slice(0,10).map(s=>[s.name+" · "+s.gold+" gold, "+s.silver+" silver, "+s.bronze+" bronze",tournamentUrl(youthGames,{state:s.name})]);
    }
  }
  if(path==="/match-centre"){
    const today=todayIst();
    const current=(await getEventsSnapshot(env.DB)).verifiedRows.map(e=>e as unknown as EventRow).filter(e=>["ongoing","upcoming"].includes(liveStatus(e,today))).sort((a,b)=>String(a.start_date).localeCompare(String(b.start_date)));
    page.body.push("The competition calendar for "+today+" (IST) lists "+current.filter(e=>liveStatus(e,today)==="ongoing").length+" ongoing events. Follow a competition for its schedule, venues and reported results.");
    page.links=current.slice(0,12).map(e=>[e.event_name+" · "+dateText(e),eventCanonicalPath(e)]);
  }
  if(path==="/games/ahmedabad-2030"){
    page.body.push("Ahmedabad will host the centenary Commonwealth Games. India previously hosted in Delhi in 2010. The following results show how India performed in the last four completed editions.");
    for(const g of CWG.filter(g=>!g.upcoming&&!g.dnp).slice(-4))page.body.push(`${g.host} (${g.y}) · ${g.g} gold, ${g.s} silver and ${g.b} bronze. ${g.note||""}`);
  }
  if(path==="/games/asian-games/aichi-nagoya-2026"||path==="/games/commonwealth-games/glasgow-2026"){
    const record=path.includes("glasgow")?GLASGOW_MEDALS:AICHI_MEDALS;
    for(const key of ["silvers","bronzes"] as const){
      for(const [event,athletes] of record[key].slice(0,5))page.body.push((key==="silvers"?"Silver":"Bronze")+" · "+event+" · "+athletes);
    }
  }
  if(path==="/about"){
    page.body.push("The Momentum India directory connects competitions to their organisers, registration information and venues. Event pages distinguish verified dates from provisional schedules. The medal explorer uses the official Khelo India state standings and event results. Its source link and sync time let readers check changes against the published record.");
    page.links=[...(page.links||[]),["Explore verified competitions","/events"],["Khelo India medal explorer",KIYG_ROUTE]];
  }
  if (path === "/news") page.links = (await newsRows(env)).slice(0, 35).map(s => [s.title, "/news/" + s.slug]);
  if (path === KIYG_ROUTE) {
    const tally = await getKiygSummary(env.DB);
    const page = seoFor(path);
    if (tally) {
      const leader = tally.states[0];
      page.description = clipSeoText(
        `Completed · Final Results for 8th Khelo India Youth Games 2026 (Telangana, 11–22 Dec 2026): ${leader ? `${leader.name} #1 (${leader.gold}G, ${leader.silver}S, ${leader.bronze}B — ${leader.total} total). ` : ""}${tally.meta.total_medals} medals across ${tally.meta.total_sports} sports & ${tally.meta.total_states} States/UTs.`,
        160,
      );
      const faqs = kiygFaqs(tally);
      page.jsonld = [
        {
          "@context": "https://schema.org",
          "@type": "SportsEvent",
          name: "8th Khelo India Youth Games 2026",
          alternateName: leader
            ? `Completed · Final Results · ${leader.name} #1 (${leader.gold}G, ${leader.silver}S, ${leader.bronze}B — ${leader.total} total)`
            : "Completed · Final Results",
          url: KIYG_ROUTE,
          startDate: "2026-12-11T00:00:00+05:30",
          endDate: "2026-12-22T23:59:59+05:30",
          eventStatus: "https://schema.org/EventScheduled",
          eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
          description: page.description,
          location: {
            "@type": "Place",
            name: "Telangana",
            address: {
              "@type": "PostalAddress",
              addressRegion: "Telangana",
              addressCountry: "IN",
            },
          },
          organizer: {
            "@type": "Organization",
            name: "Sports Authority of India / Khelo India",
            url: "https://youth.kheloindia.gov.in/",
          },
        },
        {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: "/" },
            { "@type": "ListItem", position: 2, name: "Events", item: "/events" },
            { "@type": "ListItem", position: 3, name: "Khelo India Youth Games 2026 Medal Tally", item: KIYG_ROUTE },
          ],
        },
        {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map(([q, a]) => ({
            "@type": "Question",
            name: q,
            acceptedAnswer: { "@type": "Answer", text: a },
          })),
        },
      ];
    }
    const params = new URLSearchParams(rawSearch);
    const slice = filters(params);
    if (Object.keys(slice).length && (!params.has("edition") || params.get("edition") === youthGames.key)) {
      const results = selectResults(await tournamentRows(env, youthGames), slice);
      page.body = results.slice(0,10).map(r =>
        [r.state, r.sport, eventLabel(r), r.medal, r.athlete].join(" · ")).concat(page.body);
      page.links = [...new Set(results.map(r => r.sport))].map(sport => [sport, sportPath(sport)]);
    }
    return { page, data: { kind: "khelo-india", tally } };
  }
  if (path === "/") {
    const [calendar, kiygTeaser] = await Promise.all([
      homeCalendar(env),
      getKiygHomeTeaser(env.DB),
    ]);
    return { page, data: { kind: "home", calendar, kiygTeaser } };
  }
  if (path === "/facilities" && page.status === 200) {
    const evSnap = await getEventsSnapshot(env.DB);
    const evRows = evSnap.verifiedRows
      .filter((ev) => {
        const name = String(ev.event_name ?? "").toLowerCase();
        const type = String(ev.event_type ?? "").toLowerCase();
        const fop = String(ev.follow_or_participate ?? "");
        return name.includes("trial") || type.includes("trial") || fop === "participate" || fop === "both";
      })
      .sort((a, b) => String(b.start_date ?? "").localeCompare(String(a.start_date ?? "")))
      .slice(0, 20) as unknown as EventRow[];
    const trialLinks: Crumb[] = evRows.slice(0, 12).map((ev) => [
      `${ev.event_name} (${dedupePlaceParts(ev.city, ev.state_or_union_territory).join(", ") || ev.sport})`,
      eventCanonicalPath(normaliseEventRow(ev)),
    ]);
    const saiCount = OPEN_FACILITIES.filter((f) => f.kind === "sai").length;
    const kheloCount = OPEN_FACILITIES.length - saiCount;
    page.body = [
      `${OPEN_FACILITIES.length} verified facilities across India: ${saiCount} Sports Authority of India (SAI) training centres & NCOEs plus ${kheloCount} Khelo India accredited academies.`,
      "Note: Oct–Dec 2026 selection trial notices are archived — check SAI's official portal for upcoming 2027 trial dates.",
      ...(page.body ?? []),
    ];
    page.links = [...(page.links ?? []), ...trialLinks];
  }
  if (path === "/medals" && page.status === 200) {
    page.jsonld = [
      ...(page.jsonld ?? []),
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: "/" },
          { "@type": "ListItem", position: 2, name: "India's Medal Tally", item: "/medals" },
        ],
      },
    ];
  }
  if (["/events", "/local-events", "/major-events"].includes(path)) {
    const directory = await directoryBootstrap(env);
    const active = directory.events.filter(ev => ["ongoing", "upcoming"].includes(ev.live_status));
    const sportsList = [...new Set(directory.events.map(ev => hubSportOf(ev.sport)).filter(Boolean))].sort();
    const statesCount = new Set(directory.events.filter(ev => ev.country === "India").map(ev => ev.state_or_union_territory).filter(Boolean)).size;
    const qp = new URLSearchParams(rawSearch.startsWith("?") ? rawSearch.slice(1) : rawSearch);
    const pageNum = Math.max(1, Number.parseInt(qp.get("page") ?? "1", 10) || 1);
    const perPage = 20;
    const baseList = path === "/major-events"
      ? directory.events.filter(ev => /international|asian|commonwealth|olympic|world|national games|khelo india/i.test(`${ev.competition_level ?? ""} ${ev.event_name}`))
      : path === "/local-events"
        ? directory.events.filter(ev => isLocalParticipationEvent(ev))
        : directory.events;
    const effectiveList = baseList.length ? baseList : directory.events;
    const pageSlice = effectiveList.slice((pageNum - 1) * perPage, pageNum * perPage);
    const listLinks: Crumb[] = pageSlice.map((ev): Crumb => [[
      ev.event_name,
      ev.sport,
      dateText(ev),
      dedupePlaceParts(knownPlace(ev.venue), knownPlace(ev.city), ev.district && ev.district !== ev.city ? ev.district : "", ev.state_or_union_territory).join(", "),
      ev.prize_pool ? `Prize: ${ev.prize_pool}` : "",
      ev.going_allowed ? "Registration open" : ev.live_status === "ongoing" ? "Ongoing" : ev.live_status === "upcoming" ? "Upcoming" : "",
    ].filter(Boolean).join(" · "), eventCanonicalPath(ev)]);
    if (pageNum > 1) listLinks.push(["Previous events page", pageNum === 2 ? path : `${path}?page=${pageNum - 1}`]);
    if (pageNum * perPage < effectiveList.length) listLinks.push([`Next events page (Page ${pageNum + 1})`, `${path}?page=${pageNum + 1}`]);
    const localSummary = localPlaceSummary(directory.events, directory.today);
    page.body = path === "/local-events"
      ? [
          `${effectiveList.length} verified open-participation, domestic, marathon & state sports events across ${localSummary.states.length} Indian states and ${localSummary.cities.length} major host cities.`,
          ...(page.body ?? []),
        ]
      : [
          `${directory.total} verified competitions across ${sportsList.length} sports and ${statesCount} Indian states & Union Territories.`,
          ...(page.body ?? []),
        ];
    page.links = [
      ...listLinks,
      ...active.slice(0, 12).filter(ev => !pageSlice.some(x => x.event_id === ev.event_id)).map((ev): Crumb => [
        `${ev.event_name} · ${ev.sport} · ${dedupePlaceParts(ev.city, ev.state_or_union_territory, ev.country).join(", ") || "India"}`,
        eventCanonicalPath(ev),
      ]),
    ];
    page.jsonld = [
      ...(page.jsonld ?? []),
      {
        "@context": "https://schema.org",
        "@type": "ItemList",
        name: page.h1,
        numberOfItems: effectiveList.length,
        itemListElement: pageSlice.slice(0, 20).map((ev, idx) => ({
          "@type": "ListItem",
          position: (pageNum - 1) * perPage + idx + 1,
          name: ev.event_name,
          url: eventCanonicalPath(ev),
        })),
      },
    ];
    return { page, data: { kind: path.slice(1), directory } };
  }
  return { page };
}

export function renderPage(template: string, path: string, page: Seo, data?: unknown) {
  const canonical = canonicalUrl(page.path);
  const robots = robotsValue(page.noindex, page.nofollow);
  const image = fullUrl(page.image);
  const jsonld = pageSchema(page);
  const state = { path, h1: page.h1, canonical, title: page.title, description: page.description, image, type: page.type,
    groups: page.groups, noindex: !!page.noindex, nofollow: !!page.nofollow, jsonld };
  const tags = [
    '<title>' + esc(page.title) + '</title>',
    '<link rel="canonical" href="' + esc(canonical) + '" />',
    ...Object.entries({
      title: page.title, description: page.description, robots, "og:site_name": SITE_NAME,
      "og:type": page.type, "og:url": canonical, "og:title": shareTitleFor(page.title), "og:description": page.description, "og:image": image,
      "twitter:card": "summary_large_image", "twitter:url": canonical, "twitter:title": shareTitleFor(page.title),
      "twitter:description": page.description, "twitter:image": image,
    }).map(([key, val]) => '<meta ' + (key.startsWith("og:") ? "property" : "name") + '="' + key + '" content="' + esc(val) + '" />'),
    ...jsonld.map(node => '<script type="application/ld+json" data-page="' + esc(path) + '"' +
      (node["@type"] === "SportsEvent" ? ' data-event="true"' : "") + '>' + json(node) + '</script>'),
    '<script type="application/json" id="__MI_SSR_SEO__">' + json(state) + '</script>',
  ].join("\n");
  function links(list: Crumb[]) {
    return list.filter(([,p]) => /^\/(?!\/)/.test(p)).map(([label,p]) => '<a href="' + esc(p) + '">' + esc(label) + '</a>');
  }
  const boot=data as {kind?:string;event?:CoveredEvent;nextEdition?:{label:string;href:string};calendar?:Calendar;directory?:Calendar;tally?:KiygTallySummary|null}|undefined;
  const cal=boot?.calendar??boot?.directory;
  const today=todayIst();
  const detailHtml=boot?.kind === "khelo-india" ? renderKiygSsrHtml(boot.tally ?? null) :
    boot?.event ? renderToStaticMarkup(createElement(EventFacts,{event:boot.event,today,ssr:true,nextEdition:boot.nextEdition})) :
    cal && path==="/live" ? renderToStaticMarkup(createElement(LiveBoard,{calendar:cal})) :
    cal && (path==="/"||path==="/major-events") ? renderToStaticMarkup(createElement(Spotlight,cal)) : "";
  const detailFaqHtml=boot?.event ? renderToStaticMarkup(createElement(EventFaqsSection,{event:boot.event,today})) : "";
  const hero = boot?.event || page.type === "article"
    ? '<img src="' + esc(page.image) + '" alt="" width="1280" height="720" loading="eager" fetchpriority="high" style="width:100%;height:auto;aspect-ratio:16/9;object-fit:cover" />' : "";
  const sources = page.sources?.length ? '<p>Sources ' + page.sources.map(([label, url]) =>
    '<a href="' + esc(url) + '" rel="external noopener">' + esc(label) + '</a>').join(" · ") + '</p>' : "";
  const more = renderToStaticMarkup(createElement(DiscoveryLinks, { groups: page.groups }));
  const targets = new Set(page.groups?.flatMap(group => group.links.map(([, href]) => href)));
  const otherLinks = (page.links ?? []).filter(([, href]) => !targets.has(href));
  const shouldAutoLink = page.type === "article" || path === "/para" || path === "/medals";
  const linkedSlugs = new Set<string>();
  const bodyHtml = page.body.map(p => '<p>' + (shouldAutoLink ? autoLinkAthletesHtml(p, linkedSlugs) : esc(p)) + '</p>').join("");
  const content = '<div class="seo-shell" style="box-sizing:border-box;max-width:60rem;margin:2rem auto;padding:0 1rem;line-height:1.6;overflow-x:clip">' +
    '<nav>' + links(CRAWL_NAV.slice(0,8)).join(" · ") + '</nav><h1>' + esc(page.h1) + '</h1>' +
    hero + detailHtml + bodyHtml +
    primaryTable(path, data) + sources + more + '<ul>' + links(otherLinks).map(link => '<li>' + link + '</li>').join("") + '</ul>' +
    detailFaqHtml + '</div>';
  // Substitute with callbacks so $&, $' and other user-supplied text stays literal.
  return template.replace(/<title>[\s\S]*?<\/title>|<link\s+rel="canonical"[^>]*>|<meta\s+(?:property|name)="(?:title|description|keywords|robots|og:[^"]+|twitter:[^"]+)"[^>]*>|<script\s+type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace("</head>", () => tags + "\n</head>")
    .replace('<div id="root"></div>', () => '<div id="root">' + content + '</div>' +
      (data ? '<script type="application/json" id="__MI_SSR_DATA__">' + json(data) + '</script>' : ""));
}

export async function servePage(url: URL, env: Env) {
  const path = url.pathname;
  const redirect = (to: string) => Response.redirect(new URL(to + url.search, url.origin), 301);
  if (path === "/index.html") return redirect("/");
  if (path.startsWith("//")) return new Response("Not found", { status: 404 });
  if (path !== "/" && path.endsWith("/")) return redirect(path.replace(/\/+$/, ""));
  if (path === "/event" || path.startsWith("/event/")) return redirect("/events" + path.slice("/event".length));
  if (path === "/athlete" || path.startsWith("/athlete/")) return redirect("/athletes" + path.slice("/athlete".length));
  if (path === "/sport" || path.startsWith("/sport/")) return redirect("/sports" + path.slice("/sport".length));
  if (path === "/poll") return redirect("/polls");
  const legacy = redirects.get(path);
  if (legacy) return redirect(legacy);
  const [{ page, data }, template] = await Promise.all([
    resolvePage(path, env, url.search), env.ASSETS.fetch(new URL("/", url.origin)),
  ]);
  if (/^\/(?:major-)?events\//.test(path) && page.path !== path && page.status === 200) return redirect(page.path);
  if (page.status === 200) page.groups = await discoveryGroups(page, env, (data as {event?: EventRow} | undefined)?.event);
  // Canonicalise old event aliases and link only to sport hubs with a real destination.
  if(page.links?.length){
    const sportPaths=page.links.some(([,href])=>href.startsWith("/events/sport/"));
    const valid=sportPaths?new Set((await getEventRouteIndex(env.DB)).verifiedRows.map(r=>slugify(hubSportOf(String(r.sport||""))))):null;
    page.links=page.links.map(([label,href]):Crumb=>{
      const athleteHub=href.match(/^\/athletes\/sport\/([^/]+)$/);
      const eventHub=href.match(/^\/events\/sport\/([^/]+)$/);
      if(athleteHub)return [label,athleteDirectoryHref(athleteHub[1].replaceAll("-"," "))];
      if(eventHub&&valid&&!valid.has(eventHub[1]))return [label,"/events?sport="+encodeURIComponent(eventHub[1].replaceAll("-"," "))];
      return [label,redirects.get(href)||href];
    });
  }
  if (!template.ok) throw new Error("Homepage template unavailable");
  const basePagePath = page.path.split("?")[0];
  if (hasFilters(url.search) || basePagePath !== path) page.noindex = true;
  if (page.status === 200 && protectedPages.has(path)) {
    page.noindex = false;
  }
  return new Response(renderPage(await template.text(), path, page, data), {
    status: page.status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-cache",
      "X-Robots-Tag": robotsValue(page.noindex, page.nofollow),
    },
  });
}
