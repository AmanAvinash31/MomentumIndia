/**
 * The People's Verdict — /polls page data and lifecycle (v1.4.24).
 *
 * Port of the approved preview (~/workspace/polls-redesign/preview.html,
 * plan.md, concept-note.md, 16 Nov 2026). Pure data + pure helpers, no
 * browser APIs, so the lifecycle and the share maths are unit-testable.
 *
 * WHAT IS REAL AND WHAT IS DEMO — the rule for the whole page:
 * - REAL: the featured poll and the LA 2028 poll. Their questions, options
 *   and vote counts come from the site's own seed/API
 *   (server/dynamic-sync.ts syncFanInteractive, GET /api/fan/polls) and
 *   are NEVER duplicated here — the page reads them live and only carries
 *   their display labels. The hero "real votes" total is the sum of those
 *   two polls' totals (543 + 494 = 1,037 at seed).
 * - DEMO: the five event polls' vote totals and the three archive rows'
 *   fan-vote winners. No fan poll ever ran on those questions. Every demo
 *   total is flagged isDemo and labelled "demo votes" / DEMO in the UI;
 *   demo totals are never added to the real-votes total.
 * - REAL (archive event outcomes): the event results beside the archive
 *   rows (Asian Games 85 medals, Asian Para Games 114, Champions Trophy
 *   4–1) are verified outcomes; the fan result beside them is DEMO.
 *
 * LIFECYCLE (concept-note.md): each event poll carries its event id.
 * The site already knows every event's end date, so closing needs no
 * human hand — when the end date passes, voting locks and the card moves
 * to the archive with its closed date. The featured poll and the LA 2028
 * poll are standing questions (no single event) and close only when the
 * LA 2028 Games begin / end; no end date is printed for them because the
 * exact LA28 dates are not in the directory.
 *
 * EXCLUSIONS (plan.md §2): no poll on the 39th National Games 2027
 * (v-347, dates TBA) or the FIFA Women's World Cup 2027 (v-362, India's
 * qualification unverified). No poll question names a player, seed, draw
 * or scoreline.
 */

import { todayIst } from "@shared/time-ist";

export type PollFilterId =
  | "All"
  | "Olympics"
  | "Cricket"
  | "Athletes"
  | "Badminton"
  | "Hockey"
  | "Athletics";

export const POLL_FILTERS: { id: PollFilterId; label: string }[] = [
  { id: "All", label: "All polls" },
  { id: "Olympics", label: "Olympics" },
  { id: "Cricket", label: "Cricket" },
  { id: "Athletes", label: "Indian athletes" },
  { id: "Badminton", label: "Badminton" },
  { id: "Hockey", label: "Hockey" },
  { id: "Athletics", label: "Athletics" },
  // No "Multi-sport" filter: no card in this set uses it (plan.md §3).
];

/* ------------------------------------------------ featured poll (REAL) */

export const FEATURED_POLL_MATCH = "highest potential";
export const LA28_POLL_MATCH = "Los Angeles 2028";

/** Display labels for the featured poll's options, in seed order.
 *  The counts come from the API; these are labels only. */
export const FEATURED_OPTION_LABELS = [
  "Shooting (Air Pistol & Rifle)",
  "Athletics (Javelin, Steeplechase, Relay)",
  "Wrestling & Boxing",
  "Badminton & Archery",
] as const;

export const FEATURED_OPTION_EMOJI = ["🎯", "⚡", "🥊", "🏸"] as const;

export const FEATURED_POLL = {
  question:
    "Which sport has the highest potential to produce India's next Olympic gold medallist?",
  category: "Olympics · Future Champions",
  sub: "Choose the sport you believe can take India to the top of the Olympic podium.",
  closeLine:
    "Standing poll — open until the LA 2028 Games begin. The Desk reviews it each quarter.",
} as const;

/** Display labels for the LA 2028 poll's options, in seed order.
 *  Seed labels read "8 to 10 medals" etc.; the page prints the preview's
 *  en-dash form. Counts come from the API; these are labels only. */
export const LA28_OPTION_LABELS = [
  "8–10 medals",
  "11–14 medals",
  "15–20 medals",
  "More than 20 medals",
] as const;

/** Short labels for the LA 2028 card's one-line breakdown in the grid. */
export const LA28_OPTION_SHORT_LABELS = ["8–10", "11–14", "15–20", "20+"] as const;

