/**
 * Canonical vocabulary for the India Sports Events directory (v1.4.141,
 * Phase 1 of the CTO review: data foundation).
 *
 * Single source of truth for every enum the directory carries. The
 * verified-events JSONs (server/data/verified-events-2026.json,
 * verified-events-2027.json) are normalised to these values; the schema
 * validator (shared/events-validator.ts) rejects anything outside them;
 * the import scripts (scripts/import-verified-events-2026.ts,
 * scripts/import-verified-events-2027.ts) normalise to the same values
 * on ingest, so the live DB is clean and only the source JSONs were
 * messy. The import's inline mappings encode the same rules as the
 * normalisers below (exact/EXACT/day -> EXACT, unknown -> TBA,
 * confirmed -> CONFIRMED, "Start date only ..." -> TBA,
 * high/medium/low -> 1.0/0.7/0.4, Girls -> Women,
 * "Boys and Girls"/"Men and Women" -> Mixed, tba event_status ->
 * UPCOMING with date_status TBA).
 *
 * Measured on the 389 rows, 28 Nov 2026 (before normalisation):
 *  date_precision: EXACT 182 / exact 151 / day 39 / TBA 11 /
 *    APPROXIMATE 3 / MONTH 2 / unknown 1
 *  date_status: Confirmed 160 / confirmed 151 / CONFIRMED 61 / TBA 11 /
 *    TENTATIVE 5 / one full-sentence value (v-298)
 *  para_sport: False 251 / 0 (int) 123 / True 15
 *  data_completeness: high 180 / 0.8 (float) 123 / medium 75 / low 11
 *  sport_category: 48 distinct values with case-duplicates
 *  sport: 82 distinct values (never merged — see below)
 *
 * v1.4.146 (federation fold, 30 Nov 2026): 4 new sports join the list
 * (86 total) — Soft Tennis (Racquet sports), Roll Ball (Team sports),
 * Korfball (Team sports), Wheelchair Rugby (Para-sports). All four map
 * to existing categories, so the category list stays at 41. The 4 new
 * sports have no icon glyph yet (see sport-icons.tsx — the medal
 * fallback renders for them until glyphs are designed).
 *
 * What was normalised vs left distinct (v1.4.141):
 *  - date_precision: exact/EXACT -> EXACT; day -> EXACT (a day-level
 *    exact date — all 39 "day" rows carry real start+end dates);
 *    unknown -> TBA (v-322, no dates published).
 *  - date_status: confirmed/Confirmed/CONFIRMED -> CONFIRMED; the
 *    v-298 sentence ("Start date only - end date and venue city not
 *    published") -> TBA (start date known, end/venue not published).
 *  - para_sport: int 0 -> false (123 rows, all in the 2026 file).
 *  - data_completeness: high -> 1.0, medium -> 0.7, low -> 0.4
 *    (numeric 0.8 kept as-is).
 *  - gender_category: Girls -> Women; "Boys and Girls" /
 *    "Men and Women" -> Mixed (the import's rule, applied to the JSON
 *    so JSON == DB).
 *  - event_status: completed/ongoing/upcoming/tba -> COMPLETED /
 *    ONGOING / UPCOMING / UPCOMING (tba rows already carry date_status
 *    TBA, so nothing else changes).
 *  - event_type: case-variants merged to the majority form
 *    (National championship -> National Championship,
 *    Multi-sport games -> Multi-sport Games,
 *    International tournament -> International Tournament,
 *    Road Race -> Road race).
 *  - sport_category: spelling variants merged to one canonical form
 *    (Olympic / Olympic sports / Olympic Sports -> Olympic sports;
 *    Combat Sports / Combat sports -> Combat Sports;
 *    Team sports / Team Sports -> Team sports;
 *    Chess and mind sports / Chess & Mind Sports -> Chess and mind sports;
 *    HYROX and fitness / HYROX & Fitness -> HYROX and fitness;
 *    Multi-sport Games / Multi-sport events -> Multi-sport Games).
 *    LEFT DISTINCT: "Marathon & Endurance" vs "Marathons and road
 *    running" — they cover different sport sets (Athletics + Triathlon
 *    vs Running only), and merging them would collapse the
 *    Running/Athletics separation Aman explicitly kept.
 *  - sport: NOT merged. "Kho Kho" vs "Kho-Kho", "Canoeing" vs
 *    "Canoeing and Kayaking", and the four "Multi-sport…" variants are
 *    distinct sport values in the data and stay distinct; only
 *    case/whitespace would be normalised (none was needed — no sport
 *    value had a case or whitespace variant). Running stays separate
 *    from Athletics.
 *  - recurring_event: null -> true (the import's table default),
 *    int 0 -> false, booleans kept.
 *  - verification_status: re-tagged by the rubric below (v1.4.141).
 *  - coordinate_source: new field — "venue" for the 21 rows with real
 *    published venue coordinates, "city" for rows enriched from
 *    CITY_COORDS, null when no coordinates exist.
 */

