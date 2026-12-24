/**
 * v1.4.34 — three new Desk articles seeded verbatim in content.json
 * (run-15 drafts approved by Aman, 17 Nov 2026):
 * - Dhoni retires from the IPL, becomes CSK team mentor
 * - Bagga stuns Dhiraj in a shoot-off; Ankita, Priyansh and Chikitha
 *   take National archery golds in Shillong
 * - India beat 10-man Palestine 4-1, AFC U-17 Asian Cup qualifiers
 *
 * What is pinned:
 * - All three slugs are present in content.json with the exact approved
 *   title / dek / body, dated 2026-11-17, group "asian" (the Desk
 *   sports-story convention), and paras that reproduce the body
 *   sentence-for-sentence (v1.4.11 pattern: body == paras.join(" ")).
 * - Sport and image resolve through the existing branches — no new
 *   image files: the Dhoni slug/title carries "dhoni", so the
 *   cricket branch returns the cricket photo; the archery slug
 *   carries "archery", so it returns the archery photo; the
 *   Palestine slug carries "afc", so the football branch returns
 *   the stadium photo (the v1.4.11 fallback — no football image
 *   exists in the library). All three photos are real files in
 *   client/public/img. The "dhoni" and "afc" keywords are
 *   collision-checked: no other seeded slug/title contains them.
 * - All three stories land in the Desk window on 17 Nov 2026 (last
 *   7 days, newest first) and are in the sitemap as /news/<slug>.
 * - The held-out retention-day trades are NOT in the Dhoni draft:
 *   no Livingstone, Edwards, Khaleel, Ellis, Natarajan or Zeeshan.
 *   No credit line on any card.
 *
 * Image caveat (accepted class, v1.4.17/v1.4.29): cricket.webp and
 * archery.webp are women's photos. v1.4.42: the Dhoni story no longer
 * uses cricket.webp — it has its own photo, MS Dhoni batting at the
 * 2013 ICC Champions Trophy (dhoni-batting.webp). The Blind and Shami
 * stories still map to cricket.webp, and the Bagga story leads with
 * the men's recurve final on the women's archery photo, though it
 * also covers Ankita's and Chikitha's golds. No fitting men's photo
 * exists in the library for either sport. The Palestine story uses
 * the neutral stadium shot.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { ARTICLES, articleImage } from "@/data";
import { storyWindow } from "@/lib/news-window";
import { sitemapEntries } from "../../client/src/lib/seo";

const ROOT = path.resolve(__dirname, "../..");
const CONTENT = JSON.parse(
  fs.readFileSync(path.resolve(ROOT, "client/src/data/content.json"), "utf8"),
);

const DHONI = {
  slug: "ms-dhoni-retires-ipl-csk-team-mentor-2026",
  date: "2026-11-17",
  title: "Dhoni ends his IPL playing career as CSK appoint him team mentor",
  dek: "Mahendra Singh Dhoni has retired from the Indian Premier League on the retention deadline day, bringing the curtain down on his playing career and taking over as Chennai Super Kings' team mentor.",
  body: "Mahendra Singh Dhoni has retired from the Indian Premier League, bringing the curtain down on his career as an active player on Tuesday. Chennai Super Kings announced on the retention deadline day for IPL 2027 that Dhoni will take over as the franchise's team mentor from next season. The announcement ends a journey that began in 2008, when Dhoni became the costliest buy at the inaugural IPL auction, with CSK paying $1.5 million for him. He went on to lead the Super Kings to five IPL titles and two Champions League T20 crowns. Dhoni is the franchise's most-capped player, with 272 appearances, and its second-highest run-scorer, with 5,314 runs. He missed the entire 2026 season with a calf injury and has been battling a recurring knee issue since 2023. In recent seasons his powers with the bat had waned, and he could only play a few overs lower down the order, with mixed results. His retirement comes after three years in which CSK failed to reach the playoffs, and after a coaching overhaul earlier this year in which Zaheer Khan replaced Stephen Fleming, who had been at the helm for 17 years. CSK owner N. Srinivasan said there is no CSK without MS Dhoni, adding that the two had walked and grown alongside each other for nearly two decades. Fellow owner Rupa Gurunath said Dhoni comes along once in a lifetime and that his experience will be invaluable as a mentor, especially with many youngsters in the squad. Dhoni, who captained India across all three formats, retired from Test cricket on 30 December 2014 and from international cricket on 15 August 2020. Retention day also brought confirmed trades, with Hardik Pandya moving from Mumbai Indians to Punjab Kings and Arshdeep Singh heading the other way, Rishabh Pant returning to Delhi Capitals from Lucknow Super Giants with Kuldeep Yadav moving to Lucknow, and Harshal Patel traded from Sunrisers Hyderabad to Gujarat Titans.",
};

const BAGGA = {
  slug: "dhruv-bagga-beats-dhiraj-national-archery-finals-shillong-2026",
  date: "2026-11-17",
  title:
    "Bagga stuns Dhiraj in a shoot-off as Ankita, Priyansh and Chikitha take National archery golds",
  dek: "Dhruv Bagga upset Olympian B. Dhiraj in a shoot-off to win the men's recurve title on the concluding day of the Senior National Archery Championships in Shillong, as Ankita Bhakat, Priyansh and Chikitha Taniparthi also took individual golds.",
  body: "Delhi's Dhruv Bagga upset Olympian B. Dhiraj to win the men's recurve individual title on the concluding day of the Senior National Archery Championships in Shillong on Tuesday. The 23-year-old stunned the World Cup Finals gold medallist 6-5 in a shoot-off, hitting the innermost yellow ring with a 10 after Dhiraj had shot a 9. Bagga took the first set with two consecutive 10s, before Dhiraj rallied to share the second set and win the third and fourth to lead 5-3. Bagga drew level to force the tie-breaker, and afterwards said he focuses only on his shooting process, adding that a recent exposure trip to Korea had left him familiar with the conditions in Shillong. Olympian Ankita Bhakat beat her Asian Games team gold-winning team-mate Kumkum Mohod 6-4 to take the women's recurve gold. The defeat ended Kumkum's hopes of a golden treble, though she had already led Maharashtra to the women's and mixed team titles, so the individual final was her third match in a row. In the compound men's final, Priyansh, who had topped the qualification round, beat the seasoned Rajat Chauhan 148-145 to collect his second individual gold after four years. Chikitha Taniparthi won the compound women's crown, beating Madhuravarshini Muruganantham 147-141 to earn Telangana's maiden individual gold. Maharashtra won the men's recurve team title after Services conceded a walkover, and beat Haryana 5-4 in a shoot-off in the women's final. In the mixed team final, Kumkum and Parth Salunkhe beat Railways' Mrinal Chauhan and Ruma Biswas 6-2, completing Maharashtra's sweep of the recurve team events. Punjab took both compound team titles, beating Madhya Pradesh 231-225 in the men's final and Uttar Pradesh 230-229 in the women's, while Delhi beat Uttar Pradesh 156-155 in the mixed team final. Priyansh also helped Delhi to that mixed team title, capping a fine day for the qualification topper.",
};

const PALESTINE = {
  slug: "india-beat-palestine-4-1-afc-u17-asian-cup-qualifiers-2026",
  date: "2026-11-17",
  title: "India beat 10-man Palestine 4-1 to move within reach of the AFC U-17 Asian Cup",
  dek: "India beat Palestine 4-1 in Kuala Lumpur on Tuesday to make it three wins from three in their AFC U-17 Asian Cup qualifying group and move within touching distance of the finals in Uzbekistan.",
  body: "India beat Palestine 4-1 in their AFC U-17 Asian Cup qualifying match in Kuala Lumpur on Tuesday to move within touching distance of the finals in Uzbekistan in 2027. It was the Blue Colts' third win in a row in Group E, after victories over Singapore and Guam, and they sit top of the group with nine points. Kamgouhao Doungel put India ahead inside the first seven minutes at the Kuala Lumpur Football Stadium. Palestine were reduced to ten men in the 10th minute, when Mohammed Jamhour was sent off for a foul on Raj Wahengbam. Yazan restored parity for Palestine before half-time, and the match was then suspended for an hour at the break because of torrential rain. After the delay, India scored three more goals through Mukundo Ningthoujam, captain Dallalmuon Gangte and Zoramdinthara to seal the win. India will confirm their place at the finals with a draw against hosts Malaysia in Friday's final group game. The finals will be played in Uzbekistan in 2027.",
};

const WANTS = [DHONI, BAGGA, PALESTINE];

describe("v1.4.34 — three new Desk articles seeded verbatim", () => {
  it("all three slugs are seeded in content.json with exact title/dek/body, dated 2026-11-17", () => {
    expect(CONTENT.ARTICLES).toHaveLength(222); // v1.4.202: +1 Desk story dated 2026-12-11 (WCC Game 13 final, panel id 213) -> 193. // v1.4.196: +20 Desk stories dated 2026-12-09 (ids 173–192) -> 192. // v1.4.169: +16 Desk stories dated 2026-12-01 (8, ids 159–166) and 2026-12-02 (8, ids 167–174) → 129. // v1.4.108: +1 Desk story dated 2026-11-24 (Priyansh Arya 181, highest T20 score by an Indian); v1.4.107: +1 Desk story dated 2026-11-23 (ITTF U19 boys bronze); v1.4.103: +2 Desk stories dated 2026-11-23 (Wellington Test draw) and 2026-11-24 (Syed Modi preview); v1.4.48: +3 Desk stories dated 2026-11-18 (Lakshya Merkle, Blind Asia Cup semi, Bihar SMAT chase); v1.4.52: +2 Desk stories dated 2026-11-18 (Lakshya WTF qualification, Ramraj stuns Blichfeldt); v1.4.57: +6 Desk stories dated 2026-11-19; v1.4.59: +3 Desk stories dated 2026-11-20; v1.4.61: +2 Desk stories dated 2026-11-20; v1.4.70: +7 Desk stories dated 2026-11-20, +1 dated 2026-11-18 (Sonalben Patel), +1 dated 2026-10-11 (U17 women); v1.4.71: +3 Desk stories dated 2026-11-21 (Test day 3 Wellington, Satwik-Chirag lose Hong Kong Open SF, Hockey 2-2 Centenary Series); v1.4.74: +1 Desk story dated 2026-11-21 (Lakshya loses Hong Kong Open SF to Antonsen); v1.4.77: +4 Desk stories dated 2026-11-21 (Women's ACT South Korea 2-1, Anupama retains IBSF snooker title, Junior National badminton finals, Archery Asia Cup fifth); v1.4.81: +1 Desk story dated 2026-11-22 (Hockey Centenary Series 1-0); v1.4.83: +1 Desk story dated 2026-11-22 (Test day 4 Wellington, India declare 720/9); v1.4.87: +1 Desk story dated 2026-11-22 (Jamshed Alam four in four, Railways beat Saurashtra, SMAT round 5); v1.4.94: +3 Desk stories dated 2026-11-22 (Women's ACT Thailand 7-0, National squash champions, India A lose to Pakistan Shaheens); v1.4.109: +3 preview articles dated 2026-11-25 (2nd Test Christchurch), 2026-11-24 (BWF World Tour Finals), 2026-11-24 (Khelo India Youth Games) — v1.4.127 corrected both from 7/9 Dec. v1.4.110: +1 preview article dated 2026-11-25 (India U19 Women vs England T20 series). v1.4.114: +1 Desk story dated 2026-11-24 (Vaibhav Sooryavanshi 204, fastest List A double century).; v1.4.120: +1 Desk story dated 2026-11-24 (P. T. Usha steps aside as IOA president). // v1.4.190: +43 Desk stories dated 2026-12-06 (13, ids 130-142), 2026-12-07 (25, ids 143-167) and 2026-12-08 (5, ids 168-172) -> 172.
    for (const want of WANTS) {
      const a = CONTENT.ARTICLES.find((x: any) => x.slug === want.slug);
      expect(a, `seeded article missing: ${want.slug}`).toBeDefined();
      expect(a.date).toBe("2026-11-17");
      expect(a.g).toBe("asian");
      expect(a.title).toBe(want.title);
      expect(a.dek).toBe(want.dek);
      expect(a.body).toBe(want.body);
      // v1.4.11 pattern: paras carry the same sentences as the body —
      // no sentence dropped, none added.
      expect(a.paras.join(" ")).toBe(want.body);
      // No credit line on the card.
      expect(JSON.stringify(a).toLowerCase()).not.toContain("credit");
    }
  });

  it("sport and image resolve through the existing branches (no new image files)", () => {
    const dhoni = ARTICLES.find((a) => a.slug === DHONI.slug)!;
    const bagga = ARTICLES.find((a) => a.slug === BAGGA.slug)!;
    const palestine = ARTICLES.find((a) => a.slug === PALESTINE.slug)!;
    // Dhoni: the slug carries "dhoni" — the dhoni branch matches the
    // player's name (no other seeded slug/title contains it). v1.4.42:
    // the branch now returns his own photo, dhoni-batting.webp
    // (MS Dhoni batting, ICC Champions Trophy 2013), instead of
    // the women's cricket.webp.
    expect((dhoni.slug + " " + dhoni.title).toLowerCase()).toContain("dhoni");
    expect(articleImage(dhoni)).toBe("/img/dhoni-batting.webp");
    expect(dhoni.img).toBe("/img/dhoni-batting.webp");
    // Archery: the slug carries "archery".
    expect((bagga.slug + " " + bagga.title).toLowerCase()).toContain("archery");
    expect(articleImage(bagga)).toBe("/img/archery.webp");
    expect(bagga.img).toBe("/img/archery.webp");
    // Palestine: the slug carries "afc" — the football branch matches
    // the confederation abbreviation; the stadium photo is the v1.4.11
    // fallback, since no football image exists in the library.
    // v1.4.70: the two new U17 stories carry "afc" too (U17 men and
    // U17 women, both AFC U-17 Asian Cup qualifiers) and render the
    // same stadium photo through the same branch.
    expect((palestine.slug + " " + palestine.title).toLowerCase()).toContain("afc");
    expect(articleImage(palestine)).toBe("/img/stadium.webp");
    expect(palestine.img).toBe("/img/stadium.webp");
    for (const img of ["/img/dhoni-batting.webp", "/img/cricket.webp", "/img/archery.webp", "/img/stadium.webp"]) {
      expect(fs.existsSync(path.resolve(ROOT, `client/public${img}`))).toBe(true);
    }
    // Collision check: the "dhoni" keyword belongs to exactly one
    // seeded story; "afc" now belongs to five (the v1.4.34 Palestine
    // story plus the two v1.4.70 U17 stories, plus the two new 9 Dec
    // stories — East Bengal's AFC Champions League Two exit and the
    // AFC U20 draw), all five rendering stadium.webp through the
    // same branch.
    {
      const dhoniHits = CONTENT.ARTICLES.filter((a: any) =>
        (a.slug + " " + a.title).toLowerCase().includes("dhoni"),
      );
      expect(dhoniHits).toHaveLength(1);
      const afcHits = CONTENT.ARTICLES.filter((a: any) =>
        (a.slug + " " + a.title).toLowerCase().includes("afc"),
      ).map((a: any) => a.slug);
      expect(afcHits).toEqual([
        "east-bengal-bow-out-acl-two-al-shorta-3-0-2026",
        "india-drawn-japan-jordan-oman-afc-u20-asian-cup-2027",
        "india-beat-palestine-4-1-afc-u17-asian-cup-qualifiers-2026",
        "india-u17-qualify-afc-u17-asian-cup-2027",
        "india-u17-women-qualify-afc-u17-womens-asian-cup-2027",
      ]);
    }
  });

  it("all three stories are in the Desk window on 17 Nov 2026 and in the sitemap", () => {
    const today = new Date(2026, 10, 17, 12, 0, 0); // 17 Nov 2026, noon local
    for (const want of WANTS) {
      expect(storyWindow(want.date, today)).toBe("desk");
    }
    const sitemap = new Map(sitemapEntries().map((e) => [e.path, e.lastmod]));
    for (const want of WANTS) {
      expect(sitemap.get(`/news/${want.slug}`)).toBe("2026-11-17");
    }
  });

  it("the held-out retention-day trades are not in the Dhoni draft", () => {
    const dhoni = CONTENT.ARTICLES.find((x: any) => x.slug === DHONI.slug);
    const text = JSON.stringify(dhoni);
    for (const name of ["Livingstone", "Edwards", "Khaleel", "Ellis", "Natarajan", "Zeeshan"]) {
      expect(text).not.toContain(name);
    }
  });
});