export const LA28_POLL = {
  question:
    "How many medals will India win at the Los Angeles 2028 Olympic Games?",
  closeLine: "Standing poll — closes when the LA 2028 Games end.",
} as const;

/* ------------------------------------------------ event polls (DEMO totals) */

export interface EventPoll {
  /** Card key. */
  id: string;
  /** Verified-events directory id — the lifecycle anchor. */
  eventId: string;
  sport: string;
  eventName: string;
  city: string;
  /** YYYY-MM-DD, from the verified events directory. */
  startDate: string;
  /** YYYY-MM-DD, from the verified events directory. */
  endDate: string;
  question: string;
  options: string[];
  closeLine: string;
  tag: "CLOSING SOON" | "TRENDING" | null;
  /** Illustrative total — always shown with a DEMO label, never counted
   *  as real votes. */
  demoVotes: number;
  isDemo: true;
  /** Filters this card answers to (plan.md §3 + the per-sport filters). */
  filters: PollFilterId[];
}

export const EVENT_POLLS: EventPoll[] = [
  {
    id: "womens-act-2026",
    eventId: "v-267",
    sport: "Hockey",
    eventName: "Women's Asian Champions Trophy 2026",
    city: "Bhopal",
    startDate: "2026-11-19",
    endDate: "2026-11-28",
    question:
      "How will India finish at the Women's Asian Champions Trophy in Bhopal?",
    options: [
      "Champions",
      "Runners-up",
      "Semi-finalists",
      "Out in the group stage",
    ],
    closeLine: "Closes when the tournament ends, 28 Nov 2026.",
    tag: "CLOSING SOON",
    demoVotes: 186,
    isDemo: true,
    filters: ["Athletes", "Hockey"],
  },
  {
    id: "syed-modi-2026",
    eventId: "v-272",
    sport: "Badminton",
    eventName: "Syed Modi India International 2026",
    city: "Lucknow",
    startDate: "2026-11-24",
    endDate: "2026-11-29",
    question: "Will an Indian lift a title at Syed Modi 2026 in Lucknow?",
    options: [
      "Yes — men's singles",
      "Yes — women's singles",
      "Yes — doubles",
      "No Indian title",
    ],
    closeLine: "Closes when the tournament ends, 29 Nov 2026.",
    tag: "CLOSING SOON",
    demoVotes: 214,
    isDemo: true,
    filters: ["Athletes", "Badminton"],
  },
  {
    id: "tata-steel-25k-2026",
    eventId: "v-314",
    sport: "Athletics",
    eventName: "Tata Steel World 25K Kolkata 2026",
    city: "Kolkata",
    startDate: "2026-12-20",
    endDate: "2026-12-20",
    question: "Will an Indian win the Tata Steel World 25K in Kolkata?",
    options: [
      "Yes — men's elite",
      "Yes — women's elite",
      "Yes — both races",
      "No — international winners",
    ],
    closeLine: "Closes when the race ends, 20 Dec 2026.",
    tag: null,
    demoVotes: 158,
    isDemo: true,
    filters: ["Athletes", "Athletics"],
  },
  {
    id: "india-open-2027",
    eventId: "v-345",
    sport: "Badminton",
    eventName: "India Open 2027",
    city: "New Delhi",
    startDate: "2027-02-02",
    endDate: "2027-02-07",
    question: "How many Indian titles at the India Open 2027 in New Delhi?",
    options: [
      "Two or more",
      "Exactly one",
      "None, but an Indian finalist",
      "No Indian finalist",
    ],
    closeLine: "Closes when the tournament ends, 7 Feb 2027.",
    tag: null,
    demoVotes: 203,
    isDemo: true,
    filters: ["Athletes", "Badminton"],
  },
  {
    id: "cwc-2027",
    eventId: "v-377",
    sport: "Cricket",
    eventName: "ICC Men's Cricket World Cup 2027",
    city: "South Africa / Zimbabwe / Namibia",
    startDate: "2027-10-02",
    endDate: "2027-11-21",
    question: "How far will India go at the 2027 Cricket World Cup?",
    options: [
      "Champions",
      "Finalists",
      "Semi-finalists",
      "Out before the semis",
    ],
    closeLine: "Closes when the tournament ends, 21 Nov 2027.",
    tag: "TRENDING",
    demoVotes: 341,
    isDemo: true,
    filters: ["Cricket"],
  },
];

