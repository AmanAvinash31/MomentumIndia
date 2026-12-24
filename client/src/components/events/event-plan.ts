import { addDaysIso, dedupePlaceParts, type HowToReach } from "@shared/events-directory";
import { coverageOf } from "@shared/coverage";
import type { EventProfile } from "@shared/event-profiles";
import type { SportingEvent } from "./events-types";
import type { PlatformId } from "./brand-logos";

export function publicLink(raw?: string | null) {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (/betting|bookmaker|odds|casino|poker|gambling|bet365|betway|1xbet|dream11/i.test(url.href)) return null;
    return /^https?:$/.test(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export function directorySources(raw: string) {
  let values: unknown;
  try {
    values = JSON.parse(raw);
  } catch {
    values = [raw];
  }
  const links = Array.isArray(values) ? values : [values];
  return Array.from(new Set(links.flatMap(value => {
    const url = typeof value === "string" && publicLink(value);
    return url ? [url] : [];
  })));
}

// Keep city-centre coordinates and placeholders out of turn-by-turn routes.
const unknownPlace = /\b(?:TBA|TBC|TBD|to be announced|to be confirmed|not (?:yet )?(?:announced|confirmed|published)|multiple|various|virtual|online|unknown|provisional|postponed|as originally announced)\b|^(?:[-–—]|N\/A)$/i;
const severalPlaces = /[·;]|\b(?:cities|venues|host areas|across|multi-city)\b|\+\s*\d/i;

function cleanPlace(value?: string | null) {
  return value && !unknownPlace.test(value) ? value.trim() : "";
}

export function eventVenue(ev: SportingEvent & { how_to_reach?: HowToReach }, profile?: EventProfile) {
  const venue = cleanPlace(profile?.display.venueLabel ?? ev.venue);
  const city = cleanPlace(profile?.display.cityLabel ?? ev.city);
  const multiple = severalPlaces.test(venue) || severalPlaces.test(city);
  const changed = profile?.suppress_directory_fields.some(f => ["venue", "city", "state_or_union_territory"].includes(f))
    || profile?.directory_corrections.some(c => /\b(?:venue|city)\b/i.test(c.field));
  const address = profile ? "" : cleanPlace(ev.venue_address);
  const region = profile ? "" : cleanPlace(ev.state_or_union_territory);
  const parts = dedupePlaceParts(venue || address, city, region, cleanPlace(ev.country));
  const place = parts.join(", ");
  const label = multiple ? (venue || city) : (venue || city || address ? place : "");
  const pin = !changed && ev.coordinate_source === "venue"
    && Number.isFinite(ev.latitude) && Number.isFinite(ev.longitude)
    && (ev.latitude !== 0 || ev.longitude !== 0)
    && Math.abs(ev.latitude) <= 90 && Math.abs(ev.longitude) <= 180;
  const blocked = multiple || ev.event_status === "CANCELLED" || ev.event_status === "POSTPONED"
    || /^postponed|^cancelled/i.test(profile?.display.dateLabel ?? "");
  const destination = blocked ? null
    : pin ? `${ev.latitude},${ev.longitude}`
    : address ? [address, ...parts.slice(1).filter(p => !address.toLowerCase().includes(p.toLowerCase()))].join(", ")
    : venue ? place
    : parts.length ? parts.join(", ") : null;
  const travel = !changed && destination ? ev.how_to_reach : null;
  return { label, destination, multiple, travel };
}

export function mapsDirectionsUrl(destination: string, origin?: string): string {
  const base = "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(destination);
  return origin?.trim() ? base + "&origin=" + encodeURIComponent(origin.trim()) : base;
}

// Spectator tickets and participant fees are different. Prefer editorial facts
// for this edition, including any caveats about coverage and earlier editions.
export function eventAccess(ev: SportingEvent, profile?: EventProfile) {
  const tickets = profile?.ticket_spectator_info;
  const broadcast = profile?.entry_rows.find(r => /broadcast|streaming|watch/i.test(r.label));
  const extra = !/watch|broadcast|stream|telecast|coverage/i.test(tickets?.text ?? "") ? broadcast : null;
  const fee = profile?.entry_rows.find(r => /\bfees?\b/i.test(r.label) && !/spectator|ticket/i.test(r.label));
  const sourceIds = new Set([...(tickets?.sourceIds ?? []), ...(extra?.sourceIds ?? [])]);
  const sources = profile?.sources.filter(s => sourceIds.has(s.id) && publicLink(s.url)) ?? [];
  const guide = directorySources(ev.source_urls).find(source =>
    source === "https://www.fih.hockey/events/fih-pro-league/where-to-watch" ||
    source === "https://www.daviscup.com/en/2026-davis-cup-where-to-watch");
  const rawFee = profile ? fee?.value : ev.price_or_registration_fee;
  return {
    viewing: [tickets?.text, extra?.value].filter(Boolean).join(" "),
    sources,
    guide,
    watchUrl: publicLink(ev.watch_url),
    fee: rawFee && !/^(?:not published|TBA|TBC|unknown|N\/A|[-–—])$/i.test(rawFee.trim()) ? rawFee : null,
    feeLabel: fee?.label ?? "Entry fee",
  };
}

export interface EventPlatformTile {
  id: PlatformId;
  name: string;
  kind: "watch" | "tickets" | "official";
  subtitle: string;
  url: string;
  accent: string;
}

export type EntryBadgeTone = "free" | "ticketed" | "open" | "qualified";

export interface TicketsEntrySummary {
  badgeLabel: string;
  badgeTone: EntryBadgeTone;
  fee: string | null;
  feeLabel: string;
  feeTiers: { label: string; amount: string }[];
  entryNote: string | null;
  ticketTiles: EventPlatformTile[];
}

const NEWS_SITE_HOST_RE = /\b(thebridge|timesofindia|indiatimes|indianexpress|thehindu|sportstar|tribuneindia|theneels|latestly|khelnow|newkerala|asianetnews|espn\.in|espn\.ph|espn\.com|footballin\.in|sportsboardindia|scroll\.in|hindustantimes|ndtv|news18|deccanherald|dnaindia|firstpost|republicworld|pti|ani)\b/i;

function isOfficialWatchHost(url: string): boolean {
  return !NEWS_SITE_HOST_RE.test(url);
}

/** Extract an embeddable privacy-enhanced YouTube iframe URL from a direct watch/live video or playlist URL. */
export function extractYouTubeEmbedUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "youtu.be") {
      const id = u.pathname.replace(/^\/+/, "").split("/")[0];
      return /^[a-zA-Z0-9_-]{8,15}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    }
    if (host.endsWith("youtube.com")) {
      const v = u.searchParams.get("v");
      if (v && /^[a-zA-Z0-9_-]{8,15}$/.test(v)) {
        return `https://www.youtube-nocookie.com/embed/${v}`;
      }
      const list = u.searchParams.get("list");
      if (list && /^[a-zA-Z0-9_-]{10,48}$/.test(list)) {
        return `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(list)}`;
      }
      const segs = u.pathname.split("/").filter(Boolean);
      if ((segs[0] === "live" || segs[0] === "embed" || segs[0] === "shorts") && segs[1] && /^[a-zA-Z0-9_-]{8,15}$/.test(segs[1])) {
        return `https://www.youtube-nocookie.com/embed/${segs[1]}`;
      }
    }
  } catch {
    return null;
  }
  return null;
}