/** Date precision: how exact the published dates are. */
export const DATE_PRECISION_VALUES = ["EXACT", "APPROXIMATE", "MONTH", "TBA"] as const;
export type DatePrecision = (typeof DATE_PRECISION_VALUES)[number];

/** Date status: whether the dates are confirmed, tentative, or TBA. */
export const DATE_STATUS_VALUES = ["CONFIRMED", "TENTATIVE", "TBA"] as const;
export type DateStatus = (typeof DATE_STATUS_VALUES)[number];

/** Event status as stored in the directory JSONs (canonical, uppercase).
 * POSTPONED / CANCELLED joined the JSON vocabulary in v4.0.5 (v-315
 * Elite Men's National Boxing, postponed with no confirmed revised
 * dates): the import now writes them through instead of throwing, so
 * a re-import cannot resurrect a postponed event as upcoming. */
export const EVENT_STATUS_VALUES = ["COMPLETED", "ONGOING", "UPCOMING", "POSTPONED", "CANCELLED"] as const;
export type EventStatus = (typeof EVENT_STATUS_VALUES)[number];

/** Verification status. Only these two labels exist in the directory. */
export const VERIFICATION_STATUS_VALUES = ["CROSS-VERIFIED", "CONFIRMED"] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUS_VALUES)[number];

/** Gender category (canonical). The import maps Girls -> Women and
 * "Boys and Girls" / "Men and Women" -> Mixed. */
export const GENDER_VALUES = ["Men", "Women", "Open", "Mixed"] as const;
export type GenderCategory = (typeof GENDER_VALUES)[number];

/** Follow / participate. */
export const FOLLOW_OR_PARTICIPATE_VALUES = ["follow", "participate", "both"] as const;

/** Domestic / International. */
export const INTERNATIONAL_VALUES = ["Domestic", "International"] as const;

/** Competition level, as used in the JSONs. The DB record type is
 * broader (it also allows Zonal / Mass-Participation, which the admin
 * add-event form can set); the JSONs only carry these five. */
export const COMPETITION_LEVEL_VALUES = [
  "Continental",
  "International",
  "National",
  "Regional",
  "State",
] as const;

/** Where an event's coordinates came from. "venue" = the event's own
 * published venue coordinates (verified); "city" = the city centre from
 * CITY_COORDS (city-level approximate — the map plots these at the
 * "city" tier, never as a verified venue pin); null = no coordinates. */
export const COORDINATE_SOURCE_VALUES = ["venue", "city"] as const;
export type CoordinateSource = (typeof COORDINATE_SOURCE_VALUES)[number];

/**
 * Sport categories, canonical (41 values after the v1.4.141 merge of
 * the 48 raw values). Sorted for readability; order carries no meaning.
 */
export const SPORT_CATEGORY_VALUES = [
  "Asian Games",
  "Asian Games sports",
  "Athletics",
  "Athletics and running",
  "Badminton",
  "Bridge",
  "Chess",
  "Chess and mind sports",
  "Combat Sports",
  "Commonwealth Games sports",
  "Cricket",
  "Cue sports",
  "Cycling",
  "Equestrian and polo",
  "Esports",
  "Fitness and strength sports",
  "Football",
  "Golf",
  "HYROX and fitness",
  "Indigenous Sports",
  "Marathon & Endurance",
  "Marathons and road running",
  "Mind sports",
  "Motorsports",
  "Multi-sport Games",
  "Obstacle racing",
  "Olympic sports",
  "Para-sports",
  "Precision",
  "Racquet sports",
  "Roller Sports",
  "Sailing and water sports",
  "School and university competitions",
  "Shooting",
  "Strength sports",
  "Swimming and aquatic sports",
  "Team sports",
  "Traditional Indian sports",
  "Triathlon and IRONMAN",
  "Ultra-marathons and trail races",
  "Winter sports",
] as const;

