import { SITE_ORIGIN } from "./brand";
import { eventCanonicalPath, eventMetaDescription, type EventMetaInput } from "./events-directory";

export function knownPlace(value?: string | null) {
  return value && !/^(multiple\b|tba\b|tbc\b|not published|venue tba|host to be announced|to be (announced|confirmed)|various\b)/i.test(value.trim()) ? value.trim() : undefined;
}

/** Omit Event/SportsEvent rich-result markup on school-only minor premises
 *  (SGFI School Games, inter-school, CBSE clusters, etc.) while keeping
 *  national federation, multi-sport Games, and club/open events intact. */
export function isSchoolOnlyEvent(
  ev: Pick<EventMetaInput, "event_name" | "sport" | "competition_level" | "event_type"> & { age_category?: string | null },
): boolean {
  const combined = `${ev.event_name ?? ""} ${ev.sport ?? ""} ${ev.event_type ?? ""} ${ev.competition_level ?? ""}`;
  if (/khelo india|national games|olympic|asian|commonwealth|world/i.test(ev.event_name ?? "")) return false;
  return /\b(sgfi|school games|inter-?school|cbse cluster|kendriya vidyalaya|navodaya|school sport)\b|\(school\)/i.test(combined) ||
    /^school$/i.test((ev.competition_level ?? "").trim());
}

function parseOffer(fee?: string | null, offerUrl?: string) {
  const f = (fee ?? "").trim();
  if (!f || /^(tba|tbc|not announced|not published|see official)/i.test(f)) return undefined;
  const base = {
    "@type": "Offer",
    priceCurrency: "INR",
    availability: "https://schema.org/InStock",
    ...(offerUrl ? { url: offerUrl } : {}),
  };
  if (/\bfree\b|^0$/i.test(f)) return { ...base, price: "0" };
  const match = f.replace(/,/g, "").match(/\b(\d{2,7})\b/);
  if (match) return { ...base, price: match[1] };
  return undefined;
}

export interface EventSubEventSpec {
  name: string;
  startDate: string;
  endDate?: string;
  venue: string;
  city: string;
  state: string;
  country?: string;
}

export function eventSchema(
  ev: EventMetaInput & {
    organizer?: string | null;
    venue_address?: string | null;
    price_or_registration_fee?: string | null;
    registration_url?: string | null;
    official_event_url?: string | null;
    age_category?: string | null;
  },
  image: string,
  phase?: { status: string; description: string; start: string | null; subEvents?: EventSubEventSpec[] },
): Record<string, unknown> | null {
  if (isSchoolOnlyEvent(ev) || /\b(online only|virtual only)\b/i.test(ev.venue ?? "")) return null;
  const physical = (v?: string) => v && !/\b(online|virtual|remote|tbd|tba|tbc|unknown|nationwide|across india|to be decided)\b|^(?:-|n\/a|india)$/i.test(v) ? v : undefined;
  const city = physical(knownPlace(ev.city));
  const venue = physical(knownPlace(ev.venue));
  const state = knownPlace(ev.state_or_union_territory);
  const country = knownPlace(ev.country);
  const start = ev.start_date;
  const hasMultiVenueSubEvents = Boolean(phase?.subEvents?.length);
  const realDay = (day: string) => /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0, 10) === day;
  // Omit SportsEvent schema when lacking confirmed ISO start date or verified physical venue.
  if (
    !start ||
    !realDay(start) ||
    ev.date_precision !== "EXACT" ||
    ev.date_status !== "CONFIRMED" ||
    !country ||
    (!venue && !city && !hasMultiVenueSubEvents)
  ) {
    return null;
  }
  const url = SITE_ORIGIN + eventCanonicalPath(ev);
  const organizer = knownPlace(ev.organizer);
  const status = ev.event_status === "CANCELLED" ? "EventCancelled"
    : ev.event_status === "POSTPONED" ? "EventPostponed" : "EventScheduled";
  const offer = parseOffer(ev.price_or_registration_fee, ev.registration_url || ev.official_event_url || url);
  const addressRegion = state && (!city || state.toLowerCase() !== city.toLowerCase()) ? state : undefined;

  let locationName = venue || (city && addressRegion ? `${city}, ${addressRegion}` : city || country);
  if (locationName.trim().toLowerCase() === ev.event_name.trim().toLowerCase()) {
    locationName = [city, addressRegion, country].filter(Boolean).join(", ") || country;
  }

  const subEventJson = hasMultiVenueSubEvents
    ? phase!.subEvents!.map((sub) => ({
        "@type": "SportsEvent",
        name: sub.name,
        startDate: sub.startDate,
        ...(sub.endDate ? { endDate: sub.endDate } : {}),
        eventStatus: "https://schema.org/" + status,
        eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
        location: {
          "@type": "Place",
          name: sub.venue,
          address: {
            "@type": "PostalAddress",
            addressLocality: sub.city,
            addressRegion: sub.state,
            addressCountry: sub.country === "India" || !sub.country ? "IN" : sub.country,
          },
        },
        ...(organizer ? { organizer: { "@type": "Organization", name: organizer } } : {}),
      }))
    : undefined;

  return {
    "@context": "https://schema.org",
    "@type": "SportsEvent",
    "@id": url + "#event",
    name: ev.event_name,
    url,
    startDate: phase?.start?.startsWith(start + "T") && Number.isFinite(Date.parse(phase.start))
      ? phase.start
      : `${start}T00:00:00+05:30`,
    ...(ev.end_date && realDay(ev.end_date) && ev.end_date >= start ? { endDate: `${ev.end_date}T23:59:59+05:30` } : {}),
    description: phase?.description || ev.event_description || eventMetaDescription(ev),
    image: new URL(image, SITE_ORIGIN).href,
    eventStatus: "https://schema.org/" + status,
    ...(phase ? { alternateName: ev.event_name + " · " + phase.status } : {}),
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: {
      "@type": "Place",
      name: locationName,
      address: {
        "@type": "PostalAddress",
        ...(city ? { addressLocality: city } : {}),
        ...(addressRegion && !hasMultiVenueSubEvents ? { addressRegion } : {}),
        addressCountry: country === "India" ? "IN" : country,
        ...(knownPlace(ev.venue_address) ? { streetAddress: knownPlace(ev.venue_address) } : {}),
      },
    },
    ...(subEventJson ? { subEvent: subEventJson } : {}),
    ...(organizer ? { organizer: { "@type": "Organization", name: organizer } } : {}),
    ...(offer ? { offers: offer } : {}),
  };
}

export function eventFaqJsonLd(
  ev: { event_name: string },
  facts: { dateText: string; placeText: string; watchText: string; feeText: string },
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: `When is ${ev.event_name}?`,
        acceptedAnswer: { "@type": "Answer", text: facts.dateText },
      },
      {
        "@type": "Question",
        name: `Where is ${ev.event_name} held?`,
        acceptedAnswer: { "@type": "Answer", text: facts.placeText },
      },
      {
        "@type": "Question",
        name: `Where to watch ${ev.event_name} live in India?`,
        acceptedAnswer: { "@type": "Answer", text: facts.watchText },
      },
      {
        "@type": "Question",
        name: `What is the entry fee or prize pool for ${ev.event_name}?`,
        acceptedAnswer: { "@type": "Answer", text: facts.feeText },
      },
    ],
  };
}
