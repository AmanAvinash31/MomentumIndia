/**
 * v1.4.124 batch 2 — all-athletes roster CORE module (pure, no data import).
 *
 * This module holds the roster types and every pure helper/merge function.
 * It deliberately imports NOTHING at runtime — no JSON, no PEOPLE, no
 * photos. The 2.2 MB roster JSON must never enter the JS bundle: the app
 * fetches it at runtime as a static asset (`client/public/athletes-all.json`,
 * see `athletes-all-loader.ts`) and calls `mergeRoster()` with the fetched
 * rows. The JSON import + ROSTER/MERGED_ATHLETES constants live in
 * `athletes-all.ts`, which is imported by tests ONLY, never by the app.
 * A batch-2 test asserts this file (and the loader, and athletes.tsx)
 * contain no `athletes-all.json` import, and the build check asserts the
 * athletes route chunk stays near its 58,510 B baseline.
 *
 * CORRECTED FIGURES (batch 1 + the 26 Nov 2026 corrections + v1.4.164 backfill): 3,619 rows
 * (verified 2,245 / needs-check 1,374); 254 medallists with verified G/S/B
 * counts; 57 photo-verified; 1,826 senior-team; 100 chess GMs; per-Games
 * Olympics 1,086 / Paralympics 119 / Asian Games 1,717 / Asian Para Games
 * 120 / Commonwealth Games 727. Merged profile pages: 3,630 = 3,619 roster
 * rows + 11 site-only rows (3,623 people + 7 teams).
 *
 * PRIMARY-SPORT RULE (resolved batch 2, main-agent call): the primary sport
 * is the sport in which the athlete has a verified medal; if none or tied,
 * the first sport listed. Implementable form, from the verified data facts:
 * (a) a site Person record exists → the site Person's sport (verified site
 * data — this IS the sport of their verified medals); (b) verified medals
 * with a single listed sport → that sport (collapses into (c) — first
 * listed — for single-sport rows); (c) otherwise the first listed sport;
 * (d) no sport listed → "" (display "Sport being verified", never guessed).
 * The data facts behind this: 117 rows list ';'-separated sports; 125 rows
 * have empty sport; only 7 multi-sport rows have verified medals, ALL on
 * site as "Freestyle Wrestling; Wrestling" with site sport Wrestling; all
 * 20 empty-sport rows with verified medals are also on site. So no
 * roster-only row needs a medal-based tiebreak — first-listed is exact.
 *
 * VERIFIED-MEDALS RULE (standing: only 100% verified info on the site):
 * a medal count is verified ONLY when `medals_source` is non-empty (99
 * rows). Every other row — including known medallists whose counts are not
 * in the roster — has `medals_g/s/b` 0/0/0 UNVERIFIED. `verifiedMedalCount()`
 * returns null for those rows; no profile page may render a 0 as a verified
 * count. `verification_status` is data, not display copy: no "needs-check"
 * label may appear in visitor-facing strings built from this module.
 */
import { cleanSportLabel } from "@shared/events-directory";
import type { Person } from "./index";

export interface RosterAthlete {
  name: string;
  slug: string;
  wikidata_id: string;
  /** Canonical sport label(s), ";"-separated when more than one; "" when unknown. */
  sport: string;
  games: string[];
  /** Per-Games participation years, e.g. { "Olympics": [2020, 2024] }. Often {} — years unknown. */
  years: Record<string, number[]>;
  medals_g: number;
  medals_s: number;
  medals_b: number;
  /** Non-empty ONLY for the 99 rows with verified G/S/B counts. */
  medals_source: string;
  chess_gm: boolean;
  gm_year: number | null;
  fide_id: string;
  on_site: boolean;
  /** The site's existing slug for this athlete ("" when not on the site). */
  site_slug: string;
  photo_verified: boolean;
  verification_status: "verified" | "needs-check";
  verification_notes: string;
  senior_gender: string;
  senior_sports: string;
  /** Senior-team stints, e.g. "Cricket ODI; Cricket Test (cap 1992–2000)". Cap years live in this string. */
  senior_teams: string;
  sources: string[];
}

export interface RosterCounts {
  total_rows: number;
  per_games: Record<string, number>;
  chess_gms: number;
  senior_team_players: number;
  on_site: number;
  verified: number;
  needs_check: number;
  photo_verified: number;
  medallists_with_counts: number;
}

