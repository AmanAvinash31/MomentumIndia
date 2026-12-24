/* Match Centre board data (v1.4.194; cards + trend window automatic
 * since v1.4.206).
 *
 * The board is built from the merged Desk stories — the live wire
 * (GET /api/desk-wire) merged wire-first over the shipped ARTICLES in
 * client/src/data/content.json (v1.4.198) — the same source news.tsx
 * uses. The SQL results / agent_news / fixtures tables are
 * October-only and contain none of the December board items, so they
 * are NOT the board's source (recon-194.md §1).
 *
 * v1.4.206 — the score cards and the trend badge change
 * automatically (Aman, 11 Dec 2026: "Make the trend badge change
 * automatically also the match centre score cards"):
 *   - Cards are DERIVED at runtime: the latest result story per
 *     sport in the merged set (classifyBoardSport +
 *     isBoardResultStory below), scores only, no fixture cards
 *     (v1.4.200 rule stands). A selected story with curated copy in
 *     RESULT_SPECS / RESULT_SPECS_200 renders that copy; a newer
 *     story with no curated copy renders a generated card from its
 *     own title/dek (score extracted from the title, never invented).
 *     On today's shipped set the derivation selects exactly the 21
 *     curated cards (20 sports; football's story carries two cards),
 *     so the board is unchanged until a newer result is published —
 *     then that sport's card updates itself.
 *   - The trend window ROLLS: the 7 days ending on the newest story
 *     date in the merged set (trendWindow). The badge label, the
 *     trend counts, the Desk-signals week count and the coverage
 *     range all derive from it — no fixed "2–8 Dec" window remains.
 *
 * Verified counts (recounted from ARTICLES at build time, not hardcoded):
 *   - 193 stories total; 51 dated 2–8 Dec 2026; 20 dated 9 Dec 2026; 1 dated 11 Dec 2026.
 *   - Board results: 21 verified — the design's 10 (v1.4.194) REFRESHED
 *     to the absolute latest Desk result per sport in v1.4.201 (Aman,
 *     10 Dec 2026: "Yes, refresh the 10 cards to the latest results"),
 *     plus 11 more Desk results (v1.4.200), one per additional sport
 *     with a Desk result story, each the latest such story for its
 *     sport (ties by ARTICLES array order). v1.4.202 refreshes the
 *     chess card again to the Game 13 final (11 Dec), the latest
 *     chess result. The design's 11th result,
 *     the Guwahati men's final 21–13, 21–19, has no result story in
 *     the tree — only "Rounak Chouhan reaches the men's final" — so
 *     it is NOT rendered.
 *   - Board fixtures: ZERO (v1.4.200, Aman's "scores only" call,
 *     10 Dec 2026). The 2 Desk fixtures (WCC Game 13 — now a result
 *     card in v1.4.202 — and the BWF World Tour Finals window) and the
 *     15 directory fixtures (v1.4.199) are
 *     removed from the board. The "Next six days" panel keeps its own
 *     schedule entries (match-centre-schedule.ts + MARQUEE_SCHEDULE)
 *     and is untouched by this change.
 *   - Board total: 21 items (21 results + 0 fixtures), 20 sports
 *     with items, 33 empty — the empty sports have no Desk result
 *     story in the tree (see RESULT_SPECS for the per-sport reasons).
 *     Totals are computed from the derived cards, never hardcoded.
 *
 * Day-label corrections vs the design: the Guwahati women's final and the
 * ITTF Sweden playoff are labelled with the wrong Monday date in the
 * design but their stories are dated Sun 6 Dec 2026. Day labels here are derived from the
 * article's own date, so the correction is structural, not a one-off.
 */

import { ARTICLES, type Article } from "@/data";
import { formatFixtureTime, type McZone } from "./match-centre-time";
import { extractCompetition, extractScoreline } from "./article-key-facts";

/* WEEKDAYS / MONTHS sit at the top because the snapshot label below
 * is computed at module load: a const declared after it would still
 * be in its temporal dead zone when snapshotLabel runs. */
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/* ------------------------------------------------------------------ */
/* Snapshot                                                            */
/* ------------------------------------------------------------------ */

/** The board is a snapshot of the Desk wire as of this date/time.
 *
 * HARDCODED — it must move with the data on the next Desk publish.
 * Deriving it from article dates does NOT work yet: when this was
 * written (v1.4.195) the latest Desk story in the tree was dated
 * 8 Dec 2026, but the board's newest verified content was 9 Dec (the
 * Game 12 result, panel record id 173 published 9 Dec, carried in
 * WCC_LENS; and the 9 Dec BWF fixture, removed from the board in
 * v1.4.200 but still a panel entry), so an article-date derivation
 * would have understated the snapshot at 8 Dec. The v1.4.196 backfill
 * put 9 Dec stories into the tree, so a derivation would now give
 * 9 Dec — the hardcode stays for this patch (195 fallback decision),
 * and a future patch may derive it. When the Desk publishes newer
 * stories into the tree, move this date to the newest board content's
 * date — never to a future fixture date (Game 13, played 10 Dec, is
 * now a result, not a fixture: the Game 13 Desk story dated 11 Dec
 * is the newest board content). BOARD_TODAY below stays the latest Desk
 * article date (11 Dec since the 202 backfill): it drives the
 * top-stories / Desk-signals counts, which are article-date counts,
 * while the "Starting soon" / "New result" markers compute from the
 * snapshot date. */
export const BOARD_SNAPSHOT_DATE = "2026-12-12"; // v4.0.11: 29 baked Desk stories, newest 12 Dec
/** The snapshot's as-of instant: 8:00 pm SGT on the snapshot date
 * (the as-of time is carried over from the 8 Dec snapshot — no
 * published as-of time exists for 11 Dec — and must move with the
 * date when one does). Drives the zone-aware snapshot label. */
export const BOARD_SNAPSHOT_INSTANT = "2026-12-12T20:00:00+08:00"; // v4.0.11
/** Rendered from BOARD_SNAPSHOT_DATE, so the label cannot drift from the date. */
export const BOARD_SNAPSHOT_LABEL = snapshotLabel(BOARD_SNAPSHOT_DATE);
/** "Today" for the board's day-relative copy (results today, ring %).
 * v1.4.196: moved 8 Dec -> 9 Dec with the backfill (the latest Desk
 * article date is now 9 Dec; twenty stories). v1.4.202: moved 9 Dec
 * -> 11 Dec with the backfill (the latest Desk article date is now
 * 11 Dec; one story — the Game 13 final). topStories becomes the
 * one 11 Dec story (the Game 13 chess story). The page drives
 * "today" from the derived snapshot date; this constant is the
 * shipped-set default for the pure helpers. */
export const BOARD_TODAY = "2026-12-12"; // v4.0.11: latest Desk article date

/* ------------------------------------------------------------------ */
/* Rolling trend window (v1.4.206)                                     */
/* ------------------------------------------------------------------ */

/* The trend web counts a rolling 7-day window ending on the newest
 * story date in the set it is given — the merged wire + shipped
 * stories on the page, the shipped ARTICLES in tests. The fixed
 * 2–8 Dec 2026 window (TREND_WINDOW_START / TREND_WINDOW_END) is
 * deleted: publishing a newer Desk story rolls the window, the
 * badge label and every count derived from it, with no patch. */
export interface TrendWindow {
  start: string;
  end: string;
}

/** "2026-12-11" minus 6 days -> "2026-12-05". UTC-noon anchored so
 * DST can never shift the calendar date. */
export function trendWindowStart(end: string): string {
  const d = new Date(`${end}T12:00:00Z`);
  if (isNaN(d.getTime())) return end;
  d.setUTCDate(d.getUTCDate() - 6);
  return d.toISOString().slice(0, 10);
}

/** The rolling window for a story set: 7 days ending on its newest
 * valid story date. Null when the set carries no valid date. */
export function trendWindow(articles: readonly Article[] = ARTICLES): TrendWindow | null {
  let end = "";
  for (const a of articles ?? []) {
    const d = a?.date;
    if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
    if (d > end) end = d;
  }
  if (!end) return null;
  return { start: trendWindowStart(end), end };
}

/** The rolling window ending on an explicit day (deskSignals /
 * coverage, whose "today" is the derived snapshot date). */
export function trendWindowEnding(end: string): TrendWindow {
  return { start: trendWindowStart(end), end };
}

