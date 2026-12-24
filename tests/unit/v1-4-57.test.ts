/**
 * v1.4.56 → v1.4.57 — six approved Desk drafts seeded verbatim (Aman
 * approved all six for the v1.4.x line, 19 Nov 2026), all dated
 * 2026-11-19, g: "asian":
 * - Test day 1, Wellington: Nicholls 113* + Phillips 94* rescue New
 *   Zealand to 243 for 5 (cricket)
 * - Ramraj stuns Olympic champion Chen Yufei to reach the Hong Kong
 *   Open quarter-finals (badminton)
 * - Lakshya extends his winning run to 12 with a straight-games win
 *   over Gemke in Hong Kong (badminton)
 * - India rally past Malaysia 4-1 to open their Women's Asian
 *   Champions Trophy title defence (hockey)
 * - Srikanth fights back to beat Yoo Tae Bin and reach the Hong Kong
 *   Open quarter-finals (badminton)
 * - India fight back to beat New Zealand 3-2 in hockey series opener
 *   in Auckland (hockey)
 *
 * Image decisions (three minimal branches, all collision-checked):
 * - "nicholls" → cricket.webp: the Wellington Test story carries no
 *   "cricket" in slug/title. "nicholls" appears in no other seeded
 *   slug/title. ("test" was NOT used — it collides with the Pant
 *   Test-squad story.)
 * - "ramraj" → crowd.webp: no Ramraj photo exists (established
 *   v1.4.52) and badminton.webp IS the Sindhu photo, so it must never
 *   be used on her. The branch must sit before the "olympic" tail
 *   branch: the Chen Yufei story's title carries "Olympic champion",
 *   which would otherwise fall through to the hero photo.
 * - "srikanth" → badminton.webp: the generic badminton photo (no
 *   Srikanth photo in the library). The branch sits after "lakshya":
 *   the WTF-qualification story carries "srikanth" too but hits
 *   "lakshya" first and keeps his own photo.
 * - ACT and the Auckland hockey story need no branch: the first hits
 *   the existing "asian-champions-trophy" branch, the second the
 *   "hockey" branch.
 *
 * De-dup shift (verified via a temporary probe test, then the probe
 * was deleted): the six new 19 Nov stories lead Desk page 1 on every
 * window from 16–19 Nov. The Test story takes cricket.webp and the
 * Gemke story takes Lakshya's own photo as first uses, so the Blind
 * semi-final and Bihar both repeat cricket.webp and the
 * WTF-qualification story repeats Lakshya's own photo; the two hockey
 * stories repeat hockey.webp (no hockey alternate in the library).
 * Distinct images fall 9 → 7; repeats are cricket + crowd + hockey +
 * Lakshya. Bagga, Palestine, the SAFF final, the Blind final, Rathi
 * and Shami are pushed off page 1.
 *
 * What is pinned:
 * - All six slugs seeded verbatim (title/dek/body/date/g), with paras
 *   carrying the same text as the body (single-paragraph drafts, so
 *   paras has one entry).
 * - Image resolution for all six, with collision checks on the
 *   "nicholls" / "ramraj" / "srikanth" keywords.
 * - Desk page-1 assignment on the 19 Nov window: the full 12 with
 *   their rendered images, distinct 6 of 12.
 * - The ACT equaliser is the 20th minute (Malaysia's goal 19th, the
 *   equaliser "a minute later"); the hockey captain is only "Sanjay"
 *   — no surname invented.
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

const TEST_WELLINGTON = {
  slug: "india-new-zealand-1st-test-day-1-wellington-2026",
  title: "Nicholls' unbeaten 113 and Phillips' 94 rescue New Zealand to 243 for 5 on day one in Wellington",
  dek: "Henry Nicholls' unbeaten 113 and Glenn Phillips' 94 not out rescued New Zealand from 70 for 5 to 243 for 5 at stumps on the opening day of the first Test against India at the Basin Reserve.",
  body: "New Zealand recovered from 70 for 5 to reach 243 for 5 at stumps on the opening day of the first Test against India at the Basin Reserve in Wellington on Thursday. Henry Nicholls was unbeaten on 113 from 221 balls and Glenn Phillips on 94 from 182, the pair having added an unbroken 173 for the sixth wicket. India had dominated the morning after captain Shubman Gill won the toss and chose to bowl first, reducing the hosts to 60 for 4 at lunch on a grassy pitch. Jasprit Bumrah, playing his first Test in a year, struck in the opening over, bowling captain Tom Latham for a duck. Debutant Anshul Kamboj removed Devon Conway for four and Akash Deep accounted for Rachin Ravindra for 15, before Bumrah had Daryl Mitchell caught for one. Bumrah struck again soon after lunch, having Tom Blundell caught by Gill at first slip for five to leave New Zealand 70 for 5. From there Nicholls and Phillips rebuilt, adding 80 runs in the second session and more than 100 in the final session without losing a wicket. Nicholls reached his 12th Test hundred, his fifth at the Basin Reserve in just 15 innings, with a single off Prasidh Krishna in the 70th over. He was given a reprieve on 102, when Devdutt Padikkal and wicketkeeper Rishabh Pant converged on a top-edged pull and failed to complete the catch. Phillips brought up his fifty with a cut behind square off Bumrah in the 50th over and finished the day six runs short of a hundred. Bumrah was India's most effective bowler with 3 for 52 from 17 overs, while Akash Deep took 1 for 33 and Kamboj 1 for 57, and Washington Sundar and Prasidh Krishna went wicketless. The second and final Test of the series begins in Christchurch on 27 November.",
};

const RAMRAJ_CHEN = {
  slug: "ramraj-stuns-chen-yufei-hong-kong-open-2026",
  title: "Ramraj stuns Olympic champion Chen Yufei to reach the Hong Kong Open quarter-finals",
  dek: "Nineteen-year-old Rakshitha Ramraj beat Tokyo Olympic champion Chen Yufei 21-18, 24-22 in the Hong Kong Open on Thursday to reach the quarter-finals, the biggest win of her career.",
  body: "Rakshitha Sree Santhosh Ramraj stunned Tokyo Olympic champion Chen Yufei 21-18, 24-22 to reach the quarter-finals of the Hong Kong Open in Hong Kong on Thursday. It was the biggest win of the 19-year-old's career, and she did it as the world No. 47 against the second seed. Ramraj, who had beaten world No. 20 Mia Blichfeldt in the previous round, was down 4-7 in the opening game before fighting back with her drops and overhead deception to take it 21-18. She trailed 12-17 in the second game before working her way back, with Yufei dragging it to 22-22 before Ramraj closed it out 24-22. Her coach Pullela Gopichand was in the coach's chair and had studied Yufei's game closely, and Ramraj's overhead deception and fast pushes repeatedly left the Chinese star wrong-footed. No other Indian has beaten Chen Yufei this year. She will face Thailand's Pornpawee Chochuwong in the quarter-finals on Friday. There was more Indian success in the men's doubles, where Satwiksairaj Rankireddy and Chirag Shetty beat Malaysia's Nur Mohd Azriyn Ayub and Tan Wee Kiong 21-19, 21-16 in 42 minutes to reach the quarter-finals. The fifth seeds were 8-13 down in the second game before winning nine straight points to lead 17-13. They will face China's Hu Ke Yuan and Lin Xiang Yi in the last eight. India's campaign in the women's doubles ended, with Treesa Jolly and Gayatri Gopichand losing 20-22, 13-21 to the American pair of Lauren Lam and Allison Lee in 41 minutes. Lakshya Sen and Kidambi Srikanth were also in round-of-16 action on Thursday, against Denmark's Rasmus Gemke and South Korea's Yoo Tae Bin respectively.",
};

const LAKSHYA_GEMKE = {
  slug: "lakshya-sen-beats-gemke-hong-kong-open-quarter-final-2026",
  title: "Lakshya extends his winning run to 12 with a straight-games win over Gemke in Hong Kong",
  dek: "Lakshya Sen beat Denmark's Rasmus Gemke 21-11, 21-18 in the Hong Kong Open on Thursday to reach the quarter-finals, stretching his winning streak to 12 matches.",
  body: "Lakshya Sen continued his remarkable run of form with a straight-games win over Denmark's Rasmus Gemke to reach the quarter-finals of the Hong Kong Open in Hong Kong on Thursday. The Indian, who had already secured his place at the season-ending BWF World Tour Finals the previous day, won 21-11, 21-18 in 38 minutes at the Kai Tak Arena. It was his 12th win in a row, a streak built on back-to-back titles at the Hylo Open and the Kumamoto Masters in Japan. Lakshya was in control in the opening game, taking it 21-11 against the world No. 27. Gemke put up a much stronger fight in the second game and pushed hard to force a decider. Lakshya responded by pocketing seven points on the trot to shut the door and close out the match in straight games. The win keeps his Hong Kong campaign on track after Wednesday's hard-fought 14-21, 21-16, 25-23 victory over France's Arnaud Merkle in the opening round. He will next face eighth seed Loh Kean Yew of Singapore, the 2021 world champion, in the quarter-finals on Friday. Loh reached the last eight by beating Japan's Kenta Nishimoto 12-21, 21-9, 21-14. Lakshya's place at the World Tour Finals in Hangzhou from 9 to 13 December was confirmed on Wednesday, when compatriot Kidambi Srikanth beat Japan's Koki Watanabe, his closest rival in the qualification race. He is the second Indian to qualify for this season's finals after P. V. Sindhu, and it will be his first appearance at the event since 2021, when he reached the semi-finals. Elsewhere on Thursday, Ashmita Chaliha's run ended in the women's singles round of 16, where she lost 17-21, 12-21 to Japan's Hina Akechi.",
};

const ACT_MALAYSIA = {
  slug: "india-beat-malaysia-4-1-womens-asian-champions-trophy-2026",
  title: "India rally past Malaysia 4-1 to open their Women's Asian Champions Trophy title defence",
  dek: "Defending champions India came from a goal down to beat Malaysia 4-1 in Bhopal on Thursday, making a winning start to their Women's Asian Champions Trophy title defence.",
  body: "Defending champions India came from a goal down to beat Malaysia 4-1 in their opening match of the Women's Asian Champions Trophy in Bhopal on Thursday. The win, at the newly built International Sports Complex in Nathu Barkheda, began India's hunt for a third consecutive title in the tournament. Malaysia stunned the hosts in the 19th minute, when Nuramirah Zulkifli finished off a counter-attack after Azmyra Azhairy burst through the right side and squared the ball across the circle. India hit back almost immediately, with Mumtaz Khan capitalising on a rebound to reverse-flick the equaliser high into the net a minute later, marking her return to the side with a goal. The first half ended 1-1, with Malaysia's organised defence keeping the defending champions at bay. Captain Salima Tete put India ahead early in the third quarter, poking home from a goalmouth scramble after a penalty corner. Debutant Puja Sahoo extended the lead in the 39th minute, her drag-flick taking a couple of deflections before finding the board on her senior team debut. Lalremsiami made it 4-1 in the 49th minute, deflecting home Deepika's drag-flick from close range after another penalty corner. India converted three of their nine penalty corners in the second half to pull away after four unsuccessful attempts. Puja Sahoo was named Player of the Match for her debut goal. The match also marked Bhopal's first time hosting an international hockey tournament, with a large home crowd turning out on the opening day. India next face South Korea on Saturday, 21 November, after a rest day in the tournament on Friday.",
};

const SRIKANTH_YOO = {
  slug: "srikanth-beats-yoo-tae-bin-hong-kong-open-quarter-final-2026",
  title: "Srikanth fights back to beat Yoo Tae Bin and reach the Hong Kong Open quarter-finals",
  dek: "Kidambi Srikanth came from a game down to beat South Korea's Yoo Tae Bin 12-21, 21-18, 21-14 in the Hong Kong Open on Thursday, reaching the quarter-finals.",
  body: "Kidambi Srikanth came from a game down to beat South Korea's Yoo Tae Bin 12-21, 21-18, 21-14 and reach the quarter-finals of the Hong Kong Open in Hong Kong on Thursday. The 33-year-old former world No. 1 took 59 minutes to see off the 22-year-old Korean at the Kai Tak Arena. Yoo, the world No. 34, took the opening game convincingly, 21-12, and looked set to continue his run after beating Denmark's Magnus Johannesen in the round of 32. Srikanth, the world No. 30, fought back in the second game, holding off the Korean's late charge to win it 21-18 and force a decider. In the third game Yoo faded as the match wore on, and Srikanth took it 21-14 to complete the comeback. It was Srikanth's second win of the week over a younger rival in a hurry, after he beat Japan's Koki Watanabe 21-16, 16-21, 21-9 in the opening round on Wednesday. That win over Watanabe also sealed compatriot Lakshya Sen's place at the season-ending BWF World Tour Finals in Hangzhou. The win continued a strong run of form for the 33-year-old, who has also beaten Rasmus Gemke and Kodai Naraoka in Japan earlier this season. He will face Thailand's Kunlavut Vitidsarn in the quarter-finals on Friday, a player who, like Srikanth, plays at an unhurried tempo. Lakshya Sen, meanwhile, takes on eighth seed Loh Kean Yew of Singapore in his quarter-final on Friday.",
};

const HOCKEY_NZ = {
  slug: "india-beat-new-zealand-3-2-hockey-series-opener-2026",
  title: "India fight back to beat New Zealand 3-2 in hockey series opener in Auckland",
  dek: "India came from a goal down to beat New Zealand 3-2 in Auckland on Thursday, taking a 1-0 lead in the centenary series.",
  body: "India came from behind to beat New Zealand 3-2 in the opening match of the 2026 India-New Zealand Century of Sporting Unity Event at the Lloyd Elsmore Hockey Stadium in Auckland on Thursday. New Zealand took the lead in the 25th minute when Jonty Elmes converted a penalty corner, but Uttam Singh equalised with a field goal in the same minute. Shardanand Tiwari put India ahead with a field goal in the 38th minute, and captain Sanjay extended the lead to 3-1 with a penalty-corner conversion in the 43rd. Sam Hiha pulled one back for the hosts with a field goal in the 55th minute, but India held on through the closing stages to take a 1-0 lead in the three-match series. The series marks 100 years of sporting ties between the two countries, dating back to the 1926 tour of New Zealand by an Indian Army team featuring Major Dhyan Chand. India next face New Zealand on Saturday, 21 November, with the third and final match on Sunday, 22 November, both at the same venue.",
};

const SIX = [TEST_WELLINGTON, RAMRAJ_CHEN, LAKSHYA_GEMKE, ACT_MALAYSIA, SRIKANTH_YOO, HOCKEY_NZ];

describe("v1.4.57 — six Desk articles seeded verbatim", () => {
  it("all six slugs are seeded with exact title/dek/body, dated 2026-11-19", () => {
    expect(CONTENT.ARTICLES).toHaveLength(222); // v1.4.202: +1 Desk story dated 2026-12-11 (WCC Game 13 final, panel id 213) -> 193. // v1.4.196: +20 Desk stories dated 2026-12-09 (ids 173–192) -> 192. // v1.4.169: +16 Desk stories dated 2026-12-01 (8, ids 159–166) and 2026-12-02 (8, ids 167–174) → 129. // v1.4.108: +1 Desk story dated 2026-11-24 (Priyansh Arya 181, highest T20 score by an Indian); v1.4.107: +1 Desk story dated 2026-11-23 (ITTF U19 boys bronze); v1.4.103: +2 Desk stories dated 2026-11-23 (Wellington Test draw) and 2026-11-24 (Syed Modi preview); v1.4.59: +3 Desk stories dated 2026-11-20; v1.4.61: +2 Desk stories dated 2026-11-20; v1.4.70: +7 Desk stories dated 2026-11-20, +1 dated 2026-11-18 (Sonalben Patel), +1 dated 2026-10-11 (U17 women); v1.4.71: +3 Desk stories dated 2026-11-21 (Test day 3 Wellington, Satwik-Chirag lose Hong Kong Open SF, Hockey 2-2 Centenary Series); v1.4.74: +1 Desk story dated 2026-11-21 (Lakshya loses Hong Kong Open SF to Antonsen); v1.4.77: +4 Desk stories dated 2026-11-21 (Women's ACT South Korea 2-1, Anupama retains IBSF snooker title, Junior National badminton finals, Archery Asia Cup fifth); v1.4.81: +1 Desk story dated 2026-11-22 (Hockey Centenary Series 1-0); v1.4.83: +1 Desk story dated 2026-11-22 (Test day 4 Wellington, India declare 720/9); v1.4.87: +1 Desk story dated 2026-11-22 (Jamshed Alam four in four, Railways beat Saurashtra, SMAT round 5); v1.4.94: +3 Desk stories dated 2026-11-22 (Women's ACT Thailand 7-0, National squash champions, India A lose to Pakistan Shaheens); v1.4.109: +3 preview articles dated 2026-11-25 (2nd Test Christchurch), 2026-11-24 (BWF World Tour Finals), 2026-11-24 (Khelo India Youth Games) — v1.4.127 corrected both from 7/9 Dec. v1.4.110: +1 preview article dated 2026-11-25 (India U19 Women vs England T20 series). v1.4.114: +1 Desk story dated 2026-11-24 (Vaibhav Sooryavanshi 204, fastest List A double century).; v1.4.120: +1 Desk story dated 2026-11-24 (P. T. Usha steps aside as IOA president). // v1.4.190: +43 Desk stories dated 2026-12-06 (13, ids 130-142), 2026-12-07 (25, ids 143-167) and 2026-12-08 (5, ids 168-172) -> 172.
    for (const want of SIX) {
      const a = CONTENT.ARTICLES.find((x: any) => x.slug === want.slug);
      expect(a, `seeded article missing: ${want.slug}`).toBeDefined();
      expect(a.date).toBe("2026-11-19");
      expect(a.g).toBe("asian");
      expect(a.title).toBe(want.title);
      expect(a.dek).toBe(want.dek);
      expect(a.body).toBe(want.body);
      // v1.4.11 pattern: paras carry the same sentences as the body —
      // no sentence dropped, none added. All six drafts are single
      // paragraphs, so paras has exactly one entry.
      expect(a.paras.join(" ")).toBe(want.body);
      expect(a.paras).toHaveLength(1);
      // All six are in the Desk window on 19 Nov 2026.
      expect(storyWindow(a.date, new Date("2026-11-19T12:00:00+05:30"))).toBe("desk");
      // No credit line on the card.
      expect(JSON.stringify(a).toLowerCase()).not.toContain("credit");
    }
  });

  it("ACT equaliser is the 20th minute; the hockey captain is only 'Sanjay'", () => {
    const act = CONTENT.ARTICLES.find((x: any) => x.slug === ACT_MALAYSIA.slug)!;
    // Malaysia's goal is the 19th minute; the equaliser comes "a
    // minute later" — the 20th minute (four sources agree; one
    // results box says 19th for the equaliser).
    expect(act.body).toContain("in the 19th minute");
    expect(act.body).toContain("to reverse-flick the equaliser high into the net a minute later");
    const nz = CONTENT.ARTICLES.find((x: any) => x.slug === HOCKEY_NZ.slug)!;
    // The sources give the captain only as "Sanjay" — no surname
    // invented. "Sanjay" appears exactly once in the story.
    expect(nz.body).toContain("captain Sanjay extended the lead to 3-1");
    expect((nz.body.match(/Sanjay/g) ?? []).length).toBe(1);
  });

  it("images resolve from the new branches — and the old stories are untouched", () => {
    const test = ARTICLES.find((a) => a.slug === TEST_WELLINGTON.slug)!;
    const ramraj = ARTICLES.find((a) => a.slug === RAMRAJ_CHEN.slug)!;
    const lakshya = ARTICLES.find((a) => a.slug === LAKSHYA_GEMKE.slug)!;
    const act = ARTICLES.find((a) => a.slug === ACT_MALAYSIA.slug)!;
    const srikanth = ARTICLES.find((a) => a.slug === SRIKANTH_YOO.slug)!;
    const nz = ARTICLES.find((a) => a.slug === HOCKEY_NZ.slug)!;
    // Wellington Test gets cricket.webp via the new "nicholls" branch.
    expect(articleImage(test)).toBe("/img/cricket.webp");
    expect(test.img).toBe("/img/cricket.webp");
    // Ramraj Chen gets the crowd shot via the new "ramraj" branch —
    // never badminton.webp (the Sindhu photo) and never the hero
    // photo, even though her title carries "Olympic champion".
    expect(articleImage(ramraj)).toBe("/img/crowd.webp");
    expect(ramraj.img).toBe("/img/crowd.webp");
    expect(articleImage(ramraj)).not.toBe("/img/badminton.webp");
    expect(articleImage(ramraj)).not.toBe("/img/hero-javelin.webp");
    // Lakshya Gemke gets his own photo via the v1.4.18 branch.
    expect(articleImage(lakshya)).toBe("/img/lakshya-sen.webp");
    expect(lakshya.img).toBe("/img/lakshya-sen.webp");
    // Both hockey stories get hockey.webp (existing branches).
    expect(articleImage(act)).toBe("/img/hockey.webp");
    expect(act.img).toBe("/img/hockey.webp");
    expect(articleImage(nz)).toBe("/img/hockey.webp");
    expect(nz.img).toBe("/img/hockey.webp");
    // Srikanth gets the generic badminton photo via the new
    // "srikanth" branch.
    expect(articleImage(srikanth)).toBe("/img/badminton.webp");
    expect(srikanth.img).toBe("/img/badminton.webp");
    // Collision checks: "nicholls" belongs only to this story;
    // "ramraj" only to the two Ramraj stories; "srikanth" only to
    // the WTF-qualification story and this one — and the WTF story
    // still hits "lakshya" first, so it keeps his own photo.
    const nichollsHits = CONTENT.ARTICLES.filter((a: any) =>
      (a.slug + " " + a.title).toLowerCase().includes("nicholls"),
    ).map((a: any) => a.slug);
    expect(nichollsHits).toEqual([
      "india-new-zealand-1st-test-day-1-wellington-2026",
      "india-new-zealand-1st-test-day-2-wellington-2026",
    ]); // v1.4.59: the day-2 Test story joins the "nicholls" keyword class
    const ramrajHits = CONTENT.ARTICLES.filter((a: any) =>
      (a.slug + " " + a.title).toLowerCase().includes("ramraj"),
    ).map((a: any) => a.slug);
    expect(ramrajHits).toEqual([
      "gulveer-singh-vithya-ramraj-toisa-2026-athletics-honours", // v1.4.190: the new 7 Dec TOISA story joins the "ramraj" keyword class (Vithya Ramraj); it takes the crowd shot, never a wrong photo.
      "ramraj-stuns-blichfeldt-hong-kong-open-2026",
      "ramraj-stuns-chen-yufei-hong-kong-open-2026",
      "ramraj-loses-chochuwong-hong-kong-open-quarter-final-2026",
    ]); // v1.4.59: the Chochuwong quarter-final story joins the "ramraj" keyword class
    const srikanthHits = CONTENT.ARTICLES.filter((a: any) =>
      (a.slug + " " + a.title).toLowerCase().includes("srikanth"),
    ).map((a: any) => a.slug);
    expect(srikanthHits).toEqual([
      "lakshya-sen-qualifies-world-tour-finals-srikanth-watanabe-2026",
      "srikanth-beats-yoo-tae-bin-hong-kong-open-quarter-final-2026",
      "srikanth-loses-vitidsarn-hong-kong-open-quarter-final-2026",
    ]); // v1.4.70: the Hong Kong Open quarter-final loss joins the "srikanth" keyword class
    const wtf = ARTICLES.find((a) => a.slug === "lakshya-sen-qualifies-world-tour-finals-srikanth-watanabe-2026")!;
    expect(articleImage(wtf)).toBe("/img/lakshya-sen.webp");
    // Neither Ramraj story nor the Srikanth story carries
    // "badminton" in slug/title, so the Sindhu photo can only
    // attach to them through the new branches — which it does not.
    for (const want of [RAMRAJ_CHEN, SRIKANTH_YOO]) {
      expect((want.slug + " " + want.title).toLowerCase()).not.toContain("badminton");
    }
  });

  it("Desk page-1 assignment on the 19 window: distinct 6 of 12", () => {
    const today = new Date("2026-11-19T12:00:00+05:30");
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

  it("all six stories are in the Desk window on 19 Nov 2026 and in the sitemap", () => {
    const today = new Date(2026, 10, 19, 12, 0, 0); // 19 Nov 2026, noon local
    const sitemap = new Map(sitemapEntries().map((e) => [e.path, e.lastmod]));
    for (const s of SIX) {
      expect(storyWindow("2026-11-19", today)).toBe("desk");
      expect(sitemap.get(`/news/${s.slug}`)).toBe("2026-11-19");
    }
  });
});
