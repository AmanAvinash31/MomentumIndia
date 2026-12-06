/**
 * Verified per-athlete extras for the F1-style profile template
 * (client/src/components/athlete-profile.tsx).
 *
 * Every fact here was checked 22 Nov 2026 against the site's verified
 * career record (client/src/data/index.ts + the content.json backfill,
 * which is the profile-scope source of truth) or a primary source named
 * in the comment. Anything that could not be verified was dropped, not
 * carried over from the preview:
 *
 * DROPPED / CORRECTED from the preview (athlete-page-redesign-preview):
 * - Neeraj PB "89.94 m" — STALE. He threw 90.23 m at the Doha Diamond
 *   League on 16 May 2025 (Indian Express / Sportstar / DD News). The
 *   89.94 m was his previous PB, Stockholm, June 2022. Corrected to
 *   90.23 m everywhere (ID card, stat strip).
 * - Neeraj "World No. 1 contender" badge — dropped as vague/unverified;
 *   replaced with the verified "Diamond League Champion — 2022".
 * - Manu "winning senior nationals within two years" — DROPPED. No
 *   source in the site data or found; the site STORIES record only says
 *   she took up shooting in 2016, in Class 10.
 * - Manu "run of ISSF World Cup titles" — DROPPED (not in site data;
 *   not re-verified). Chapter 2 uses only the Youth Olympic gold.
 * - Mirabai results table in the preview listed only the 2018 + 2022
 *   Commonwealth golds. The site record also has Glasgow 2026 gold
 *   (190 kg Games record, in her honours) and the Aichi-Nagoya 2026
 *   Asian Games silver — both now included via the career record.
 * - Neeraj "season's best on the night" for Paris 89.45 m — DROPPED;
 *   his 2024 best after Paris (89.49 m, Lausanne) makes the claim
 *   wrong as written. The 89.45 m mark itself is kept.
 *
 * KEPT after verification (the task flagged these as suspect):
 * - Neeraj "junior world record" — VERIFIED: 86.48 m, World U20
 *   Championships, Bydgoszcz, 23 July 2016 (World Athletics report and
 *   official results PDF). Kept, with the mark.
 * - Sindhu "38-minute demolition" — VERIFIED: BWF's own report of the
 *   Basel 2019 final says 21-7, 21-7 in 38 minutes. Kept.
 * - Mirabai "carrying firewood" — VERIFIED: the site's own STORIES
 *   record says she carried heavy bundles of firewood home as a girl.
 *   Kept.
 * - Sindhu "Back to World No. 5 — Nov 2026" — VERIFIED: BWF rankings
 *   published 17 Nov 2026 put her at No. 5, first time since Nov 2022
 *   (OCA / Sportstar / Indian Express, 18 Nov 2026). Kept, dated.
 * - Neeraj Diamond League Final 2022 gold — VERIFIED: Zurich, 8 Sep
 *   2022, 88.44 m, first Indian Diamond League champion (Omega Timing
 *   official results). Added with the mark; the preview row had none.
 * - Manu "22" at the Paris double — VERIFIED: born 18 Feb 2002.
 * - Sindhu career-high "World No. 2" — VERIFIED: BWF rankings, April
 *   2017. Used as her ID-card headline.
 * - Mirabai Tokyo total "202 kg" — VERIFIED: 87 kg snatch + 115 kg
 *   clean & jerk (Olympics.com). Used in the results table.
 *
 * Athletes with no entry here still get the full template: hero, stats,
 * countdown, FIFA rows and results table are all derived from their
 * verified career record; chapters render only where a STORIES entry
 * exists; the ID-card rows render only where data exists.
 */
import type { CareerItem, MedalCode } from "./index";

export interface AthleteChapter {
  title: string;
  lead: string;
  body: string;
}

export interface AthleteExtraResult {
  games: string;
  year: number;
  medal: MedalCode | null;
  event: string;
  note?: string;
}

export type AthleteAwardKind = "sports" | "civilian" | "service" | "state" | "other";

export interface AthleteAward {
  award: string;
  year: number;
  kind: AthleteAwardKind;
}