function buildContextStrings(
  ev: SportingEvent,
  profile: EventProfile | undefined,
  access: ReturnType<typeof eventAccess>,
  registerUrl: string | null,
  officialUrl: string | null,
) {
  const directUrls = [
    access.watchUrl,
    access.guide,
    registerUrl,
    officialUrl,
    ...access.sources.map((s) => s.url).filter(isOfficialWatchHost),
  ].filter((u): u is string => Boolean(u));

  const haystackText = [
    ev.event_name,
    ev.sport,
    ev.sport_category,
    ev.organizer,
    ev.governing_federation,
    ev.competition_level,
    access.viewing,
    ev.event_description,
    ev.price_or_registration_fee,
    ...(profile?.entry_rows.map((r) => `${r.label}: ${r.value}`) ?? []),
  ]
    .filter(Boolean)
    .join(" ");

  const title = profile?.display.title || ev.event_name;
  const rawCity = ev.city && !unknownPlace.test(ev.city) ? ev.city.trim() : "";
  const yearMatch = String(ev.start_date ?? "").match(/^(20\d{2})/) || title.match(/\b(20\d{2})\b/);
  const year = yearMatch ? yearMatch[1] : "2026";
  const ytQueryParts = [title, rawCity, title.includes(year) ? "" : year].filter(Boolean).join(" ");

  return {
    directUrls,
    haystackText,
    title,
    cleanCity: rawCity,
    ytQueryText: ytQueryParts,
    ytSearchUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(ytQueryParts)}`,
    findHostUrl: (re: RegExp) => directUrls.find((u) => re.test(u)),
  };
}

/**
 * Indian Sports Broadcaster & YouTube Mapper across all 600+ events + stored `watch_url`.
 * Stops blind channel guessing on regional/college/Tier-2/Tier-3 events without confirmed stream links:
 * renders targeted `<Event Name> <City> <Year>` YouTube search + Official Organizer / Chess-Results Hub instead.
 */
export function detectWatchPlatforms(
  ev: SportingEvent,
  profile: EventProfile | undefined,
  officialUrl: string | null,
): {
  watchTiles: EventPlatformTile[];
  embedUrl: string | null;
  broadcastSummary: string | null;
  hasConfirmedStream: boolean;
} {
  const access = eventAccess(ev, profile);
  const {ytQueryText,ytSearchUrl}=buildContextStrings(ev,profile,access,null,officialUrl);
  const watchTiles:EventPlatformTile[]=[];
  const covWatch=(coverageOf(ev).watch ?? []).filter(w=>w?.url && publicLink(w.url));
  const url=access.watchUrl;
  if (covWatch.length) {
    for (const w of covWatch) {
      const safeUrl = publicLink(w.url);
      if (!safeUrl) continue;
      const isYt = w.kind === "youtube" || /(?:youtube\.com|youtu\.be)/i.test(safeUrl);
      const isPrasar = /prasarbharati/i.test(`${w.label} ${safeUrl}`);
      const isDd = /dd\s*sports|wavespb/i.test(`${w.label} ${safeUrl}`);
      const isSai = /kheloindia\.gov|sportsauthorityofindia/i.test(`${w.label} ${safeUrl}`);
      const id: PlatformId = isPrasar ? "prasarbharati" : isDd ? "ddsports" : isYt ? "youtube" : isSai ? "sai" : "official";
      watchTiles.push({
        id,
        name: w.label,
        kind: "watch",
        subtitle: w.detail || new URL(safeUrl).hostname,
        url: safeUrl,
        accent: isYt || isPrasar ? "#FF0000" : isDd ? "#0284C7" : "#1D4ED8",
      });
    }
  } else if (url) {
    const isYt = /(?:youtube\.com|youtu\.be)/i.test(url);
    watchTiles.push({
      id: isYt ? "youtube" : "official",
      name: isYt ? "Official YouTube Stream" : "Official coverage",
      kind: "watch",
      subtitle: new URL(url).hostname,
      url,
      accent: isYt ? "#FF0000" : "#1D4ED8",
    });
  }
  if (!watchTiles.length) {
    if(officialUrl) watchTiles.push({id:"official",name:"Organiser updates",kind:"official",subtitle:"Check for viewing announcements",url:officialUrl,accent:"#2563EB"});
    watchTiles.push({id:"youtube",name:"Search YouTube",kind:"watch",subtitle:ytQueryText,url:ytSearchUrl,accent:"#FF0000"});
  }
  const embedUrl = covWatch.map(w => extractYouTubeEmbedUrl(w.url)).find(Boolean) ?? extractYouTubeEmbedUrl(url);
  const hasConfirmedStream = covWatch.length > 0 || !!url;
  const broadcastSummary = covWatch.length
    ? covWatch.map(w => w.label).join(" · ")
    : url
      ? new URL(url).hostname
      : "No confirmed India broadcast or stream.";
  return {watchTiles,embedUrl,hasConfirmedStream,broadcastSummary};
}

/**
 * Dedicated Tickets & Entry mapper + crisp entry-classification badges (strictly separated from streaming).
 */
export function classifyTicketsAndEntry(
  ev: SportingEvent,
  profile: EventProfile | undefined,
  registerUrl: string | null,
  officialUrl: string | null,
): TicketsEntrySummary {
  const access = eventAccess(ev, profile);
  const { haystackText, findHostUrl } = buildContextStrings(ev, profile, access, registerUrl, officialUrl);
  const ticketTiles: EventPlatformTile[] = [];
  const seen = new Set<string>();
  const add = (tile: EventPlatformTile) => {
    if (seen.has(tile.id)) return;
    seen.add(tile.id);
    ticketTiles.push(tile);
  };

  const bmsUrl = findHostUrl(/bookmyshow\.com/i);
  if (bmsUrl || /\bbookmyshow\b/i.test(haystackText)) {
    add({
      id: "bookmyshow",
      name: "BookMyShow",
      kind: "tickets",
      subtitle: "Match tickets & stadium passes",
      url: bmsUrl ?? "https://in.bookmyshow.com/explore/sports",
      accent: "#DC2626",
    });
  }

  const distUrl = findHostUrl(/district\.in/i);
  if (distUrl || /\bdistrict\s*by\s*zomato\b/i.test(haystackText)) {
    add({
      id: "district",
      name: "District",
      kind: "tickets",
      subtitle: "Official tickets & passes",
      url: distUrl ?? "https://www.district.in/",
      accent: "#7C3AED",
    });
  }

  const tsUrl = findHostUrl(/townscript\.com/i);
  if (tsUrl || /\btownscript\b/i.test(haystackText)) {
    add({
      id: "townscript",
      name: "Townscript",
      kind: "tickets",
      subtitle: "Participant registration",
      url: tsUrl ?? registerUrl ?? "https://www.townscript.com/",
      accent: "#EA580C",
    });
  }

  const irUrl = findHostUrl(/indiarunning\.com/i);
  if (irUrl || /\bindiarunning\b/i.test(haystackText)) {
    add({
      id: "indiarunning",
      name: "IndiaRunning",
      kind: "tickets",
      subtitle: "Race bib registration",
      url: irUrl ?? registerUrl ?? "https://www.indiarunning.com/",
      accent: "#059669",
    });
  }

  const portalUrl = registerUrl ?? officialUrl;
  if (portalUrl && isOfficialWatchHost(portalUrl) && !ticketTiles.some((i) => i.url === portalUrl)) {
    add({
      id: "official",
      name: registerUrl ? "Registration Portal" : "Official Event Portal",
      kind: registerUrl ? "tickets" : "official",
      subtitle: registerUrl ? "Verified participant entry" : profile?.organiser?.name || ev.organizer || "Host federation portal",
      url: portalUrl,
      accent: "#2563EB",
    });
  }

  const feeText = [access.fee, ...(profile?.fee_tiers.map((f) => `${f.label} ${f.amount}`) ?? [])].filter(Boolean).join(" ");
  const hasPaidTicketHost = Boolean(bmsUrl || distUrl) || /\bbookmyshow\b|\bdistrict\s*by\s*zomato\b/i.test(haystackText);
  const mentionsFreeSpectator = /\bfree\s*(?:spectator\s*)?entry\b|\bfree\s*admission\b|\bno\s*ticket\s*(?:needed|required)\b|\bkhelo\s*india\b/i.test(`${haystackText} ${feeText}`);
  const mentionsQualified = /\bqualif|\bmqs\b|\bminimum\s*qualif|\bstate\s*association|\bfederation\s*nomination|\bselection\s*trial|\binvitational\b/i.test(
    `${ev.eligibility ?? ""} ${haystackText}`,
  );

  const isParticipateLane =
    (ev as { lane?: string }).lane === "participate" ||
    ev.follow_or_participate === "participate" ||
    ev.follow_or_participate === "both";
  let badgeLabel = "Free Spectator Entry";
  let badgeTone: EntryBadgeTone = "free";
  if (hasPaidTicketHost || (/\b₹|\binr\b|\brs\.?\b/i.test(feeText) && !isParticipateLane && !mentionsQualified)) {
    badgeLabel = "Ticketed — BookMyShow / District";
    badgeTone = "ticketed";
  } else if (isParticipateLane || Boolean(registerUrl || tsUrl || irUrl)) {
    badgeLabel = "Open Participant Registration";
    badgeTone = "open";
  } else if (mentionsQualified && !mentionsFreeSpectator) {
    badgeLabel = "Qualified Athletes Only";
    badgeTone = "qualified";
  }

  const entryNote =
    profile?.ticket_spectator_info?.text ||
    (badgeTone === "free"
      ? "Open public spectator viewing where host venues allow stadium gallery access."
      : badgeTone === "qualified"
        ? "Athlete participation is through state association / federation qualification."
        : null);

  return {
    badgeLabel,
    badgeTone,
    fee: access.fee,
    feeLabel: access.feeLabel,
    feeTiers: profile?.fee_tiers ?? [],
    entryNote,
    ticketTiles,
  };
}

/** Combined list retained for backwards compatibility with existing callers/unit tests. */
export function detectEventPlatforms(
  ev: SportingEvent,
  profile: EventProfile | undefined,
  registerUrl: string | null,
  officialUrl: string | null,
): EventPlatformTile[] {
  const { watchTiles } = detectWatchPlatforms(ev, profile, officialUrl);
  const { ticketTiles } = classifyTicketsAndEntry(ev, profile, registerUrl, officialUrl);
  const seen = new Set<string>();
  const combined: EventPlatformTile[] = [];
  for (const t of [...watchTiles, ...ticketTiles]) {
    if (seen.has(t.id)) continue;
    seen.add(t.id);
    combined.push(t);
  }
  return combined;
}

export function matchdayLogisticsUrls(venueLabel: string, fallbackPlace: string) {
  const destination = (venueLabel || fallbackPlace || "India").trim();
  const cityQuery = (fallbackPlace || destination).replace(/\s*\([^)]*\)/g, "").trim();
  return {
    mapsUrl: "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(destination),
    irctcUrl: "https://www.irctc.co.in/nget/train-search",
    flightsUrl: "https://www.google.com/travel/flights?q=" + encodeURIComponent("Flights to " + cityQuery),
    hotelsUrl: "https://www.google.com/travel/hotels?q=" + encodeURIComponent("Hotels near " + destination),
    weatherUrl: "https://www.google.com/search?q=" + encodeURIComponent(cityQuery + " weather forecast"),
  };
}

function validDay(value?: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function eventCalendar(ev: SportingEvent, profile: EventProfile | undefined, location: string, url: string) {
  const end = ev.end_date || ev.start_date;
  if (!validDay(ev.start_date) || !validDay(end) || end < ev.start_date ||
      ev.date_precision !== "EXACT" || ev.date_status !== "CONFIRMED" ||
      ev.event_status === "POSTPONED" || ev.event_status === "CANCELLED" ||
      profile?.suppress_directory_fields.some(k => k === "start_date" || k === "end_date") ||
      /\b(?:postponed|cancelled|provisional|tentative|to be confirmed)\b/i.test(profile?.display.dateLabel ?? "")) {
    return null;
  }
  const startDay = ev.start_date.replace(/-/g, "");
  // Both Google Calendar and iCalendar use an exclusive end for all-day events.
  const endDay = addDaysIso(end, 1).replace(/-/g, "");
  const title = profile?.display.title || ev.event_name;
  const details = [ev.sport, url].join("\n");
  const params = new URLSearchParams({
    action: "TEMPLATE", text: title, dates: startDay + "/" + endDay, details, location,
  });
  return {
    id: ev.event_id, title, startDay, endDay, details, location, url,
    googleUrl: "https://calendar.google.com/calendar/render?" + params.toString(),
  };
}

type CalendarItem = NonNullable<ReturnType<typeof eventCalendar>>;

function calendarText(value: string) {
  return value.replace(/[\\;,]/g, "\\$&").replace(/\r\n?|\n/g, "\\n");
}

// RFC 5545 folds lines at 75 UTF-8 bytes, never inside a character.
function foldLine(line: string) {
  const encoder = new TextEncoder();
  let result = "";
  let bytes = 0;
  for (const char of line) {
    const count = encoder.encode(char).length;
    if (bytes + count > 75) {
      result += "\r\n ";
      bytes = 1;
    }
    result += char;
    bytes += count;
  }
  return result;
}

export function calendarFile(item: CalendarItem, now = new Date()) {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//The Momentum India//Sports Calendar//EN",
    "BEGIN:VEVENT",
    "UID:" + calendarText(item.id) + "@themomentumindia.com",
    "DTSTAMP:" + now.toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z"),
    "DTSTART;VALUE=DATE:" + item.startDay,
    "DTEND;VALUE=DATE:" + item.endDay,
    "SUMMARY:" + calendarText(item.title),
    ...(item.location ? ["LOCATION:" + calendarText(item.location)] : []),
    "DESCRIPTION:" + calendarText(item.details),
    "URL:" + item.url,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].map(foldLine).join("\r\n");
}