/** "2026-12-06" -> "Sun 6 Dec". Computed, never typed by hand. */
export function dayLabel(isoDate: string): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  if (isNaN(d.getTime())) return isoDate;
  return `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

/** "2026-12-09" -> "9 Dec 2026". Computed, never typed by hand.
 * v1.4.201: the rail's Top stories date renders through this, from
 * the derived snapshot date — so the rail date and the board snapshot
 * date cannot drift apart again. */
export function shortDateLabel(isoDate: string): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  if (isNaN(d.getTime())) return isoDate;
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** "2026-12-02".."2026-12-09" -> "2–9 Dec 2026"; same-day ->
 * "9 Dec 2026"; cross-month -> "28 Nov – 2 Dec 2026"; cross-year ->
 * "30 Dec 2026 – 2 Jan 2027". Computed, never typed by hand. */
export function coverageRangeLabel(start: string, end: string): string {
  if (!start || !end) return start || end || "";
  if (start === end) return shortDateLabel(start);
  const s = new Date(`${start}T12:00:00Z`);
  const e = new Date(`${end}T12:00:00Z`);
  if (isNaN(s.getTime()) || isNaN(e.getTime())) return `${start} – ${end}`;
  const sm = MONTHS[s.getUTCMonth()];
  const em = MONTHS[e.getUTCMonth()];
  const sy = s.getUTCFullYear();
  const ey = e.getUTCFullYear();
  if (sy === ey && s.getUTCMonth() === e.getUTCMonth()) return `${s.getUTCDate()}–${e.getUTCDate()} ${sm} ${sy}`;
  if (sy === ey) return `${s.getUTCDate()} ${sm} – ${e.getUTCDate()} ${em} ${ey}`;
  return `${shortDateLabel(start)} – ${shortDateLabel(end)}`;
}

/** "2026-12-09" -> "Wed 9 Dec 2026, 8:00 pm SGT". The date part is
 * computed from the snapshot date; the 8:00 pm SGT as-of time is
 * carried over from the 8 Dec snapshot (no published as-of time
 * exists for 9 Dec) and must move with the date when it does. */
export function snapshotLabel(isoDate: string): string {
  return `${dayLabel(isoDate)} ${isoDate.slice(0, 4)}, 8:00 pm SGT`;
}

/* ------------------------------------------------------------------ */
/* Sports                                                              */
/* ------------------------------------------------------------------ */

export interface BoardSport {
  key: string;
  label: string;
  code: string;
  category: "Team" | "Racket" | "Individual" | "Combat";
}

/** v1.4.199: all 53 FILTER_SPORTS entries (the 52 Games sports +
 * Chess), in FILTER_SPORTS order for the appended 38 — the design's
 * original 15 stay first, with their existing keys/labels/codes/
 * categories. Codes are the FILTER_SPORTS two-letter codes, unique
 * across both lists. (Categories drove the Sport-field follow
 * galaxy until v1.4.208 slimmed the filter to carded sports and
 * removed the galaxy; the field stays as board data.) */
export const BOARD_SPORTS: BoardSport[] = [
  { key: "chess", label: "Chess", code: "CH", category: "Individual" },
  { key: "volleyball", label: "Volleyball", code: "VB", category: "Team" },
  { key: "shooting", label: "Shooting", code: "SH", category: "Individual" },
  { key: "football", label: "Football", code: "FB", category: "Team" },
  { key: "rowing", label: "Rowing", code: "RW", category: "Individual" },
  { key: "cricket", label: "Cricket", code: "CR", category: "Team" },
  { key: "badminton", label: "Badminton", code: "BD", category: "Racket" },
  { key: "table-tennis", label: "Table tennis", code: "TT", category: "Racket" },
  { key: "wrestling", label: "Wrestling", code: "WR", category: "Combat" },
  { key: "tennis", label: "Tennis", code: "TN", category: "Racket" },
  { key: "hockey", label: "Hockey", code: "HK", category: "Team" },
  { key: "basketball", label: "Basketball", code: "BK", category: "Team" },
  { key: "kabaddi", label: "Kabaddi", code: "KB", category: "Team" },
  { key: "athletics", label: "Athletics", code: "AT", category: "Individual" },
  { key: "boxing", label: "Boxing", code: "BX", category: "Combat" },
  // v1.4.199: the other 38 FILTER_SPORTS entries, in FILTER_SPORTS order.
  { key: "aquatics", label: "Aquatics", code: "AQ", category: "Individual" },
  { key: "archery", label: "Archery", code: "AR", category: "Individual" },
  { key: "breaking", label: "Breaking", code: "BR", category: "Individual" },
  { key: "canoeing", label: "Canoeing", code: "CA", category: "Individual" },
  { key: "cycling", label: "Cycling", code: "CY", category: "Individual" },
  { key: "equestrian", label: "Equestrian", code: "EQ", category: "Individual" },
  { key: "fencing", label: "Fencing", code: "FE", category: "Combat" },
  { key: "golf", label: "Golf", code: "GO", category: "Individual" },
  { key: "gymnastics", label: "Gymnastics", code: "GY", category: "Individual" },
  { key: "handball", label: "Handball", code: "HB", category: "Team" },
  { key: "judo", label: "Judo", code: "JU", category: "Combat" },
  { key: "modern-pentathlon", label: "Modern pentathlon", code: "MP", category: "Individual" },
  { key: "rugby-sevens", label: "Rugby sevens", code: "RS", category: "Team" },
  { key: "sailing", label: "Sailing", code: "SA", category: "Individual" },
  { key: "skateboarding", label: "Skateboarding", code: "SK", category: "Individual" },
  { key: "sport-climbing", label: "Sport climbing", code: "CL", category: "Individual" },
  { key: "surfing", label: "Surfing", code: "SU", category: "Individual" },
  { key: "taekwondo", label: "Taekwondo", code: "TK", category: "Combat" },
  { key: "triathlon", label: "Triathlon", code: "TR", category: "Individual" },
  { key: "weightlifting", label: "Weightlifting", code: "WL", category: "Individual" },
  { key: "netball", label: "Netball", code: "NB", category: "Team" },
  { key: "bowls", label: "Bowls", code: "BW", category: "Individual" },
  { key: "boccia", label: "Boccia", code: "BO", category: "Individual" },
  { key: "goalball", label: "Goalball", code: "GB", category: "Team" },
  { key: "wheelchair-rugby", label: "Wheelchair rugby", code: "WC", category: "Team" },
  { key: "powerlifting", label: "Powerlifting", code: "PL", category: "Individual" },
  { key: "baseball", label: "Baseball", code: "BA", category: "Team" },
  { key: "softball", label: "Softball", code: "SO", category: "Team" },
  { key: "esports", label: "Esports", code: "ES", category: "Individual" },
  { key: "ju-jitsu", label: "Ju-jitsu", code: "JJ", category: "Combat" },
  { key: "karate", label: "Karate", code: "KA", category: "Combat" },
  { key: "kurash", label: "Kurash", code: "KU", category: "Combat" },
  { key: "mixed-martial-arts", label: "Mixed martial arts", code: "MM", category: "Combat" },
  { key: "padel", label: "Padel", code: "PA", category: "Racket" },
  { key: "sepak-takraw", label: "Sepak takraw", code: "ST", category: "Team" },
  { key: "squash", label: "Squash", code: "SQ", category: "Racket" },
  { key: "teqball", label: "Teqball", code: "TQ", category: "Racket" },
  { key: "wushu", label: "Wushu", code: "WU", category: "Combat" },
];

export function sportLabel(key: string): string {
  return BOARD_SPORTS.find((s) => s.key === key)?.label
    ?? FILTER_SPORTS.find((s) => s.key === key)?.label
    ?? key;
}

/* ------------------------------------------------------------------ */
/* Palette filter list (v1.4.195) — the 52 Games sports + Chess       */
/* ------------------------------------------------------------------ */

/* The All-sports palette lists the distinct sports across the four
 * Games (latest editions: Paris 2024 Olympics 32, Glasgow 2026
 * Commonwealth Games 10, Aichi-Nagoya 2026 Asian Games 43, Paris
 * 2024 Paralympics 22; union 50 counting para/format variants
 * under the parent sport, 52 counting wheelchair rugby and para
 * powerlifting as sports in their own right), plus Chess — 53
 * entries. Chess is in none of the four Games, but the board's
 * lead items are chess and the page's hero is the World Chess
 * Championship, so it stays filterable and leads the list.
 *
 * v1.4.199: BOARD_SPORTS is now this same 53-entry set, so the
 * board's data model and the palette list agree — the 33 sports
 * with no board items simply count 0. Nothing else is rewired.
 *
 * `family` is the Games family the sport is listed under (first
 * family in the union order for sports in more than one Games;
 * cricket and kabaddi are Asian here — neither was in Paris 2024).
 * Chess is "Board": the board's own sport, in none of the Games.
 * Codes follow the existing two-letter convention and are unique
 * across both lists (wheelchair rugby is WC — WR is wrestling;
 * para powerlifting is PL, distinct from weightlifting WL). */
export type GamesFamily = "Olympic" | "Commonwealth" | "Paralympic" | "Asian" | "Board";
export interface FilterSport {
  key: string;
  label: string;
  code: string;
  family: GamesFamily;
}

export const FILTER_SPORTS: FilterSport[] = [
  // Chess first: the board's lead sport, in none of the four Games.
  { key: "chess", label: "Chess", code: "CH", family: "Board" },
  // Olympic 32 (Paris 2024), in the verified order.
  { key: "aquatics", label: "Aquatics", code: "AQ", family: "Olympic" },
  { key: "archery", label: "Archery", code: "AR", family: "Olympic" },
  { key: "athletics", label: "Athletics", code: "AT", family: "Olympic" },
  { key: "badminton", label: "Badminton", code: "BD", family: "Olympic" },
  { key: "basketball", label: "Basketball", code: "BK", family: "Olympic" },
  { key: "boxing", label: "Boxing", code: "BX", family: "Olympic" },
  { key: "breaking", label: "Breaking", code: "BR", family: "Olympic" },
  { key: "canoeing", label: "Canoeing", code: "CA", family: "Olympic" },
  { key: "cycling", label: "Cycling", code: "CY", family: "Olympic" },
  { key: "equestrian", label: "Equestrian", code: "EQ", family: "Olympic" },
  { key: "fencing", label: "Fencing", code: "FE", family: "Olympic" },
  { key: "football", label: "Football", code: "FB", family: "Olympic" },
  { key: "golf", label: "Golf", code: "GO", family: "Olympic" },
  { key: "gymnastics", label: "Gymnastics", code: "GY", family: "Olympic" },
  { key: "handball", label: "Handball", code: "HB", family: "Olympic" },
  { key: "hockey", label: "Hockey", code: "HK", family: "Olympic" },
  { key: "judo", label: "Judo", code: "JU", family: "Olympic" },
  { key: "modern-pentathlon", label: "Modern pentathlon", code: "MP", family: "Olympic" },
  { key: "rowing", label: "Rowing", code: "RW", family: "Olympic" },
  { key: "rugby-sevens", label: "Rugby sevens", code: "RS", family: "Olympic" },
  { key: "sailing", label: "Sailing", code: "SA", family: "Olympic" },
  { key: "shooting", label: "Shooting", code: "SH", family: "Olympic" },
  { key: "skateboarding", label: "Skateboarding", code: "SK", family: "Olympic" },
  { key: "sport-climbing", label: "Sport climbing", code: "CL", family: "Olympic" },
  { key: "surfing", label: "Surfing", code: "SU", family: "Olympic" },
  { key: "table-tennis", label: "Table tennis", code: "TT", family: "Olympic" },
  { key: "taekwondo", label: "Taekwondo", code: "TK", family: "Olympic" },
  { key: "tennis", label: "Tennis", code: "TN", family: "Olympic" },
  { key: "triathlon", label: "Triathlon", code: "TR", family: "Olympic" },
  { key: "volleyball", label: "Volleyball", code: "VB", family: "Olympic" },
  { key: "weightlifting", label: "Weightlifting", code: "WL", family: "Olympic" },
  { key: "wrestling", label: "Wrestling", code: "WR", family: "Olympic" },
  // Glasgow-only 2 (not in Paris 2024 / Aichi-Nagoya 2026 / Paris 2024 Paralympics).
  { key: "netball", label: "Netball", code: "NB", family: "Commonwealth" },
  { key: "bowls", label: "Bowls", code: "BW", family: "Commonwealth" },
  // Paralympic-only 4 (not in the other three Games).
  { key: "boccia", label: "Boccia", code: "BO", family: "Paralympic" },
  { key: "goalball", label: "Goalball", code: "GB", family: "Paralympic" },
  { key: "wheelchair-rugby", label: "Wheelchair rugby", code: "WC", family: "Paralympic" },
  { key: "powerlifting", label: "Powerlifting", code: "PL", family: "Paralympic" },
  // Asian-only 14 (not in the other three Games).
  { key: "baseball", label: "Baseball", code: "BA", family: "Asian" },
  { key: "softball", label: "Softball", code: "SO", family: "Asian" },
  { key: "cricket", label: "Cricket", code: "CR", family: "Asian" },
  { key: "esports", label: "Esports", code: "ES", family: "Asian" },
  { key: "ju-jitsu", label: "Ju-jitsu", code: "JJ", family: "Asian" },
  { key: "kabaddi", label: "Kabaddi", code: "KB", family: "Asian" },
  { key: "karate", label: "Karate", code: "KA", family: "Asian" },
  { key: "kurash", label: "Kurash", code: "KU", family: "Asian" },
  { key: "mixed-martial-arts", label: "Mixed martial arts", code: "MM", family: "Asian" },
  { key: "padel", label: "Padel", code: "PA", family: "Asian" },
  { key: "sepak-takraw", label: "Sepak takraw", code: "ST", family: "Asian" },
  { key: "squash", label: "Squash", code: "SQ", family: "Asian" },
  { key: "teqball", label: "Teqball", code: "TQ", family: "Asian" },
  { key: "wushu", label: "Wushu", code: "WU", family: "Asian" },
];

/* ------------------------------------------------------------------ */
/* Board items                                                         */
/* ------------------------------------------------------------------ */

export type BoardKind = "result";

/* v1.4.200 — scores only. BoardItem carries result fields only:
 * the fixture fields (time / startsAt / source / eventId / endDate /
 * datesApproximate) left with the fixture cards. Every board item
 * links to its own Desk story (/news/<slug>). */
export interface BoardItem {
  id: string;
  kind: BoardKind;
  sport: string;
  /** ISO date of the result (the Desk story's date). */
  date: string;
  /** Plain-text title. `score`, when present, is the fragment to highlight. */
  title: string;
  score?: string;
  event: string;
  detail: string;
  /** Desk story slug — every result links to its own /news/<slug> page. */
  slug?: string;
}

interface BoardSpec extends Omit<BoardItem, "date"> {
  /** Result specs take their date from the Desk story (structural fix for
   *  the design's wrong Monday labels). */
  date?: string;
  slug: string;
}

/* Curated card copy (copy overrides since v1.4.206). Detail copy is
 * the Desk story's own wording, trimmed. A spec renders only when
 * the derivation selects its slug as the latest result for its
 * sport — selection is automatic; these specs only supply the copy
 * for stories that have it.
 *
 * v1.4.201 — the 10 model cards are refreshed to the absolute latest
 * Desk result per sport (Aman, 10 Dec 2026: "Yes, refresh the 10 cards
 * to the latest results"), by the same latest-rule v1.4.200 applied to
 * its 11 cards: latest by story date; same-date ties by ARTICLES array
 * order. Seven cards change, three do not (rowing, badminton,
 * table-tennis — no newer result story in the tree). The swaps, with
 * the tie calls, are recorded in PATCH_NOTES §201.1. New ids follow
 * the 200 shape (the id names the card's content, so a refreshed card
 * takes a new id — the old ids named the old cards); TREND_SPECS and
 * the board-only answers move with them, and the five trend topics
 * whose card is gone (Baroda, Simranpreet, Kolkata, Chennai Blitz,
 * Chanmari) are dropped with the refresh. */
const RESULT_SPECS: BoardSpec[] = [
  {
    id: "chess-final", kind: "result", sport: "chess",
    title: "Sindarov ½–½ Gukesh", score: "½–½",
    event: "World Chess Championship, Game 13, Geneva",
    detail: "Drawn in 69 moves in about five and a half hours — Sindarov takes the World Chess Championship 7.5–5.5, becoming the first Uzbek world champion. Game 14 will not be played.",
    slug: "sindarov-draws-game-13-beats-gukesh-world-chess-champion-2026",
  },
  {
    id: "pvl-day9-goa", kind: "result", sport: "volleyball",
    title: "Goa Guardians 3–2 Telugu Black Hawks", score: "3–2",
    event: "Prime Volleyball League, Season 5, Day 9, Ahmedabad",
    detail: "14–16, 15–13, 14–16, 16–14, 15–9. Goa rally twice after Telugu take the lead; Aravindhan named most valuable player.",
    slug: "pvl-season-5-day-9-goa-telugu-five-set-thriller-2026",
  },
  {
    id: "rifle-nationals-3p", kind: "result", sport: "shooting",
    title: "Tomar 358.9, Waghmare 349.2: 50m rifle 3P golds", score: "358.9",
    event: "69th National Shooting Championship, 50m rifle 3 positions, Pune",
    detail: "Tomar takes the senior men's gold, 2.5 clear of Rudrankksh Patil on 356.4; Vedant Waghmare wins the junior gold with 349.2.",
    slug: "aishwary-tomar-vedant-waghmare-50m-rifle-3p-golds-nationals-2026",
  },
  {
    id: "ifl-dempo", kind: "result", sport: "football",
    title: "Dempo SC 3–0 Rajasthan United", score: "3–0",
    event: "Indian Football League, Margao",
    detail: "All three in the first 23 minutes of the first half — Owusu 11', Borges 32', Owusu 33'. Dempo to nine points from six matches.",
    slug: "ifl-matchweek-7-dempo-real-kashmir-wins-2026",
  },
  {
    id: "ifl-realkashmir", kind: "result", sport: "football",
    title: "Real Kashmir 1–0 Gokulam Kerala", score: "1–0",
    event: "Indian Football League, Kozhikode",
    detail: "Real Kashmir win away at Gokulam Kerala to reach five points from five matches; Gokulam stay on nine from four.",
    slug: "ifl-matchweek-7-dempo-real-kashmir-wins-2026",
  },
  {
    id: "rowing-pune", kind: "result", sport: "rowing",
    title: "India: 15 medals", score: "15 medals",
    event: "Asian U19 & U23 Rowing Championships, Pune",
    detail: "2 gold, 7 silver, 6 bronze, fifth overall of 17 nations. Both golds came in the U23 men's eight and the U23 men's lightweight quadruple sculls.",
    slug: "india-15-medals-asian-rowing-championships-pune-2026",
  },
  {
    id: "blind-t20-sweep", kind: "result", sport: "cricket",
    title: "India Women 5–0 Nepal: blind T20 sweep", score: "5–0",
    event: "Women's T20 Cricket Series for the Visually Impaired, Gurugram",
    detail: "Six-wicket win in the fifth T20I — Sunita Srathe 57 not out off 50 chasing 129. India win all five matches of the series.",
    slug: "india-women-sweep-nepal-5-0-blind-t20-series-2026",
  },
  {
    id: "guwahati-w", kind: "result", sport: "badminton",
    title: "Isharani Baruah 21–15, 21–12 Tanvi Sharma", score: "21–15, 21–12",
    event: "Guwahati Masters, women's singles final, Guwahati",
    detail: "Isharani's maiden Super 100 title, in Tanvi's second successive final.",
    slug: "isharani-baruah-beats-tanvi-sharma-guwahati-masters-2026",
  },
  {
    id: "ittf-sweden", kind: "result", sport: "table-tennis",
    title: "India 8–7 Sweden", score: "8–7",
    event: "ITTF Mixed Team World Cup, 13th–14th playoff, Chengdu",
    detail: "India finish 13th of 20 teams, closing a five-win campaign from 11 ties with a second 8–7 win in a day.",
    slug: "india-beat-sweden-8-7-finish-13th-mixed-team-world-cup-2026",
  },
  {
    id: "cwg-wrestling-greco", kind: "result", sport: "wrestling",
    title: "India: 10 Greco-Roman golds", score: "10 Greco-Roman golds",
    event: "Commonwealth Wrestling Championships, Polokwane",
    detail: "India win all 10 senior Greco-Roman golds — 10 gold, 9 silver. Sunil Kumar (87kg) and Nitesh Siwach (97kg) win all four bouts by technical superiority.",
    slug: "india-sweep-10-greco-roman-golds-commonwealth-wrestling-2026",
  },
];

/* v1.4.200 — one more Desk result per additional sport (Aman,
 * 10 Dec 2026: "scores only, remove all fixture cards"). Each spec
 * below is the LATEST Desk story reporting a result for its sport
 * (latest by story date; same-date ties by ARTICLES array order —
 * the standing same-date rule). Detail copy is the Desk story's own
 * wording, trimmed. Each spec renders ONLY when its slug exists in
 * ARTICLES — a missing slug drops the item instead of rendering a
 * v1.4.201: the 10 specs above are REFRESHED to the absolute latest
 * Desk result per sport (Aman, 10 Dec 2026) — the five with a newer
 * 9 Dec story (chess Game 12, PVL day 9, rifle Nationals, IFL
 * matchweek 7, blind/deaf cricket) plus the wrestling same-date
 * tie, which the array-order rule settles on the Greco-only story;
 * rowing, badminton and table-tennis have no newer result story and
 * stay. The 11 specs below were re-verified against the same rule
 * in 201 and still match: no newer Desk result story exists for any
 * of the 11 sports (the only later keyword hits are non-results —
 * the Gymnasiade multi-sport wrap for gymnastics; a bid, an award,
 * an election and a captaincy for hockey). They are untouched.
 * Sports with no spec below have NO Desk result story in the tree
 * (33 sports) — verified by title scan + keyword grep over all 193
 * ARTICLES, recorded in PATCH_NOTES §200.3. Excluded on purpose:
 * previews, draws, squad/announcement stories, awards and honours
 * (TOISA, ISSF shooter of the year), elections, trades, and
 * multi-sport round-ups that map to no single sport (Dakar Youth
 * Olympics 10 medals; ISF U18 Gymnasiade 20 medals — the
 * Gymnasiade is a multi-sport event, NOT gymnastics; its 20-medal
 * total is also the wrong one — verified final tally 43 — and is
 * corrected only by Aman's call, not here). Motorsport stories
 * (F4, karting, MRF K1000 Rally, FIA Girls on Track) map to no
 * board sport. Snooker (IBSF) maps to no board sport.
 *
 * Same-date tie calls (both stories dated the same day; the first
 * in ARTICLES order wins):
 *   - Boxing, 2 Dec: "Four Indian women reach the World Boxing Cup
 *     Finals" (semi-final wins 5–0, 5–0, 3–2, 5–0) beats "Naina
 *     and Harsh settle for bronze" (semi-final losses 0–5) — the
 *     earlier array entry. The finals themselves have no Desk
 *     result story in the tree.
 *   - Hockey, 22 Nov: the Centenary Series win (1–0, decider drawn
 *     2–2) beats the 7–0 Thailand rout at the Women's Asian
 *     Champions Trophy — the earlier array entry. */
const RESULT_SPECS_200: BoardSpec[] = [
  {
    id: "weightlifting-gyaneshwari", kind: "result", sport: "weightlifting",
    title: "Gyaneshwari Yadav: 3 national records, 203kg", score: "203kg",
    event: "IWF World Championships Qualifier, Doha",
    detail: "Snatch 91kg, clean and jerk 112kg, total 203kg in the women's 53kg — all three national records. Topped Group B, fifth overall.",
    slug: "gyaneshwari-yadav-three-national-records-iwf-qualifier-doha-2026",
  },
  {
    id: "tennis-digvijay", kind: "result", sport: "tennis",
    title: "Digvijay Pratap Singh 6–3, 6–1 Madhwin Kamath", score: "6–3, 6–1",
    event: "ITF M15, Gwalior",
    detail: "Top seed defends his men's singles title without dropping a set all week; second successive Gwalior title, in 58 minutes.",
    slug: "digvijay-pratap-singh-defends-itf-gwalior-title-2026",
  },
  {
    id: "golf-vizag", kind: "result", sport: "golf",
    title: "Vizag Dolphins: double crown", score: "double crown",
    event: "Indian Golf Premier League, Bengaluru",
    detail: "X-Golf title plus the Rs 25 lakh Grand Finale shootout — six perfect putts in 60 seconds to edge Flyingman Kolkata Tigers and Krishna Punjab Raptors.",
    slug: "vizag-dolphins-double-crown-indian-golf-premier-league-2026",
  },
  {
    id: "boxing-cup-finals", kind: "result", sport: "boxing",
    title: "4 finalists: Jyoti, Poonam, Saneh, Alfiya reach the World Boxing Cup Finals", score: "4 finalists",
    event: "World Boxing Cup Finals, Tashkent",
    detail: "Jyoti Gulia 5–0, Poonam 5–0, Saneh 3–2, Alfiya Pathan 5–0 in their semi-finals. The finals themselves have no Desk result story in the tree.",
    slug: "jyoti-poonam-saneh-alfiya-world-boxing-cup-finals-2026",
  },
  {
    id: "gymnastics-youth", kind: "result", sport: "gymnastics",
    title: "Samara Shankar, Tianna Crasto win 2 all-around titles", score: "2 all-around titles",
    event: "Youth Artistic Gymnastics National Championships, Mumbai",
    detail: "Samara (Open Age) 37.400 points, Tianna (In-Age) 40.900 at the first Youth Artistic Gymnastics National Championships, INS Hamla.",
    slug: "samara-shankar-tianna-crasto-youth-gymnastics-nationals-grade-10-2026",
  },
  {
    id: "squash-nationals", kind: "result", sport: "squash",
    title: "Abhay Singh 3–0 Chotrani; Salunkhe 3–0 Riaz", score: "3–0",
    event: "82nd National Squash Championships, Mumbai",
    detail: "Abhay's third senior National crown (11–6, 11–4, 11–9 vs Veer Chotrani); Akanksha's maiden crown (11–6, 11–4, 11–4 vs Shameena Riaz).",
    slug: "abhay-singh-akanksha-salunkhe-national-squash-champions-2026",
  },
  {
    id: "hockey-centenary", kind: "result", sport: "hockey",
    title: "India win Centenary Series 1–0", score: "1–0",
    event: "Men's hockey Centenary Series, Auckland",
    detail: "Decider drawn 2–2; opener won 3–2, second match 2–2. Captain Sanjay scored in all three matches.",
    slug: "india-win-hockey-centenary-series-new-zealand-2026",
  },
  {
    id: "archery-asia-cup", kind: "result", sport: "archery",
    title: "India: 6 medals, 5th overall", score: "6 medals",
    event: "Archery Asia Cup, Hangzhou",
    detail: "3 silver, 3 bronze, no gold; compound archers carried the campaign. Ganesh Mani Ratnam Thirumuru and Aditi Gopichand Swami two medals each.",
    slug: "india-fifth-archery-asia-cup-hangzhou-six-medals-2026",
  },
  {
    id: "rugby-u20-bronze", kind: "result", sport: "rugby-sevens",
    title: "India U20 women 27–0 Sri Lanka", score: "27–0",
    event: "Asia Rugby Emirates U20 Sevens, Kalinga Stadium, Bhubaneswar",
    detail: "Bronze medal, India's second consecutive bronze at the tournament. Lost the semi-final to Malaysia 12–14 earlier in the day.",
    slug: "india-u20-women-bronze-asia-rugby-sevens-2026",
  },
  {
    id: "aquatics-para-swim", kind: "result", sport: "aquatics",
    title: "1 silver, 1 bronze: Sahana Begum, Krishna Das win para-swimming medals", score: "1 silver, 1 bronze",
    event: "National Para Swimming Championships, Bhopal",
    detail: "Sahana silver in the women's 100m freestyle S-10; Krishna bronze in the men's 100m breaststroke S-14, on the opening day.",
    slug: "assam-sahana-begum-krishna-das-para-swimming-medals-bhopal",
  },
  {
    id: "triathlon-ironman", kind: "result", sport: "triathlon",
    title: "Biten Singh wins IRONMAN 70.3 Goa in 4:24:29, a course record", score: "4:24:29",
    event: "IRONMAN 70.3 Goa, Miramar Beach, Panaji",
    detail: "Indian Army athlete clocks a course-record 4 hours 24 minutes 29 seconds.",
    slug: "biten-singh-ironman-703-goa-course-record",
  },
];

/* ------------------------------------------------------------------ */
/* Automatic cards — latest result per sport (v1.4.206)                */
/* ------------------------------------------------------------------ */

/* The board's cards are derived from the merged story set at
 * runtime: for each board sport, the latest Desk story that
 * (a) classifies to that sport and (b) reports a result. The
 * curated specs above survive as COPY OVERRIDES keyed by slug — a
 * selected story with curated copy renders it verbatim; a newer
 * story without curated copy renders a generated card from its own
 * title/dek. Publishing a newer result therefore updates that
 * sport's card with no patch, and on today's shipped set the
 * derivation selects exactly the 21 curated cards.
 *
 * Classification is keyword-based on slug + title, in the order
 * below (first match wins — table tennis before tennis, so an ITTF
 * story never lands on the tennis card; chess first, so a Gukesh
 * story is chess even when it mentions another sport). The keyword
 * sets extend the sportLabelFor precedent (home.tsx) to the board's
 * 53 sports. A story matching no board sport (motorsport, snooker,
 * rollball, kho kho, multi-sport round-ups) gets no card — the same
 * exclusions the hand curation applied (RESULT_SPECS_200 comment).
 *
 * Result detection mirrors the curation exclusions: previews,
 * group draws, squads, awards/honours, elections, trades and
 * announcements are NOT results, however result-shaped their verbs
 * ("RP Singh elected Hockey India president in a 48-2 vote" is a
 * vote, not a hockey result; "Sindhu drawn with Yamaguchi" is a
 * group draw, not a badminton result). Everything else with a
 * scoreline, a result verb, a medal/title/record count or a final
 * placing is a result. */
const BOARD_SPORT_KEYWORDS: [string, string[]][] = [
  ["chess", ["chess", "gukesh", "sindarov"]],
  ["table-tennis", ["ittf", "table tennis", "table-tennis"]],
  ["volleyball", ["volleyball", "pvl"]],
  ["shooting", ["shooting", "issf", "rifle", "pistol", "skeet", "bhaker"]],
  ["football", ["football", "ifl", "iwl", "saff", "isl", "afc champions"]],
  ["rowing", ["rowing"]],
  ["cricket", ["cricket", "mushtaq", "ranji", "smat", "t20", "vijay hazare", "sooryavanshi"]],
  ["badminton", ["badminton", "lakshya", "sindhu", "satwik", "chirag", "guwahati masters"]],
  ["wrestling", ["wrestl"]],
  ["tennis", ["tennis", "itf", "challenger"]],
  ["hockey", ["hockey"]],
  ["basketball", ["basketball"]],
  ["kabaddi", ["kabaddi"]],
  ["boxing", ["boxing"]],
  ["weightlifting", ["weightlift", "iwf", "mirabai"]],
  ["archery", ["archery", "sheetal"]],
  ["golf", ["golf"]],
  ["gymnastics", ["gymnast"]],
  ["squash", ["squash"]],
  ["rugby-sevens", ["rugby"]],
  ["aquatics", ["swim", "aquatics", "diving"]],
  ["triathlon", ["triathlon", "ironman"]],
  ["athletics", ["athlet", "javelin", "marathon", "steeplechase", "sprinter", "relay"]],
  ["judo", ["judo"]],
  ["cycling", ["cycl"]],
  ["sailing", ["sailing"]],
  ["fencing", ["fencing"]],
  ["karate", ["karate"]],
  ["taekwondo", ["taekwondo"]],
  ["canoeing", ["canoe", "kayak"]],
  ["equestrian", ["equestrian"]],
  ["handball", ["handball"]],
  ["netball", ["netball"]],
  ["bowls", ["bowls"]],
  ["boccia", ["boccia"]],
  ["goalball", ["goalball"]],
  ["wheelchair-rugby", ["wheelchair rugby"]],
  ["powerlifting", ["powerlifting"]],
  ["baseball", ["baseball"]],
  ["softball", ["softball"]],
  ["esports", ["esports", "e-sports"]],
  ["ju-jitsu", ["ju-jitsu", "jujitsu"]],
  ["kurash", ["kurash"]],
  ["mixed-martial-arts", ["mixed martial", "mma"]],
  ["padel", ["padel"]],
  ["sepak-takraw", ["sepak"]],
  ["teqball", ["teqball"]],
  ["wushu", ["wushu"]],
  ["breaking", ["breaking"]],
  ["skateboarding", ["skateboard"]],
  ["sport-climbing", ["sport climbing", "climbing"]],
  ["surfing", ["surfing"]],
  ["modern-pentathlon", ["pentathlon"]],
];

/* Stories that map to no single board sport, however result-shaped:
 * multi-sport round-ups (the Gymnasiade is NOT gymnastics — and its
 * published 20-medal total is the wrong one, so it must never card),
 * and sports the board does not carry. */
const NON_BOARD_STORY = /gymnasiade|youth olympics|rollball|snooker|karting|\bf4\b|motorsport|kho kho/;

/** The board sport a story belongs to, or null (no card). */
export function classifyBoardSport(article: Pick<Article, "slug" | "title">): string | null {
  const t = `${article.slug} ${article.title}`.toLowerCase();
  if (NON_BOARD_STORY.test(t)) return null;
  for (const [key, keywords] of BOARD_SPORT_KEYWORDS) {
    if (keywords.some((k) => t.includes(k))) return key;
  }
  return null;
}

const NON_RESULT_STORY =
  /\belected\b|\bpresident\b|athlete of the year|shooter of the year|sportsperson of the year|\bhonours\b|\btoisa\b|\bdrawn\b|\bgrouped\b|\bsquad\b|\bpreview\b|\bnomination|\btrade\b|\bauction\b|\bappointed\b|\bannounces?\b|\bto host\b|\bbid\b/;
const RESULT_VERB =
  /\b(beat|beats|beaten|win|wins|won|lose|loses|lost|draw|draws|claim|claims|clinches|clinch|seals|lift|lifts|edges|stuns|upset|upsets|thrash|thrashes|sweep|sweeps|retain|retains|reach|reaches|storm|triumph|triumphs|down|downs|defends|defended|take|takes|took)\b/i;

/** Does the story report a result (scores only — never a fixture,
 * preview, draw, squad, award or election)? */
export function isBoardResultStory(article: Pick<Article, "slug" | "title">): boolean {
  const t = `${article.slug} ${article.title}`.toLowerCase();
  if (NON_BOARD_STORY.test(t)) return false;
  if (NON_RESULT_STORY.test(t)) return false;
  const title = article.title ?? "";
  if (extractScoreline(title) !== null) return true;
  if (RESULT_VERB.test(title)) return true;
  if (/\b\d+\s+(medals?|golds?|titles?|records?)\b/i.test(title)) return true;
  if (/\b(finish|finishes|finished)\s+(first|second|third|fourth|fifth|sixth|\d+(st|nd|rd|th))\b/i.test(title)) return true;
  if (/\bnational records?\b/i.test(title)) return true;
  return false;
}

/** The date a story counts as for card ordering. A wire row for a
 * shipped story carries its (re)publish date, which can post-date
 * genuinely newer results for the same sport; the shipped story's
 * own date is the result's date, so it wins when the slug is known.
 * A wire-only story counts on its published date. */
const SHIPPED_BY_SLUG = new Map(ARTICLES.map((a) => [a.slug, a]));
export function boardStoryDate(article: Article): string {
  return SHIPPED_BY_SLUG.get(article.slug)?.date ?? article.date;
}

/** Stories newest first by result date; same-date ties keep the
 * set's own order (wire first on the page, ARTICLES array order in
 * the shipped set — the standing same-date rule). */
function orderedByStoryDate(articles: readonly Article[]): Article[] {
  return [...articles].sort((a, b) => {
    const da = boardStoryDate(a);
    const db = boardStoryDate(b);
    return da < db ? 1 : da > db ? -1 : 0;
  });
}

export interface LatestResultStory {
  article: Article;
  sport: string;
  /** The result date (boardStoryDate — shipped date wins). */
  date: string;
}

/** The single latest result story in a story set (v1.4.207 — the
 * homepage essentials circle). Same classifier, result detector
 * and shipped-date guard as the cards: elections, awards, squads,
 * previews and multi-sport wraps never qualify, and a re-published
 * shipped story counts on its shipped date. Null when the set
 * carries no qualifying result. */
export function latestResultStory(articles: readonly Article[]): LatestResultStory | null {
  for (const article of orderedByStoryDate(articles)) {
    if (!isBoardResultStory(article)) continue;
    const sport = classifyBoardSport(article);
    if (sport) return { article, sport, date: boardStoryDate(article) };
  }
  return null;
}

/** The latest result story per board sport in a story set. Latest
 * by story date; same-date ties keep the set's own order (wire
 * first on the page, ARTICLES array order in the shipped set — the
 * standing same-date rule). */
export function latestResultBySport(articles: readonly Article[]): Map<string, Article> {
  const ordered = orderedByStoryDate(articles);
  const latest = new Map<string, Article>();
  for (const article of ordered) {
    if (!isBoardResultStory(article)) continue;
    const sport = classifyBoardSport(article);
    if (sport && !latest.has(sport)) latest.set(sport, article);
  }
  return latest;
}

const CURATED_SPECS: BoardSpec[] = [...RESULT_SPECS, ...RESULT_SPECS_200];

/** A generated card for a selected story with no curated copy: the
 * story's own title, the scoreline extracted from that title (never
 * invented — absent when the title carries none), the competition
 * named in the title/dek where one is named, else the sport label,
 * and the story's own dek as the detail. */
function generatedCard(sport: string, article: Article): BoardItem {
  const score = extractScoreline(article.title) ?? undefined;
  return {
    id: `auto-${sport}-${article.slug}`,
    kind: "result",
    sport,
    date: boardStoryDate(article),
    title: article.title,
    ...(score ? { score } : {}),
    event: extractCompetition(article.title, article.dek ?? null) ?? sportLabel(sport),
    detail: (article.dek ?? "").trim(),
    slug: article.slug,
  };
}

export function buildBoard(articles: Article[]): BoardItem[] {
  const out: BoardItem[] = [];
  for (const [sport, article] of latestResultBySport(articles)) {
    const curated = CURATED_SPECS.filter((s) => s.slug === article.slug && s.sport === sport);
    if (curated.length > 0) {
      for (const spec of curated) {
        out.push({ ...spec, date: boardStoryDate(article), slug: spec.slug });
      }
    } else {
      out.push(generatedCard(sport, article));
    }
  }
  // Results newest first; same-date cards keep curated spec order
  // (the 194 model cards first, then the 200 cards — the order the
  // board has always rendered), generated cards after curated ones.
  const specOrder = new Map(CURATED_SPECS.map((s, i) => [s.id, i]));
  return out.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return (specOrder.get(a.id) ?? CURATED_SPECS.length) - (specOrder.get(b.id) ?? CURATED_SPECS.length);
  });
}

/** The board, built from the shipped Desk articles. */
export const BOARD_ITEMS: BoardItem[] = buildBoard(ARTICLES);

export function boardResults(items: BoardItem[] = BOARD_ITEMS): BoardItem[] {
  return items.filter((i) => i.kind === "result");
}

/* v1.4.200: the board carries results only, so there is no
 * fixture helper any more — the old fixture-list helper is deleted,
 * not stubbed. Any caller that needs "no fixtures" asserts
 * BOARD_ITEMS directly. */

/** Per-sport board counts (results only, v1.4.200). Empty sports read 0. */
export function boardCountsBySport(items: BoardItem[] = BOARD_ITEMS): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const s of BOARD_SPORTS) counts[s.key] = 0;
  for (const item of items) counts[item.sport] = (counts[item.sport] ?? 0) + 1;
  return counts;
}

/* ------------------------------------------------------------------ */
/* World Chess Championship lens                                       */
/* ------------------------------------------------------------------ */

/* LENS SOURCE — read before changing these numbers.
 *
 * The final state (7.5–5.5) is now IN the tree: the Desk story
 * sindarov-draws-game-13-beats-gukesh-world-chess-champion-2026
 * (11 Dec, panel record id 213) is backfilled into ARTICLES, and the
 * chess model card above reads from it. The lens still carries the
 * numbers as a hardcoded verified state (same precedent as the
 * hardcoded verified Test scores in home-f1.tsx) because the board
 * module cannot derive a match score from a single story.
 *
 * Game 12 (7–5) was panel id 173, published 9 Dec 2026
 * ("Sindarov beats Gukesh in Game 12"), cross-checked 9 Dec 2026
 * against independent reporting — Firstpost ("Game 12 triumph puts
 * Sindarov one draw away from world title win"), Deccan Herald
 * ("Sindarov beats Gukesh on birthday to lead 7-5"), The Tribune
 * ("Sindarov crushes Gukesh in Game 12") — which agree: Sindarov
 * won Game 12 in 33 moves with the black pieces, on his 21st
 * birthday, to lead 7–5 with two games left. The Game 13 result
 * (draw in 69 moves, 10 Dec) is panel id 213, published 11 Dec
 * 2026. If that panel record is ever withdrawn, the lens must
 * fall back to the 7–5 Game 12 state and Game 13 "awaiting result".
 *
 * Game 13/14 dates and times are from the FIDE Regulations for the
 * World Championship Match 2026 (doc.fide.com): 9 Dec rest day,
 * 10 Dec 3:00 pm Round 13, 11 Dec 3:00 pm Round 14, 12 Dec tie-break
 * (time TBD) and closing ceremony. 3:00 pm Geneva (CET) is 7:30 pm IST
 * and 10:00 pm SGT. The design's "10:00 pm SGT" Game 12 time had no
 * tree source; the Game 13 time above is the published schedule, not
 * the design's number carried over.
 */
export const WCC_LENS = {
  sindarov: 7.5,
  gukesh: 5.5,
  firstTo: 7.5,
  game12: {
    label: "Game 12 · Tue 8 Dec",
    result: "Sindarov beat Gukesh in 33 moves",
    detail: "Sindarov, with the black pieces, won on his 21st birthday to restore a two-point lead.",
  },
  nextGame: {
    label: "Game 13 · Thu 10 Dec, 7:30 pm IST",
    detail: "Drawn in 69 moves in about five and a half hours — Sindarov takes the World Chess Championship 7.5–5.5, becoming the first Uzbek world champion.",
  },
  game14: {
    label: "Game 14 · Fri 11 Dec, 7:30 pm IST, if needed",
    detail: "Not played — Sindarov had already reached 7.5 points after Game 13.",
  },
  tiebreak: {
    label: "Tiebreaks · Sat 12 Dec — not needed",
    detail: "No tiebreaks were played — the match was decided 7.5–5.5 in Game 13. Closing ceremony the same day.",
  },
  sourceNote:
    "Scores: Desk story for Game 11 (6–5), panel id 173, published 9 Dec 2026, for the Game 12 result (7–5), and panel id 213, published 11 Dec 2026, for the Game 13 draw (7.5–5.5), cross-checked against Firstpost, Deccan Herald and The Tribune. Schedule: FIDE Regulations for the World Championship Match 2026.",
} as const;

/* Published Game 13/14 start instants (FIDE Regulations: 3:00 pm
 * Geneva CET = 7:30 pm IST = 10:00 pm SGT). The WCC_LENS labels
 * above stay the IST renderings (pinned by v1-4-194.test.ts);
 * these instants drive the zone-aware renderings (v1.4.196). */
export const WCC_GAME13_STARTS_AT = "2026-12-10T19:30:00+05:30";
export const WCC_GAME14_STARTS_AT = "2026-12-11T19:30:00+05:30";

/** The lens's next-game / Game 14 label in the chosen zone:
 * "Game 13 · Thu 10 Dec, 7:30 pm IST" in IST (byte-identical to
 * WCC_LENS.nextGame.label), "… 10:00 pm SGT" in SGT, the local
 * equivalent under Local. The tiebreak was not needed, so it has no
 * zone-aware label — its label stays "not needed". */
export function wccGameLabel(game: 13 | 14, zone: McZone): string {
  if (game === 13) return `Game 13 · ${dayLabel("2026-12-10")}, ${formatFixtureTime(WCC_GAME13_STARTS_AT, zone)}`;
  return `Game 14 · ${dayLabel("2026-12-11")}, ${formatFixtureTime(WCC_GAME14_STARTS_AT, zone)}, if needed`;
}

/* ------------------------------------------------------------------ */
/* Trend web — counts, not scores                                      */
/* ------------------------------------------------------------------ */

/* The design's trend scores and deltas cannot be
 * computed from any tree data, so they are NOT ported. Each topic's
 * score here is its count of Desk stories in the rolling 7-day
 * window (trendWindow — ending on the newest story date; 5–11 Dec
 * 2026 on today's shipped set), and the section is labelled
 * "Stories this week". Counts are computed from the merged stories
 * by the predicates below; the expected values are pinned by
 * tests/unit/v1-4-194.test.ts. */
export interface TrendTopic {
  id: string;
  label: string;
  kind: "athlete" | "team" | "event" | "moment" | "sport";
  blurb: string;
  boardIds: string[];
  match: (a: Article) => boolean;
}

const slugHas = (...words: string[]) => (a: Article) => words.some((w) => a.slug.includes(w));

export const TREND_SPECS: TrendTopic[] = [
  { id: "gukesh", label: "Gukesh Dommaraju", kind: "athlete", blurb: "A 68-move Game 11 win, then a 33-move Game 12 loss and a 69-move Game 13 draw that ended his title defence 7.5–5.5.", boardIds: ["chess-final"], match: slugHas("gukesh") },
  { id: "chess", label: "Chess title race", kind: "event", blurb: "Sindarov takes the title 7.5–5.5 after a 69-move Game 13 draw — the first Uzbek world champion.", boardIds: ["chess-final"], match: (a) => slugHas("gukesh", "sindarov")(a) },
  { id: "sindarov", label: "Javokhir Sindarov", kind: "athlete", blurb: "The challenger drew Game 13 in 69 moves to take the title 7.5–5.5, becoming the first Uzbek world champion.", boardIds: ["chess-final"], match: slugHas("sindarov") },
  /* v1.4.201: the wrestling card is now the 10-gold Greco sweep, so
   * the topic's label and blurb move with it. The id "w30" is KEPT
   * for share-URL stability (?btrend=w30 still resolves); it no
   * longer describes the count. */
  { id: "w30", label: "10 Greco-Roman golds", kind: "moment", blurb: "India swept all 10 senior Greco-Roman golds at the Commonwealth Wrestling Championships.", boardIds: ["cwg-wrestling-greco"], match: slugHas("wrestling") },
  { id: "row", label: "India's 15 rowing medals", kind: "moment", blurb: "Two gold, seven silver and six bronze at the Asian U19 and U23 Championships.", boardIds: ["rowing-pune"], match: slugHas("rowing") },
  /* v1.4.201: the PVL card is now the Day 9 thriller. v1.4.206:
   * the blurb no longer pins a count or a day — the window rolls. */
  { id: "pvl", label: "Prime Volleyball League", kind: "sport", blurb: "Desk stories this week, including the Day 9 five-set thriller in Ahmedabad.", boardIds: ["auto-volleyball-pvl-day-13-mumbai-meteors-beat-telugu-black-hawks-2026"], match: slugHas("pvl") },
  { id: "ish", label: "Isharani Baruah", kind: "athlete", blurb: "A maiden Super 100 title after beating Tanvi Sharma in straight games.", boardIds: ["auto-badminton-lakshya-beats-lanier-world-tour-finals-semi-finals-sindhu-signs-off-win-2026"], match: slugHas("isharani") },
  /* v1.4.201: the shooting card is now the rifle Nationals golds.
   * v1.4.206: the blurb no longer pins a count — the window rolls. */
  { id: "shoot", label: "Shooting", kind: "sport", blurb: "Desk stories this week, led by the rifle Nationals golds and Simranpreet's silver in Rome.", boardIds: ["auto-shooting-mane-sakshi-sheoran-aashima-mixed-team-golds-shooting-nationals-2026"], match: (a) => /pistol|rifle|skeet|shooting/.test(a.slug) },
  { id: "tt", label: "India 8–7 Sweden", kind: "moment", blurb: "A one-point placement win sealed 13th position at the Mixed Team World Cup.", boardIds: ["ittf-sweden"], match: slugHas("sweden") },
];
/* v1.4.201 — five topics dropped with the refresh, because their
 * board card is gone and a trend with no card filters the board to
 * nothing: Baroda (the SMAT final is no longer the cricket card),
 * Simranpreet (no Rome-silver card any more), Kolkata Thunderbolts
 * and Chennai Blitz (no Day 8 cards any more), Chanmari FC (no
 * Chanmari card any more). Their window stories still exist — the
 * counts are unchanged — but the web is board-linked by design, so
 * a topic that cannot filter the board does not render. Old
 * ?btrend= links to a dropped id now resolve to no filter (the full
 * board) instead of an empty one — see agent.tsx. */

export interface TrendTopicWithCount extends TrendTopic {
  count: number;
}

/** Topics ranked by their Desk-story count in the rolling window
 * (ties keep design order). v1.4.206: the window ends on the newest
 * story date in the set, so the counts roll with publishing. */
export function trendTopics(articles: Article[] = ARTICLES): TrendTopicWithCount[] {
  const window = trendWindow(articles);
  const windowed = window
    ? articles.filter((a) => a.date >= window.start && a.date <= window.end)
    : [];
  const ranked = TREND_SPECS.map((t) => ({ ...t, count: windowed.filter(t.match).length }));
  return ranked.sort((a, b) => b.count - a.count);
}

/* ------------------------------------------------------------------ */
/* Shareable board URLs (v1.4.195)                                     */
/* ------------------------------------------------------------------ */

/* The page already syncs the News sport (?sport=) and view tab
 * (?tab=) to the URL; the board state gets its own params so a
 * shared link restores the exact board view — e.g. shooting results
 * filtered to Simranpreet. The names cannot collide with the page
 * params: btab / bsport / btrend. Unknown values fall back to the
 * defaults, never to a broken view. */
/* v1.4.200: the "f" (Fixtures) board tab is gone with the fixture
 * cards — the board is results only, so a fixtures filter would
 * always be empty. Old ?btab=f links fall back to "all". */
export type BoardTab = "all" | "saved" | "you" | "r";
const BOARD_TAB_VALUES: BoardTab[] = ["all", "saved", "you", "r"];
export function parseBoardTab(value: string | null): BoardTab {
  return value !== null && (BOARD_TAB_VALUES as string[]).includes(value) ? (value as BoardTab) : "all";
}
export function parseBoardSport(value: string | null): string {
  if (value === null || value === "all") return "all";
  // v1.4.199: BOARD_SPORTS is the same 53-entry set as
  // FILTER_SPORTS, so one list covers every board sport.
  return FILTER_SPORTS.some((s) => s.key === value) ? value : "all";
}
export function parseBoardTrendId(value: string | null): string | null {
  if (value === null) return null;
  return TREND_SPECS.some((t) => t.id === value) ? value : null;
}
export interface BoardShareState {
  boardTab: BoardTab;
  boardSport: string;
  trendId: string | null;
}
export function parseBoardShare(search: string): BoardShareState {
  const params = new URLSearchParams(search);
  return {
    boardTab: parseBoardTab(params.get("btab")),
    boardSport: parseBoardSport(params.get("bsport")),
    trendId: parseBoardTrendId(params.get("btrend")),
  };
}
/** Serialises non-default board state to a query string ("" when all default). */
export function boardShareQuery(state: BoardShareState): string {
  const params = new URLSearchParams();
  if (state.boardTab !== "all") params.set("btab", state.boardTab);
  if (state.boardSport !== "all") params.set("bsport", state.boardSport);
  if (state.trendId) params.set("btrend", state.trendId);
  return params.toString();
}

/* ------------------------------------------------------------------ */
/* Standings and medals — India rows only                              */
/* ------------------------------------------------------------------ */

/* The design's non-India rows have no tree source (rowing Japan /
 * China / Uzbekistan; wrestling South Africa / Canada; ITTF China 1st
 * and Chinese Taipei 12th), so they are NOT rendered. Each table shows
 * the verified India row only and is labelled a partial table. The
 * ITTF "2W/0L" is dropped: it is only the placement mini-stage; the
 * honest tournament record is 5 wins, 6 losses from 11 ties. */
export interface StandingTable {
  title: string;
  note: string;
  columns: string[];
  rows: (string | number)[][];
}

export const STANDING_TABLES: StandingTable[] = [
  {
    title: "Asian Rowing Championships: medal table",
    note: "India's row only — the full table is not published on this board. 17 nations took part.",
    columns: ["G", "S", "B", "Total"],
    rows: [["5", "India", 2, 7, 6, 15]],
  },
  {
    title: "Commonwealth Wrestling: medal table",
    note: "India's row only — the full table is not published on this board. Freestyle 20 gold, 18 silver, 2 bronze; Greco-Roman 10 gold, 9 silver.",
    columns: ["G", "S", "B", "Total"],
    rows: [["1", "India", 30, 27, 2, 59]],
  },
  {
    title: "ITTF Mixed Team World Cup: final positions",
    note: "India's row only — the full table is not published on this board. Tournament record 5 wins, 6 losses from 11 ties.",
    columns: ["W", "L"],
    rows: [["13", "India", 5, 6]],
  },
];

/* ------------------------------------------------------------------ */
/* Final placings (all four verified verbatim)                         */
/* ------------------------------------------------------------------ */

export const FINAL_PLACINGS: { big: string; unit: string; title: string; detail: string }[] = [
  { big: "13", unit: "of 20", title: "ITTF Mixed Team World Cup", detail: "India, Chengdu. Beat Sweden 8–7 in the 13th–14th playoff." },
  { big: "5", unit: "of 17", title: "Asian Rowing Championships", detail: "India, Pune. 15 medals: 2 gold, 7 silver, 6 bronze." },
  { big: "1", unit: "champions", title: "Syed Mushtaq Ali Trophy", detail: "Baroda beat Andhra by 7 wickets. Third title, first since 2013–14." },
  { big: "30", unit: "golds", title: "Commonwealth Wrestling", detail: "India, Polokwane. All 30 senior golds, 59 medals overall." },
];

/* ------------------------------------------------------------------ */
/* Record book — wording fixes applied (recon §6)                      */
/* ------------------------------------------------------------------ */

/* Neeru Dhanda: the tree says "Asian record", not "Asian Games
 * record", and no tree source supports "first Indian woman to win an
 * individual Asian Games shotgun gold" — that clause is dropped.
 * Gukesh: Game 13 took 69 moves, the longest game of the match
 * (v1.4.202 replaces the Game 11 68-move entry); the match is
 * classical per the FIDE regulations, so "classical match" is the
 * honest frame. Pant: the tree claim is "first Indian wicketkeeper"
 * to score Test hundreds in all four SENA countries — kept.
 * Simranpreet: "defending champion" is the story's own wording;
 * "in Doha" is unsourced and dropped. */
export const RECORD_BOOK: string[] = [
  "Neeru Dhanda won women's trap gold at Aichi-Nagoya 2026 with 28, an Asian record — and took mixed trap team gold with Kynan Chenai on 34, also an Asian record. She was joint-top qualifier with Ray Bassil (Qatar) on 118, a Games qualification record.",
  "Game 13 took 69 moves, the longest game of the classical World Championship match, and ended in a draw that gave Sindarov the title 7.5–5.5.",
  "Baroda's Syed Mushtaq Ali Trophy title is their third and their first since 2013–14.",
  "India won all 30 senior golds at the Commonwealth Wrestling Championships in Polokwane, 59 medals overall.",
  "Rishabh Pant is the first Indian wicketkeeper to score Test centuries in all four SENA countries: South Africa, England, New Zealand and Australia.",
  "Simranpreet Kaur Brar reached the Rome final as defending champion.",
];

/* ------------------------------------------------------------------ */
/* Next six days — now dynamic (v1.4.199)                              */
/* ------------------------------------------------------------------ */

/* The hardcoded NEXT_SIX_DAYS constant (six days from 8 Dec 2026,
 * "Today"/"Tomorrow" frozen) is deleted. The panel is built at
 * runtime in client/src/lib/match-centre-schedule.ts:
 * buildSixDaySchedule(today, directoryEvents) — six days from the
 * visitor's IST date, entries from verified directory events plus
 * the explicit MARQUEE_SCHEDULE (WCC games, BWF Finals window).
 * The old static panel's exclusions still hold there: items the
 * design claimed without a source — ISF Gymnasiade closing, India
 * women v South Africa Test in Gqeberha, both ISL 9 Dec fixtures,
 * BWF semi-final/final dates, Sindhu v Chen Yufei / Lakshya v
 * Vitidsarn as openers — are NOT rendered. Only the WCC games carry
 * published start times; every other line is dates only. */

/* ------------------------------------------------------------------ */
/* Top stories — computed, not hardcoded                               */
/* ------------------------------------------------------------------ */

/* The Desk stories dated `today` (BOARD_TODAY by default — 9 Dec
 * 2026, twenty stories since the v1.4.196 backfill), lead story (the
 * chess story, the hero's biggest story) first, the rest in Desk
 * order. v1.4.198: `today` is a parameter so the page can drive it
 * from the derived snapshot date instead of the pinned constant. */
export function topStories(articles: Article[] = ARTICLES, today: string = BOARD_TODAY): Article[] {
  const todays = articles.filter((a) => a.date === today);
  const lead = todays.find((a) => a.slug.includes("gukesh"));
  const rest = todays.filter((a) => a !== lead);
  return lead ? [lead, ...rest] : rest;
}

/* ------------------------------------------------------------------ */
/* Desk signals                                                        */
/* ------------------------------------------------------------------ */

/* A signal is a count computed live from a stated source — never a
 * guess. Only "Verified results" is tree-grounded here: 1 Desk story
 * dated 11 Dec, 64 in the rolling 7-day window ending 11 Dec
 * (5–11 Dec 2026 on today's shipped set). "Fixtures awaiting result"
 * and "Times unpublished" are NOT shown as 0s: the December fixture
 * feed is empty, so a 0 would imply a clean bill of health rather
 * than an empty feed. "Held for review" is genuinely 0 (no
 * quarantine rows exist). Saved / followed are per-visitor
 * localStorage counts, 0 by default. */
/* v1.4.198: `today` is a parameter so the page can drive it from
 * the derived snapshot date instead of the pinned constant.
 * v1.4.206: the week count is the rolling window ending on `today`,
 * the same window the trend web counts. */
export function deskSignals(articles: Article[] = ARTICLES, today: string = BOARD_TODAY): { today: number; week: number } {
  const window = trendWindowEnding(today);
  return {
    today: articles.filter((a) => a.date === today).length,
    week: articles.filter((a) => a.date >= window.start && a.date <= window.end).length,
  };
}

/* ------------------------------------------------------------------ */
/* Coverage range — derived, never hardcoded (v1.4.201)                */
/* ------------------------------------------------------------------ */

/* The board's coverage range: the min–max story dates of the merged
 * Desk stories the board's counts are drawn from — the rolling
 * trend window ending on `today` (the derived snapshot date).
 * Both ends come from the data: a newer Desk story moves the end,
 * and with it the rail date, because both derive from the same
 * newest story date; the start rolls with the window. The 2023
 * Hangzhou benchmark story is outside the set by construction —
 * the board's counts never covered it, so the range never reaches
 * back to it. Returns null when the set is empty (the page then
 * falls back to the trend-window label). Today: 5–11 Dec 2026
 * (64 stories in the rolling window). */
export function boardCoverageRange(
  articles: readonly Article[] = ARTICLES,
  today: string = BOARD_TODAY,
): { start: string; end: string } | null {
  const window = trendWindowEnding(today);
  let start = "";
  let end = "";
  for (const a of articles ?? []) {
    const d = a?.date;
    if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
    if (d < window.start || d > today) continue;
    if (!start || d < start) start = d;
    if (!end || d > end) end = d;
  }
  if (!start || !end) return null;
  return { start, end };
}

/** The trend web's rolling window, rendered from the story set the
 * web counts (v1.4.206 — the badge changes automatically with
 * publishing). The page passes the merged stories; the shipped set
 * is the default. Empty set -> "" (the badge then reads just
 * "Stories this week · "). */
export function trendWindowLabel(articles: readonly Article[] = ARTICLES): string {
  const window = trendWindow(articles);
  return window ? coverageRangeLabel(window.start, window.end) : "";
}

/* ------------------------------------------------------------------ */
/* Board-only answers — scored matching (v1.4.195)                     */
/* ------------------------------------------------------------------ */

/* Answers are assembled from this board's data only. Returns null
 * when the board does not cover the question, so the UI can say so
 * honestly instead of inventing an answer.
 *
 * Matching is SCORED, not first-match: every candidate carries
 * weighted terms, the question scores against each candidate, and
 * the highest score wins (ties fall back to the table order below,
 * which is the previous if-chain order). Weights are specificity:
 * 6 for an exact game reference ("game 12"), 4 for a distinctive
 * sport / athlete / event / phrase term, 3 for a topical word that
 * used to answer on its own ("medals", "tuesday", "tonight"), 2 for
 * a chess name on its own, 1 for a generic word ("won", "result").
 * A term is counted once, longest first, and its span is blanked
 * out so "medals" cannot also count as "medal" — that double-count
 * is what let the generic medals branch beat the shooting branch
 * on "which shooting medals did India win". A question scoring
 * below 3 answers nothing: a lone generic word ("won", "result")
 * is not a question the board can answer. The answer strings are
 * unchanged from the if-chain (verbatim); only the matching
 * changed. Two known consequences of scoring over first-match:
 * a sport-specific branch now beats the generic medals branch
 * ("rowing medals" answers rowing, not the medals round-up), and
 * a bare two-name chess query ("gukesh sindarov") now answers
 * Game 12 instead of nothing. */
export interface BoardAnswerCandidate {
  terms: [string, number][];
  answer: string;
}

const BOARD_ANSWERS: BoardAnswerCandidate[] = [
  { terms: [["game 12", 6], ["game12", 6], ["gukesh", 2], ["sindarov", 2], ["chess", 2], ["12", 1], ["twelve", 1], ["yesterday", 1], ["result", 1], ["won", 1], ["lost", 1], ["happen", 1]], answer: "Game 12: Sindarov beat Gukesh in 33 moves on Tuesday 8 Dec, on his 21st birthday, to lead 7–5. The match is over: Sindarov drew Game 13 in 69 moves on Thu 10 Dec to take the title 7.5–5.5, the first Uzbek world champion. Game 14 was not played." },
  { terms: [["game 13", 6], ["game13", 6], ["next game", 4], ["next chess", 4], ["when is the next", 4]], answer: "Game 13 was drawn in 69 moves in about five and a half hours on Thu 10 Dec — Sindarov takes the World Chess Championship 7.5–5.5, becoming the first Uzbek world champion. Game 14 was not played and no tiebreaks were needed." },
  { terms: [["won medals", 4], ["medals", 3], ["medal", 3], ["podium", 3]], answer: "On this board: Aishwary Pratap Singh Tomar won the senior men's 50m rifle 3P gold at Nationals with 358.9, and Vedant Waghmare the junior gold with 349.2; India won 15 rowing medals in Pune (2 gold, 7 silver, 6 bronze, fifth overall); and India swept all 10 senior Greco-Roman golds in Polokwane (10 gold, 9 silver)." },
  { terms: [["this week", 4], ["what is next", 4], ["what's next", 4], ["next six", 4], ["coming up", 3], ["schedule", 3], ["plan", 3], ["watch", 3]], answer: "This week: the BWF World Tour Finals run 9–13 Dec in Hangzhou (Sindhu in Group A, Lakshya in Group B); Sindarov drew Game 13 in 69 moves on Thu 10 Dec to take the World Chess Championship 7.5–5.5 — Game 14 was not played. The Pune and Goa marathons are Sun 13 Dec." },
  { terms: [["who won what", 4], ["tuesday", 3]], answer: "On Tue 8 Dec the Desk reported six results: Gukesh's Game 11 win over Sindarov (68 moves); Kolkata 3–0 Delhi and Chennai 3–2 Mumbai in the Prime Volleyball League; Simranpreet's Rome pistol silver; Chanmari 3–2 Nagaland United; and India's 15 rowing medals in Pune." },
  /* v1.4.201: the PVL, shooting, wrestling, cricket and football
   * branches move with the refreshed cards. The old teams' terms
   * (Kolkata, Chennai Blitz, Mumbai Meteors, Simranpreet, Rome,
   * Esha, Baroda, SMAT, Andhra, Chanmari, Nagaland) are dropped, not
   * re-pointed: those results are no longer on the board, so a
   * question about them now answers nothing instead of answering
   * with another team's result. The Tuesday-8-Dec branch below is
   * history, not a card, so it stays verbatim. */
  { terms: [["goa", 4], ["telugu", 4], ["pvl", 4], ["volleyball", 4], ["day 9", 4]], answer: "Prime Volleyball League, Day 9 (9 Dec): Goa Guardians beat Telugu Black Hawks 3–2 (14–16, 15–13, 14–16, 16–14, 15–9), rallying twice after Telugu took the lead. Aravindhan was named most valuable player." },
  { terms: [["shooting", 4], ["rifle", 4], ["nationals", 4], ["tomar", 4], ["waghmare", 4]], answer: "69th National Shooting Championship, Pune: Aishwary Pratap Singh Tomar won the senior men's 50m rifle 3P gold with 358.9, 2.5 clear of Rudrankksh Patil on 356.4; Vedant Waghmare won the junior gold with 349.2." },
  { terms: [["rowing", 4], ["pune", 4]], answer: "Asian U19 & U23 Rowing Championships, Pune: India finished with 15 medals — 2 gold, 7 silver, 6 bronze — fifth overall of 17 nations. Both golds came in the U23 men's eight and the U23 men's lightweight quadruple sculls." },
  { terms: [["wrestling", 4], ["polokwane", 4], ["greco", 4], ["10 gold", 4]], answer: "Commonwealth Wrestling Championships, Polokwane: India swept all 10 senior Greco-Roman golds — 10 gold, 9 silver. Sunil Kumar (87kg) and Nitesh Siwach (97kg) won all four of their bouts by technical superiority." },
  { terms: [["cricket", 4], ["blind", 4], ["nepal", 4], ["sweep", 4], ["visually impaired", 4]], answer: "Women's T20 Cricket Series for the Visually Impaired, Gurugram: India Women beat Nepal by six wickets in the fifth T20I to complete a 5–0 sweep. Sunita Srathe struck an unbeaten 57 off 50 chasing 129." },
  { terms: [["badminton", 4], ["guwahati", 4], ["isharani", 4], ["tanvi", 4], ["bwf", 4], ["sindhu", 4], ["lakshya", 4]], answer: "Guwahati Masters women's final (Sun 6 Dec): Isharani Baruah beat Tanvi Sharma 21–15, 21–12 for her maiden Super 100 title. The BWF World Tour Finals run 9–13 Dec in Hangzhou: Sindhu is in Group A with Yamaguchi, Chen Yufei and Chochuwong; Lakshya is in Group B with Vitidsarn, Lanier and Antonsen." },
  { terms: [["table tennis", 4], ["ittf", 4], ["sweden", 4], ["chengdu", 4]], answer: "ITTF Mixed Team World Cup, Chengdu: India beat Sweden 8–7 in the 13th–14th place playoff to finish 13th of 20 teams — a five-win campaign from 11 ties, and a second 8–7 win in a day after beating Poland in the morning." },
  { terms: [["football", 4], ["ifl", 4], ["dempo", 4], ["real kashmir", 4], ["gokulam", 4]], answer: "Indian Football League, matchweek 7: Dempo SC beat Rajasthan United 3–0 in Margao, all three goals in the first 23 minutes of the first half. Real Kashmir won 1–0 away at Gokulam Kerala." },
  { terms: [["records", 3], ["record", 3]], answer: "Record book: Neeru Dhanda's 28 in the women's trap is an Asian record; Game 13 took 69 moves, the longest game of the match, and gave Sindarov the title 7.5–5.5; Baroda's third SMAT title is their first since 2013–14; India won all 30 senior wrestling golds; Rishabh Pant is the first Indian wicketkeeper with Test centuries in all four SENA countries." },
  { terms: [["main story", 4], ["what matters", 4], ["biggest", 3], ["headline", 3], ["tonight", 3]], answer: "Biggest story: Sindarov drew Game 13 in 69 moves to take the World Chess Championship 7.5–5.5, the first Uzbek world champion. For India: 15 rowing medals in Pune, all 10 senior Greco-Roman golds in Polokwane, and 50m rifle 3P golds at the National Shooting Championship." },
];

/** Score a lowercased question against one candidate's weighted terms.
 * Terms match longest first and each matched span is blanked out,
 * so overlapping terms ("medals" / "medal", "game 12" / "12")
 * count once, for the longest term that matched. */
export function scoreBoardAnswer(q: string, terms: [string, number][]): number {
  let rest = q;
  let score = 0;
  const sorted = [...terms].sort((a, b) => b[0].length - a[0].length);
  for (const [term, weight] of sorted) {
    const idx = rest.indexOf(term);
    if (idx !== -1) {
      score += weight;
      rest = rest.slice(0, idx) + " ".repeat(term.length) + rest.slice(idx + term.length);
    }
  }
  return score;
}

/** Below this score the board does not answer (a lone generic word is not a question). */
export const BOARD_ANSWER_MIN_SCORE = 3;

/* Zone-aware answer times (v1.4.196): the stored answer strings
 * above keep their IST renderings, and answerBoardQuestion rewrites
 * the Game 13 time fragments from the published instant when a
 * non-IST zone is asked for — so the strings are never typed twice
 * and the IST default is byte-identical. The dual "7:30 pm IST
 * (10:00 pm SGT)" fragment is replaced whole: under SGT or Local
 * the answer carries the chosen zone's time only, and the selector
 * — not a parenthetical — owns the other zone. "At the same time"
 * (Game 14) is zone-independent and is left alone. */
const GAME13_TIME_DUAL = "7:30 pm IST (10:00 pm SGT)";
const GAME13_TIME_IST = "7:30 pm IST";
function withGame13Time(answer: string, zone: McZone): string {
  if (zone === "IST") return answer;
  const t = formatFixtureTime(WCC_GAME13_STARTS_AT, zone);
  return answer.split(GAME13_TIME_DUAL).join(t).split(GAME13_TIME_IST).join(t);
}

export function answerBoardQuestion(question: string, zone: McZone = "IST"): string | null {
  const q = question.toLowerCase();
  let best: string | null = null;
  let bestScore = 0;
  for (const spec of BOARD_ANSWERS) {
    const s = scoreBoardAnswer(q, spec.terms);
    if (s > bestScore) {
      bestScore = s;
      best = spec.answer;
    }
  }
  return bestScore >= BOARD_ANSWER_MIN_SCORE && best !== null ? withGame13Time(best, zone) : null;
}
/** Deterministic two-sentence summary of the current board view.
 * v1.4.200: the fixture sentence is gone with the fixture cards —
 * the board is results only. Times render in the chosen zone
 * (v1.4.196); the IST default is byte-identical to the stored
 * wording. v1.4.202: the first sentence is the final (Game 13 draw,
 * 7.5–5.5); the Game 13 time no longer renders here — the Game 13
 * result is a board card now, not a fixture in the "Next six days"
 * panel. */
export function summariseBoard(items: BoardItem[], zone: McZone = "IST"): string {
  if (items.length === 0) return "There is nothing in this view to summarise.";
  const results = items.filter((i) => i.kind === "result");
  const names = results.slice(0, 3).map((i) => i.title).join("; ");
  const first = `Biggest story: Sindarov drew Game 13 in 69 moves to take the World Chess Championship 7.5–5.5, the first Uzbek world champion.`;
  const second = results.length > 0
    ? `This view holds ${results.length} verified result${results.length === 1 ? "" : "s"}, including ${names}.`
    : `This view holds no results.`;
  return `${first} ${second}`;
}

/* ------------------------------------------------------------------ */
/* "Live" gating — nothing is labelled Live unless actually in progress */
/* ------------------------------------------------------------------ */

/* v1.4.200: the board's fixture-state helper is deleted with the
 * fixture cards — every board item is a result, status "Final", so
 * no board item can ever be "in progress". The live/starting-soon
 * gating for the fixtures FEED (the Live / Starting soon tabs, fed
 * by /api/fixtures) still lives in client/src/lib/live-state.ts
 * (deriveFixtureState); the ±3h predicate in the design (which
 * flagged a fixture as "Live" up to 3 hours BEFORE it started) is
 * deliberately not reproduced anywhere. */
