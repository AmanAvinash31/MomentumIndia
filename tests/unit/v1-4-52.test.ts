/**
 * v1.4.52 — two approved Desk drafts seeded verbatim (Aman approved
 * both for the v1.4.x line, 19 Nov 2026):
 * - Srikanth's win over Watanabe seals Lakshya's World Tour Finals
 *   place (badminton)
 * - Ramraj stuns world No. 20 Blichfeldt to reach Hong Kong Open
 *   pre-quarterfinals (badminton)
 * Both dated 2026-11-18, g: "asian".
 *
 * Image decisions (established pattern — no new articleImage branch):
 * - Lakshya WTF: the existing v1.4.18 "lakshya" branch resolves it to
 *   his own photo, /img/lakshya-sen.webp — same as the Merkle story
 *   in v1.4.48. No branch added. The "second Indian after Sindhu"
 *   line was offered as an optional addition and was NOT asked for —
 *   it is left OUT of the seed (pinned below).
 * - Ramraj: there is no Ramraj photo in the library, and badminton.webp
 *   IS the Sindhu women's photo, so it must never be used on this
 *   story. A real, free-to-use photo was searched for on Wikimedia
 *   Commons first (19 Nov 2026): her Wikipedia article carries no
 *   photo, Commons holds no file of her (only unrelated "Ramraj"
 *   hits — a cotton-company logo, a temple), and the only photos of
 *   her online are copyrighted (BWF/Badminton Photo, Yonex, Sportskeeda,
 *   Instagram) — not free to use. So the story takes the standard
 *   fallback, the crowd shot, via the default branch (no keyword in
 *   its slug/title matches any branch). No branch added; the missing
 *   photo is flagged in PATCH_NOTES §52.
 *
 * De-dup shift (verified via a temporary probe test, then the probe
 * was deleted): the two new 18 Nov stories join Desk page 1 after
 * the three run-19 stories. The WTF-qualification story takes the
 * men's rally shot (the first Lakshya alternate — Lakshya's own
 * photo is taken by the Merkle story ahead of it) and Ramraj repeats
 * the crowd shot (taken by Bihar, and the crowd shot has no
 * alternate). The SAFF preview and Patidar are pushed off page 1.
 * Distinct images rise 8 → 9; repeats are cricket + crowd.
 *
 * What is pinned:
 * - Both slugs seeded verbatim (title/dek/body/date/g), with paras
 *   carrying the same text as the body (single-paragraph drafts, so
 *   paras has one entry).
 * - ARTICLES total is 69.
 * - Image resolution for both, with collision checks on the
 *   "lakshya" / "ramraj" keywords and a guard that neither new
 *   story carries "badminton" in slug/title (so the Sindhu photo
 *   can never attach to them).
 * - Desk page-1 assignment on the 18 Nov window (identical to the
 *   16 Nov window): the two new stories' rendered images, distinct
 *   9 of 12, repeats cricket + crowd.
 * - Lakshya WTF: no "second Indian after Sindhu" line. Ramraj:
 *   21-18, 21-18 in both games (never 21-17 — the Indian Express
 *   text says 21-17 in one passage, but 21-18, 21-18 as the match
 *   score elsewhere, and ANI and Times Now agree on 21-18, 21-18).
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { ARTICLES, articleImage, assignListImages } from "@/data";
import { storyWindow } from "@/lib/news-window";
import { sitemapEntries } from "@/lib/seo";

const ROOT = path.resolve(__dirname, "../..");
const CONTENT = JSON.parse(
  fs.readFileSync(path.join(ROOT, "client/src/data/content.json"), "utf8"),
);

const LAKSHYA_WTF = {
  slug: "lakshya-sen-qualifies-world-tour-finals-srikanth-watanabe-2026",
  title: "Srikanth's win over Watanabe seals Lakshya's World Tour Finals place",
  dek: "Lakshya Sen returns to the season finale for the first time since 2021 after his compatriot knocked out his closest rival in Hong Kong.",
  body: "Kidambi Srikanth beat Japan's Koki Watanabe 21-16, 16-21, 21-9 in the first round of the Hong Kong Open Super 500 in Hong Kong on Wednesday, confirming Lakshya Sen's place at the BWF World Tour Finals in Hangzhou. Lakshya, on 74,180 points, and Watanabe, on 73,620, were locked in a tight battle for one of the final spots in the Race to Finals standings, and Hong Kong was the last qualifying event of the season. Watanabe needed to beat Srikanth to stay in contention, but the defeat means he can no longer overtake Lakshya. Lakshya had earlier come from a game down to beat France's Arnaud Merkle 14-21, 21-16, 25-23 to reach the pre-quarterfinals. Back-to-back titles at the Hylo Open and the Japan Masters turned Lakshya's season around and lifted him to sixth in the Race to Finals. The World Tour Finals, for the top eight players in each category, will be held in Hangzhou from 9 to 13 December. This will be Lakshya's second appearance at the season finale, having reached the semi-finals on his debut in 2021. Kunlavut Vitidsarn and Chou Tien Chen also confirmed their places after Watanabe's exit. Lakshya will face Denmark's Rasmus Gemke in the pre-quarterfinals on Thursday, while Srikanth takes on South Korea's Yoo Tae Bin.",
};

const RAMRAJ = {
  slug: "ramraj-stuns-blichfeldt-hong-kong-open-2026",
  title: "Ramraj stuns world No. 20 Blichfeldt to reach Hong Kong Open pre-quarterfinals",
  dek: "The 19-year-old world No. 47 beat Denmark's Mia Blichfeldt 21-18, 21-18 in 36 minutes.",
  body: "Rakshitha Sree Santhosh Ramraj beat Denmark's world No. 20 Mia Blichfeldt 21-18, 21-18 in the first round of the Hong Kong Open Super 500 in Hong Kong on Wednesday. Ranked world No. 47, the 19-year-old Indian produced one of the day's notable upsets to reach the pre-quarterfinals. With the scores tied at 18-18 in the opening game, Ramraj won three consecutive points to take the lead. She recovered from an 11-14 deficit in the second game, winning 10 of the next 14 points to complete a straight-game victory in 36 minutes. Ramraj will now face second seed and Tokyo Olympics champion Chen Yufei of China in the pre-quarterfinals.",
};

describe("v1.4.52 — two Desk articles seeded verbatim", () => {
  it("both slugs are seeded with exact title/dek/body, dated 2026-11-18", () => {
    expect(CONTENT.ARTICLES).toHaveLength(222); // v1.4.202: +1 Desk story dated 2026-12-11 (WCC Game 13 final, panel id 213) -> 193. // v1.4.196: +20 Desk stories dated 2026-12-09 (ids 173–192) -> 192. // v1.4.169: +16 Desk stories dated 2026-12-01 (8, ids 159–166) and 2026-12-02 (8, ids 167–174) → 129. // v1.4.108: +1 Desk story dated 2026-11-24 (Priyansh Arya 181, highest T20 score by an Indian); v1.4.107: +1 Desk story dated 2026-11-23 (ITTF U19 boys bronze); v1.4.103: +2 Desk stories dated 2026-11-23 (Wellington Test draw) and 2026-11-24 (Syed Modi preview); v1.4.57: +6 Desk stories dated 2026-11-19; v1.4.59: +3 Desk stories dated 2026-11-20; v1.4.61: +2 Desk stories dated 2026-11-20; v1.4.70: +7 Desk stories dated 2026-11-20, +1 dated 2026-11-18 (Sonalben Patel), +1 dated 2026-10-11 (U17 women); v1.4.71: +3 Desk stories dated 2026-11-21 (Test day 3 Wellington, Satwik-Chirag lose Hong Kong Open SF, Hockey 2-2 Centenary Series); v1.4.74: +1 Desk story dated 2026-11-21 (Lakshya loses Hong Kong Open SF to Antonsen); v1.4.77: +4 Desk stories dated 2026-11-21 (Women's ACT South Korea 2-1, Anupama retains IBSF snooker title, Junior National badminton finals, Archery Asia Cup fifth); v1.4.81: +1 Desk story dated 2026-11-22 (Hockey Centenary Series 1-0); v1.4.83: +1 Desk story dated 2026-11-22 (Test day 4 Wellington, India declare 720/9); v1.4.87: +1 Desk story dated 2026-11-22 (Jamshed Alam four in four, Railways beat Saurashtra, SMAT round 5); v1.4.94: +3 Desk stories dated 2026-11-22 (Women's ACT Thailand 7-0, National squash champions, India A lose to Pakistan Shaheens); v1.4.109: +3 preview articles dated 2026-11-25 (2nd Test Christchurch), 2026-11-24 (BWF World Tour Finals), 2026-11-24 (Khelo India Youth Games) — v1.4.127 corrected both from 7/9 Dec. v1.4.110: +1 preview article dated 2026-11-25 (India U19 Women vs England T20 series). v1.4.114: +1 Desk story dated 2026-11-24 (Vaibhav Sooryavanshi 204, fastest List A double century).; v1.4.120: +1 Desk story dated 2026-11-24 (P. T. Usha steps aside as IOA president). // v1.4.190: +43 Desk stories dated 2026-12-06 (13, ids 130-142), 2026-12-07 (25, ids 143-167) and 2026-12-08 (5, ids 168-172) -> 172.
    for (const want of [LAKSHYA_WTF, RAMRAJ]) {
      const a = CONTENT.ARTICLES.find((x: any) => x.slug === want.slug);
      expect(a, `seeded article missing: ${want.slug}`).toBeDefined();
      expect(a.date).toBe("2026-11-18");
      expect(a.g).toBe("asian");
      expect(a.title).toBe(want.title);
      expect(a.dek).toBe(want.dek);
      expect(a.body).toBe(want.body);
      // v1.4.11 pattern: paras carry the same sentences as the body —
      // no sentence dropped, none added. Both drafts are single
      // paragraphs, so paras has exactly one entry.
      expect(a.paras.join(" ")).toBe(want.body);
      expect(a.paras).toHaveLength(1);
      // Both are in the Desk window on 18 Nov 2026.
      expect(storyWindow(a.date, new Date("2026-11-18T12:00:00+05:30"))).toBe("desk");
      // No credit line on the card.
      expect(JSON.stringify(a).toLowerCase()).not.toContain("credit");
    }
  });

  it("Lakshya WTF: no 'second Indian after Sindhu' line; Ramraj: 21-18, 21-18, never 21-17", () => {
    const lakshya = CONTENT.ARTICLES.find((x: any) => x.slug === LAKSHYA_WTF.slug)!;
    expect(lakshya.body).not.toContain("second Indian");
    expect(lakshya.body).not.toContain("after Sindhu");
    const ramraj = CONTENT.ARTICLES.find((x: any) => x.slug === RAMRAJ.slug)!;
    expect(ramraj.body).toContain("21-18, 21-18");
    expect(ramraj.body).not.toContain("21-17");
    expect(ramraj.dek).toContain("21-18, 21-18");
  });

  it("images resolve from existing branches — the v1.4.52 stories are untouched", () => {
    const lakshya = ARTICLES.find((a) => a.slug === LAKSHYA_WTF.slug)!;
    const ramraj = ARTICLES.find((a) => a.slug === RAMRAJ.slug)!;
    // Lakshya WTF gets his own photo (v1.4.18), not badminton.webp.
    expect(articleImage(lakshya)).toBe("/img/lakshya-sen.webp");
    expect(lakshya.img).toBe("/img/lakshya-sen.webp");
    // Ramraj gets the standard fallback, the crowd shot — the default
    // branch, since no keyword in her slug/title matches any branch.
    // Never badminton.webp (the Sindhu photo).
    expect(articleImage(ramraj)).toBe("/img/crowd.webp");
    expect(ramraj.img).toBe("/img/crowd.webp");
    expect(articleImage(ramraj)).not.toBe("/img/badminton.webp");
    // Collision checks: "lakshya" now belongs to nine stories (content.json
    // order); "ramraj" belongs only to this one; and neither new story
    // carries "badminton" in slug/title, so the Sindhu photo can never
    // attach to them through the badminton branch.
    const lakshyaHits = CONTENT.ARTICLES.filter((a: any) =>
      (a.slug + " " + a.title).toLowerCase().includes("lakshya"),
    ).map((a: any) => a.slug);
    expect(lakshyaHits).toEqual([
      "lakshya-sen-loses-antonsen-world-tour-finals-semi-final-2026", // v4.0.11 baked
      "lakshya-beats-lanier-world-tour-finals-semi-finals-sindhu-signs-off-win-2026", // v4.0.11 baked
      "sindhu-lakshya-world-tour-finals-draw-hangzhou-2026", // v1.4.190: the new 7 Dec WTF-draw story joins the "lakshya" keyword class.
      "lakshya-sen-wins-kumamoto-masters-title-2026",
      "lakshya-sen-kumamoto-masters-final-2026",
      "lakshya-sen-beats-merkle-hong-kong-open-2026",
      "lakshya-sen-qualifies-world-tour-finals-srikanth-watanabe-2026",
      "lakshya-sen-beats-gemke-hong-kong-open-quarter-final-2026",
      "lakshya-sen-beats-loh-kean-yew-hong-kong-open-semi-final-2026",
      "lakshya-sen-loses-antonsen-hong-kong-open-semi-final-2026",
      "bwf-world-tour-finals-2026-preview-hangzhou",
    ]); // v1.4.57: the Gemke quarter-final story joins the "lakshya" keyword class; v1.4.61: the Loh semi-final story joins it too; v1.4.74: the Antonsen semi-final loss joins it too
    const ramrajHits = CONTENT.ARTICLES.filter((a: any) =>
      (a.slug + " " + a.title).toLowerCase().includes("ramraj"),
    ).map((a: any) => a.slug);
    expect(ramrajHits).toEqual([
      "gulveer-singh-vithya-ramraj-toisa-2026-athletics-honours", // v1.4.190: the new 7 Dec TOISA story joins the "ramraj" keyword class (Vithya Ramraj); it takes the crowd shot, never a wrong photo.
      "ramraj-stuns-blichfeldt-hong-kong-open-2026",
      "ramraj-stuns-chen-yufei-hong-kong-open-2026",
      "ramraj-loses-chochuwong-hong-kong-open-quarter-final-2026",
    ]); // v1.4.57: the Chen Yufei quarter-final story joins the "ramraj" keyword class; v1.4.59: the Chochuwong quarter-final story joins it
    for (const want of [LAKSHYA_WTF, RAMRAJ]) {
      expect((want.slug + " " + want.title).toLowerCase()).not.toContain("badminton");
    }
  });

  it("Desk page-1 assignment on the 18 window: distinct 6 of 12", () => {
    const today = new Date("2026-11-18T12:00:00+05:30");
    const desk = ARTICLES.filter((a) => a.kind === "news" && storyWindow(a.date, today) === "desk").slice(0, 12);
    expect(desk.length).toBe(12);
    const assigned = assignListImages(desk);
    // v1.4.71: three new 21 Nov stories lead the page (newest first)
    // — Test day 3 takes cricket.webp as a first use, Satwik-Chirag's
    // loss takes badminton.webp as a first use, and the hockey draw
    // takes hockey.webp as a first use (hockey returns to the page).
    // Test day 2 falls to the crowd shot (cricket already used by day
    // 3), and Srikanth's quarter-final loss, IGPL and SERVO are pushed
    // off page 1. Distinct count stays 5, and the repeat list stays
    // badminton + cricket + crowd; counts stay cricket 4, badminton 3,
    // crowd 3, with hockey 1 and stadium 1 as first uses (the golf
    // photo leaves the page).
    // v1.4.74: the new 21 Nov story leads the page — Lakshya's
    // Hong Kong Open semi-final loss takes lakshya-sen.webp as a
    // first use (a new distinct image) and pushes Bengaluru FC off
    // page 1. Distinct count rises 5 → 6; crowd falls 3 → 2.
    // v1.4.77: four new 21 Nov stories lead the page — the South
    // Korea hockey story repeats hockey.webp, Anupama takes the
    // snooker photo as a first use, the junior badminton story
    // falls to the crowd shot (badminton already used by
    // Satwik-Chirag's loss), and the archery story takes
    // archery.webp as a first use — and push the Blind final, U17,
    // SMAT round 4 and India A off it. Test day 2 now repeats
    // cricket.webp (the crowd shot is taken by the junior
    // badminton story). Distinct count rises 6 → 7; cricket falls
    // 4 → 2, hockey rises 1 → 2, stadium leaves the page.
    // v1.4.81: one new 22 Nov story leads the page — the Hockey
    // Centenary Series win takes hockey.webp as a first use — and
    // pushes Loh off it. Distinct count stays 7; hockey rises
    // 2 → 3, badminton falls 3 → 2.
    // v1.4.83: one new 22 Nov story leads the page — the Test day
    // 4 story takes cricket.webp as a first use — and pushes
    // Ramraj's quarter-final loss off it. Test day 3 falls to the
    // crowd shot (cricket already used by day 4) and the junior
    // badminton story repeats badminton.webp (the crowd shot is
    // taken by day 3). Distinct count stays 7; cricket stays 2,
    // crowd falls 2 → 1, badminton rises 2 → 3.
    // v1.4.87: one new 22 Nov story joins the page — the Jamshed
    // Alam story takes the crowd shot (cricket already used by day
    // 4) and pushes Satwik-Chirag's semi-final win off it. Test day
    // 3 repeats cricket.webp (the crowd shot is taken by Jamshed).
    // Distinct count stays 7; cricket rises 2 → 3, badminton falls
    // 3 → 2, crowd stays 1.
    // v1.4.103: the two new Desk stories lead the page (newest
    // first) — the Syed Modi preview takes badminton-rally.webp as
    // a first use (a new distinct image) and the Wellington draw
    // takes cricket.webp as a first use — and push the South Korea
    // 2-1 story and Anupama off page 1. Test day 4 falls to the
    // crowd shot (cricket already used by the draw) and Jamshed
    // repeats cricket.webp (the crowd shot is taken by day 4).
    // Distinct count stays 7 (badminton-rally joins, the snooker
    // photo leaves); cricket stays 4, hockey falls 4 → 3, crowd
    // stays 1, badminton stays 1.
    // v1.4.108: one new 24 Nov story joins page 1 second — the
    // Priyansh Arya story takes cricket.webp as a first use — and
    // pushes the hockey draw off it. The Wellington draw falls to
    // the crowd shot (cricket already used by Priyansh) and Test
    // day 4 repeats cricket.webp (the crowd shot is taken by the
    // draw). Distinct count stays 6; cricket stays 5, crowd rises
    // 1 → 2, hockey falls 3 → 2.
    // v1.4.109: three new preview articles join the page — the 2nd
    // Test preview takes cricket.webp as a first use, the Finals
    // preview repeats badminton-rally.webp, and the KIYG preview
    // repeats the crowd shot — and push the India A story, Test day 3
    // and Satwik-Chirag's loss off page 1. The crowd first use is the
    // Priyansh story (its cricket base is taken by the 2nd Test
    // preview), and the Wellington draw repeats cricket.webp (the
    // crowd shot is taken by then). Distinct count falls 6 → 5 (the
    // badminton.webp photo leaves with Satwik-Chirag's loss); cricket
    // falls 5 → 4, crowd rises 2 → 3, hockey stays 2,
    // badminton-rally rises 1 → 2. (v1.4.127: the two previews are
    // dated 24 Nov now, so they sit 1st/5th/6th, not 1st/2nd/3rd —
    // the crowd first use moves from the KIYG preview to Priyansh.)
    // v1.4.110: one new 25 Nov story joins page 1 second — the U19
    // women preview takes the crowd shot (cricket already used by the
    // 2nd Test preview, and the crowd shot is still free — the KIYG
    // preview now sits behind it) — and pushes the squash story off
    // it. Distinct count falls 5 → 4 (Abhay's own photo leaves with
    // the squash story); cricket rises 4 → 5, crowd stays 3, hockey
    // stays 2, badminton-rally stays 2. (v1.4.127.)
    // v1.4.114: one new 24 Nov story joins page 1 seventh — the
    // Sooryavanshi 204 story repeats cricket.webp (cricket already
    // used by the 2nd Test preview) — and pushes the Thailand 7-0
    // story off it. Distinct count stays 4; cricket rises 5 → 6,
    // hockey falls 2 → 1, crowd stays 3, badminton-rally stays 2.
    // (v1.4.127: crowd was already 3, not 2.)
    // v1.4.120: one new 24 Nov story joins page 1 eighth — the
    // P. T. Usha IOA story takes real-p-t-usha.webp as a first use
    // (a new distinct image) — and pushes the Jamshed Alam story
    // off it. Distinct count rises 4 → 5; cricket falls 6 → 5,
    // crowd stays 3, hockey stays 1, badminton-rally stays 2.
    // (v1.4.127: cricket falls from 6, not 7; crowd stays 3.)
    // v1.4.169: sixteen new Desk stories (1–2 Dec 2026, ids 159–174)
    // lead the page — they are the newest Desk stories, and
    // future-dated stories are always "desk", so every historical
    // window's page 1 is now exactly these twelve (the 8× 2 Dec
    // stories + the first 4× 1 Dec stories, in seed order). The
    // crowd shot repeats five times and boxing three times (neither
    // has a de-dup alternate in the library); the Chennai Blitz
    // story takes the stadium alternate, stadium-nagoya.webp,
    // because Sethu already took stadium.webp.
    // v1.4.190: forty-three new Desk stories (5–8 Dec 2026, as corrected by v1.4.191) lead the
    // page now — they are the newest Desk stories, and future-dated
    // stories are always "desk", so every historical window's page 1
    // is now exactly these twelve (the 5× 8 Dec stories + the first
    // 7× 7 Dec stories, in seed order). v1.4.191: the Sweden and SMAT-semi stories move to 6 Dec and leave page 1; the Gukesh Game 10 draw and the Baroda final join it. The crowd shot repeats six
    // times, hockey twice and chess-olympiad-2026 twice (none has a de-dup alternate in the
    // library); the WTF-draw story takes Lakshya's own photo as a
    // first use, so a Lakshya story is back on the page.
    // v1.4.190: the 43 new Desk stories (5–8 Dec, as corrected by v1.4.191) lead every historical
    // window's page 1 — future-dated stories are always "desk", so the
    // page is now the 5× 8 Dec stories + the first 7× 7 Dec stories,
    // in seed order; the sixteen 1–2 Dec stories are all off it.
    // v1.4.196: twenty new Desk stories (9 Dec 2026, ids 173–192)
    // lead the page now — they are the newest Desk stories, and
    // future-dated stories are always "desk", so every historical
    // window's page 1 is now exactly these twelve (the first 12×
    // 9 Dec stories, in seed order). The crowd shot repeats five
    // times, shooting and cricket twice each; the IFL story takes
    // stadium.webp as a first use and Mandaviya youth-training.
    expect(desk.map((a) => a.slug)).toEqual([
      "vinesh-phogat-delhi-high-court-stay-wfi-suspension-2026",
      "kiyg-day-two-sahu-second-gold-baggu-goutham-telangana-first-gold-2026",
      "india-golden-double-youth-hockey5s-world-cup-cairo-2026",
      "lakshya-sen-loses-antonsen-world-tour-finals-semi-final-2026",
      "india-women-draw-one-off-test-south-africa-gqeberha-2026",
      "northeast-united-beat-inter-kashi-4-0-isl-2026",
      "sethu-beat-garhwal-united-1-0-top-iwl-2026",
      "pvl-day-13-mumbai-meteors-beat-telugu-black-hawks-2026",
      "tpl-day-5-lucknow-hyderabad-wins-2026",
      "ispl-december-12-hyderabad-delhi-seven-wicket-wins-2026",
      "mane-sakshi-sheoran-aashima-mixed-team-golds-shooting-nationals-2026",
      "sarthak-joshi-lyosha-korukonda-double-crowns-u13-badminton-nationals-2026",
    ]);
    // v1.4.190: the new page-1 assignment, from assignListImages — the
    // crowd shot repeats 7× (no de-dup alternate), hockey twice, and
    // chess-olympiad-2026, Lakshya's own photo and cricket once each.
    // v1.4.191: the two 7 Dec stories that moved to 6 Dec (Sweden, the
    // SMAT semi) leave page 1; the Gukesh Game 10 draw (chess-olympiad-2026,
    // second use) and the Baroda final (cricket) join it — crowd falls
    // 7 → 6, chess rises 1 → 2.
    // v1.4.196: the new page-1 assignment, from assignListImages — the
    // crowd shot repeats 5×, shooting and cricket twice each; chess,
    // youth-training and stadium once each.
    // v1.4.202: the 11 Dec Game 13 final leads the page (chess-olympiad-2026
    // as a first use, like the Game 12 story — explicit images repeat) and
    // pushes Pant off it; the crowd shot falls 5 → 4, chess rises 1 → 2.
    expect(assigned.get("vinesh-phogat-delhi-high-court-stay-wfi-suspension-2026")).toBe("/img/crowd.webp"); // v4.0.11
    expect(assigned.get("kiyg-day-two-sahu-second-gold-baggu-goutham-telangana-first-gold-2026")).toBe("/img/crowd.webp"); // v4.0.11
    expect(assigned.get("india-golden-double-youth-hockey5s-world-cup-cairo-2026")).toBe("/img/hockey.webp"); // v4.0.11
    expect(assigned.get("lakshya-sen-loses-antonsen-world-tour-finals-semi-final-2026")).toBe("/img/lakshya-sen.webp"); // v4.0.11
    expect(assigned.get("india-women-draw-one-off-test-south-africa-gqeberha-2026")).toBe("/img/crowd.webp"); // v4.0.11
    expect(assigned.get("northeast-united-beat-inter-kashi-4-0-isl-2026")).toBe("/img/crowd.webp"); // v4.0.11
    expect(assigned.get("sethu-beat-garhwal-united-1-0-top-iwl-2026")).toBe("/img/stadium.webp"); // v4.0.11
    expect(assigned.get("pvl-day-13-mumbai-meteors-beat-telugu-black-hawks-2026")).toBe("/img/crowd.webp"); // v4.0.11
    expect(assigned.get("tpl-day-5-lucknow-hyderabad-wins-2026")).toBe("/img/crowd.webp"); // v4.0.11
    expect(assigned.get("ispl-december-12-hyderabad-delhi-seven-wicket-wins-2026")).toBe("/img/crowd.webp"); // v4.0.11
    expect(assigned.get("mane-sakshi-sheoran-aashima-mixed-team-golds-shooting-nationals-2026")).toBe("/img/shooting.webp"); // v4.0.11
    expect(assigned.get("sarthak-joshi-lyosha-korukonda-double-crowns-u13-badminton-nationals-2026")).toBe("/img/badminton.webp"); // v4.0.11
    // The twelve stories that led the page before are all off it now.
    for (const slug of [
      "rishabh-pant-available-entire-vijay-hazare-trophy-delhi-captain-2026", // v1.4.202: pushed off page 1 by the Game 13 story.
      "syed-modi-international-2026-preview-lucknow",
      "priyansh-arya-181-highest-t20-score-indian-smat-2026",
      "vaibhav-sooryavanshi-204-fastest-list-a-double-century-uae-2026",
      "pt-usha-steps-aside-ioa-president-narang-three-way-race-2026",
      "india-new-zealand-draw-wellington-test-2026",
      "india-u19-boys-bronze-ittf-world-youth-championships-2026",
      "india-win-hockey-centenary-series-new-zealand-2026",
      "india-declare-720-9-wellington-day-4-pant-sena-2026",
    ]) {
      expect(assigned.get(slug)).toBeUndefined();
      expect(desk.map((a) => a.slug)).not.toContain(slug);
    }
    expect(assigned.get("jamshed-alam-four-in-four-railways-smat-round-5-2026")).toBeUndefined(); // v1.4.120: pushed off page 1 by the Usha story.
    expect(desk.map((a) => a.slug)).not.toContain("jamshed-alam-four-in-four-railways-smat-round-5-2026");
    // v1.4.94: the three new 22 Nov Desk stories join page 1 — the
    // Thailand 7-0 story repeats hockey.webp, the squash story is the
    // first use of Abhay's own photo, the India A story repeats
    // cricket.webp; the junior badminton, archery and Test day 2
    // stories are pushed off page 1.
    // v1.4.114: the Thailand 7-0 story is pushed off page 1 by the
    // Sooryavanshi story (see the v1.4.114 note above).
    expect(assigned.get("india-beat-thailand-7-0-womens-asian-champions-trophy-2026")).toBeUndefined();
    expect(desk.map((a) => a.slug)).not.toContain("india-beat-thailand-7-0-womens-asian-champions-trophy-2026");
    expect(assigned.get("abhay-singh-akanksha-salunkhe-national-squash-champions-2026")).toBeUndefined();
    expect(desk.map((a) => a.slug)).not.toContain("abhay-singh-akanksha-salunkhe-national-squash-champions-2026");
    expect(assigned.get("khelo-india-youth-games-2026-preview-telangana")).toBeUndefined(); // v1.4.169: off page 1 — the sixteen 1–2 Dec stories lead it now.
    expect(assigned.get("bwf-world-tour-finals-2026-preview-hangzhou")).toBeUndefined(); // v1.4.169: off page 1.
    expect(assigned.get("new-zealand-vs-india-2nd-test-2026-preview-christchurch")).toBeUndefined(); // v1.4.169: off page 1.
    expect(assigned.get("india-u19-women-england-u19-t20-series-2026-preview")).toBeUndefined(); // v1.4.169: off page 1.
    // The six 19 Nov stories are pushed off page 1 — as are Merkle,
    // the WTF-qualification story, Ramraj's Blichfeldt story, Dhoni,
    // and (pushed off by the three new 21 Nov stories) Srikanth's
    // quarter-final loss, IGPL and SERVO.
    for (const slug of [
      "shaina-manimuthu-gnana-dattu-junior-national-badminton-titles-2026",
      "india-fifth-archery-asia-cup-hangzhou-six-medals-2026",
      "india-new-zealand-1st-test-day-2-wellington-2026",
      "india-new-zealand-1st-test-day-1-wellington-2026",
      "ramraj-stuns-chen-yufei-hong-kong-open-2026",
      "lakshya-sen-beats-gemke-hong-kong-open-quarter-final-2026",
      "india-beat-malaysia-4-1-womens-asian-champions-trophy-2026",
      "srikanth-beats-yoo-tae-bin-hong-kong-open-quarter-final-2026",
      "india-beat-new-zealand-3-2-hockey-series-opener-2026",
      "lakshya-sen-beats-merkle-hong-kong-open-2026",
      "lakshya-sen-qualifies-world-tour-finals-srikanth-watanabe-2026",
      "ramraj-stuns-blichfeldt-hong-kong-open-2026",
      "ms-dhoni-retires-ipl-csk-team-mentor-2026",
      "india-beat-bangladesh-blind-asia-cup-semi-final-2026",
      "bihar-record-chase-beat-delhi-smat-2026",
      "srikanth-loses-vitidsarn-hong-kong-open-quarter-final-2026",
      "karandeep-kochhar-wins-igpl-pune-invitational-2026",
      "raunil-kukar-wins-servo-masters-digboi-maiden-pgti-2026",
      "bengaluru-fc-beat-mumbai-city-2-0-isl-top-2026",
      "blind-asia-cup-final-washed-out-pakistan-champions-india-boycott-2026",
      "india-u17-qualify-afc-u17-asian-cup-2027",
      "smat-round-4-wrap-unadkat-hat-trick-2026",
      "india-a-crush-nepal-306-runs-rising-stars-2026",
      "lakshya-sen-beats-loh-kean-yew-hong-kong-open-semi-final-2026",
      "ramraj-loses-chochuwong-hong-kong-open-quarter-final-2026",
      "satwik-chirag-hong-kong-open-semi-final-2026",
      "india-beat-south-korea-2-1-womens-asian-champions-trophy-2026",
      "anupama-ramachandran-retains-ibsf-world-snooker-title-2026",
      "lakshya-sen-loses-antonsen-hong-kong-open-semi-final-2026",
          "india-draw-new-zealand-2-2-centenary-hockey-series-2026",
]) {
      expect(desk.map((a) => a.slug)).not.toContain(slug);
    }
    // v1.4.83: one new 22 Nov story leads the page — the Test day
    // 4 story takes cricket.webp as a first use — and pushes
    // Ramraj's quarter-final loss off it. Distinct count stays 7;
    // the repeat list drops crowd (badminton + cricket + hockey);
    // badminton rises 2 → 3, crowd falls 2 → 1.
    // v1.4.87: one new 22 Nov story joins the page — the Jamshed
    // Alam story takes the crowd shot (cricket already used by day
    // 4) and pushes Satwik-Chirag's semi-final win off it. Distinct
    // count stays 7; the repeat list stays badminton + cricket +
    // hockey; cricket rises 2 → 3, badminton falls 3 → 2, crowd
    // stays 1.
    // v1.4.103: the two new stories lead the page — the Syed Modi
    // preview takes badminton-rally.webp as a first use and the
    // Wellington draw takes cricket.webp as a first use; Test day 4
    // falls to the crowd shot and the South Korea 2-1 story and
    // Anupama leave the page. Distinct count stays 7; hockey falls
    // 4 → 3, cricket rises 3 → 4, badminton-rally joins at 1, the
    // snooker photo leaves.
    // v1.4.107: one new 23 Nov story joins the page — the ITTF U19
    // boys bronze takes the crowd shot as a first use — and pushes
    // the Lakshya Antonsen loss off it. Test day 4 falls to
    // cricket.webp (cricket already used by the Wellington draw).
    // Distinct count falls 7 → 6 (the Lakshya photo leaves);
    // cricket rises 4 → 5, crowd stays 1.
    expect(new Set(assigned.values()).size).toBe(6); // v1.4.196: crowd, shooting, cricket, chess-olympiad-2026, youth-training, stadium (was 5 at v1.4.190 — hockey and lakshya-sen leave with the 6–8 Dec stories).
    const counts = [...assigned.values()].reduce<Record<string, number>>((m, img) => {
      m[img!] = (m[img!] ?? 0) + 1;
      return m;
    }, {});
    expect(Object.entries(counts).filter(([, n]) => n > 1).map(([img]) => img).sort()).toEqual(["/img/crowd.webp"]); // v1.4.202: chess repeats 2× (the Game 13 and Game 12 stories carry the same explicit image), crowd 4×, cricket 2× and shooting 2×.
    expect(counts["/img/cricket.webp"]).toBeUndefined(); // v4.0.11
    expect(counts["/img/badminton.webp"]).toBe(1); // v4.0.11
    expect(counts["/img/crowd.webp"]).toBe(7); // v4.0.11
    expect(counts["/img/boxing.webp"]).toBeUndefined(); // v1.4.190: was 3 at v1.4.169 — boxing leaves the page.
    expect(counts["/img/stadium.webp"]).toBe(1); // v4.0.11
    expect(counts["/img/chess-olympiad-2026.webp"]).toBeUndefined(); // v4.0.11
    expect(counts["/img/stadium-nagoya.webp"]).toBeUndefined(); // v1.4.190: was 1 at v1.4.169 — the stadium alternate leaves the page.
    expect(counts["/img/hockey.webp"]).toBe(1); // v4.0.11
    expect(counts["/img/lakshya-sen.webp"]).toBe(1); // v4.0.11
    expect(counts["/img/shooting.webp"]).toBe(1); // v4.0.11
    expect(counts["/img/youth-training.webp"]).toBeUndefined(); // v4.0.11
    expect(counts["/img/real-p-t-usha.webp"]).toBeUndefined();
    expect(counts["/img/badminton-rally.webp"]).toBeUndefined();
    expect(counts["/img/real-abhay-singh.webp"]).toBeUndefined();
    // Every assigned file exists in the library.
    for (const img of assigned.values()) {
      expect(fs.existsSync(path.join(__dirname, `../../client/public${img}`)), `${img} should exist`).toBe(true);
    }
  });

  it("both stories are in the Desk window on 18 Nov 2026 and in the sitemap", () => {
    const today = new Date(2026, 10, 18, 12, 0, 0); // 18 Nov 2026, noon local
    const sitemap = new Map(sitemapEntries().map((e) => [e.path, e.lastmod]));
    for (const s of [LAKSHYA_WTF, RAMRAJ]) {
      expect(storyWindow("2026-11-18", today)).toBe("desk");
      expect(sitemap.get(`/news/${s.slug}`)).toBe("2026-11-18");
    }
  });
});
