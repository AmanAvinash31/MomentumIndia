/**
 * Per-event FAQs (v1.4.144) — only for events where the verified record
 * supports real answers. Every answer here is traceable to the event's
 * own verified record; nothing is invented, and no schedule, date or
 * result is asserted beyond what the record publishes.
 *
 * The Khelo India Para Games entry serves BOTH ids for the same event:
 * the verified directory row (v-322) and the older seed row
 * (khelo-india-para-games-2026). Source: the v-322 verified record —
 * SAI expression of interest, 25 Aug 2026 (3rd edition to be held in
 * December/January in New Delhi; exact dates, venues and sports not
 * announced), and the record's notes (first edition New Delhi,
 * December 2023; the December 2026 dates circulating online are not
 * this edition's dates).
 *
 * Related links are crawlable site pages. Athlete links are given by
 * NAME and resolved to a profile slug at render time (the same
 * PEOPLE-lookup pattern the medals pages use) — a name with no profile
 * page renders no link, never a dead one.
 */
export interface EventFaq {
  q: string;
  a: string;
}

export interface EventRelatedLink {
  label: string;
  href: string;
}

export interface EventFaqEntry {
  faqs: EventFaq[];
  links: EventRelatedLink[];
  /** Para athletes to link, with their verified profile slugs
      (sheetal-devi, sumit-antil — both live roster pages; neither
      is in PEOPLE, so a name-only lookup renders nothing). */
  athleteNames: { name: string; slug: string }[];
}

const KHELO_PARA_FAQS: EventFaq[] = [
  {
    q: "When are the 3rd Khelo India Para Games?",
    a: "Per the Sports Authority of India's Expression of Interest (File No. 01-28/20/2026-HO, dated 25 August 2026), the 3rd edition is planned for the December/January window in New Delhi. The exact day-by-day schedule is pending official notification.",
  },
  {
    q: "Where will the 3rd Khelo India Para Games be held?",
    a: "New Delhi (NCT of Delhi), with participation from 36 States and Union Territories and 2,000+ anticipated athletes and officials. Individual stadium venues await official SAI notification.",
  },
  {
    q: "Which sports will be included?",
    a: "The final sports list awaits official notification. Previous editions included para athletics, para shooting, para archery, para badminton, para table tennis, para powerlifting and para football.",
  },
  {
    q: "How do I register or take part?",
    a: "Entries open through respective State/UT associations and NPC India once the official Games circular is released; check kheloindia.gov.in for updates.",
  },
  {
    q: "Were the Khelo India Para Games held before?",
    a: "Yes. The inaugural edition was held in New Delhi in December 2023 (10–17 Dec), topped by Haryana. The 3rd edition is scheduled separately for the December/January window under SAI EOI File No. 01-28/20/2026-HO.",
  },
];

const KHELO_PARA_LINKS: EventRelatedLink[] = [
  { label: "Para sport hub", href: "/para" },
  { label: "India's medal history", href: "/legacy" },
  { label: "Khelo India Youth Games 2026", href: "/events/khelo-india-youth-games-2026" },
  { label: "All events", href: "/events" },
];

const KHELO_PARA_ENTRY: EventFaqEntry = {
  faqs: KHELO_PARA_FAQS,
  links: KHELO_PARA_LINKS,
  athleteNames: [
    { name: "Sheetal Devi", slug: "sheetal-devi" },
    { name: "Sumit Antil", slug: "sumit-antil" },
  ],
};