/** Personal best + Honours & felicitation (v1.4.104) — verified
 *  23 Nov 2026 (research: athlete-pb-awards.json, in
 *  ~/workspace/athlete-pb-honours/; report in
 *  ~/workspace/research_notes/athlete-pb-honours-20261123/).
 *  Only the 14 profiled athletes carry this; the profile page
 *  renders the section only where it exists.
 *
 *  GUARDRAILS (from the verified report — do not guess past these):
 *  - National awards NOT verified for 4 athletes — their `awards`
 *    list is empty and the page says "Not verified — none found":
 *    Shafali Verma, Srihari Nataraj, Neeru Dhanda, Suchika Tariyal.
 *  - Mirabai Chanu has NO Arjuna Award (Khel Ratna 2018, Padma
 *    Shri 2018) — do not list one.
 *  - Suchika Tariyal pro MMA record is 2–1–0 (BRAVE CF's own page
 *    says 3–1 — use 2–1–0).
 *  - Srihari Nataraj 100m backstroke PB is 53.77s (NOT the 53.17
 *    typo in one secondary source).
 *  - Shafali Verma PB is 205, Test vs South Africa (Chennai,
 *    Jul 2024).
 *  - Manu Bhaker Khel Ratna year is 2024 (announced/conferred
 *    Jan 2025), not 2025.
 *  - Mirabai's PB is shown as the performance ("202 kg total",
 *    the preview's framing) with the class in the note — the JSON
 *    stores it the other way round (weight class 49 kg; 202 kg
 *    total). Same facts, preview framing.
 */
export interface AthletePbHonours {
  pb: { label: string; value: string; note: string; secondary?: string };
  /** National awards (Khel Ratna / Arjuna / Padma), chronological. */
  awards: AthleteAward[];
  /** Service / state / other felicitations, chronological. */
  other: AthleteAward[];
  /** Note under the awards list: no-Arjuna notes, the Manu
   *  2024-year note, or the not-verified explanation. */
  awardsNote?: string;
}

export interface AthleteMark {
  games: string;
  year: number;
  /** substring matched (case-insensitive) against the career event text */
  match: string;
  note: string;
}

export interface AthleteExtras {
  state?: string;
  sportLabel?: string;
  tagline?: string;
  badges?: string[];
  /** ID-card headline row, e.g. personal best / career-high ranking */
  pb?: { label: string; value: string; note?: string };
  /** third stat in the hero strip: [value, label] */
  pbStat?: [string, string];
  /** Personal best + Honours & felicitation (v1.4.104). Only the
   *  14 profiled athletes carry this; the section renders only
   *  where it exists. */
  pbHonours?: AthletePbHonours;
  /** full 4-stat hero strip; when absent it is derived from the career record */
  stats?: [string, string][];
  chapters?: AthleteChapter[];
  /** qualification body, before " — route to LA 2028, not yet qualified" */
  qualBody?: string;
  memorable?: string;
  marks?: AthleteMark[];
  /** verified major results NOT in the site career record (which covers
   *  Olympics / Asian / Commonwealth / Worlds only) */
  extraResults?: AthleteExtraResult[];
}