/** Split a ";"-separated sport list into its parts. */
export const sportsList = (r: RosterAthlete): string[] =>
  r.sport ? r.sport.split(";").map((s) => cleanSportLabel(s)).filter(Boolean) : [];

/**
 * Resolved primary sport (see header). `siteSport` is the site Person's
 * sport where one exists — it wins outright, because it is the sport of
 * that athlete's verified medals. Without a site record, the first-listed
 * sport wins (the verified-medals single-sport case collapses into this:
 * a single listed sport IS the first-listed sport). "" when no sport is
 * listed — never guessed; callers display "Sport being verified".
 */
export const primarySport = (r: RosterAthlete, siteSport?: string): string => {
  const site = (siteSport ?? "").trim();
  if (site) return site;
  return sportsList(r)[0] ?? "";
};

/**
 * All sports for a profile page: the roster labels plus the site sport
 * where it is not already listed, deduped case-insensitively, primary
 * first. Roster-only rows return the roster list in order.
 */
export const allSports = (r: RosterAthlete, siteSport?: string): string[] => {
  const out: string[] = [];
  const seen = new Set<string>();
  const push = (s: string) => {
    const t = cleanSportLabel(s);
    if (!t) return;
    const key = t.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(t);
    }
  };
  // Primary first: the site sport is the primary where one exists.
  if (siteSport) push(siteSport);
  for (const s of sportsList(r)) push(s);
  return out;
};

/**
 * v1.4.124 batch 3 — all sports listed for a merged athlete, for the
 * index sport filter (match ANY listed sport, not just the primary).
 * Roster rows: allSports(roster, site sport) — for an on-site athlete the
 * merged record's sport IS the site sport; for a roster-only row it is
 * the resolved primary, which allSports already puts first. Site-only
 * rows (roster null) list just their site sport. [] when no sport is
 * listed — never guessed.
 */
export const mergedAthleteSports = (m: MergedAthlete): string[] => {
  if (m.roster) return allSports(m.roster, m.sport);
  const sp = cleanSportLabel(m.sport);
  return sp ? [sp] : [];
};

/**
 * v1.4.124 batch 3 — medallist filter definition. An athlete counts as a
 * medallist when ANY of these holds:
 * (a) the site career tally (personMedals) is > 0 — mirrored here as the
 *     sum over m.career, since this pure module must not import the data
 *     layer; a roster skeleton has career: [], so it contributes 0;
 * (b) the roster row has a VERIFIED G/S/B count (verifiedMedalCount !=
 *     null) — covers roster-only medallists such as Vipraj Nigam, whose
 *     site career is empty but whose gold is verified;
 * (c) the roster knows the athlete is a medallist but the G/S/B counts
 *     are not verified yet (isKnownMedallistWithUnverifiedCounts).
 * A row meeting none of these is NOT a medallist for filter purposes:
 * in particular a 0/0/0 count with no verified source is never treated
 * as a medal fact, and no count is ever displayed for such a row.
 */
export const isMergedMedallist = (m: MergedAthlete): boolean => {
  const careerTotal = m.career.reduce((t, c) => t + (c.medal ? 1 : 0), 0);
  if (careerTotal > 0) return true;
  if (!m.roster) return false;
  return (
    verifiedMedalCount(m.roster) !== null ||
    isKnownMedallistWithUnverifiedCounts(m.roster)
  );
};

/**
 * v1.4.124 batch 3 defect 2 — the medal triplet the INDEX may display
 * for a merged athlete, or null when no count may be shown. The index
 * must never render a 0/0/0 as a verified fact: roster skeletons have
 * career [] so personMedals is 0/0/0 for ~3,500 athletes — including
 * verified medallists such as Vipraj Nigam (verified 1/0/0) — and
 * MedalTriplet renders the numbers, so the old card/row render showed a
 * literal "0 · 0 · 0". Rules, in order:
 * (a) a non-zero site career tally (the sum over m.career — the
 *     personMedals equivalent) wins;
 * (b) else the roster's VERIFIED G/S/B count (verifiedMedalCount);
 * (c) else null — including known medallists whose counts are still
 *     being verified. Callers render MedalTriplet only when this returns
 *     non-null, and render nothing in the medal slot otherwise.
 */