/** The LA 2028 poll is a real poll but lives in the explore grid as the
 *  sixth card. It is NOT an event poll: it has no event id and no end
 *  date, so the lifecycle never closes it. */
export const LA28_GRID_CARD = {
  id: "la28-medals",
  sport: "Olympics",
  filters: ["Olympics"] as PollFilterId[],
  isDemo: false as const,
} as const;

/* ------------------------------------------------ archive */

export interface ArchiveRow {
  id: string;
  question: string;
  sportLabel: string;
  /** e.g. "4 Oct 2026". */
  closedDate: string;
  /** REAL verified event outcome. */
  eventResult: string;
  /** DEMO fan-vote winner — no fan poll ever ran on these questions. */
  fanResult: string;
  /** Where the row links: /legacy for events outside the directory,
   *  the event detail page for directory events. */
  href: string;
  /** Directory event id, when the row is a directory event. */
  eventId?: string;
}

export const ARCHIVE_ROWS: ArchiveRow[] = [
  {
    id: "asian-games-2026",
    question: "How many medals would India win at Aichi-Nagoya 2026?",
    sportLabel: "Asian Games",
    closedDate: "4 Oct 2026",
    eventResult:
      "India 85 medals — 21 gold, 27 silver, 37 bronze — 4th place.",
    fanResult: "'70–84 medals' led (demo votes)",
    href: "/legacy",
  },
  {
    id: "asian-para-games-2026",
    question: "How many medals would India win at the Asian Para Games 2026?",
    sportLabel: "Asian Para Games",
    closedDate: "24 Oct 2026",
    eventResult:
      "India 114 medals — 30 gold, 35 silver, 49 bronze — 4th place, a record haul.",
    fanResult: "'100+ medals' led (demo votes)",
    href: "/legacy",
  },
  {
    id: "mens-act-2026",
    question: "Would India win the Men's Asian Champions Trophy in Punjab?",
    sportLabel: "Hockey",
    closedDate: "5 Nov 2026",
    eventResult:
      "India beat Japan 4–1 in the final — 6th title, third in a row.",
    fanResult: "'Yes — champions' led (demo votes)",
    href: "/events/v-244",
    eventId: "v-244",
  },
];

/* ------------------------------------------------ shares */

/** Whole-percent share, as the featured poll prints (34/28/18/20 sum 100). */
export function shareWhole(count: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((count / total) * 100);
}

/**
 * One-decimal share. The LA 2028 poll's rounded whole shares sum to 101%
 * (42/494 = 8.5%, 118/494 = 23.9%, 245/494 = 49.6%, 89/494 = 18.0%),
 * so the page prints one decimal place there and the shares sum to 100.0.
 */
export function shareOneDecimal(count: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((count / total) * 1000) / 10;
}

export function formatShareOneDecimal(count: number, total: number): string {
  return shareOneDecimal(count, total).toFixed(1);
}

/** Real votes on the two site polls only — demo totals are never in here. */
export function realVotesTotal(featuredTotal: number, la28Total: number): number {
  return featuredTotal + la28Total;
}

/** Active polls in the hero: featured + LA28 + event polls still open. */
export function activePollCount(openEventPolls: number): number {
  return 2 + openEventPolls;
}

/* ------------------------------------------------ lifecycle */

/** Today's date (YYYY-MM-DD) in Asia/Kolkata — the site's clock.
 * v1.4.185 §2.6 / B2: the local copy is deleted; this is the shared
 * helper from shared/time-ist.ts, kept under the old name so existing
 * imports do not change. */
export function istToday(now: Date = new Date()): string {
  return todayIst(now);
}

/**
 * Date-driven close rule: an event poll is closed once its end date has
 * passed. On the end date itself it is still open; the morning after, it
 * locks and moves to the archive. Standing polls (featured, LA28) have no
 * end date and never close through this rule.
 */
export function isEventPollClosed(endDate: string, now: Date = new Date()): boolean {
  return istToday(now) > endDate;
}

/** "28 Nov 2026" style closed date for an event poll that just closed. */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function formatClosedDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/* ------------------------------------------------ filters */

export function matchesFilter(
  cardFilters: PollFilterId[],
  filter: PollFilterId,
): boolean {
  return filter === "All" || cardFilters.includes(filter);
}