export const ATHLETE_EXTRAS: Record<string, AthleteExtras> = {
  "neeraj-chopra": {
    state: "Haryana",
    sportLabel: "Javelin Throw",
    tagline:
      "The spear that changed Indian athletics — from Panipat to Olympic gold, and still the standard every Indian javelin thrower is measured against.",
    badges: ["Olympic Champion — Tokyo 2020", "World Champion — 2023", "Diamond League Champion — 2022"],
    pb: { label: "Personal best", value: "90.23 m", note: "Doha Diamond League, 16 May 2025" },
    pbStat: ["90.23m", "Personal best"],
    pbHonours: {
      pb: {
        label: "Personal best",
        value: "90.23 m",
        note: "Doha Diamond League, 16 May 2025",
        secondary: "Corrects the older 89.94 m (Stockholm, June 2022) still seen in some places.",
      },
      awards: [
        { award: "Arjuna Award", year: 2018, kind: "sports" },
        { award: "Major Dhyan Chand Khel Ratna", year: 2021, kind: "sports" },
        { award: "Padma Shri", year: 2022, kind: "civilian" },
      ],
      other: [
        { award: "Vishisht Seva Medal", year: 2020, kind: "service" },
        { award: "Param Vishisht Seva Medal", year: 2022, kind: "service" },
      ],
    },
    stats: [["2", "Olympic medals"], ["1", "World title"], ["90.23m", "Personal best"], ["5G · 2S", "Site career record"]],
    chapters: [
      {
        title: "1 · Origin",
        lead: "Panipat, Haryana.",
        body: "A teenager from a farming village in Panipat district who was sent to the gym to lose weight. When the village gym shut, he trained in Panipat, about 15 km away — that is where he picked up the javelin. At 18 he won gold at the 2016 World U20 Championships in Bydgoszcz with 86.48 m, a world U20 record.",
      },
      {
        title: "2 · Breakthrough",
        lead: "Tokyo 2020.",
        body: "87.58 m on his second throw, and no one caught him. India's first Olympic gold in athletics — not a medal decided on countback, but a competition led from the front: ahead from throw two, never headed.",
      },
      {
        title: "3 · Defining moment",
        lead: "Budapest 2023 + Paris 2024.",
        body: "World champion in Budapest to complete the set, then Olympic silver in Paris with 89.45 m — beaten only by a throw for the ages. Champion, then champion defending his standard against the next generation.",
      },
    ],
    qualBody: "Via the World Athletics entry standard and national selection",
    memorable: "Tokyo 2020, throw 2 — 87.58 m, and the gold was effectively decided",
    marks: [
      { games: "Olympics", year: 2020, match: "javelin", note: "87.58 m — India's first athletics gold" },
      { games: "World Championships", year: 2022, match: "javelin", note: "88.13 m" },
      { games: "World Championships", year: 2023, match: "javelin", note: "88.17 m — World champion" },
      { games: "Olympics", year: 2024, match: "javelin", note: "89.45 m" },
    ],
    extraResults: [
      {
        games: "World U20 Championships",
        year: 2016,
        medal: "G",
        event: "Men's javelin throw — Bydgoszcz",
        note: "86.48 m — world U20 record",
      },
      {
        games: "Diamond League Final",
        year: 2022,
        medal: "G",
        event: "Men's javelin throw — Zurich",
        note: "88.44 m — first Indian Diamond League champion",
      },
    ],
  },
  "manu-bhaker": {
    state: "Haryana",
    sportLabel: "Pistol Shooting",
    tagline:
      "Two medals at one Olympics — the first Indian to do it in the post-Independence era. Paris 2024 belonged, in part, to a 22-year-old from Jhajjar and her 10m pistol.",
    badges: ["2× Olympic Bronze — Paris 2024", "Youth Olympic Champion — 2018"],
    pb: { label: "Signature event", value: "10m air pistol" },
    pbStat: ["22", "Age at Paris double"],
    pbHonours: {
      pb: {
        label: "Personal best (10m air pistol)",
        value: "588",
        note: "Qualification, ISSF World Cup, Munich, June 2025",
        secondary: "25m pistol qualification 593 — Asian Games record, Jakarta 2018; 10m air pistol final 244.7 (2019).",
      },
      awards: [
        { award: "Arjuna Award", year: 2020, kind: "sports" },
        { award: "Major Dhyan Chand Khel Ratna", year: 2024, kind: "sports" },
      ],
      other: [],
      awardsNote:
        "The Khel Ratna is the 2024 award — announced and conferred in January 2025. Some secondary sources write '2025'.",
    },
    stats: [["2", "Olympic medals"], ["4G", "Gold — site record"], ["3S · 2B", "Silver · Bronze"], ["22", "Age at Paris double"]],
    chapters: [
      {
        title: "1 · Origin",
        lead: "Jhajjar, Haryana.",
        body: "A national karate champion who also tried boxing, tennis and skating. She took up shooting in 2016, in Class 10, at her school — which had the only shooting range in Jhajjar district.",
      },
      {
        title: "2 · Breakthrough",
        lead: "Youth Olympics + Tokyo.",
        body: "Gold at the Buenos Aires Youth Olympics in 2018 marked her as India's next shooting star. Her Olympic debut in Tokyo ended without a medal — the story was tested hard before it was completed.",
      },
      {
        title: "3 · Defining moment",
        lead: "Paris 2024.",
        body: "Bronze in the individual 10m air pistol with 221.7, then bronze again in the mixed team event with Sarabjot Singh, beating South Korea 16–10. Two medals, one Games — a first for independent India, and the redemption arc complete.",
      },
    ],
    qualBody: "Via ISSF quota places and national trials",
    memorable: "Paris mixed-team bronze — sealing a historic double",
    marks: [
      // Mixed-team row first: its event text ("Mixed 10m air pistol
      // team") also contains "10m air pistol", so the specific match
      // must win over the individual one.
      { games: "Olympics", year: 2024, match: "mixed", note: "With Sarabjot Singh — beat South Korea 16–10" },
      { games: "Olympics", year: 2024, match: "10m air pistol", note: "10m air pistol — 221.7" },
    ],
    extraResults: [
      {
        games: "Youth Olympic Games",
        year: 2018,
        medal: "G",
        event: "10m air pistol — Buenos Aires",
        note: "Youth Olympic champion",
      },
    ],
  },
  "pv-sindhu": {
    state: "Telangana",
    sportLabel: "Badminton",
    tagline:
      "The big-tournament player. When the draw says World Championships or Olympics, Sindhu's level rises — five World Championship medals and two Olympic medals say so.",
    badges: ["Olympic Silver — Rio 2016", "World Champion — 2019", "Back to World No. 5 — Nov 2026"],
    pb: { label: "Career-high ranking", value: "World No. 2", note: "April 2017" },
    pbStat: ["No. 5", "World rank — Nov 2026"],
    pbHonours: {
      pb: { label: "Career-high ranking", value: "World No. 2", note: "BWF world rankings, April 2017" },
      awards: [
        { award: "Arjuna Award", year: 2013, kind: "sports" },
        { award: "Padma Shri", year: 2015, kind: "civilian" },
        { award: "Major Dhyan Chand Khel Ratna", year: 2016, kind: "sports" },
        { award: "Padma Bhushan", year: 2020, kind: "civilian" },
      ],
      other: [],
    },
    stats: [["2", "Olympic medals"], ["5", "World Champs medals"], ["1", "World title"], ["No. 5", "World rank — Nov 2026"]],
    chapters: [
      {
        title: "1 · Origin",
        lead: "Hyderabad.",
        body: "A volleyball player's daughter who chose badminton, inspired by Pullela Gopichand's All England title in 2001. She started at eight, learned the basics under coach Mahboob Ali, won age-group titles, and joined Gopichand's academy in 2008.",
      },
      {
        title: "2 · Breakthrough",
        lead: "Rio 2016.",
        body: "A run to the Olympic final at 21 — past higher seeds, into a gold-medal match against Carolina Marín that stopped the country. Silver, and a new era for Indian badminton.",
      },
      {
        title: "3 · Defining moment",
        lead: "Basel 2019.",
        body: "After two World final defeats, gold at last — 21-7, 21-7 over Nozomi Okuhara in 38 minutes. Then Olympic bronze in Tokyo, making her the first Indian woman with two Olympic medals.",
      },
    ],
    qualBody: "Via BWF Race rankings and national selection",
    memorable: "Basel 2019 final — World gold, finally",
    marks: [
      { games: "Olympics", year: 2016, match: "singles", note: "Women's singles — final vs Carolina Marín" },
      { games: "World Championships", year: 2019, match: "singles", note: "21-7, 21-7 in 38 minutes" },
      { games: "Olympics", year: 2020, match: "singles", note: "Women's singles" },
    ],
  },
  "mirabai-chanu": {
    state: "Manipur",
    sportLabel: "Weightlifting",
    tagline:
      "From carrying firewood in the Manipur hills to lifting India onto the Olympic podium on day one of Tokyo 2020 — pound for pound, one of India's strongest stories.",
    badges: ["Olympic Silver — Tokyo 2020", "World Champion — 2017", "3× Commonwealth Champion"],
    pb: { label: "Weight class", value: "49 kg", note: "202 kg total, Tokyo 2020" },
    pbStat: ["49kg", "Weight class"],
    pbHonours: {
      // Preview framing: the performance is the value ("202 kg
      // total"), the class sits in the note. Same verified facts
      // as the JSON (weight class 49 kg; 202 kg total, Tokyo 2020).
      pb: {
        label: "Personal best",
        value: "202 kg total",
        note: "Tokyo 2020 · 49 kg class — career-best total, the silver-medal lift",
      },
      awards: [
        { award: "Major Dhyan Chand Khel Ratna", year: 2018, kind: "sports" },
        { award: "Padma Shri", year: 2018, kind: "civilian" },
      ],
      other: [],
      awardsNote:
        "No Arjuna Award on record. She was nominated by the Indian Weightlifting Federation in 2020 after already holding the Khel Ratna — no conferral was found in any source.",
    },
    stats: [["1", "Olympic medal"], ["3", "CWG Golds"], ["1", "World title"], ["49kg", "Weight class"]],
    chapters: [
      {
        title: "1 · Origin",
        lead: "Imphal, Manipur.",
        body: "The youngest of six children in a family of limited means. As a girl she carried heavy bundles of firewood home. Her lifting strength was spotted early and she moved into formal weightlifting training.",
      },
      {
        title: "2 · Breakthrough",
        lead: "Anaheim 2017.",
        body: "World champion in the 48 kg class — India's first weightlifting world title in over two decades. It came a year after Rio 2016, where she failed to register a single legitimate lift: proof the heartbreak was a chapter, not the ending.",
      },
      {
        title: "3 · Defining moment",
        lead: "Tokyo 2020, Day 1.",
        body: "Silver in the 49 kg with a 202 kg total — 87 kg in the snatch, 115 kg in the clean and jerk — India's first medal of those Games, won within hours of the opening ceremony. Commonwealth golds followed in 2018, 2022 and 2026, making her the first Indian woman to medal at four straight Commonwealth Games.",
      },
    ],
    qualBody: "Via IWF rankings and national selection",
    memorable: "Tokyo Day 1 silver — opened India's medal account",
    marks: [
      { games: "World Championships", year: 2017, match: "48kg", note: "48 kg — World champion" },
      { games: "Olympics", year: 2020, match: "49kg", note: "49 kg — 202 kg total (87 + 115)" },
      { games: "Commonwealth Games", year: 2026, match: "Glasgow", note: "190 kg — Games record" },
    ],
  },
  "lovlina-borgohain": {
    pbHonours: {
      pb: {
        label: "Career best",
        value: "World Champion",
        note: "IBA Women's World Championships, New Delhi, 2023 (75 kg)",
        secondary: "IBA world ranking 4 (2024).",
      },
      awards: [
        { award: "Arjuna Award", year: 2020, kind: "sports" },
        { award: "Major Dhyan Chand Khel Ratna", year: 2021, kind: "sports" },
      ],
      other: [],
    },
  },
  "bajrang-punia": {
    pbHonours: {
      pb: {
        label: "Career-high ranking",
        value: "World No. 1",
        note: "UWW men's freestyle 65 kg rankings, 10 Nov 2018 — first Indian wrestler ranked World No. 1",
      },
      awards: [
        { award: "Arjuna Award", year: 2015, kind: "sports" },
        { award: "Padma Shri", year: 2019, kind: "civilian" },
        { award: "Major Dhyan Chand Khel Ratna", year: 2019, kind: "sports" },
      ],
      other: [],
    },
  },
  "neeru-dhanda": {
    pbHonours: {
      pb: {
        label: "Personal best (trap final)",
        value: "28/30",
        note: "Asian Games 2026 final, Aichi-Nagoya — Asian record",
        secondary:
          "Qualification 118/125, Asian Games 2026 — Games qualification record. Also first Indian woman to win an individual ISSF World Cup gold in trap (Lonato, 2026) and Asian Championship gold (2025).",
      },
      awards: [],
      other: [{ award: "Haryana Gaurav Award", year: 2026, kind: "state" }],
      awardsNote:
        "No national sports award (Khel Ratna / Arjuna / Padma) found. The 2025 list was delayed and incomplete in sources at research time — this is 'none found', not 'never awarded'.",
    },
  },
  "elavenil-valarivan": {
    pbHonours: {
      pb: {
        label: "Personal best (10m air rifle)",
        value: "635.9",
        note: "Qualification, ISSF World Cup, Munich, June 2025 — national record",
        secondary: "Final 253.6 — Asian record and national record, 2025 Asian Championships.",
      },
      awards: [{ award: "Arjuna Award", year: 2022, kind: "sports" }],
      other: [{ award: "Gujarat Khel Pratibha Puraskar (₹1.33 crore)", year: 2026, kind: "state" }],
    },
  },
  "suchika-tariyal": {
    pbHonours: {
      pb: {
        label: "Professional record",
        value: "2–1–0",
        note: "Both wins by armbar submission (2017, 2024); loss by split decision, BRAVE CF 104, 14 Feb 2026",
        secondary:
          "Eight-time national judo champion; Jiu-Jitsu World Champion; Commonwealth Games judo 2022 (bronze-medal bout); Kurash at Hangzhou 2023; Asian Championships MMA bronze (China and Tashkent).",
      },
      awards: [],
      other: [],
      awardsNote:
        "No national sports award found. Note: BRAVE CF lists her record as 3–1; Sherdog, Tapology, MMA Oracle and The Fight Life agree 2–1–0 — 2–1–0 is used.",
    },
  },
  "shafali-verma": {
    pbHonours: {
      pb: {
        label: "Highest score (Test)",
        value: "205",
        note: "vs South Africa, Chennai, July 2024 — 205 off 197 balls; fastest women's Test double century",
        secondary:
          "T20I 100* vs Bangladesh, 20 Sep 2026 (first T20I hundred by an Indian woman at the Asian Games; also most T20I sixes, 104); ODI 87 vs South Africa.",
      },
      awards: [],
      other: [{ award: "ICC Women's T20I Cricketer of the Year", year: 2020, kind: "other" }],
      awardsNote:
        "No Arjuna — she is NOT on the official lists 2020–2024. Claims of 'Arjuna 2021' online are false against the official list.",
    },
  },
  "parul-chaudhary": {
    pbHonours: {
      pb: {
        label: "Personal best (3000m steeplechase)",
        value: "9:15.31",
        note: "World Athletics Championships, Budapest, August 2023 — national record",
      },
      awards: [{ award: "Arjuna Award", year: 2023, kind: "sports" }],
      other: [],
    },
  },
  "srihari-nataraj": {
    pbHonours: {
      pb: {
        label: "Personal best (100m backstroke)",
        value: "53.77s",
        note: "Sette Colli Trophy, Rome, 27 June 2021 — Best Indian Performance; Olympic 'A' cut for Tokyo 2020",
        secondary:
          "Formal national record is 55.10 (National Aquatic Championships); 200m backstroke NR 2:01.70; 100m freestyle NR 49.46 and 200m freestyle NR 1:48.11 (FISU World University Games, Berlin, 2025).",
      },
      awards: [],
      other: [{ award: "Ekalavya Award, Karnataka", year: 2020, kind: "state" }],
      awardsNote: "No Arjuna on official lists (2024 swimming recipient: Sajan Prakash).",
    },
  },
  "p-t-usha": {
    pbHonours: {
      pb: {
        label: "Personal best (400m hurdles)",
        value: "55.42s",
        note: "Los Angeles Olympics final, 8 August 1984 — national record",
        secondary: "Other PBs: 100m 11.39, 200m 23.05, 400m 51.61.",
      },
      awards: [
        { award: "Arjuna Award", year: 1983, kind: "sports" },
        { award: "Padma Shri", year: 1985, kind: "civilian" },
      ],
      other: [],
    },
  },
  "milkha-singh": {
    pbHonours: {
      pb: {
        label: "Personal best (400m)",
        value: "45.73s",
        note: "Rome Olympics final, 1960 — national record for ~40 years (hand-timed 45.6)",
      },
      awards: [{ award: "Padma Shri", year: 1959, kind: "civilian" }],
      other: [{ award: "Helms Award", year: 1959, kind: "other" }],
      awardsNote: "No Arjuna Award on record.",
    },
  },
};

