/**
 * v1.4.191 — the 43 backfilled Desk stories get their ORIGINAL publication
 * dates (Aman, 8 Dec 2026 ~16:41 SGT: "Put the original dates of the news").
 *
 * v1.4.190 dated each story by the panel's published_at, which for ids
 * 143–162 is the 6 Dec RE-publish after the 6 Dec database wipe, not the
 * day the story first went out. Original date = the day the story first
 * went out on the panel (first 201 push). Definition caveat: for two
 * groups the push date and the wire-publish date differ — the four 5 Dec
 * stories were panel-pending on 5 Dec and first went live on the wire
 * 6 Dec 09:41 SGT (batch 2026-12-06T01:41:07Z), and the seven 6 Dec
 * stories were pushed 6 Dec but published by Aman on 7 Dec (~14:54 SGT).
 * Under a wire-publish-date rule this patch would be a no-op; the
 * push-date rule is the one Aman asked for.
 *
 * Evidence per story (full table in PATCH_NOTES §191):
 *  - 5 Dec (4, panel ids 153–156 orig, re-pushed as 130–133): main-chat
 *    5 Dec push confirmations (15:44 and 20:53 SGT) + push_86.py /
 *    push_87.py (5 Dec mtimes) + body weekday evidence (events on
 *    Sat 5 Dec; 5 Dec 2026 is a Saturday).
 *  - 6 Dec (7, panel ids 143–149): push-90 results (6 Dec 09:36 UTC,
 *    ids 143/144/145 as 201s) + push-91 results (6 Dec 13:35 UTC, ids
 *    146–149) + body weekday evidence (events on Sun 6 Dec).
 *  - The other 32 backfilled stories keep their 190 dates; ids 163–172
 *    are first-publication timestamps and were already correct.
 *  - Live API corroboration: the four carry published_at
 *    2026-12-06T01:41:07Z (the re-publish batch), the seven carry
 *    2026-12-07T06:38:01Z — confirming the 190 dates were the
 *    wire-publish timestamps.
 *
 * Data correction only: no UI change, no story removed, no published_at
 * added (content.json ARTICLES carry `date` only — 0 of 172 entries has
 * a published_at key). No corrected date falls before 1 Dec, so the
 * news desk count stays 153 and no story falls into the archive.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");
const CONTENT = JSON.parse(
  fs.readFileSync(path.join(ROOT, "client/src/data/content.json"), "utf8"),
);

/** slug -> [190 date, original date, evidence]. */
const CORRECTIONS: Record<string, [string, string, string]> = {
  // 6 Dec -> 5 Dec (panel ids 153–156 orig, re-pushed as 130–133).
  "calicut-heroes-beat-chennai-blitz-five-set-thriller-pvl-2026": ["2026-12-06", "2026-12-05", "main-chat 5 Dec 15:44 SGT push confirmation + push_86.py (5 Dec mtime)"],
  "rp-singh-elected-hockey-india-president-2026": ["2026-12-06", "2026-12-05", "main-chat 5 Dec push confirmation + push_86.py (5 Dec mtime); body: election announced 'on Saturday'"],
  "tanvi-isharani-all-indian-final-guwahati-masters-2026": ["2026-12-06", "2026-12-05", "main-chat 5 Dec push confirmation + push_87.py (5 Dec mtime); body: semi-finals 'on Saturday'"],
  "india-beat-poland-8-7-ittf-mixed-team-world-cup-2026": ["2026-12-06", "2026-12-05", "main-chat 5 Dec 20:53 SGT push confirmation + push_87.py (5 Dec mtime); body: match 'on Saturday'"],
  // 7 Dec -> 6 Dec (panel ids 143–149).
  "andhra-baroda-smat-final-jitesh-fifty-2026": ["2026-12-07", "2026-12-06", "push-90 results 6 Dec 09:36 UTC (201); body: semis 'on Friday', final 'on Sunday'"],
  "india-beat-sweden-8-7-finish-13th-mixed-team-world-cup-2026": ["2026-12-07", "2026-12-06", "push-90 results 6 Dec 09:36 UTC (201); body: match 'on Saturday'"],
  "gulveer-singh-vithya-ramraj-toisa-2026-athletics-honours": ["2026-12-07", "2026-12-06", "push-90 results 6 Dec 09:36 UTC (201); body: TOISA ceremony 'on Sunday'"],
  "isharani-baruah-beats-tanvi-sharma-guwahati-masters-2026": ["2026-12-07", "2026-12-06", "push-91 results 6 Dec 13:35 UTC (201); body: final 'on Sunday'"],
  "india-u19-women-complete-5-0-sweep-england-2026": ["2026-12-07", "2026-12-06", "push-91 results 6 Dec 13:35 UTC (201); body: sweep completed 'on Sunday'"],
  "india-women-hockey-toisa-team-of-the-year-2026": ["2026-12-07", "2026-12-06", "push-91 results 6 Dec 13:35 UTC (201); body: TOISA award 'on Sunday'"],
  "shlok-ghorpade-wins-mrf-k1000-rally-gubbi-2026": ["2026-12-07", "2026-12-06", "push-91 results 6 Dec 13:35 UTC (201); body: rally won 'on Sunday'"],
};

