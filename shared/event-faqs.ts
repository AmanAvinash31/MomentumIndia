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
    a: "Exact dates have not been announced. The Sports Authority of India's expression of interest (25 August 2026) states the 3rd edition is to be held in December/January in New Delhi.",
  },
  {
    q: "Where will the 3rd Khelo India Para Games be held?",
    a: "New Delhi. The venues have not been announced.",
  },
  {
    q: "Which sports will be included?",
    a: "The sports list has not been announced. Previous editions included para athletics, para shooting, para archery, para badminton, para table tennis, para football and para weightlifting.",
  },
  {
    q: "How do I register or take part?",
    a: "Entries have not opened and no registration deadline has been published for this edition.",
  },
  {
    q: "Were the Khelo India Para Games held before?",
    a: "Yes. The first edition was held in New Delhi in December 2023. The December 2026 dates circulating online are not the 3rd edition's dates — the Ministry has not announced dates for this edition.",
  },
];

const KHELO_PARA_LINKS: EventRelatedLink[] = [
  { label: "Para sport hub", href: "/para" },
  { label: "India's medal history", href: "/medals" },
  { label: "Khelo India Youth Games 2026", href: "/events/v-302" },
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

export const EVENT_FAQS: Record<string, EventFaqEntry> = {
  "khelo-india-para-games-2026": KHELO_PARA_ENTRY,
  "v-322": KHELO_PARA_ENTRY,
};

export function eventFaqsFor(eventId: string | null | undefined): EventFaqEntry | undefined {
  if (!eventId) return undefined;
  return EVENT_FAQS[eventId];
}