const BGT_2027_ENTRY: EventFaqEntry = {
  faqs: [
    {
      q: "What are the dates and 5 stadiums for IND vs AUS Test Series 2027?",
      a: "The five-Test series runs from 21 Jan to 3 Mar 2027: 1st Test in Nagpur (VCA Stadium, 21–25 Jan), 2nd in Chennai (MA Chidambaram Stadium, 29 Jan–2 Feb), 3rd in Guwahati (Barsapara Stadium, 11–15 Feb), 4th in Ranchi (JSCA Stadium, 19–23 Feb) and 5th in Ahmedabad (Narendra Modi Stadium, 27 Feb–3 Mar).",
    },
    {
      q: "What are the IST start times for each Test?",
      a: "Nagpur, Chennai, Ranchi and Ahmedabad Tests start at 9:30 AM IST. The 3rd Test in Guwahati starts half an hour earlier at 9:00 AM IST due to eastern sunrise timings.",
    },
    {
      q: "Which states host the 2027 India vs Australia Tests?",
      a: "Five states host one Test each: Maharashtra (Nagpur), Tamil Nadu (Chennai), Assam (Guwahati), Jharkhand (Ranchi) and Gujarat (Ahmedabad).",
    },
  ],
  links: [
    { label: "Cricket events calendar", href: "/events/sport/cricket" },
    { label: "All major events", href: "/major-events" },
  ],
  athleteNames: [],
};

export const EVENT_FAQS: Record<string, EventFaqEntry> = {
  "khelo-india-para-games-2026": KHELO_PARA_ENTRY,
  "v-322": KHELO_PARA_ENTRY,
  "v-bgt-2027": BGT_2027_ENTRY,
};

import { hasFixedStartDate, eventHowToReach, registerUrlFor, dedupePlaceParts, type DirectoryEventInput } from "./events-directory";

export function eventFaqsFor(eventId: string | null | undefined): EventFaqEntry | undefined {
  if (!eventId) return undefined;
  return EVENT_FAQS[eventId];
}

export function buildAutoEventFaqs(ev: DirectoryEventInput & { official_event_url?: string | null }): EventFaq[] {
  const fixed = hasFixedStartDate(ev);
  const datesAnswer = fixed && ev.start_date
    ? `${ev.event_name} is scheduled for ${ev.start_date}${ev.end_date && ev.end_date !== ev.start_date ? ` to ${ev.end_date}` : ""}.`
    : `Exact dates for ${ev.event_name} are to be announced (TBA).`;

  const locParts = dedupePlaceParts(ev.venue, ev.city, ev.state_or_union_territory, ev.country);
  const locText = locParts.length ? locParts.join(", ") : (ev.country || "India");
  const htr = eventHowToReach(ev);
  const transitBits = [
    htr?.nearest_airport ? `Nearest airport: ${htr.nearest_airport}` : "",
    htr?.nearest_railway ? `Nearest railway: ${htr.nearest_railway}` : "",
    htr?.local_transit ? `Local transit: ${htr.local_transit}` : "",
  ].filter(Boolean);
  const venueAnswer = transitBits.length
    ? `${ev.event_name} is held at ${locText}. ${transitBits.join(". ")}.`
    : `${ev.event_name} takes place at ${locText}. Check the organiser's official listing for final venue access updates.`;

  const regUrl = registerUrlFor(ev);
  const entryAnswer =
    ev.follow_or_participate === "participate" || ev.follow_or_participate === "both"
      ? `Open participation is listed for ${ev.event_name}${ev.price_or_registration_fee ? ` (Fee: ${ev.price_or_registration_fee})` : ""}${ev.registration_deadline ? `, registration deadline ${ev.registration_deadline}` : ""}.${regUrl ? ` Official portal: ${regUrl}` : ""}`
      : `${ev.event_name} is a ${ev.competition_level} ${ev.sport} competition with federation/team selection rather than open public entry.`;

  const watchAnswer = ev.official_event_url
    ? `Follow verified updates, schedules and official announcements via ${ev.organizer ?? ev.sport + " federation"} (${ev.official_event_url}) and Momentum India's live directory.`
    : `Follow verified dates, schedules and results for ${ev.event_name} on Momentum India.`;

  return [
    { q: `When is ${ev.event_name}?`, a: datesAnswer },
    { q: `Where is ${ev.event_name} held and how do I reach the venue?`, a: venueAnswer },
    { q: `How can I enter or register for ${ev.event_name}?`, a: entryAnswer },
    { q: `Where can I follow or watch ${ev.event_name}?`, a: watchAnswer },
  ];
}
