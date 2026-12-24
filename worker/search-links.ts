import type { LinkGroup } from "../client/src/components/discovery-links";
import { inferNewsSport } from "../client/src/lib/news-media";
import { LEGACY, type Seo } from "../client/src/lib/seo";
import { eventCanonicalPath } from "../shared/events-directory";
import { slugify, type LocalPlaceEventInput } from "../shared/events-hubs";
import { canonicalIndianCity, isOfficialIndianState } from "../shared/india-cities";
import {
  activeEvent, ASIAN_PARA, dynamicFlagshipEvents, flagship, KHELO_PARA, KHELO_YOUTH, searchHubs, sportKey, type SearchLink,
} from "../shared/search-policy";
import type { CoveredEvent } from "../shared/coverage";
import { todayIst } from "../shared/time-ist";
import { getEventsSnapshot } from "./cache";
import type { Env } from "./types";

const paraLinks: SearchLink[] = [
  ["Asian Para Games 2026 results", ASIAN_PARA], ["Khelo India Youth Games 2026", KHELO_YOUTH],
  ["India’s medal history", "/medals"], ["Training centres and academies", "/facilities"],
  ["Khelo India Para Games 2026", KHELO_PARA], ["Para sport in India", "/para"],
];

type Row = LocalPlaceEventInput & { event_id: string };
async function linkIndex(env: Env, today: string) {
  const snap = await getEventsSnapshot(env.DB);
  const key = `searchLinkIndex:${today}`;
  const cached = snap.derived.get(key) as (ReturnType<typeof searchHubs> & { events: Row[] }) | undefined;
  if (cached) return cached;
  const rows = (snap.verifiedRows as unknown as Row[])
    .filter((ev) => {
      const endOrStart = ev.end_date ?? ev.start_date;
      return !ev.start_date || (endOrStart ? endOrStart >= today : true);
    })
    .sort((a, b) => {
      const aNull = a.start_date ? 0 : 1;
      const bNull = b.start_date ? 0 : 1;
      return aNull - bNull || String(a.start_date ?? "").localeCompare(String(b.start_date ?? "")) || a.event_id.localeCompare(b.event_id);
    });
  const events = rows.filter((ev) => activeEvent(ev, today));
  const index = { events, ...searchHubs(events, today) };
  snap.derived.set(key, index);
  return index;
}

type Index = Awaited<ReturnType<typeof linkIndex>>;
async function currentIndex(env: Env) {
  return linkIndex(env, todayIst());
}

const eventRedirects = new Map(LEGACY);
const eventLink = (ev: Row): SearchLink => {
  const path = eventCanonicalPath(ev);
  return [ev.event_name, eventRedirects.get(path) ?? path];
};

function related(page: Seo, index: Index, event?: Row): SearchLink[] {
  const text = [page.h1, page.description, ...page.body].join(" ").toLowerCase();
  // A past sport mentioned in the standfirst can be incidental to the story.
  const winter = /\b(monobob|bobsleigh|luge|skiing|snowboard|winter games|winter olympics)\b/i.test(page.h1);
  const sport = event?.sport || page.sport || (winter ? "Winter Sports" : inferNewsSport(page.h1) || inferNewsSport(page.description));
  const key = sport && sportKey(sport);
  const city = canonicalIndianCity(event?.city);
  const state = isOfficialIndianState(event?.state_or_union_territory);
  const hosts = index.places.filter(([name, href]) => event
    ? (!event.country || /^india$/i.test(event.country)) &&
      (href === "/local-events/city/" + slugify(city || "") || href === "/local-events/state/" + slugify(state || ""))
    : text.includes(name.toLowerCase()))
    .sort((a, b) => Number(b[1].includes("/city/")) - Number(a[1].includes("/city/")));
  const links = index.sports.filter(([, href]) => href === "/sports/" + key);
  // Thin sports remain useful navigation for readers even when not in the sitemap.
  if (!links.length && key && sport && index.events.some(ev => sportKey(ev.sport) === key)) {
    links.push([sport + " events", "/sports/" + key]);
  }
  links.push(...hosts.slice(0, 2));
  const candidates = index.events.filter(ev => eventCanonicalPath(ev) !== page.path);
  const score = (ev: Row) => Number(key === sportKey(ev.sport)) * 4 +
    Number(winter && /winter games/i.test(ev.event_name)) * 5 +
    Number(!!city && city === canonicalIndianCity(ev.city)) * 2 +
    Number(!!state && state === isOfficialIndianState(ev.state_or_union_territory)) +
    Number(!event && text.includes(ev.event_name.toLowerCase())) * 10;
  const relevant = candidates.map(ev => ({ ev, score: score(ev) })).filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score);
  links.push(...relevant.slice(0, 2).map(x => eventLink(x.ev)));
  if (!relevant.length) {
    const today = todayIst();
    const next = candidates.find(ev => flagship(ev) && ev.start_date && ev.start_date >= today);
    if (next) links.push(eventLink(next));
  }
  if (/\bpara(?:lympic|\b)/i.test(text)) links.push(["Para sport in India", "/para"]);
  if (/\bmedal/i.test(text)) links.push(["India’s medal history", "/medals"]);
  links.push(["All upcoming competitions", "/events"], ["Local sports calendar", "/local-events"], ["Latest sports news", "/news"]);
  return links.slice(0, 5);
}

export async function discoveryGroups(page: Seo, env: Env, event?: Row): Promise<LinkGroup[]> {
  if (page.status !== 200) return [];
  const path = page.path;
  if (["/para", KHELO_PARA, ASIAN_PARA].includes(path)) {
    return [{ title: "More from Indian para sport", links: paraLinks.filter(([, p]) => p !== path).slice(0, 5) }];
  }
  if (event || page.type === "article") {
    return [{ title: "Related coverage", links: related(page, await currentIndex(env), event) }];
  }
  if (["/", "/events", "/local-events", "/sports", "/news", "/major-events"].includes(path)) {
    const today = todayIst();
    const { events, sports, places } = await currentIndex(env);
    const redirectSources = new Set(LEGACY.map(([from]) => from));
    const highlights = dynamicFlagshipEvents(events as unknown as CoveredEvent[], today, 8, redirectSources);
    return [
      { title: "Live & upcoming flagship events", links: highlights.map(eventLink) },
      { title: "Events by sport", links: sports },
      { title: "Events by state and city", links: places },
    ];
  }
  if (["/facilities", "/legacy", "/medals"].includes(path)) {
    return [{ title: "Explore Indian sport", links: paraLinks.filter(([, p]) => p !== path).slice(0, 5) }];
  }
  return [];
}