export const displayMedals = (m: MergedAthlete): { G: number; S: number; B: number } | null => {
  const tally = { G: 0, S: 0, B: 0 };
  for (const c of m.career) {
    if (c.medal === "G") tally.G++;
    else if (c.medal === "S") tally.S++;
    else if (c.medal === "B") tally.B++;
  }
  if (tally.G + tally.S + tally.B > 0) return tally;
  if (m.roster) {
    const v = verifiedMedalCount(m.roster);
    if (v) return { G: v.g, S: v.s, B: v.b };
  }
  return null;
};

/**
 * Verified medal count, or null when the count is NOT verified.
 * Only the 99 rows with a non-empty `medals_source` have a verified
 * count. A null return means "unknown — do not display a count", NEVER
 * "zero medals".
 */
export const verifiedMedalCount = (r: RosterAthlete): { g: number; s: number; b: number } | null =>
  r.medals_source ? { g: r.medals_g, s: r.medals_s, b: r.medals_b } : null;

/**
 * True when the roster knows this person is a medallist (Wikipedia
 * medallist category) but the G/S/B counts are NOT verified yet. Profiles
 * show "Medal record being verified", never 0.
 */
export const isKnownMedallistWithUnverifiedCounts = (r: RosterAthlete): boolean =>
  !r.medals_source && /medallist per Wikipedia category/.test(r.verification_notes);

/** Participation years for one Games, e.g. gamesYears(r, "Olympics"). [] when unknown. */
export const gamesYears = (r: RosterAthlete, game: string): number[] => r.years[game] ?? [];

/**
 * v1.4.149 — same-sport peers for the "More on Momentum India" related
 * links on a roster profile. Peers are verified same-sport roster rows:
 * the peer's roster row must exist (the 10 site-only rows have no roster
 * row to verify a sport from) and its primary sport must equal this
 * athlete's primary sport. The athlete themself is excluded by slug — a
 * namesake under a different slug is a different person and stays
 * eligible. Ranking is presentation order only, never a claim: photo
 * first (so the thumbnail row shows faces), then verified roster medal
 * total, then name. On-site peers rank on their roster medal count,
 * which is null for most of them — their site career medals are not
 * consulted here, so an on-site champion can sit below a roster
 * medallist; the order is a convenience, not a leaderboard.
 */
export function sameSportPeers(
  list: MergedAthlete[],
  athlete: MergedAthlete,
  limit = 4,
): MergedAthlete[] {
  const r = athlete.roster;
  if (!r) return [];
  const primary = primarySport(r);
  if (!primary) return [];
  const medalTotal = (m: MergedAthlete): number => {
    const v = m.roster ? verifiedMedalCount(m.roster) : null;
    return v ? v.g + v.s + v.b : 0;
  };
  return list
    .filter(
      (m) => m.slug !== athlete.slug && m.roster && primarySport(m.roster) === primary,
    )
    .sort(
      (a, b) =>
        Number(!!b.img) - Number(!!a.img) ||
        medalTotal(b) - medalTotal(a) ||
        a.name.localeCompare(b.name),
    )
    .slice(0, limit);
}

/**
 * v1.4.182 — researched Games years (docs/research/years-*.txt →
 * roster-years-overlay.json, built by scripts/build-years-overlay.py)
 * merged into the roster rows. Only adds a year for a Games the row
 * already lists; never removes or changes an existing year. Returns new
 * row objects only for rows that gain a year.
 */
export function applyYearsOverlay(
  rows: RosterAthlete[],
  entries: Record<string, Record<string, number[]>>,
): RosterAthlete[] {
  return rows.map((r) => {
    const add = entries[r.slug];
    if (!add) return r;
    let years = r.years;
    for (const [g, ys] of Object.entries(add)) {
      if (!r.games.includes(g)) continue;
      const merged = [...new Set([...(years[g] ?? []), ...ys])].sort((a, b) => a - b);
      if (merged.length === (years[g] ?? []).length) continue;
      years = { ...years, [g]: merged };
    }
    return years === r.years ? r : { ...r, years };
  });
}

/**
 * v1.4.182 — profile depth for roster-only athletes (Bing Webmaster:
 * "too many pages with insufficient content"). Everything below is
 * derived from verified roster fields only: nothing is invented, a
 * missing field produces no sentence, and no zero medal count is ever
 * written (a profile with no verified medals says nothing about medals
 * of its own).
 */