/** The 32 backfilled stories whose 190 dates stand. */
const UNCHANGED: Record<string, string> = {
  "pvl-season-5-day-8-kolkata-chennai-wins-2026": "2026-12-08",
  "simranpreet-silver-esha-sixth-25m-pistol-final-rome-2026": "2026-12-08",
  "india-15-medals-asian-rowing-championships-pune-2026": "2026-12-08",
  "gukesh-beats-sindarov-world-chess-championship-game-11-2026": "2026-12-08",
  "chanmari-beat-nagaland-united-3-2-hornbill-clash-2026": "2026-12-08",
  "india-bid-four-fih-hockey-world-cups-2027-2030-2026": "2026-12-07",
  "manpreet-singh-most-expensive-hil-auction-2026-27": "2026-12-07",
  "esha-simranpreet-25m-pistol-final-manu-misses-out-rome-2026": "2026-12-07",
  "prema-rawat-replaces-vaishnavi-sharma-india-odi-squad-south-africa-2026": "2026-12-07",
  "sindhu-lakshya-world-tour-finals-draw-hangzhou-2026": "2026-12-07",
  "gukesh-sindarov-draw-world-chess-championship-game-10-2026": "2026-12-07",
  "baroda-beat-andhra-smat-final-third-title-2026": "2026-12-07",
  "kerala-blasters-beat-churchill-brothers-4-1-isl-2026": "2026-12-07",
  "pvl-season-5-day-7-telugu-ahmedabad-wins-2026": "2026-12-07",
  "chennaiyin-beat-northeast-united-3-1-isl-2026": "2026-12-07",
  "india-sweep-10-greco-roman-golds-commonwealth-wrestling-2026": "2026-12-07",
  "mabunda-indian-f4-champion-narola-double-win-navi-mumbai-2026": "2026-12-07",
  "anantjeet-naruka-skeet-gold-national-shooting-championship-2026": "2026-12-07",
  "gulveer-lovlina-toisa-2026-sportsperson-of-the-year": "2026-12-07",
  "digvijay-pratap-singh-defends-itf-gwalior-title-2026": "2026-12-07",
  "rivaan-dev-first-indian-fia-karting-scholarship-2026": "2026-12-07",
  "india-eight-medals-asian-rowing-finals-day-1-pune-2026": "2026-12-07",
  "india-30-gold-clean-sweep-commonwealth-wrestling-2026": "2026-12-07",
  "rounak-chouhan-reaches-guwahati-masters-mens-final-2026": "2026-12-06",
  "isl-saturday-goa-beat-mumbai-inter-kashi-hold-mohun-bagan-2026": "2026-12-06",
  "india-a-women-complete-3-0-t20-sweep-england-a-2026": "2026-12-06",
  "pvl-day-6-goa-bengaluru-straight-set-wins-2026": "2026-12-06",
  "sachdeva-beats-vijender-singh-ioa-vice-president-2026": "2026-12-06",
  "jeevan-nedunchezhiyan-wins-soma-bay-challenger-doubles-title-2026": "2026-12-06",
  "suryakumar-yadav-10000-t20-runs-third-indian-2026": "2026-12-06",
  "vizag-dolphins-double-crown-indian-golf-premier-league-2026": "2026-12-06",
  "niraj-kumar-fifth-50m-rifle-3p-issf-world-cup-final-rome-2026": "2026-12-06",
};