/**
 * The 86 distinct sport values in the directory (measured 28 Nov 2026:
 * 82; +4 in the v1.4.146 federation fold: Soft Tennis, Roll Ball,
 * Korfball, Wheelchair Rugby).
 * These are NOT merged — "Kho Kho" vs "Kho-Kho", "Canoeing" vs
 * "Canoeing and Kayaking" and the four "Multi-sport…" variants are
 * distinct values and stay distinct. A new sport joins this list when
 * the directory gains one; the validator rejects a sport outside it.
 */
export const SPORT_VALUES = [
  "Aquatics",
  "Archery",
  "Arm Wrestling",
  "Athletics",
  "Badminton",
  "Ball Badminton",
  "Baseball",
  "Basketball",
  "Billiards and Snooker",
  "Bodybuilding",
  "Boxing",
  "Bridge",
  "Canoeing",
  "Canoeing and Kayaking",
  "Chess",
  "Cricket",
  "Cycling",
  "Esports",
  "Fencing",
  "Football",
  "Functional fitness",
  "Gatka",
  "Gilli-Danda",
  "Golf",
  "Gymnastics",
  "Handball",
  "Hockey",
  "Ice Hockey",
  "Indigenous Games",
  "Ju-Jitsu",
  "Judo",
  "Kabaddi",
  "Kalaripayattu",
  "Karate",
  "Kho Kho",
  "Kho-Kho",
  "Kickboxing",
  "Korfball",
  "Mallakhamb",
  "Motorsport",
  "Muaythai",
  "Multi-sport",
  "Multi-sport (beach sports)",
  "Multi-sport (para)",
  "Multi-sport (school)",
  "Netball",
  "Obstacle course racing",
  "Open-water swimming",
  "Para Athletics",
  "Para Swimming",
  "Para-sports",
  "Pencak Silat",
  "Pickleball",
  "Polo",
  "Powerlifting",
  "Roll Ball",
  "Roller Sports",
  "Rowing",
  "Rugby",
  "Running",
  "Sailing",
  "Sepak Takraw",
  "Shooting",
  "Skateboarding",
  "Soft Tennis",
  "Softball",
  "Sport Climbing",
  "Squash",
  "Surfing",
  "Swimming",
  "Table Tennis",
  "Taekwondo",
  "Tennis",
  "Thang-Ta",
  "Triathlon",
  "Tug of War",
  "Volleyball",
  "Water Polo",
  "Weightlifting",
  "Wheelchair Rugby",
  "Windsurfing",
  "Winter sports",
  "Woodball",
  "Wrestling",
  "Wushu",
  "Yoga",
] as const;

/* ---------- normalisers (pure; the import scripts encode the same rules) ---------- */

export function normaliseDatePrecision(v: unknown): DatePrecision {
  const s = String(v ?? "EXACT").toUpperCase();
  if (s === "DAY") return "EXACT";
  if (s === "UNKNOWN") return "TBA";
  if ((DATE_PRECISION_VALUES as readonly string[]).includes(s)) return s as DatePrecision;
  return "EXACT";
}

export function normaliseDateStatus(v: unknown): DateStatus {
  const s = String(v ?? "CONFIRMED").toUpperCase();
  if (s.startsWith("START DATE ONLY")) return "TBA";
  if ((DATE_STATUS_VALUES as readonly string[]).includes(s)) return s as DateStatus;
  return "CONFIRMED";
}

export function normaliseEventStatus(v: unknown): EventStatus {
  const s = String(v ?? "upcoming").toLowerCase();
  if (s === "completed") return "COMPLETED";
  if (s === "ongoing") return "ONGOING";
  if (s === "postponed") return "POSTPONED";
  if (s === "cancelled") return "CANCELLED";
  return "UPCOMING";
}