export interface SportContext {
  sport: string;
  athletes: number;
  byGames: [string, number][];
  medallists: number;
  medals: { g: number; s: number; b: number };
}

/** Directory-wide figures for the athlete's primary sport. null when no sport is listed or the athlete is the only one. */
export function sportContext(rows: RosterAthlete[], r: RosterAthlete): SportContext | null {
  const sport = primarySport(r);
  if (!sport) return null;
  const same = rows.filter((x) => primarySport(x) === sport);
  if (same.length < 2) return null;
  const games = new Map<string, number>();
  const medals = { g: 0, s: 0, b: 0 };
  let medallists = 0;
  for (const x of same) {
    for (const g of x.games) games.set(g, (games.get(g) ?? 0) + 1);
    const v = verifiedMedalCount(x);
    if (v && v.g + v.s + v.b > 0) {
      medallists++;
      medals.g += v.g;
      medals.s += v.s;
      medals.b += v.b;
    }
  }
  return {
    sport,
    athletes: same.length,
    byGames: [...games.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
    medallists,
    medals,
  };
}

const joinList = (xs: string[]): string =>
  xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;

/** Prose summary + Q&A for a roster profile, from the athlete's own verified fields (+ optional sport context). */
export function rosterProfileSummary(
  r: RosterAthlete,
  ctx: SportContext | null,
): { paragraphs: string[]; faq: [string, string][] } {
  const sports = sportsList(r);
  const sport = primarySport(r);
  const gamesParts = r.games.map((g) => {
    const ys = gamesYears(r, g);
    return ys.length ? `${g} (${ys.join(", ")})` : g;
  });
  const medals = verifiedMedalCount(r);
  const total = medals ? medals.g + medals.s + medals.b : 0;
  const medalText = medals && total > 0
    ? `${[["gold", medals.g], ["silver", medals.s], ["bronze", medals.b]]
        .filter(([, n]) => (n as number) > 0)
        .map(([l, n]) => `${n} ${l}`)
        .join(", ")} (${total} in total)`
    : "";
  const stints = (r.senior_teams ?? "").trim();
  const paragraphs: string[] = [];
  const intro = `${r.name} is an Indian ${sport ? sport + " " : ""}athlete listed in the Momentum India directory of Indian Olympic, Paralympic, Asian and Commonwealth Games athletes.`;
  paragraphs.push(intro + (gamesParts.length ? ` ${r.name} has represented India at ${joinList(gamesParts)}.` : ""));
  if (medalText) paragraphs.push(`Verified Games medal record: ${medalText}.`);
  else if (isKnownMedallistWithUnverifiedCounts(r)) paragraphs.push("This athlete is a known Games medallist; the medal count is being verified.");
  if (stints) paragraphs.push(`Senior national team: ${stints}.`);
  if (r.chess_gm) paragraphs.push(`${r.name} is a Chess Grandmaster${r.gm_year ? ` (title awarded ${r.gm_year})` : ""}${r.fide_id ? `, FIDE ID ${r.fide_id}` : ""}.`);
  if (sports.length > 1) paragraphs.push(`Sports listed: ${joinList(sports)}.`);
  if (ctx) {
    const gl = ctx.byGames.slice(0, 5).map(([g, n]) => `${g} (${n})`);
    let line = `${ctx.sport} in the directory: ${ctx.athletes} Indian ${ctx.sport} athletes are listed`;
    if (gl.length) line += `, across ${joinList(gl)}`;
    line += ".";
    if (ctx.medallists > 0) {
      const t = ctx.medals.g + ctx.medals.s + ctx.medals.b;
      line += ` ${ctx.medallists} of them have a verified Games medal record, ${t} medals in all.`;
    }
    paragraphs.push(line);
  }
  const faq: [string, string][] = [];
  if (sports.length) faq.push([`What sport does ${r.name} play?`, sports.length > 1 ? `${r.name} is listed in ${joinList(sports)}.` : `${r.name} competes in ${sports[0]}.`]);
  if (gamesParts.length) faq.push([`Which Games has ${r.name} represented India at?`, `${joinList(gamesParts)}.`]);
  if (medalText) faq.push([`How many Games medals has ${r.name} won?`, `${medalText}, verified.`]);
  if (stints) faq.push([`Has ${r.name} played for a senior national team?`, `Yes: ${stints}.`]);
  faq.push([`Where does this profile come from?`, `Momentum India's athlete directory is compiled from Wikipedia and Wikidata records and the site's own verified medal data. Medal counts appear only where they have been verified. See the Data Sources page.`]);
  return { paragraphs, faq };
}

/** Same-sport peers straight from roster rows (server shell): medallists first, then by name. */
export function sameSportRows(rows: RosterAthlete[], r: RosterAthlete, limit = 12): RosterAthlete[] {
  const sport = primarySport(r);
  if (!sport) return [];
  const self = r.on_site && r.site_slug ? r.site_slug : r.slug;
  const mt = (x: RosterAthlete) => { const v = verifiedMedalCount(x); return v ? v.g + v.s + v.b : 0; };
  const seen = new Set<string>([self]);
  const out: RosterAthlete[] = [];
  for (const x of rows.filter((x) => primarySport(x) === sport).sort((a, b) => mt(b) - mt(a) || a.name.localeCompare(b.name))) {
    const slug = x.on_site && x.site_slug ? x.site_slug : x.slug;
    if (seen.has(slug)) continue;
    seen.add(slug);
    out.push(x);
    if (out.length >= limit) break;
  }
  return out;
}

/**
 * Senior-team cap years parsed from `senior_teams` ("(cap YYYY–YYYY)" or
 * "(cap YYYY–)"). Returns null when the row has no cap years — a blank
 * means "unknown", never an invented range.
 */
export const capYears = (r: RosterAthlete): { start: number; end: number | null } | null => {
  const m = r.senior_teams.match(/\(cap (\d{4})(?:\s*[–-]\s*(\d{4})?)?\)/);
  if (!m) return null;
  return { start: Number(m[1]), end: m[2] ? Number(m[2]) : null };
};

/**
 * The roster name where it is a fuller verified form of the site name,
 * for the "Full name: …" secondary line on an on-site profile — or null
 * where the site name already stands (equal, fuller, or a mere spelling
 * variant). A fuller form is: the site name contained in the roster name
 * ("Ankush" → "Ankush Panghal"), or the site name as initials of the
 * roster name ("PV Sindhu" → "Pusarla Venkata Sindhu", "KD Jadhav" →
 * "Khashaba Dadasaheb Jadhav"). Spelling variants ("Joshana" vs "Joshna"
 * Chinappa, "Karnam" vs "Karanam" Malleswari) and shorter roster names
 * return null — the site heading is never second-guessed. The heading,
 * slug and URL never change; this only ever ADDS a secondary line.
 */
export const fullerRosterName = (siteName: string, rosterName: string): string | null => {
  if (!siteName || !rosterName || siteName === rosterName) return null;
  if (rosterName.includes(siteName)) return rosterName;
  const siteWords = siteName.split(/\s+/).filter(Boolean);
  const rosterWords = rosterName.split(/\s+/).filter(Boolean);
  if (siteWords.length < 2 || rosterWords.length < 2) return null;
  // Last word must match (the surname); every other site word must be
  // initials of the roster's given names, in order.
  if (siteWords[siteWords.length - 1] !== rosterWords[rosterWords.length - 1]) return null;
  const initials = siteWords
    .slice(0, -1)
    .join("")
    .replace(/[^A-Za-z]/g, "");
  if (!initials || !/^[A-Z]+$/.test(initials)) return null;
  const given = rosterWords.slice(0, -1);
  if (initials.length > given.length) return null;
  for (let i = 0; i < initials.length; i++) {
    if (!given[i].toLowerCase().startsWith(initials[i].toLowerCase())) return null;
  }
  return rosterName;
};

/**
 * The fuller roster names, evaluated for the 11 on-site athletes where
 * `fullerRosterName()` returns one (see the batch-2 test, which asserts
 * this map equals the roster-derived values for all 30 name diffs). Kept
 * as a literal map — NOT computed from the roster at runtime — because
 * the app must never import the 2.2 MB roster JSON: the on-site profile
 * path never fetches the roster, so the names it needs live here. The
 * heading, slug and URL never change; these only ever add a
 * "Full name: …" secondary line on the profile.
 */
export const ROSTER_FULL_NAMES: Record<string, string> = {
  ankush: "Ankush Panghal",
  antim: "Antim Panghal",
  "kd-jadhav": "Khashaba Dadasaheb Jadhav",
  kiran: "Kiran Pahal", // v1.4.164: Kiran Pahal linked (was on_site=false)
  sreeshankar: "Murali Sreeshankar",
  pooja: "Pooja Singh",
  prachi: "Prachi Choudhary",
  priya: "Priya Ghanghas",
  "pv-sindhu": "Pusarla Venkata Sindhu",
  sujeet: "Sujeet Kalkal", // v1.4.164: Sujeet Kalkal linked (was on_site=false)
  suruchi: "Suruchi Singh", // v1.4.164: Suruchi Singh linked (was on_site=false)
};

/** A merged athlete: the site's Person record where one exists, plus its roster row. */
export interface MergedAthlete extends Person {
  /** The roster row, or null for the 10 site rows with no roster match (kept as-is). */
  roster: RosterAthlete | null;
}

const rosterPerson = (
  r: RosterAthlete,
  photoFor: (slug: string) => string | null,
): MergedAthlete => ({
  slug: r.slug,
  name: r.name,
  sport: primarySport(r),
  gender: r.senior_gender === "M" || r.senior_gender === "F" ? r.senior_gender : "",
  tagline: undefined,
  games: [...r.games],
  career: [],
  honours: [],
  isTeam: false,
  featured: false,
  img: photoFor(r.slug) ?? "",
  roster: r,
});

/**
 * The unified athlete list: all roster rows, plus the existing site rows
 * with no roster match preserved exactly as they are on the site today.
 *
 * For the on-site athletes the existing PEOPLE record wins wholesale —
 * slug, name, sport, photos, PBs, honours, career and medal counts are
 * taken from the site record untouched; the roster row is attached for its
 * extra fields only (Wikidata ID, years, verification status, senior-team
 * data). One exception (v1.4.124 batch 3 defect 1): `games` is the UNION
 * of the site games and the roster's verified Games labels — site games
 * first (in site order), then any roster games not already present,
 * deduped. Verified roster Games participation is additive; taking the
 * site games wholesale dropped verified Para labels the site record lacks
 * (Parveen: Asian Para Games — Kumar Nitesh's Asian Para Games +
 * Paralympics labels were dropped the same way before the v1.4.164
 * fix-up made his row roster-only), so the merged index showed 118
 * Paralympians / 118 Asian Para Games athletes against a verified 119 / 120.
 * Two on-site rows (sheetal-devi, sumit-antil) have NO People record —
 * they matched the site's photo-map rows but have no profile page yet —
 * so they fall through to a roster skeleton like any roster-only row.
 * The merged list is therefore 3,619 + 11 = 3,630 entries.
 *
 * `photoFor` resolves a verified site-library photo for a slug (the
 * app/tests pass `personalPhoto`); it defaults to no photo. The roster
 * skeleton never invents a bio, PB or honours.
 */
export const mergeRoster = (
  rows: RosterAthlete[],
  people: Person[],
  photoFor: (slug: string) => string | null = () => null,
): MergedAthlete[] => {
  const bySiteSlug = new Map(people.map((p) => [p.slug, p]));
  const merged: MergedAthlete[] = [];
  const usedSiteSlugs = new Set<string>();
  for (const r of rows) {
    if (r.on_site && r.site_slug) {
      const person = bySiteSlug.get(r.site_slug);
      if (person) {
        // v1.4.124 batch 3 defect 1: verified roster Games participation
        // is ADDITIVE — the site record wins for everything else, but the
        // merged games are the union: site games first (in site order),
        // then any roster games not already present, deduped. This never
        // removes a site label and never touches slug, name, sport,
        // photos, PBs, honours, career or medal counts.
        const games = [...person.games];
        for (const g of r.games) if (!games.includes(g)) games.push(g);
        merged.push({ ...person, games, roster: r });
        usedSiteSlugs.add(r.site_slug);
        continue;
      }
    }
    merged.push(rosterPerson(r, photoFor));
  }
  for (const p of people) {
    if (!usedSiteSlugs.has(p.slug) && !merged.some((m) => m.slug === p.slug)) {
      merged.push({ ...p, roster: null });
    }
  }
  return merged;
};

export const findMergedAthleteIn = (list: MergedAthlete[], slug: string): MergedAthlete | undefined =>
  list.find((m) => m.slug === slug);

/** The on-site athletes, merged (site record wins, roster attached). */
export const mergedOnSiteAthletesIn = (list: MergedAthlete[]): MergedAthlete[] =>
  list.filter((m) => m.roster?.on_site);