describe("v1.4.191 — the 43 backfilled stories carry their original dates", () => {
  it("the 11 corrections land with their original publication dates", () => {
    expect(Object.keys(CORRECTIONS)).toHaveLength(11);
    const got: Record<string, string> = {};
    for (const a of CONTENT.ARTICLES) got[a.slug] = a.date;
    for (const [slug, [oldDate, newDate, evidence]] of Object.entries(CORRECTIONS)) {
      expect(got[slug], `corrected story missing: ${slug} (${evidence})`).toBe(newDate);
      expect(newDate, `${slug}: new date must differ from the 190 date`).not.toBe(oldDate);
    }
  });

  it("the other 32 backfilled stories keep their 190 dates", () => {
    expect(Object.keys(UNCHANGED)).toHaveLength(32);
    const got: Record<string, string> = {};
    for (const a of CONTENT.ARTICLES) got[a.slug] = a.date;
    for (const [slug, date] of Object.entries(UNCHANGED)) {
      expect(got[slug], `backfilled story missing: ${slug}`).toBe(date);
    }
    // 11 corrected + 32 unchanged = the 43 backfilled stories.
    expect(Object.keys(CORRECTIONS).length + Object.keys(UNCHANGED).length).toBe(43);
  });

  it("the window is 5–9 Dec: 4 on 5 Dec, 16 on 6 Dec, 18 on 7 Dec, 5 on 8 Dec, 20 on 9 Dec", () => {
    expect(CONTENT.ARTICLES).toHaveLength(222); // v1.4.202: +1 Desk story dated 2026-12-11 (WCC Game 13 final, panel id 213) -> 193. // v1.4.196: +20 Desk stories dated 2026-12-09 (ids 173–192) -> 192.
    const counts: Record<string, number> = {};
    for (const a of CONTENT.ARTICLES) counts[a.date] = (counts[a.date] ?? 0) + 1;
    expect(counts["2026-12-05"]).toBe(4);
    expect(counts["2026-12-06"]).toBe(16);
    expect(counts["2026-12-07"]).toBe(18);
    expect(counts["2026-12-08"]).toBe(5);
    expect(counts["2026-12-09"]).toBe(20);
  });

  it("no published_at is added: the correction is date-only, matching the existing field shape", () => {
    // The pre-existing 129 entries carry `date` only; the 43 backfilled
    // ones were seeded the same way. No entry anywhere carries a
    // published_at key, and no time of day is fabricated.
    expect(CONTENT.ARTICLES.filter((a: any) => "published_at" in a)).toHaveLength(0);
    const corrected = new Set(Object.keys(CORRECTIONS));
    for (const a of CONTENT.ARTICLES) {
      if (corrected.has(a.slug)) expect(Object.keys(a).sort()).not.toContain("published_at");
    }
  });

  it("no corrected date falls before 1 Dec, so the desk count is untouched", () => {
    for (const [slug, [, newDate]] of Object.entries(CORRECTIONS)) {
      expect(newDate >= "2026-12-01", slug).toBe(true);
    }
    // Nothing else in the bundle changed: the 129 pre-existing entries
    // keep their dates (pinned by the v1.4.127 full map).
    expect(CONTENT.ARTICLES.filter((a: any) => a.date < "2026-12-01").length).toBeGreaterThan(0);
  });
});

describe("v1.4.191 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.191 header and keeps the history", () => {
    const notes = fs.readFileSync(path.join(ROOT, "PATCH_NOTES.md"), "utf8");
    expect(notes).toContain("# PATCH_NOTES — v1.4.191 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.190 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.189 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.188 (on v1.4.182)");
    expect(notes).toContain("## §191.0 What changed (summary)");
    expect(notes).toContain("## §191.1 What changed (files)");
    expect(notes).toContain("## §191.2 Tests");
    expect(notes).toContain("## §191.3 Verification");
    expect(notes).toContain("## §191.4 Held");
    expect(notes).toContain("calicut-heroes-beat-chennai-blitz-five-set-thriller-pvl-2026");
    expect(notes).toContain("india-beat-sweden-8-7-finish-13th-mixed-team-world-cup-2026");
  });
});
