/**
 * Shared indexability guard for athlete profiles across Worker SSR, build-time
 * roster shard generation, client SEO updates, and sitemap.xml generation.
 */
export const BOILERPLATE_ATHLETE_BIO_RE =
  /is an Indian .+ athlete listed in (?:the )?Momentum India directory|Represented India at .+?\.\s*(?:\d+ major Games medals?:|Medal record being verified\.)/i;

export interface IndexableAthleteInput {
  slug?: string;
  bio?: string | null;
  tagline?: string | null;
  featured?: boolean | null;
  isTeam?: boolean | number | null;
  careerCount?: number;
  medalsCount?: number;
  honoursCount?: number;
  chessGm?: boolean;
  gamesCount?: number;
  yearsCount?: number;
  olympicYearsCount?: number;
  recentYear?: number | null;
  photoVerified?: boolean;
  hasUnverifiedMedals?: boolean;
  hasLinkedContent?: boolean;
  verifiedDbBio?: boolean;
}

export function maxYearFromMap(years?: Record<string, number[]> | null): number {
  if (!years) return 0;
  let max = 0;
  for (const list of Object.values(years)) {
    if (!Array.isArray(list)) continue;
    for (const y of list) {
      if (Number.isFinite(y) && y > max) max = y;
    }
  }
  return max;
}

/**
 * Returns true ONLY for verified, data-rich athlete profiles:
 * - Curated featured / flagship champions (all 14 featured stars), OR
 * - Custom non-boilerplate bio (> 350 chars, or >= 100 chars for verified D1 athlete bios), OR
 * - Verified Games medal record (medalsCount >= 1 — e.g. Suraj Karkera, Neeraj Chopra), OR
 * - Rich multi-event career history (careerCount >= 3, or >= 2 with honours), OR
 * - Verified FIDE Chess Grandmaster (chessGm === true), OR
 * - Active (2020+) 3-Games Olympians/Paralympians (2+ editions) with a verified photo
 *   and known medallist status (e.g. Deepika Kumari, Manika Batra, Sreejesh), excluding
 *   pre-2020 historical stubs and bare non-medallist/unphotographed roster rows.
 * Empty / skeleton boilerplate stubs (e.g. P.B.A. Saleh and unverified roster stubs)
 * stay HTTP 200 for users with `noindex, follow` and out of sitemap.xml.
 */
export function isIndexableAthlete(a: IndexableAthleteInput): boolean {
  if (a.isTeam) return false;
  const bio = String(a.bio ?? "").trim();
  const hasCustomBio = bio.length > 350 && !BOILERPLATE_ATHLETE_BIO_RE.test(bio);
  const hasVerifiedEditorialBio = Boolean(a.verifiedDbBio && bio.length >= 100 && !BOILERPLATE_ATHLETE_BIO_RE.test(bio));
  const careerLen = a.careerCount ?? 0;
  const honoursLen = a.honoursCount ?? 0;
  const medalsLen = a.medalsCount ?? 0;
  const hasVerifiedMedals = medalsLen >= 1;
  const hasRichCareer = careerLen >= 3 || (careerLen >= 2 && honoursLen > 0);
  const hasChessGm = Boolean(a.chessGm);
  const hasActiveRichMultiGames =
    (a.olympicYearsCount ?? 0) >= 2 &&
    (a.gamesCount ?? 0) >= 3 &&
    (a.recentYear ?? 0) >= 2020 &&
    Boolean(a.photoVerified) &&
    Boolean(a.hasUnverifiedMedals);
  return Boolean(a.featured || hasCustomBio || hasVerifiedEditorialBio || hasVerifiedMedals || hasRichCareer || hasChessGm || hasActiveRichMultiGames);
}

const YOUTH_OR_SCHOOL_EVENT_RE =
  /\b(?:u-?1[1-9]|u-?2[0-3]|under[- ]?(?:1[1-9]|2[0-3])|sgfi|school games|sub[- ]?junior|junior|mini[- ]?national|cadet|youth games|inter[- ]?school|inter[- ]?college|university games|inter[- ]?university)\b/i;

const WOMEN_EVENT_RE =
  /\b(?:women(?:'s|’s|s)?|girls?|female|ladies|wpl|iwl|ind-w|sa-w|eng-w)\b/i;

const MEN_EVENT_RE =
  /\b(?:men(?:'s|’s|s)?|boys?|male)\b/i;

const MIXED_OR_BOTH_EVENT_RE =
  /\b(?:men(?:'s|’s|s)?\s*(?:&|and)\s*women(?:'s|’s|s)?|women(?:'s|’s|s)?\s*(?:&|and)\s*men(?:'s|’s|s)?|boys?\s*(?:&|and)\s*girls?|mixed|open)\b/i;

export function athleteEventMatches(
  ev: { event_name?: string | null; gender_category?: string | null },
  athlete: { gender?: string | null; isYouth?: boolean },
): boolean {
  const name = String(ev.event_name ?? "");
  const gCat = String(ev.gender_category ?? "").trim().toLowerCase();
  if (!athlete.isYouth && YOUTH_OR_SCHOOL_EVENT_RE.test(name)) {
    return false;
  }
  const athleteGender = String(athlete.gender ?? "").trim().toUpperCase();
  const isMixedOrBoth =
    gCat === "mixed" ||
    gCat === "both" ||
    gCat === "open" ||
    gCat === "men & women" ||
    gCat === "men and women" ||
    MIXED_OR_BOTH_EVENT_RE.test(name);
  if (isMixedOrBoth) return true;

  if (athleteGender === "M") {
    if (gCat === "f" || gCat === "women" || gCat === "girls" || gCat === "female") return false;
    if (WOMEN_EVENT_RE.test(name)) return false;
  } else if (athleteGender === "F") {
    if (gCat === "m" || gCat === "men" || gCat === "boys" || gCat === "male") return false;
    if (MEN_EVENT_RE.test(name)) return false;
  }
  return true;
}
