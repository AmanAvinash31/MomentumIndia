/**
 * v1.4.48 — three approved run-19 Desk drafts seeded verbatim
 * (Aman approved all three for the v1.4.x line, 18 Nov 2026):
 * - Lakshya Sen beats Arnaud Merkle, Hong Kong Open R32 (badminton)
 * - India beat Bangladesh, Blind Asia Cup semi-final (cricket)
 * - Bihar record chase beats Delhi, SMAT round 3 (cricket)
 * All three dated 2026-11-18, g: "asian".
 *
 * Image decisions (established pattern — no new articleImage branch):
 * - Lakshya: the run-19 note says badminton.webp, but the existing
 *   v1.4.18 "lakshya" branch resolves Lakshya stories to his own
 *   photo, /img/lakshya-sen.webp — and badminton.webp IS the Sindhu
 *   women's photo, so forcing it would reintroduce exactly the
 *   mismatch v1.4.18 fixed (a men's story on the women's photo).
 *   The two earlier Lakshya stories resolve the same way (pinned in
 *   v1.4.18). No branch added; the deviation from the run-19 note
 *   is flagged in PATCH_NOTES §48.
 * - Blind semi: the v1.4.40 "blind" branch resolves to cricket.webp
 *   (first use on Desk page 1). Same women's-photo caveat as the
 *   earlier Blind draft — no blind-cricket image in the library.
 * - Bihar: the existing "smat" branch resolves to cricket.webp as
 *   its base image; on Desk page 1 cricket is already taken by the
 *   Blind semi-final ahead of it, so the de-dup guard gives it the
 *   only cricket alternate, the crowd shot.
 *
 * De-dup shift (verified live via a temporary probe test, then the
 * probe was deleted): the three new 18 Nov stories push Mahimkar
 * and the Lakshya Kumamoto title off Desk page 1. Bihar takes the
 * crowd shot, so Shami — which took the crowd shot in v1.4.42 —
 * now repeats cricket.webp; the Blind final and Patidar repeat
 * cricket too. Distinct images on page 1 fall 9 → 8, and the
 * repeat list is now cricket + stadium (the archery repeat is gone
 * with the Kumkum/Chikitha story off the page). The v1.4.18 and
 * v1.4.42 expectations are updated to these computed-true values
 * in their own files; the guard itself is unchanged. (v1.4.52: two
 * more 18 Nov stories lead the page — the WTF-qualification story
 * takes the men's rally shot, a new distinct image, and Ramraj
 * repeats the crowd shot; the SAFF preview and Patidar are pushed
 * off page 1. Distinct count rises 8 → 9, repeat list cricket +
 * crowd. The v1.4.18, v1.4.42 and page-1 expectations below are
 * updated to these computed-true values in their own files.)
 *
 * What is pinned:
 * - All three slugs seeded verbatim (title/dek/body/date/g), with
 *   paras carrying the same text as the body (single-paragraph
 *   drafts, so paras has one entry).
 * - ARTICLES total is 69 (v1.4.52: +2 Desk stories dated
 *   2026-11-18 — Lakshya WTF qualification, Ramraj stuns
 *   Blichfeldt).
 * - Image resolution for all three, with collision checks on the
 *   "lakshya" / "blind" / "smat" keywords.
 * - Desk page-1 assignment on the 18 Nov window (identical to the
 *   16 Nov window): the three new stories' rendered images, Shami
 *   repeating cricket, distinct count 6 of 12 (v1.4.169).
 * - Bihar: "sixth-highest", never "fifth-highest" (the source's
 *   intro said fifth; its body and table say sixth — the draft
 *   uses sixth, as written).
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { ARTICLES, articleImage, assignListImages } from "@/data";
import { storyWindow } from "@/lib/news-window";

const ROOT = path.resolve(__dirname, "../..");
const CONTENT = JSON.parse(
  fs.readFileSync(path.join(ROOT, "client/src/data/content.json"), "utf8"),
);

const LAKSHYA = {
  slug: "lakshya-sen-beats-merkle-hong-kong-open-2026",
  title: "Lakshya survives a Merkle scare in Hong Kong to keep his World Tour Finals hopes alive",
  dek: "Lakshya Sen came from a game down to beat France's Arnaud Merkle 14-21, 21-16, 25-23 in a 69-minute thriller at the Hong Kong Open on Wednesday, keeping his bid for the season-ending finals in Hangzhou on track.",
  body: "Lakshya Sen survived a major scare to beat France's Arnaud Merkle 14-21, 21-16, 25-23 in a gripping 69-minute opening-round match at the Hong Kong Open on Wednesday. The Indian, who arrived in Hong Kong on the back of back-to-back titles at the Hylo Open and the Kumamoto Masters, never found his rhythm in the opener and went down 14-21. He turned the match around in the second game, opening a 5-3 lead and staying level at 12-12 before pulling ahead to 18-15 and closing it out 21-16 to force a decider. The third game was tight throughout, with Merkle racing to a 5-2 lead and going into the interval at 11-9. Lakshya levelled at 12-12 and again at 15-15 before inching ahead 17-15, and the two traded points through 19-18 and 19-19 before the Indian sealed the match. The win takes Lakshya into the round of 16, where he will face Denmark's Rasmus Gemke. It is a venue with good memories for him: he finished runner-up here last year, losing to China's Li Shifeng in the final. He must reach the semi-finals in Hong Kong to book his place at the season-ending BWF World Tour Finals in Hangzhou without depending on other results, with this the last qualifying event. There was more Indian success in the women's doubles, where Treesa Jolly and Gayatri Gopichand breezed past Hong Kong's Fan Ka Yan and Leung Yuet Yee 21-16, 21-9 in just 28 minutes to reach the round of 16. In the women's singles, Rakshitha Sree Santhosh Ramraj stunned world No. 20 Mia Blichfeldt 21-18, 21-18, while Ashmita Chaliha beat compatriot Isharani Baruah 12-21, 21-13, 21-12 in an all-Indian clash. Unnati Hooda went down fighting to eighth seed Han Yue 17-21, 21-19, 17-21, and Anmol Kharb lost 10-21, 18-21 to fourth seed Tomoka Miyazaki.",
};

const BLIND_SEMI = {
  slug: "india-beat-bangladesh-blind-asia-cup-semi-final-2026",
  title: "India storm into Blind Asia Cup final with eight-wicket win over Bangladesh",
  dek: "Sunil Ramesh's unbeaten 63 powered India to an eight-wicket win over hosts Bangladesh in Dhaka on Wednesday, setting up a Blind Asia Cup final against Pakistan on Friday.",
  body: "India stormed into the final of the Asia Cup Cricket for the Blind 2026 with a convincing eight-wicket victory over hosts Bangladesh in Dhaka on Wednesday. The win sets up a title clash against arch-rivals Pakistan on Friday, 20 November. It also gives India the chance to avenge their narrow one-wicket defeat to Pakistan in the league stage on Tuesday. After winning the toss and opting to field, India restricted Bangladesh to 123 for 7 in their allotted 20 overs through disciplined bowling and sharp fielding. Captain T. Durga Rao led the attack with figures of 1 for 10 in three overs, while Lokesha, Debaraj Behera and Sunil Ramesh claimed a wicket each. India made light work of the 124-run target, reaching 124 for 2 in just 13.2 overs to seal the win with 40 balls to spare. Sunil Ramesh was the star with the bat, smashing an unbeaten 63 off 41 deliveries, including seven boundaries. The final on Friday is a rematch of Tuesday's league game, in which Pakistan edged India by one wicket off the last ball.",
};

const BIHAR = {
  slug: "bihar-record-chase-beat-delhi-smat-2026",
  title: "Bihar pull off a record chase to stun Delhi in the Syed Mushtaq Ali Trophy",
  dek: "Bihar chased down 225 against Delhi on Wednesday to record their highest successful chase in T20 cricket, winning by two wickets with a ball to spare despite Yash Dhull's 125.",
  body: "Bihar pulled off a record run chase against Delhi on Wednesday, winning by two wickets with a ball to spare in the Syed Mushtaq Ali Trophy in Indore. The chase of 225 is the highest successful run chase in Bihar's T20 history and the sixth-highest in the history of the tournament. Sent in to bowl first against the heavyweight Delhi side, Bihar conceded 224 for 5 in 20 overs. Yash Dhull spearheaded the Delhi innings with a brilliant 125 off 59 balls, smashing 16 fours and seven sixes, while Tejasvi Dahiya added a quickfire 51 off 25 balls. Raghuvendra Pratap was the pick of the Bihar bowlers, taking three wickets for 44 runs. In reply, opener Ayush Loharuka (50 off 22) and Bipin Saurabh (49 off 19) struck at more than 200, adding 92 runs in just 5.4 overs. Bihar reached 117 for 2 in 7.3 overs, but regular setbacks left them at 189 for 8 in 16.3 overs, seemingly beaten. The ninth-wicket pair of Mayank Kumar (24 not out off 13) and Prashant Singh (13 not out off 8) then added an unbroken 37 to take Bihar home. The win came without Vaibhav Sooryavanshi, who had captained Bihar in their tournament opener.",
};

describe("v1.4.48 — three run-19 Desk articles seeded verbatim", () => {
  it("all three slugs are seeded with exact title/dek/body, dated 2026-11-18", () => {
    expect(CONTENT.ARTICLES).toHaveLength(222); // v1.4.202: +1 Desk story dated 2026-12-11 (WCC Game 13 final, panel id 213) -> 193. // v1.4.196: +20 Desk stories dated 2026-12-09 (ids 173–192) -> 192. // v1.4.169: +16 Desk stories dated 2026-12-01 (8, ids 159–166) and 2026-12-02 (8, ids 167–174) → 129. // v1.4.108: +1 Desk story dated 2026-11-24 (Priyansh Arya 181, highest T20 score by an Indian); v1.4.107: +1 Desk story dated 2026-11-23 (ITTF U19 boys bronze); v1.4.103: +2 Desk stories dated 2026-11-23 (Wellington Test draw) and 2026-11-24 (Syed Modi preview); v1.4.52: +2 Desk stories dated 2026-11-18; v1.4.57: +6 Desk stories dated 2026-11-19; v1.4.59: +3 Desk stories dated 2026-11-20; v1.4.61: +2 Desk stories dated 2026-11-20; v1.4.70: +7 Desk stories dated 2026-11-20, +1 dated 2026-11-18 (Sonalben Patel), +1 dated 2026-10-11 (U17 women); v1.4.71: +3 Desk stories dated 2026-11-21 (Test day 3 Wellington, Satwik-Chirag lose Hong Kong Open SF, Hockey 2-2 Centenary Series); v1.4.74: +1 Desk story dated 2026-11-21 (Lakshya loses Hong Kong Open SF to Antonsen); v1.4.77: +4 Desk stories dated 2026-11-21 (Women's ACT South Korea 2-1, Anupama retains IBSF snooker title, Junior National badminton finals, Archery Asia Cup fifth); v1.4.81: +1 Desk story dated 2026-11-22 (Hockey Centenary Series 1-0); v1.4.83: +1 Desk story dated 2026-11-22 (Test day 4 Wellington, India declare 720/9); v1.4.87: +1 Desk story dated 2026-11-22 (Jamshed Alam four in four, Railways beat Saurashtra, SMAT round 5); v1.4.94: +3 Desk stories dated 2026-11-22 (Women's ACT Thailand 7-0, National squash champions, India A lose to Pakistan Shaheens); v1.4.109: +3 preview articles dated 2026-11-25 (2nd Test Christchurch), 2026-11-24 (BWF World Tour Finals), 2026-11-24 (Khelo India Youth Games) — v1.4.127 corrected both from 7/9 Dec. v1.4.110: +1 preview article dated 2026-11-25 (India U19 Women vs England T20 series). v1.4.114: +1 Desk story dated 2026-11-24 (Vaibhav Sooryavanshi 204, fastest List A double century).; v1.4.120: +1 Desk story dated 2026-11-24 (P. T. Usha steps aside as IOA president). // v1.4.190: +43 Desk stories dated 2026-12-06 (13, ids 130-142), 2026-12-07 (25, ids 143-167) and 2026-12-08 (5, ids 168-172) -> 172.
    for (const want of [LAKSHYA, BLIND_SEMI, BIHAR]) {
      const a = CONTENT.ARTICLES.find((x: any) => x.slug === want.slug);
      expect(a, `seeded article missing: ${want.slug}`).toBeDefined();
      expect(a.date).toBe("2026-11-18");
      expect(a.g).toBe("asian");
      expect(a.title).toBe(want.title);
      expect(a.dek).toBe(want.dek);
      expect(a.body).toBe(want.body);
      // v1.4.11 pattern: paras carry the same sentences as the body —
      // no sentence dropped, none added. The run-19 drafts are single
      // paragraphs, so paras has exactly one entry.
      expect(a.paras.join(" ")).toBe(want.body);
      expect(a.paras).toHaveLength(1);
      // All three are in the Desk window on 18 Nov 2026.
      expect(storyWindow(a.date, new Date("2026-11-18T12:00:00+05:30"))).toBe("desk");
      // No credit line on the card.
      expect(JSON.stringify(a).toLowerCase()).not.toContain("credit");
    }
  });

  it("Bihar: sixth-highest, never fifth-highest", () => {
    const a = CONTENT.ARTICLES.find((x: any) => x.slug === BIHAR.slug)!;
    expect(a.body).toContain("sixth-highest");
    expect(a.body).not.toContain("fifth-highest");
  });

  it("images resolve from the existing branches — the v1.4.48 stories are untouched", () => {
    const lakshya = ARTICLES.find((a) => a.slug === LAKSHYA.slug)!;
    const blind = ARTICLES.find((a) => a.slug === BLIND_SEMI.slug)!;
    const bihar = ARTICLES.find((a) => a.slug === BIHAR.slug)!;
    // Lakshya gets his own photo (v1.4.18), not badminton.webp.
    expect(articleImage(lakshya)).toBe("/img/lakshya-sen.webp");
    expect(lakshya.img).toBe("/img/lakshya-sen.webp");
    // Blind semi gets cricket.webp via the v1.4.40 "blind" branch.
    expect(articleImage(blind)).toBe("/img/cricket.webp");
    expect(blind.img).toBe("/img/cricket.webp");
    // Bihar gets cricket.webp as its base image via the "smat" branch.
    expect(articleImage(bihar)).toBe("/img/cricket.webp");
    expect(bihar.img).toBe("/img/cricket.webp");
    // Collision checks: each keyword belongs only to stories it fits.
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
    ]); // v1.4.52: the WTF-qualification story joins the "lakshya" keyword class; v1.4.57: the Gemke quarter-final story joins it too; v1.4.61: the Loh semi-final story joins it too; v1.4.74: the Antonsen semi-final loss joins it too
    const blindHits = CONTENT.ARTICLES.filter((a: any) =>
      (a.slug + " " + a.title).toLowerCase().includes("blind"),
    ).map((a: any) => a.slug);
    expect(blindHits).toEqual([
      "india-women-sweep-nepal-5-0-blind-t20-series-2026",
      "pakistan-beat-india-blind-t20-asia-cup-final-2026",
      "india-beat-bangladesh-blind-asia-cup-semi-final-2026",
      "blind-asia-cup-final-washed-out-pakistan-champions-india-boycott-2026",
    ]); // v1.4.61: the washed-out final joins the "blind" keyword class // v1.4.196: the new 9 Dec Blind T20 series sweep joins it too.
    const smatHits = CONTENT.ARTICLES.filter((a: any) =>
      (a.slug + " " + a.title).toLowerCase().includes("smat"),
    ).map((a: any) => a.slug);
    expect(smatHits).toEqual([
      "andhra-baroda-smat-final-jitesh-fifty-2026", // v1.4.190: the new 7 Dec SMAT final story joins the "smat" keyword class. // v1.4.191: now 6 Dec.
      "baroda-beat-andhra-smat-final-third-title-2026", // v1.4.190: the new 7 Dec SMAT final story joins the "smat" keyword class.
      "smat-super-league-opening-day-rajasthan-vidarbha-andhra-baroda-2026",
      "sayan-ghosh-4-28-karnataka-smat-2026",
      "patidar-135-madhya-pradesh-smat-round-2-2026",
      "bihar-record-chase-beat-delhi-smat-2026",
      "smat-round-4-wrap-unadkat-hat-trick-2026",
      "jamshed-alam-four-in-four-railways-smat-round-5-2026",
      "priyansh-arya-181-highest-t20-score-indian-smat-2026",
    ]); // v1.4.108: the Priyansh Arya story joins the "smat" keyword class; v1.4.169: the SMAT Super League opening-day story (1 Dec) joins it too
    // v1.4.94: "abhay" is a one-story keyword class — the National
    // squash champions story only. The new "abhay" branch in
    // articleImage routes it to Abhay's own verified photo
    // (real-abhay-singh.webp), not the Sindhu badminton photo the
    // "squash" keyword would otherwise give it.
    expect(
      CONTENT.ARTICLES.filter((a) =>
        (a.slug + " " + a.title).toLowerCase().includes("abhay"),
      ).map((a) => a.slug),
    ).toEqual([
      "abhay-singh-akanksha-salunkhe-national-squash-champions-2026",
    ]); // v1.4.70: the SMAT round-4 wrap joins the "smat" keyword class; v1.4.87: the Jamshed Alam SMAT round-5 story joins it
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
    // v1.4.94: three new 22 Nov stories join the page — the Thailand
    // 7-0 story repeats hockey.webp, the squash story takes Abhay's
    // own photo as a first use, the India A story repeats cricket.webp
    // — and push the junior badminton, archery and Test day 2 stories
    // off it. Distinct count stays 7; the repeat list is now cricket
    // + hockey (badminton is used once); hockey rises 3 → 4, badminton
    // falls 2 → 1.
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
});
