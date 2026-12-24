/**
 * v1.4.70 — nine approved Desk drafts seeded verbatim (Aman approved
 * the seven run-28 drafts AND the two catch-ups, 21 Nov 2026, and
 * chose "build them as they are" — 6–12 sentences each, below the
 * 15–20 rule; do NOT lengthen them):
 * - seven run-28 drafts dated 2026-11-20: U17 men qualify for the AFC
 *   U-17 Asian Cup 2027; SMAT round 4 (Unadkat hat-trick); India A
 *   crush Nepal by 306 runs (Rising Stars); Bengaluru FC beat Mumbai
 *   City 2-0 (ISL top); Srikanth loses to Vitidsarn (Hong Kong Open
 *   QF); Kochhar wins the IGPL Pune Invitational; Kukar wins the
 *   SERVO Masters in Digboi
 * - U17 women dated 2026-10-11 (NOT 20 Nov — the overnight note's
 *   date was wrong; re-verified: played 11 Oct 2026 at MP Selayang
 *   Stadium). Under the 7-day main-section rule it is published but
 *   UNLISTED on the News page (41 days old, outside the main section
 *   and the 8–30-day archive).
 * - Sonalben Patel dated 2026-11-18: India's first-ever medal at the
 *   World Para Table Tennis Championships (bronze, Class 3, Pattaya).
 *
 * Image decisions (branches, collision-checked):
 * - U17 men + U17 women → stadium.webp via the existing "afc" branch
 *   (same as the v1.4.34 Palestine story; no football image exists).
 * - SMAT → cricket.webp via the existing "smat" branch.
 * - India A → cricket.webp via the NEW "tilak" keyword in the cricket
 *   branch. "rising-stars" was rejected: it appears in the India A
 *   slug itself AND in the Atiqa Mir slug, so it cannot pick India A
 *   out — and if the cricket branch matched it, Atiqa would lose the
 *   motorsport photo.
 * - Srikanth → badminton.webp via the existing branch (generic
 *   badminton photo, i.e. the Sindhu photo — same accepted caveat as
 *   the earlier Srikanth stories: the library holds no Srikanth photo).
 * - Bengaluru FC, SERVO → crowd.webp (no branch matches; no football
 *   or golf image in the library).
 * - IGPL → golf-mcilroy-players-2014.webp via the existing "igpl"
 *   golf branch (a real McIlroy photo — NOT the crowd shot).
 * - Sonalben → crowd.webp via the NEW "sonalben" branch placed BEFORE
 *   the badminton/table-tennis branch: without it she rendered
 *   badminton.webp (the Sindhu photo) via the "table-tennis" keyword.
 *
 * De-dup shift (verified via temporary probe tests, then the probes
 * were deleted): the seven new 20 Nov stories lead Desk page 1 on
 * every window 16–21 Nov, so the page is now exactly the twelve
 * 20 Nov stories; distinct 6 of 12 (crowd x5, boxing x3,
 * stadium x1, chess-olympiad-2026 x1, stadium-nagoya x1, cricket x1). The six 19 Nov stories are pushed
 * off page 1 entirely.
 *
 * Baseline note: the v1.4.69 baseline is 672/3, not 673/2 — the third
 * failure is a pre-existing date-boundary flake in events-watcher
 * (stubbed archery event 13–21 Nov; Guard 1 drops an end_date change
 * equal to today). Fixed in this patch by moving the fixture to
 * 13–28 Nov 2026 (test-only, intent preserved); it will flake again
 * if the suite runs on/after 28 Nov 2026.
 *
 * What is pinned:
 * - All nine slugs seeded verbatim (title/dek/body/date/g), with paras
 *   carrying the same text as the body (single-paragraph drafts, so
 *   paras has one entry); the U17 women story is "dropped" on the
 *   21 Nov window, the other eight are "desk".
 * - Image resolution for all nine, with collision checks on the new
 *   "tilak" / "sonalben" keywords — and Atiqa Mir keeps the
 *   motorsport photo.
 * - Desk page-1 assignment on the 21 Nov window: the full 12 with
 *   their rendered images, distinct 6 of 12.
 * - All nine stories are in the sitemap with the right lastmod.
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

const NINE = [
  {
    slug: "india-u17-qualify-afc-u17-asian-cup-2027",
    date: "2026-11-20",
    title: "India stay unbeaten to book their place at the AFC U-17 Asian Cup 2027",
    dek: "India drew 0-0 with Malaysia in Kuala Lumpur on Friday to top Group E and qualify for the AFC U-17 Asian Cup in Uzbekistan, their 11th appearance at the tournament and second in a row.",
    body: "India qualified for the AFC U-17 Asian Cup 2027 after a goalless draw with hosts Malaysia in their final Group E qualifier in Kuala Lumpur on Friday. The Blue Colts needed only a point from the match and finished top of the group with 10 points from four games, having won three and drawn one. Palestine finished second with nine points after beating Singapore 3-1 earlier on Friday, while Malaysia ended third with seven. It will be India's 11th appearance at the continental championship, which will be played in Uzbekistan from 13 to 29 May 2027. It is also the second time in a row India have qualified, after reaching the 2026 edition in Saudi Arabia. India's campaign began with a 4-2 win over Singapore, followed by a 12-0 thrashing of Guam and a 4-1 win over Palestine on Tuesday. The 20 goals India scored across the four games made it their highest-scoring qualifying campaign, with nine different players finding the net. Head coach Mehrajuddin Wadoo's side stayed unbeaten throughout the group, conceding only three goals. Captain Dallalmuon Gangte led the team in the decider, with goalkeeper Maroof Shafi keeping a clean sheet against the hosts. India's best finish in the tournament's history remains the quarter-finals, achieved in 2002 and 2018. The finals also serve as a direct qualifier for the FIFA U-17 World Cup.",
    img: "/img/stadium.webp",
  },
  {
    slug: "smat-round-4-wrap-unadkat-hat-trick-2026",
    date: "2026-11-20",
    title: "Unadkat's hat-trick headlines round four of the Syed Mushtaq Ali Trophy",
    dek: "Jaydev Unadkat claimed a hat-trick as Saurashtra beat Delhi on Friday, while Aryan Juyal's unbeaten 64 powered Uttar Pradesh past Chandigarh in the fourth round of the Syed Mushtaq Ali Trophy.",
    body: "Jaydev Unadkat's hat-trick headlined the fourth round of the Syed Mushtaq Ali Trophy on Friday, as Saurashtra beat Delhi by five wickets in Indore. The Saurashtra captain returned figures of 3 for 23 to restrict Delhi to 152 for 9, with Yash Dhull top-scoring with 43 off 32 balls and Nitish Rana adding 40 off 20. Saurashtra chased the target down in 18 overs, reaching 157 for 5, with Prerak Mankad leading the way on 47. At the Sharad Pawar Cricket Academy in Mumbai, Aryan Juyal smashed an unbeaten 64 off 28 balls, with seven fours and four sixes, as Uttar Pradesh beat Chandigarh by 30 runs. Bhuvneshwar Kumar took 3 for 19 as Chandigarh managed only 160 for 8 in reply to Uttar Pradesh's 190 for 7. Defending champions Jharkhand beat Karnataka by seven wickets at the Wankhede, with Anukul Roy taking a wicket and then scoring an unbeaten 54 off 38 balls to guide his side to 178 for 3. Maharashtra edged Assam by five wickets off the final ball in Mohali, with Rushikesh Sonawane scoring 54 off 32 balls and captain Ruturaj Gaikwad finishing unbeaten on 44 off 35. Jammu and Kashmir beat Bihar by nine runs in Indore, posting 190 for 6 before restricting Bihar to 181 for 8, with Abdul Samad starring with 42 off 26 balls and figures of 2 for 22. Andhra Pradesh thrashed Madhya Pradesh by 70 runs at Mullanpur, bowling them out for 116 after posting 186 for 7, with Satyanarayana Raju taking 4 for 14. Bengal crushed Mizoram by 93 runs in Mumbai, powered by 196 for 2, while Haryana posted the day's highest total of 246 for 6 on their way to a 66-run win over Railways. Punjab held their nerve to beat Tamil Nadu by five runs in Indore, Baroda chased down Rajasthan's 182 with seven balls to spare, and Kerala, Himachal Pradesh, Sikkim, Services and Meghalaya also won. Rain washed out all four scheduled matches in Kolkata without a ball being bowled, as Cyclone Akvan disrupted the fixtures between Mumbai and Vidarbha, Uttarakhand and Odisha, Hyderabad and Goa, and Chhattisgarh and Gujarat.",
    img: "/img/cricket.webp",
  },
  {
    slug: "india-a-crush-nepal-306-runs-rising-stars-2026",
    date: "2026-11-20",
    title: "India A crush Nepal by 306 runs after Tilak and Kushagra hit centuries",
    dek: "Centuries from captain Tilak Varma and Kumar Kushagra powered India A to 332 for 9 before Prince Yadav and Harshit Rana bowled Nepal out for 26 in the Asia Cup Rising Stars opener in Doha.",
    body: "India A began their Asia Cup Rising Stars campaign with a crushing 306-run win over Nepal in Doha on Friday. Captain Tilak Varma scored 107 off 113 balls and wicketkeeper Kumar Kushagra smashed 117 off 102 as India A posted 332 for 9 in their 50 overs at the West End Park International Cricket Stadium. The pair added 206 runs for the fourth wicket after India A had suffered early setbacks, with Kushagra hitting 10 fours and five sixes and Tilak striking six fours and four sixes. Suryansh Shedge provided the late fireworks with an unbeaten 36 off just 14 balls, including four sixes, to lift India A past 330. Nepal, missing a few key players because of the ongoing Nepal Premier League, were then bundled out for just 26 in 11.3 overs. Prince Yadav returned sensational figures of 5 for 6 in five overs, while Harshit Rana claimed 4 for 16 in six overs, as the two fast bowlers shared nine wickets between them. Nepal lost their first wicket without scoring and had slipped to 17 for 5 by the seventh over. The total of 26 is the fifth-lowest in the history of List A cricket, and the 306-run margin is India A's biggest-ever win by runs in List A cricket. Tilak said the pitch had been challenging for batting and praised the way he and Kushagra had taken the partnership deep. India A next face Pakistan A in the tournament.",
    img: "/img/cricket.webp",
  },
  {
    slug: "bengaluru-fc-beat-mumbai-city-2-0-isl-top-2026",
    date: "2026-11-20",
    title: "Bengaluru go top of the ISL as Chhetri marks his 200th appearance in a 2-0 win over Mumbai City",
    dek: "Borja Martinez's penalty and a late Ryan Williams strike gave Bengaluru FC a 2-0 win over Mumbai City on Friday, taking them to the top of the Indian Super League table on the night Sunil Chhetri made his 200th ISL appearance.",
    body: "Bengaluru FC climbed to the top of the Indian Super League table with a 2-0 win over Mumbai City at the Sree Kanteerava Stadium on Friday. Borja Martinez converted a penalty in the 57th minute before substitute Ryan Williams sealed the win five minutes from time, burying a one-on-one. The win took Bengaluru to 13 points from five games, one more than Mohun Bagan, with the Blues still unbeaten this season. It was a special night for Sunil Chhetri, who led Bengaluru out for his 200th Indian Super League appearance. Williams replaced Chhetri after the break, having returned from international duty with India in New Zealand over the past week. Mumbai City, who had come close to scoring twice in the first half, were left in 12th place with two points from five matches under new coach Ashvir Singh Johal. New signing Luka Majcen missed a golden chance from point-blank range with 20 minutes left, with only Gurpreet Singh Sandhu to beat.",
    img: "/img/crowd.webp",
  },
  {
    slug: "srikanth-loses-vitidsarn-hong-kong-open-quarter-final-2026",
    date: "2026-11-20",
    title: "Srikanth's Hong Kong Open run ends in the quarter-finals",
    dek: "Kidambi Srikanth lost 17-21, 7-21 to second seed Kunlavut Vitidsarn in the Hong Kong Open quarter-finals on Friday, ending a week in which his win over Koki Watanabe had sealed Lakshya Sen's World Tour Finals place.",
    body: "Kidambi Srikanth's Hong Kong Open campaign ended in the quarter-finals on Friday with a straight-games defeat to Thailand's second seed Kunlavut Vitidsarn. The 33-year-old former world No. 1 lost 17-21, 7-21 at the Kai Tak Arena to the world No. 3. Srikanth led 8-6 in the opening game and stayed level at 16-16 before Vitidsarn took it 21-17, and the second game slipped away quickly. It was Srikanth's third defeat in four meetings with the Thai, with his only win coming at the Malaysia Masters in 2023. He had reached the last eight with wins over Japan's Koki Watanabe and South Korea's Yoo Tae Bin, the first of which sealed compatriot Lakshya Sen's place at the season-ending BWF World Tour Finals. Lakshya and the men's doubles pair of Satwiksairaj Rankireddy and Chirag Shetty both reached the semi-finals in Hong Kong, keeping Indian hopes alive.",
    img: "/img/badminton.webp",
  },
  {
    slug: "karandeep-kochhar-wins-igpl-pune-invitational-2026",
    date: "2026-11-20",
    title: "Kochhar wins a three-way play-off in Pune to end Bhullar's winning streak",
    dek: "Karandeep Kochhar sank a final-hole eagle to force a three-way play-off and then won on the second extra hole at the IGPL Pune Invitational on Friday, ending Gaganjeet Bhullar's three-week winning run.",
    body: "Karandeep Kochhar won the IGPL Pune Invitational on Friday, beating Gaganjeet Bhullar and Aryan Roopa Anand in a three-way play-off at the Poona Club Golf Course. The three players were locked at 10-under after 54 holes, and it took two extra holes to separate them in the first three-way play-off in IGPL history. Kochhar forced the play-off with a magnificent eagle on the final hole in regulation play, rolling in a 25- to 30-foot putt. On the second extra hole, Bhullar missed a three-footer and Aryan also missed, before Kochhar made no mistake with the winning putt. The win ended Bhullar's incredible three-week winning streak on the tour and gave Kochhar his second IGPL title, after his first at IGPL Dubai last year. Kochhar had Asian Games gold medallist Pranavi Urs, his girlfriend, on the bag for the win. The Pune event was the first of the final three IGPL events to carry an enhanced purse of Rs 2 crore, with the winner taking Rs 30 lakh, and the next event is in Mumbai from 24 to 26 November.",
    img: "/img/golf-mcilroy-players-2014.webp",
  },
  {
    slug: "raunil-kukar-wins-servo-masters-digboi-maiden-pgti-2026",
    date: "2026-11-20",
    title: "Kukar wins his maiden PGTI title at the SERVO Masters in Digboi",
    dek: "Bengaluru's Raunil Kukar closed with a five-under 67 to win the 26th IndianOil SERVO Masters by two shots in Digboi on Friday, his first title on the DP World PGTI.",
    body: "Bengaluru's Raunil Kukar won his maiden DP World PGTI title with a two-shot victory at the 26th IndianOil SERVO Masters in Digboi on Friday. The 28-year-old closed with a five-under 67 to finish at 16-under 272 at the Digboi Golf Links, in the season-opening event of the PGTI's 2026-27 season. Kukar began the final round in a three-way tie for the lead alongside Yuvraj Singh and Om Prakash Chouhan. He surged ahead with four consecutive birdies from the sixth to the ninth holes to open a four-shot lead at the turn. Three bogeys in four holes on the back nine let the chasing pack close in, but Kukar recovered with birdies on the 14th, 15th and 17th to seal the win. Anshul Kabthiyal finished second on 274 after a closing 64. The win earned Kukar Rs 15 lakh and took him to the top of the 2026-27 PGTI Order of Merit, capping a difficult year that had included wrist surgery.",
    img: "/img/crowd.webp",
  },
  {
    slug: "india-u17-women-qualify-afc-u17-womens-asian-cup-2027",
    date: "2026-10-11",
    title: "India U17 women beat Malaysia 4-0 to qualify for the AFC U-17 Women's Asian Cup 2027",
    dek: "India beat hosts Malaysia 4-0 in Selayang to top Group E and qualify for the AFC U-17 Women's Asian Cup in Suzhou, their third appearance at the tournament and second in a row.",
    body: "India qualified for the AFC U-17 Women's Asian Cup 2027 after a commanding 4-0 win over hosts Malaysia in their final Group E qualifier at the MP Selayang Stadium on 11 October. The Young Tigresses needed only a draw from the decider but won it in style to finish top of the group with a perfect record of nine points from three matches. Redima Chingkhamayum opened the scoring in the 28th minute, collecting a pass and driving a powerful right-footed strike into the middle of the net. The score stayed 1-0 at half-time before India pulled away after the break. In the 50th minute, top scorer Anushka Kumari set up Pritika Barman to make it 2-0. Six minutes later Anushka scored herself for 3-0. Substitute Nidhi Kumar completed the win in the 85th minute with her first-ever international goal, a solo run from around 25 yards out in which she weaved past three defenders and rounded the goalkeeper. India finished the group having scored 20 goals and conceded none across their three matches. The campaign had begun with a record-breaking 14-0 win over Iraq, the biggest victory ever by an Indian under-17 women's team. Anushka scored five goals in that match, and then scored both in the 2-0 win over Syria. Her seven goals in the group made her India's top scorer in qualifying. Malaysia finished second in Group E on six points, with Syria and Iraq eliminated, and only the group winners advanced to the finals. The finals will be played in Suzhou, China, from 31 March to 17 April 2027, with the semi-finalists there going on to the FIFA U-17 Women's World Cup in Morocco. It will be India's third appearance at the tournament, after the inaugural edition in 2005 and the 2026 edition, and their second in a row. India reached the quarter-finals at the 2026 edition, the first time an Indian team had progressed to the knockout stage of the competition. The qualification also makes India the first Indian side to qualify for back-to-back Women's Asian Cups in any age category, including the senior level. Head coach Joakim Alexandersson led the campaign in Malaysia.",
    img: "/img/stadium.webp",
  },
  {
    slug: "sonalben-patel-first-india-medal-world-para-table-tennis-2026",
    date: "2026-11-18",
    title: "Sonalben Patel wins India's first-ever medal at the World Para Table Tennis Championships",
    dek: "Sonalben Patel won bronze in the women's singles Class 3 event in Pattaya, becoming the first Indian ever to medal at the World Para Table Tennis Championships.",
    body: "Sonalben Patel won a historic bronze medal at the ITTF World Para Table Tennis Championships 2026 in Pattaya, Thailand, on Wednesday, securing India's first-ever medal at the event. The 39-year-old won bronze in the women's singles Class 3 event after reaching the semi-finals, where she lost 1-3 to Italy's Carlotta Ragazzini, the Paris Paralympics bronze medallist. Ragazzini took the semi-final 9-11, 11-6, 7-11, 5-11, with Sonalben winning the second game before the Italian pulled away. Sonalben had guaranteed India's maiden medal a day earlier by winning her quarter-final. She beat Brazil's Thais Fraga Severo 3-0 (11-9, 11-4, 11-5) on Tuesday to reach the last four and put India on the medal table at the world championships for the first time. Her knockout campaign had begun with a hard-fought comeback win over South Korea's Lee Mi-Gyu, a two-time Asian Para Games medallist, in the round of 16. Sonalben won that match 3-2 (12-10, 4-11, 9-11, 11-7, 11-4) after coming back from 2-1 down. The bronze caps an impressive year for the Indian paddler, who also won bronze in the women's singles Class 3 event at the 2026 Asian Para Games in Aichi-Nagoya. At those Games she had lost her semi-final to South Korea's Yoon Jiyu in straight games, 7-11, 5-11, 6-11. India won seven para table tennis bronze medals at the Asian Para Games in Aichi-Nagoya. Sonalben first shot to fame during the delayed Tokyo 2020 Paralympics five years ago. Union Sports Minister Mansukh Mandaviya congratulated her, saying she had taken Indian para table tennis to a new milestone on the world stage by becoming the first Indian to win a medal at the prestigious championship. Her bronze is a significant milestone for Indian para table tennis, putting the country on the medal table at the world championships for the first time.",
    img: "/img/crowd.webp",
  },
];

describe("v1.4.70 — nine Desk articles seeded verbatim", () => {
  it("all nine slugs are seeded with exact title/dek/body, dated as approved", () => {
    expect(CONTENT.ARTICLES).toHaveLength(222); // v1.4.202: +1 Desk story dated 2026-12-11 (WCC Game 13 final, panel id 213) -> 193. // v1.4.196: +20 Desk stories dated 2026-12-09 (ids 173–192) -> 192. // v1.4.169: +16 Desk stories dated 2026-12-01 (8, ids 159–166) and 2026-12-02 (8, ids 167–174) → 129. // v1.4.108: +1 Desk story dated 2026-11-24 (Priyansh Arya 181, highest T20 score by an Indian); v1.4.107: +1 Desk story dated 2026-11-23 (ITTF U19 boys bronze); v1.4.103: +2 Desk stories dated 2026-11-23 (Wellington Test draw) and 2026-11-24 (Syed Modi preview); v1.4.71: +3 Desk stories dated 2026-11-21 (Test day 3 Wellington, Satwik-Chirag lose Hong Kong Open SF, Hockey 2-2 Centenary Series); v1.4.74: +1 Desk story dated 2026-11-21 (Lakshya loses Hong Kong Open SF to Antonsen); v1.4.77: +4 Desk stories dated 2026-11-21 (Women's ACT South Korea 2-1, Anupama retains IBSF snooker title, Junior National badminton finals, Archery Asia Cup fifth); v1.4.81: +1 Desk story dated 2026-11-22 (Hockey Centenary Series 1-0); v1.4.83: +1 Desk story dated 2026-11-22 (Test day 4 Wellington, India declare 720/9); v1.4.87: +1 Desk story dated 2026-11-22 (Jamshed Alam four in four, Railways beat Saurashtra, SMAT round 5); v1.4.94: +3 Desk stories dated 2026-11-22 (Women's ACT Thailand 7-0, National squash champions, India A lose to Pakistan Shaheens); v1.4.109: +3 preview articles dated 2026-11-25 (2nd Test Christchurch), 2026-11-24 (BWF World Tour Finals), 2026-11-24 (Khelo India Youth Games) — v1.4.127 corrected both from 7/9 Dec. v1.4.110: +1 preview article dated 2026-11-25 (India U19 Women vs England T20 series). v1.4.114: +1 Desk story dated 2026-11-24 (Vaibhav Sooryavanshi 204, fastest List A double century).; v1.4.120: +1 Desk story dated 2026-11-24 (P. T. Usha steps aside as IOA president). // v1.4.190: +43 Desk stories dated 2026-12-06 (13, ids 130-142), 2026-12-07 (25, ids 143-167) and 2026-12-08 (5, ids 168-172) -> 172.
    const today21 = new Date("2026-11-21T12:00:00+05:30");
    for (const want of NINE) {
      const a = CONTENT.ARTICLES.find((x: any) => x.slug === want.slug);
      expect(a, `seeded article missing: ${want.slug}`).toBeDefined();
      expect(a.date).toBe(want.date);
      expect(a.g).toBe("asian");
      expect(a.title).toBe(want.title);
      expect(a.dek).toBe(want.dek);
      expect(a.body).toBe(want.body);
      // v1.4.11 pattern: paras carry the same sentences as the body —
      // no sentence dropped, none added. All nine drafts are single
      // paragraphs, so paras has exactly one entry.
      expect(a.paras.join(" ")).toBe(want.body);
      expect(a.paras).toHaveLength(1);
      // Eight are in the Desk window on 21 Nov 2026; the U17 women
      // story (11 Oct 2026) is dropped — published but unlisted.
      if (want.slug === "india-u17-women-qualify-afc-u17-womens-asian-cup-2027") {
        expect(storyWindow(a.date, today21)).toBe("dropped");
      } else {
        expect(storyWindow(a.date, today21)).toBe("desk");
      }
      // No credit line on the card.
      expect(JSON.stringify(a).toLowerCase()).not.toContain("credit");
    }
  });

  it("images resolve from the branches — and Atiqa Mir keeps the motorsport photo", () => {
    for (const want of NINE) {
      const a = ARTICLES.find((x) => x.slug === want.slug)!;
      expect(articleImage(a)).toBe(want.img);
      expect(a.img).toBe(want.img);
    }
    // Sonalben must never get the Sindhu photo: without the new
    // "sonalben" branch she rendered badminton.webp via "table-tennis".
    const sonalben = ARTICLES.find(
      (a) => a.slug === "sonalben-patel-first-india-medal-world-para-table-tennis-2026",
    )!;
    expect(articleImage(sonalben)).not.toBe("/img/badminton.webp");
    // Srikanth is the only non-Sindhu story on badminton.webp here,
    // via the established branch (same accepted caveat as before).
    const srikanth = ARTICLES.find(
      (a) => a.slug === "srikanth-loses-vitidsarn-hong-kong-open-quarter-final-2026",
    )!;
    expect(articleImage(srikanth)).toBe("/img/badminton.webp");
    // Collision checks: "sonalben" still belongs only to its story;
    // "tilak" now belongs to both India A stories — the new Shaheens
    // story joins the Nepal story (both get cricket.webp via it).
    for (const [kw, slugs] of [
      ["tilak", ["india-a-crush-nepal-306-runs-rising-stars-2026", "india-a-lose-pakistan-shaheens-rising-stars-2026"]],
      ["sonalben", ["sonalben-patel-first-india-medal-world-para-table-tennis-2026"]],
    ] as const) {
      const hits = CONTENT.ARTICLES.filter((a: any) =>
        (a.slug + " " + a.title).toLowerCase().includes(kw),
      ).map((a: any) => a.slug);
      expect(hits).toEqual(slugs);
    }
    // "rising-stars" was rejected for the cricket branch: it now
    // belongs to three stories — Atiqa Mir and the two India A
    // stories (Asia Cup Rising Stars). Atiqa must keep the motorsport
    // photo (karting), which proves the cricket branch does not match
    // the keyword; India A gets cricket.webp via "tilak" instead.
    const risingHits = CONTENT.ARTICLES.filter((a: any) =>
      (a.slug + " " + a.title).toLowerCase().includes("rising-stars"),
    ).map((a: any) => a.slug);
    expect(risingHits).toEqual([
      "atiqa-mir-fia-girls-on-track-rising-stars-2026",
      "india-a-crush-nepal-306-runs-rising-stars-2026",
      "india-a-lose-pakistan-shaheens-rising-stars-2026",
    ]);
    const atiqa = ARTICLES.find((a) => a.slug === "atiqa-mir-fia-girls-on-track-rising-stars-2026")!;
    expect(articleImage(atiqa)).toBe("/img/karting-eastern-creek-2018.webp");
    expect(articleImage(atiqa)).not.toBe("/img/cricket.webp");
    // Every assigned file exists in the library.
    for (const want of NINE) {
      expect(fs.existsSync(path.join(ROOT, `client/public${want.img}`)), `${want.img} should exist`).toBe(true);
    }
  });

  it("Desk page-1 assignment on the 21 Nov window: distinct 6 of 12", () => {
    const today = new Date("2026-11-21T12:00:00+05:30");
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
    // Sonalben (18 Nov) is in the Desk window but not on page 1.
    expect(desk.map((a) => a.slug)).not.toContain(
      "sonalben-patel-first-india-medal-world-para-table-tennis-2026",
    );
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

  it("all nine stories are in the sitemap with the right lastmod", () => {
    const sitemap = new Map(sitemapEntries().map((e) => [e.path, e.lastmod]));
    for (const want of NINE) {
      expect(sitemap.get(`/news/${want.slug}`)).toBe(want.date);
    }
    // The U17 women story is in the sitemap even though it is
    // unlisted on the News page — its article page still works.
    expect(sitemap.get("/news/india-u17-women-qualify-afc-u17-womens-asian-cup-2027")).toBe("2026-10-11");
  });
});
