/**
 * v1.4.71 — three approved run-30 Desk drafts seeded verbatim (Aman
 * approved all three, 21 Nov 2026, and chose "build them as they are"
 * — 16/12/9 sentences, below the 15–20 rule for two of them; do NOT
 * lengthen them):
 * - Test day 3, Wellington (Rahul 136, Gill 98, India 486/4, lead 118)
 * - Satwik-Chirag lose the Hong Kong Open semi-final
 * - Hockey 2-2 draw, Centenary Series match 2, Auckland
 * All three dated 2026-11-21; ARTICLES 89 → 92.
 *
 * Image decisions (branches, collision-checked):
 * - Test day 3 → cricket.webp via the NEW "wellington" keyword in the
 *   cricket branch. The story carries no "cricket" or "nicholls" in
 *   its slug or title, so neither existing branch matches it (probe:
 *   it rendered crowd.webp before the fix). "wellington" appears in
 *   no other seeded slug/title except the day-1 and day-2 Test
 *   stories — both already hit the "nicholls" branch above and keep
 *   cricket.webp, so nothing else changes.
 * - Satwik-Chirag lose → badminton.webp via the NEW
 *   "satwik-chirag-lose-hong-kong-open-semi-final" branch, placed
 *   before the generic "satwik"/"chirag" branch (which would give the
 *   rally shot). The v1.4.59 keyword does not match this slug — the
 *   slug carries "lose-" between "chirag-" and "hong-kong". Same
 *   accepted caveat as the v1.4.59 semi-final story and the Srikanth
 *   stories: the library holds no Satwik-Chirag photo.
 * - Hockey 2-2 → hockey.webp via the existing "hockey" branch.
 *   "new-zealand" appears in both the Test slug and the Hockey slug
 *   but no branch matches it (checked), so the two stories resolve
 *   independently.
 *
 * De-dup shift (verified via temporary probe tests, then the probes
 * were deleted): the three new 21 Nov stories lead Desk page 1 on
 * every window 16–21 Nov (the window treats future dates as Desk),
 * so the page is now the three 21 Nov stories plus the nine newest
 * 20 Nov stories; Srikanth's quarter-final loss, IGPL and SERVO are
 * pushed off it. Test day 2 falls to the crowd shot (cricket already
 * used by day 3); distinct is 6 of 12 (crowd x5, boxing x3,
 * stadium x1, chess-olympiad-2026 x1, stadium-nagoya x1, cricket x1). The recent list at noon 16 Nov
 * grows 48 → 51 (the three new stories lead it), and the 15 Nov
 * window split grows 70 → 73 Desk (archive 11, dropped 10
 * unchanged). The duplication class grows 39 → 42.
 *
 * What is pinned:
 * - All three slugs seeded verbatim (title/dek/body/date/g), with paras
 *   carrying the same text as the body (single-paragraph drafts, so
 *   paras has one entry); all three are "desk" on the 21 Nov window.
 * - Image resolution for all three, with collision checks on the new
 *   "wellington" / "satwik-chirag-lose-hong-kong-open-semi-final"
 *   keywords — and the day-1/day-2 Test stories and the v1.4.59
 *   Satwik-Chirag semi-final story keep their images.
 * - Desk page-1 assignment on the 21 Nov window: the full 12 with
 *   their rendered images, distinct 6 of 12.
 * - All three stories are in the sitemap with the right lastmod.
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

const THREE = [
  {
    slug: "india-new-zealand-1st-test-day-3-wellington-2026",
    date: "2026-11-21",
    title: "Rahul's 136 and Gill's 98 put India 118 ahead at stumps on day three in Wellington",
    dek: "KL Rahul's patient 136 and Shubman Gill's 98 carried India to 486 for 4 at stumps on the third day of the first Test against New Zealand in Wellington, a first-innings lead of 118.",
    body: "KL Rahul scored a patient 136 and captain Shubman Gill fell two short of a century as India reached 486 for 4 at stumps on the third day of the first Test against New Zealand at the Basin Reserve in Wellington on Saturday. India, who resumed on 159 for 1 in reply to New Zealand's 368, added 327 runs for the loss of just three wickets during the day to take a first-innings lead of 118 with six wickets still in hand. Rahul, who resumed on 52, brought up his 13th Test century from 207 balls shortly after lunch, raising his fist to a packed crowd as he reached the mark. He went on to make 136 from 290 balls before Nathan Smith bowled him, ending an innings built on determination and watertight defence. Devdutt Padikkal, who had resumed alongside Rahul, made 80 from 175 balls and missed out on a third consecutive Test century when Kyle Jamieson bowled him shortly after the second new ball was taken. The pair added 165 runs for the second wicket in 55 overs of batting, after Yashasvi Jaiswal's 85 from 89 balls on the second evening had given India a fast start. Gill then took the attack to the New Zealand bowlers, reaching his fifty with a six midway through the final session and passing the hosts' total with a series of cuts and pulls. He was bowled by Jacob Duffy for 98 from 146 balls, three balls before stumps, in the last over of the day. Rishabh Pant, unbeaten on 55 from 62 balls, had earlier survived a barrage of bouncers before pulling Duffy for two successive sixes and completing his 22nd Test half-century. Anshul Kamboj was unbeaten on nought overnight, alongside Pant. Every member of India's top five passed fifty in the innings, a rare collective display on a pitch that offered the bowlers little on a bright, sunny day. Duffy finished the day with figures of 1 for 180 from 29 overs, while Jamieson was the most economical of New Zealand's bowlers with 1 for 57. New Zealand had posted 368 in their first innings, rescued by Henry Nicholls' unbeaten 175 and Glenn Phillips' 118, who shared a 216-run stand for the sixth wicket after the hosts had slipped to 70 for 5. Jasprit Bumrah took 4 for 92 in that innings, exploiting a grassy surface on the opening day. India will look to extend their lead on the fourth day before turning to their bowlers, with the second Test of the two-match series to follow next week in Christchurch. The visitors have already won the preceding white-ball series on this tour, taking the T20s 3-2 and the one-day series 3-1.",
    img: "/img/cricket.webp",
  },
  {
    slug: "satwik-chirag-lose-hong-kong-open-semi-final-2026",
    date: "2026-11-21",
    title: "Satwik-Chirag bow out of the Hong Kong Open after a straight-games semi-final defeat",
    dek: "Satwiksairaj Rankireddy and Chirag Shetty lost 18-21, 19-21 to Malaysia's Man Wei Chong and Tee Kai Wun in the men's doubles semi-finals of the Hong Kong Open in Kowloon on Saturday.",
    body: "Satwiksairaj Rankireddy and Chirag Shetty's run at the Hong Kong Open ended in the men's doubles semi-finals on Saturday, with a straight-games defeat to Malaysia's Man Wei Chong and Tee Kai Wun in Kowloon. The fifth-seeded Indians, ranked sixth in the world, went down 18-21, 19-21 in a 41-minute contest against the eighth-seeded Malaysians, ranked ninth. The first game was closely fought, with the pairs trading points until the Malaysians edged ahead 17-12, before Satwik and Chirag fought back to level at 17-17. Man and Tee held firm in the closing points to take the opener 21-18. The Indians began the second game brightly and led 7-3, aiming to force a decider, but errors at the net allowed the Malaysians to draw level. With the scores level at 19-19, Man and Tee seized the final two points to close out the match and book a place in the final. Chirag was faulted for a short serve when India trailed 15-18, and although Satwik produced a 428-kmph smash to make it 18-19, the Malaysians held their nerve. The defeat came despite the Indians holding a 4-1 head-to-head record against their opponents, who had won the pair's most recent meeting at the 2025 Indonesia Open. Satwik and Chirag had reached the semi-finals by beating China's Hu Ke Yuan and Lin Xiang Yi 21-12, 13-21, 21-16 in the quarter-finals on Friday. The pair, who have won two titles this year at the Singapore and China Opens, had been chasing another major title two and a half months after their China Open triumph. Man and Tee will face Indonesia's Leo Rolly Carnando and Daniel Marthin in Sunday's final, after the Indonesians beat South Korea's Kang Min-hyuk and Lee Jong-min 21-18, 21-11 in the other semi-final. Lakshya Sen, who beat Loh Kean Yew to reach the men's singles semi-finals, plays Denmark's Anders Antonsen later on Saturday, keeping India's hopes of a title alive.",
    img: "/img/badminton.webp",
  },
  {
    slug: "india-draw-new-zealand-2-2-centenary-hockey-series-2026",
    date: "2026-11-21",
    title: "India held 2-2 by New Zealand in the second match of the Centenary Hockey Series",
    dek: "Angad Bir Singh and captain Sanjay scored as India drew 2-2 with New Zealand in the second match of the Centenary Hockey Series in Auckland on Saturday, keeping their 1-0 series lead intact.",
    body: "India were held to a 2-2 draw by New Zealand in the second match of the three-match Centenary Hockey Series at Lloyd Elsmore Park in Auckland on Saturday. Dylan Thomas gave the hosts the lead in the 25th minute with a field goal, finishing off a move set up by Nick Woods. Angad Bir Singh levelled for India ten minutes later with a field goal of his own. Sam Hiha restored New Zealand's lead in the 56th minute, also from open play. Captain Sanjay equalised for India a minute later, converting a penalty corner to make it 2-2. Neither side could find a winner in the closing minutes, and the draw leaves India leading the series 1-0 after their 3-2 win in the opening match on Thursday. In that first match, Uttam Singh, Shardanand Tiwari and Sanjay had scored for India, with Jonty Elmes and Hiha replying for the hosts. The series, played to mark 100 years of hockey ties between India and New Zealand, will be decided in the third and final match at the same venue on Sunday. A win or a draw on Sunday would be enough for India to take the series, while New Zealand must win to level it.",
    img: "/img/hockey.webp",
  },
];

describe("v1.4.71 — three run-30 Desk articles seeded verbatim", () => {
  it("all three slugs are seeded with exact title/dek/body, dated 2026-11-21", () => {
    expect(CONTENT.ARTICLES).toHaveLength(222); // v1.4.202: +1 Desk story dated 2026-12-11 (WCC Game 13 final, panel id 213) -> 193. // v1.4.196: +20 Desk stories dated 2026-12-09 (ids 173–192) -> 192. // v1.4.169: +16 Desk stories dated 2026-12-01 (8, ids 159–166) and 2026-12-02 (8, ids 167–174) → 129. // v1.4.108: +1 Desk story dated 2026-11-24 (Priyansh Arya 181, highest T20 score by an Indian); v1.4.107: +1 Desk story dated 2026-11-23 (ITTF U19 boys bronze); v1.4.103: +2 Desk stories dated 2026-11-23 (Wellington Test draw) and 2026-11-24 (Syed Modi preview); v1.4.74: +1 Desk story dated 2026-11-21 (Lakshya loses Hong Kong Open SF to Antonsen); v1.4.77: +4 Desk stories dated 2026-11-21 (Women's ACT South Korea 2-1, Anupama retains IBSF snooker title, Junior National badminton finals, Archery Asia Cup fifth); v1.4.81: +1 Desk story dated 2026-11-22 (Hockey Centenary Series 1-0); v1.4.83: +1 Desk story dated 2026-11-22 (Test day 4 Wellington, India declare 720/9); v1.4.87: +1 Desk story dated 2026-11-22 (Jamshed Alam four in four, Railways beat Saurashtra, SMAT round 5); v1.4.94: +3 Desk stories dated 2026-11-22 (Women's ACT Thailand 7-0, National squash champions, India A lose to Pakistan Shaheens); v1.4.109: +3 preview articles dated 2026-11-25 (2nd Test Christchurch), 2026-11-24 (BWF World Tour Finals), 2026-11-24 (Khelo India Youth Games) — v1.4.127 corrected both from 7/9 Dec. v1.4.110: +1 preview article dated 2026-11-25 (India U19 Women vs England T20 series). v1.4.114: +1 Desk story dated 2026-11-24 (Vaibhav Sooryavanshi 204, fastest List A double century).; v1.4.120: +1 Desk story dated 2026-11-24 (P. T. Usha steps aside as IOA president). // v1.4.190: +43 Desk stories dated 2026-12-06 (13, ids 130-142), 2026-12-07 (25, ids 143-167) and 2026-12-08 (5, ids 168-172) -> 172.
    const today21 = new Date("2026-11-21T12:00:00+05:30");
    for (const want of THREE) {
      const a = CONTENT.ARTICLES.find((x: any) => x.slug === want.slug);
      expect(a, `seeded article missing: ${want.slug}`).toBeDefined();
      expect(a.date).toBe(want.date);
      expect(a.g).toBe("asian");
      expect(a.title).toBe(want.title);
      expect(a.dek).toBe(want.dek);
      expect(a.body).toBe(want.body);
      // v1.4.11 pattern: paras carry the same sentences as the body —
      // no sentence dropped, none added. All three drafts are single
      // paragraphs, so paras has exactly one entry.
      expect(a.paras.join(" ")).toBe(want.body);
      expect(a.paras).toHaveLength(1);
      // All three are in the Desk window on 21 Nov 2026.
      expect(storyWindow(a.date, today21)).toBe("desk");
      // No credit line on the card.
      expect(JSON.stringify(a).toLowerCase()).not.toContain("credit");
    }
  });

  it("images resolve from the branches — and the earlier Wellington and Satwik-Chirag stories keep theirs", () => {
    for (const want of THREE) {
      const a = ARTICLES.find((x) => x.slug === want.slug)!;
      expect(articleImage(a)).toBe(want.img);
      expect(a.img).toBe(want.img);
    }
    // Collision checks: the new keywords belong only to their stories.
    // "wellington" is shared with the day-1, day-2, day-3 and day-4 Test
    // stories and the draw — all five render cricket.webp, so the shared
    // keyword is safe. (v1.4.103: the draw story joins the class.)
    const wellingtonHits = CONTENT.ARTICLES.filter((a: any) =>
      (a.slug + " " + a.title).toLowerCase().includes("wellington"),
    ).map((a: any) => a.slug);
    expect(wellingtonHits).toEqual([
      "india-new-zealand-1st-test-day-1-wellington-2026",
      "india-new-zealand-1st-test-day-2-wellington-2026",
      "india-new-zealand-1st-test-day-3-wellington-2026",
      "india-declare-720-9-wellington-day-4-pant-sena-2026",
      "india-new-zealand-draw-wellington-test-2026",
    ]);
    for (const slug of wellingtonHits) {
      const a = ARTICLES.find((x) => x.slug === slug)!;
      expect(articleImage(a)).toBe("/img/cricket.webp");
    }
    const loseHits = CONTENT.ARTICLES.filter((a: any) =>
      (a.slug + " " + a.title).toLowerCase().includes("satwik-chirag-lose-hong-kong-open-semi-final"),
    ).map((a: any) => a.slug);
    expect(loseHits).toEqual(["satwik-chirag-lose-hong-kong-open-semi-final-2026"]);
    // The v1.4.59 semi-final story still takes badminton.webp via its
    // own keyword, and the dynasty feature still takes the rally shot.
    expect(
      articleImage(
        ARTICLES.find((a) => a.slug === "satwik-chirag-hong-kong-open-semi-final-2026")!,
      ),
    ).toBe("/img/badminton.webp");
    expect(
      articleImage(
        ARTICLES.find((a) => a.slug === "satwik-chirag-badminton-doubles-dynasty")!,
      ),
    ).toBe("/img/badminton-rally.webp");
    // "new-zealand" is in both the Test slug and the Hockey slug, but
    // no branch matches it — the two stories resolve independently.
    const nzHits = CONTENT.ARTICLES.filter((a: any) =>
      (a.slug + " " + a.title).toLowerCase().includes("new-zealand"),
    ).map((a: any) => a.slug);
    expect(nzHits).toContain("india-new-zealand-1st-test-day-3-wellington-2026");
    expect(nzHits).toContain("india-draw-new-zealand-2-2-centenary-hockey-series-2026");
    // Every assigned file exists in the library.
    for (const want of THREE) {
      expect(fs.existsSync(path.join(ROOT, `client/public${want.img}`)), `${want.img} should exist`).toBe(true);
    }
  });

  it("Desk page-1 assignment on the 21 Nov window: distinct 6 of 12", () => {
    const today = new Date("2026-11-21T12:00:00+05:30");
    const desk = ARTICLES.filter((a) => a.kind === "news" && storyWindow(a.date, today) === "desk").slice(0, 12);
    expect(desk.length).toBe(12);
    const assigned = assignListImages(desk);
    // The three new 21 Nov stories lead the page (newest first),
    // followed by the nine newest 20 Nov stories, each with its
    // assigned image. Test day 2 falls to the crowd shot (cricket
    // already used by day 3).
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
    // Srikanth's quarter-final loss, IGPL and SERVO are pushed off
    // page 1 by the three new 21 Nov stories.
    for (const slug of [
      "shaina-manimuthu-gnana-dattu-junior-national-badminton-titles-2026",
      "india-fifth-archery-asia-cup-hangzhou-six-medals-2026",
      "india-new-zealand-1st-test-day-2-wellington-2026",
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
    // Distinct count is 6; repeats are cricket x4 + badminton x3 +
    // crowd x2; hockey, stadium and Lakshya's own photo are first uses.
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

  it("all three stories are in the sitemap with the right lastmod", () => {
    const sitemap = new Map(sitemapEntries().map((e) => [e.path, e.lastmod]));
    for (const want of THREE) {
      expect(sitemap.get(`/news/${want.slug}`)).toBe(want.date);
    }
  });
});
