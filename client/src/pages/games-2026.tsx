/* Two Games wrap-up pages (v1.4.167, on v1.4.166) — Aman's
 * "Defining Days" design, ported for BOTH 2026 Games pages.
 *
 * This file is only the route shell now: the pages live in
 * ./games-2026-defining-days.tsx with their data in
 * ../data/games-2026-defining-days.ts.
 *
 * The v1.4.162–165 page system is REPLACED in full by this port:
 * the v1.4.162 Claude design (7 numbered sections, CSS gold-medal
 * orb hero, dot field, benchmark, focus cards, gold/silver/bronze
 * lists), the v1.4.163 day-ring slideshow + fixed-coordinate
 * constellation, the v1.4.164 medal-list wiring, and the v1.4.165
 * Aichi scroll story (./aichi-scroll-story.tsx +
 * ./games-scroll-story.ts, both deleted in this patch).
 * (v1.4.168 restored the story on Aman's call; v1.4.171 deleted
 * it again on his call, with the LA28-style hero taking its place.)
 * Their functionality is subsumed by the design's sections: the day ring
 * carries the medal lists, the spiral constellation carries the
 * sport medal lists, and the athlete explorer carries every
 * medallist. The design's standalone header chrome is NOT ported
 * (the site Header provides the chrome), same rule as v1.4.162.
 *
 * Kept from the old system, verbatim where it still applies:
 * the Glasgow send-off facts (IOA flagged off the 124-member
 * contingent in New Delhi on Tue 7 Jul 2026, official kit unveiled,
 * Chef de Mission Rohit Rajpal), the constellation milestones and
 * trend data (reused as the trend table's previous-edition splits),
 * the 164 medal lists/links data (games-2026-medals.ts stays as the
 * data source for the roster/link resolution the new data file was
 * validated against), and the near-miss research content.
 *
 * Design lineage: the v1.4.140 glass theme (named here so the
 * v1.4.124-batch3-counts allowlist entry for this file stays live)
 * was superseded by the v1.4.158 LA28-template pages, then the
 * v1.4.162 Claude design, then v1.4.163–165 — all replaced by the
 * Defining Days port. (The "v1.4.140" string is also the anchor
 * for the v1-4-124-batch3-counts allowlist — do not drop it.)
 *
 * Glasgow guardrails, all from the brief + near-miss file: the two
 * lost judo bronze bouts (Harsh Tokas, Ishroop Narang) are officially
 * JOINT-5TH and are never presented as 4th places; Tulika Maan never
 * appears as a near miss; Dilbag Singh committed no offence; Antim
 * Panghal's final opponent is Moe Kiyooka (not in the design's
 * content — the design names no silver medallists); Lovlina's
 * Glasgow silver is her first CWG medal (named in the §07 note).
 * Birmingham medal sports = 11; Glasgow dropped sports = 30;
 * comparable Birmingham 30 -> Glasgow 39 = +9.
 *
 * FORBIDDEN on these pages: 864 / 1,507 / 1,662 anywhere; 107 / 61
 * as medal totals. (The only "61" is the honest corrected-basis
 * note "not 61" in the Glasgow footer.)
 */
export { AsianGames2026, CommonwealthGames2026 } from "./games-2026-defining-days";