/** para_sport: booleans kept; the 2026 file's int 0 -> false; int 1 -> true. */
export function normaliseParaSport(v: unknown): boolean {
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v !== 0;
  return false;
}

/** data_completeness: high -> 1.0, medium -> 0.7, low -> 0.4, numbers kept. */
export function normaliseDataCompleteness(v: unknown): number {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (v === "high") return 1.0;
  if (v === "medium") return 0.7;
  if (v === "low") return 0.4;
  return 1.0;
}

export function normaliseGender(v: unknown): GenderCategory | null {
  if (v === "Girls") return "Women";
  if (v === "Boys and Girls" || v === "Men and Women") return "Mixed";
  if ((GENDER_VALUES as readonly string[]).includes(String(v))) return v as GenderCategory;
  return null;
}

/** sport_category: merge the spelling variants recorded above; anything
 * else passes through unchanged (a genuinely new category is added to
 * SPORT_CATEGORY_VALUES, never silently renamed). */
const SPORT_CATEGORY_ALIASES: Record<string, string> = {
  "Olympic": "Olympic sports",
  "Olympic Sports": "Olympic sports",
  "Combat sports": "Combat Sports",
  "Team Sports": "Team sports",
  "Chess & Mind Sports": "Chess and mind sports",
  "HYROX & Fitness": "HYROX and fitness",
  "Multi-sport events": "Multi-sport Games",
};

export function normaliseSportCategory(v: unknown): string {
  const s = String(v ?? "").trim();
  return SPORT_CATEGORY_ALIASES[s] ?? s;
}

/** event_type: merge case-variants to the majority form. */
const EVENT_TYPE_ALIASES: Record<string, string> = {
  "National championship": "National Championship",
  "Multi-sport games": "Multi-sport Games",
  "International tournament": "International Tournament",
  "Road Race": "Road race",
};

export function normaliseEventType(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v);
  return EVENT_TYPE_ALIASES[s] ?? s;
}

/** recurring_event: null -> true (the import's table default); int 0 -> false. */
export function normaliseRecurring(v: unknown): boolean {
  if (v === false || v === 0) return false;
  return true;
}

/* ---------- verification rubric (v1.4.141, honest downgrade) ----------
 *
 * CROSS-VERIFIED requires BOTH:
 *   (a) at least TWO independent source URLs (source_urls.length >= 2), AND
 *   (b) an official URL (official_event_url present and non-empty).
 * Anything failing either condition is CONFIRMED — never upgraded, never
 * kept at CROSS-VERIFIED on a single source or with no official URL.
 * No source, URL or label is ever invented to keep a row's status.
 *
 * Measured 28 Nov 2026 (before the re-tag):
 *   2026 file: 328 CROSS-VERIFIED, of which 133 have no official URL and
 *     11 have exactly 1 source URL (8 fail on both) -> 136 fail the
 *     rubric -> 192 stay CROSS-VERIFIED, 136 downgraded to CONFIRMED.
 *   2027 file: 28 CROSS-VERIFIED, of which 27 have no official URL and
 *     4 have exactly 1 source URL (4 fail on both) -> 27 fail ->
 *     1 stays CROSS-VERIFIED, 27 downgraded to CONFIRMED.
 *   All 389: 356 CROSS-VERIFIED -> 193 stay, 163 downgraded;
 *     CONFIRMED 33 -> 196. The live "verification 356/33" figure is
 *     live-computed, so it updates itself on the next import.
 */
export interface VerificationRow {
  verification_status?: string | null;
  source_urls?: unknown;
  official_event_url?: string | null;
}

export function meetsCrossVerified(row: VerificationRow): boolean {
  const sources = Array.isArray(row.source_urls) ? row.source_urls : [];
  const hasOfficial = typeof row.official_event_url === "string" && row.official_event_url.trim().length > 0;
  return sources.length >= 2 && hasOfficial;
}

/** The honest label for a row under the rubric. */
export function honestVerificationStatus(row: VerificationRow): VerificationStatus {
  if (row.verification_status === "CROSS-VERIFIED" && meetsCrossVerified(row)) {
    return "CROSS-VERIFIED";
  }
  return "CONFIRMED";
}