/** Subtitle for an award row, from the approved preview. */
export function awardSubtitle(a: AthleteAward): string {
  if (a.kind === "service") return "Service medal — other felicitation";
  if (a.kind === "state") return "State honour — other felicitation";
  if (a.kind === "other") return "Other felicitation";
  if (a.award.includes("Khel Ratna")) return "India's highest sporting honour";
  if (a.award === "Arjuna Award") return "National sports award";
  if (a.award === "Padma Bhushan") return "Third-highest civilian award";
  if (a.award.startsWith("Padma")) return "Civilian award";
  return "National award";
}

/** Medal dot for a site-honours line: G/S/B from the text, "4th"
 *  for a near-miss line, neutral otherwise. */
export function honourMedal(h: string): "G" | "S" | "B" | "4th" | null {
  // A near-miss line ("4th, … missed bronze by 0.01s") mentions
  // bronze in the text but is not a bronze — check it first.
  if (/4th/.test(h)) return "4th";
  const t = h.toLowerCase();
  if (t.includes("gold")) return "G";
  if (t.includes("silver")) return "S";
  if (t.includes("bronze")) return "B";
  return null;
}

export const getAthleteExtras = (slug: string): AthleteExtras | undefined => ATHLETE_EXTRAS[slug];

/** 3-letter code from the surname, F1-style (CHO, BHA, SIN, CHA). */
export const athleteCode = (name: string): string => {
  const words = name.replace(/[^A-Za-z ]/g, "").split(" ").filter(Boolean);
  const last = words[words.length - 1] ?? name;
  return last.slice(0, 3).toUpperCase();
};

/** Host city for the best-known editions, used only for moment titles.
 *  Editions not listed fall back to the Games + year label. */
const EDITION_CITY: Record<string, string> = {
  "Olympics|2016": "Rio",
  "Olympics|2020": "Tokyo",
  "Olympics|2024": "Paris",
  "World Championships|2013": "Guangzhou",
  "World Championships|2014": "Copenhagen",
  "World Championships|2017": "Glasgow",
  "World Championships|2018": "Nanjing",
  "World Championships|2019": "Basel",
  "World Championships|2022": "Eugene",
  "World Championships|2023": "Budapest",
  "Commonwealth Games|2014": "Glasgow",
  "Commonwealth Games|2018": "Gold Coast",
  "Commonwealth Games|2022": "Birmingham",
  "Commonwealth Games|2026": "Glasgow",
  "Asian Games|2014": "Incheon",
  "Asian Games|2018": "Jakarta",
  "Asian Games|2022": "Hangzhou",
  "Asian Games|2026": "Aichi-Nagoya",
};

export const MEDAL_WORD: Record<MedalCode, string> = { G: "Gold", S: "Silver", B: "Bronze" };

/** Championship label with host city where known, e.g.
 *  "Olympic Games — Tokyo 2020". Editions not listed fall back to
 *  the Games label alone. */
export const editionLabel = (games: string, year: number): string => {
  const city = EDITION_CITY[`${games}|${year}`];
  return city ? `${games} — ${city} ${year}` : games;
};
export const momentTitle = (c: CareerItem): string => {
  if (!c.medal) return `${c.games} ${c.year}`;
  const city = EDITION_CITY[`${c.games}|${c.year}`];
  const place = city ?? `${c.games} ${c.year}`;
  const kind = c.games === "World Championships" ? "World Title" : MEDAL_WORD[c.medal];
  return c.games === "World Championships" && c.medal === "G"
    ? `${place} — World Title`
    : `${place} ${kind}`;
};

/** Mark / note for a career row, from the verified marks table. */
export const markFor = (slug: string, c: CareerItem): string | undefined => {
  const marks = ATHLETE_EXTRAS[slug]?.marks ?? [];
  const hit = marks.find(
    (m) => m.games === c.games && m.year === c.year && c.event.toLowerCase().includes(m.match.toLowerCase()),
  );
  return hit?.note;
};
