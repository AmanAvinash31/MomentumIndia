/**
 * v1.4.29 — two new Desk articles seeded verbatim in content.json
 * (run-11 drafts approved by Aman, 17 Nov 2026):
 * - Patidar's 135 off 48, Madhya Pradesh vs Assam, SMAT round two
 * - Mahimkar's double crown + Spruha Joshi's girls' U19 title,
 *   Maharashtra Open badminton finals
 *
 * What is pinned:
 * - Both slugs are present in content.json with the exact approved
 *   title / dek / body, dated 2026-11-16, group "asian" (the Desk
 *   sports-story convention), and paras that reproduce the body
 *   sentence-for-sentence (v1.4.11 pattern: body == paras.join(" ")).
 * - Sport and image resolve through the existing branches — no new
 *   image code: the SMAT slug carries "smat" (and the title carries
 *   "mushtaq"), so articleImage returns the cricket photo; the
 *   badminton slug carries "badminton", so it returns the badminton
 *   photo. Both photos are real files in client/public/img.
 * - Both stories land in the Desk window on 17 Nov 2026 (last 7 days,
 *   newest first) and are in the sitemap as /news/<slug>.
 * - The Calicut FC catch-up was NOT approved and is NOT seeded: no
 *   slug or text mentions Calicut FC (v1.4.190 narrows the guard to
 *   the FC catch-up itself — the approved PVL Calicut Heroes stories
 *   dated 6–7 Dec legitimately mention Calicut). No credit line on
 *   either card.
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

const SMAT = {
  slug: "patidar-135-madhya-pradesh-smat-round-2-2026",
  date: "2026-11-16",
  title:
    "Patidar's 135 off 48 powers Madhya Pradesh to a 131-run win as round two of the Syed Mushtaq Ali Trophy unfolds",
  dek: "Rajat Patidar's unbeaten 135 off 48 balls headlined the second round of the Syed Mushtaq Ali Trophy on Monday, as Madhya Pradesh thrashed Assam by 131 runs in Chandigarh.",
  body: "Rajat Patidar produced a breathtaking unbeaten 135 off just 48 balls as Madhya Pradesh thrashed Assam by 131 runs in the Syed Mushtaq Ali Trophy on Monday. At the PCA International Cricket Stadium in New Chandigarh, Patidar's explosive knock, with Shivang Kumar's 61 off 38 balls alongside him, propelled Madhya Pradesh to 250 for 6 in 20 overs. Assam, in reply, were bowled out for 119 in 17.4 overs, with Kumar Kartikeya returning figures of 3 for 17. At the Holkar Stadium in Indore, Jammu and Kashmir held their nerve to defeat Tamil Nadu by six runs in a high-scoring encounter, posting 201 for 7 on the back of Qamran Iqbal's 70 off 37 balls and Shubham Khajuria's 53 off 34. Tamil Nadu's chase, led by Amit Sathvik's 67 off 31 balls, fell short at 195 for 9, with Qamran named player of the match. Uttarakhand defeated Goa by five wickets at Eden Gardens in Kolkata, chasing down a target of 169 with 11 balls to spare, Aarav Mahajan anchoring the chase with an unbeaten 60 off 38 balls. At the Wankhede Stadium in Mumbai, Uttar Pradesh defeated Karnataka by 16 runs after posting 204 for 5, Divyansh Joshi leading the batting with 65 off 34 balls while Smaran Ravichandran's 68 off 39 kept Karnataka in the contest. Elsewhere on Monday, Rajasthan secured a 55-run victory over defending champions Jharkhand, bowling them out for 111 after posting 166. Vidarbha produced a commanding eight-wicket win over Odisha, chasing down 162 with 14 balls to spare behind an opening stand of 125 between Danish Malewar and Atharva Taide. Himachal Pradesh held their nerve to defeat Andhra by eight runs, while Bihar completed the day's successful chases with a six-wicket win over Railways. Mumbai also won on the day, beating Gujarat by five wickets after chasing down 197 in 15.4 overs.",
};

const BADMINTON = {
  slug: "mahimkar-double-crown-maharashtra-open-badminton-2026",
  date: "2026-11-16",
  title:
    "Mahimkar clinches a double crown as Spruha Joshi wins the girls' under-19 title at the Maharashtra Open",
  dek: "Harshit Mahimkar won the men's singles and boys' under-19 titles at the Bombay Gymkhana Maharashtra State Open Badminton Tournament on Monday, while unseeded Spruha Joshi took the girls' under-19 crown.",
  body: "Harshit Mahimkar of Greater Mumbai capped a fine double, winning the men's singles and boys' under-19 singles titles at the Bombay Gymkhana Maharashtra State Open Badminton Tournament on Monday. Seeded third among the men, Mahimkar outplayed Thane's fourth seed Ved Bhoir 15-6, 15-3 for the title. He then lived up to his billing as the top seed in the boys' under-19, defeating Palghar's sixth seed Ruturaj Chipat 15-9, 15-5. Unseeded Spruha Joshi of Mumbai Suburban kept up her good form, rallying from the loss of the first game to defeat Greater Mumbai's Anvisha Ghorpade 12-15, 15-6, 16-14 for the girls' under-19 title. There was solace for Anvisha, who won the under-17 final, defeating Imaan Motorwala 15-9, 15-7. In the boys' under-17 final, Akshat Raisurana of Greater Mumbai beat Dhruv Pawar 15-10, 11-15, 15-12.",
};

describe("v1.4.29 — two new Desk articles seeded verbatim", () => {
  it("both slugs are seeded in content.json with exact title/dek/body, dated 2026-11-16", () => {
    expect(CONTENT.ARTICLES).toHaveLength(222); // v1.4.202: +1 Desk story dated 2026-12-11 (WCC Game 13 final, panel id 213) -> 193. // v1.4.196: +20 Desk stories dated 2026-12-09 (ids 173–192) -> 192. // v1.4.169: +16 Desk stories dated 2026-12-01 (8, ids 159–166) and 2026-12-02 (8, ids 167–174) → 129. // v1.4.108: +1 Desk story dated 2026-11-24 (Priyansh Arya 181, highest T20 score by an Indian); v1.4.107: +1 Desk story dated 2026-11-23 (ITTF U19 boys bronze); v1.4.103: +2 Desk stories dated 2026-11-23 (Wellington Test draw) and 2026-11-24 (Syed Modi preview); v1.4.48: +3 Desk stories dated 2026-11-18 (Lakshya Merkle, Blind Asia Cup semi, Bihar SMAT chase); v1.4.52: +2 Desk stories dated 2026-11-18 (Lakshya WTF qualification, Ramraj stuns Blichfeldt); v1.4.57: +6 Desk stories dated 2026-11-19; v1.4.59: +3 Desk stories dated 2026-11-20; v1.4.61: +2 Desk stories dated 2026-11-20; v1.4.70: +7 Desk stories dated 2026-11-20, +1 dated 2026-11-18 (Sonalben Patel), +1 dated 2026-10-11 (U17 women); v1.4.71: +3 Desk stories dated 2026-11-21 (Test day 3 Wellington, Satwik-Chirag lose Hong Kong Open SF, Hockey 2-2 Centenary Series); v1.4.74: +1 Desk story dated 2026-11-21 (Lakshya loses Hong Kong Open SF to Antonsen); v1.4.77: +4 Desk stories dated 2026-11-21 (Women's ACT South Korea 2-1, Anupama retains IBSF snooker title, Junior National badminton finals, Archery Asia Cup fifth); v1.4.81: +1 Desk story dated 2026-11-22 (Hockey Centenary Series 1-0); v1.4.83: +1 Desk story dated 2026-11-22 (Test day 4 Wellington, India declare 720/9); v1.4.87: +1 Desk story dated 2026-11-22 (Jamshed Alam four in four, Railways beat Saurashtra, SMAT round 5); v1.4.94: +3 Desk stories dated 2026-11-22 (Women's ACT Thailand 7-0, National squash champions, India A lose to Pakistan Shaheens); v1.4.109: +3 preview articles dated 2026-11-25 (2nd Test Christchurch), 2026-11-24 (BWF World Tour Finals), 2026-11-24 (Khelo India Youth Games) — v1.4.127 corrected both from 7/9 Dec. v1.4.110: +1 preview article dated 2026-11-25 (India U19 Women vs England T20 series). v1.4.114: +1 Desk story dated 2026-11-24 (Vaibhav Sooryavanshi 204, fastest List A double century).; v1.4.120: +1 Desk story dated 2026-11-24 (P. T. Usha steps aside as IOA president). // v1.4.190: +43 Desk stories dated 2026-12-06 (13, ids 130-142), 2026-12-07 (25, ids 143-167) and 2026-12-08 (5, ids 168-172) -> 172.
    for (const want of [SMAT, BADMINTON]) {
      const a = CONTENT.ARTICLES.find((x: any) => x.slug === want.slug);
      expect(a, `seeded article missing: ${want.slug}`).toBeDefined();
      expect(a.date).toBe("2026-11-16");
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

  it("sport and image resolve through the existing branches (no new image code)", () => {
    const smat = ARTICLES.find((a) => a.slug === SMAT.slug)!;
    const badminton = ARTICLES.find((a) => a.slug === BADMINTON.slug)!;
    // Cricket: the slug carries "smat" and the title carries "mushtaq"
    // — the same keywords sportLabelFor matches for Cricket, and the
    // articleImage cricket branch matches for the photo.
    expect((smat.slug + " " + smat.title).toLowerCase()).toContain("smat");
    expect((smat.slug + " " + smat.title).toLowerCase()).toContain("mushtaq");
    expect(articleImage(smat)).toBe("/img/cricket.webp");
    expect(smat.img).toBe("/img/cricket.webp");
    // Badminton: the slug carries "badminton".
    expect((badminton.slug + " " + badminton.title).toLowerCase()).toContain("badminton");
    expect(articleImage(badminton)).toBe("/img/badminton.webp");
    expect(badminton.img).toBe("/img/badminton.webp");
    for (const img of ["/img/cricket.webp", "/img/badminton.webp"]) {
      expect(fs.existsSync(path.resolve(ROOT, `client/public${img}`))).toBe(true);
    }
  });

  it("both stories are in the Desk window on 17 Nov 2026 and in the sitemap", () => {
    const today = new Date(2026, 10, 17, 12, 0, 0); // 17 Nov 2026, noon local
    for (const want of [SMAT, BADMINTON]) {
      expect(storyWindow(want.date, today)).toBe("desk");
    }
    const sitemap = new Map(sitemapEntries().map((e) => [e.path, e.lastmod]));
    for (const want of [SMAT, BADMINTON]) {
      expect(sitemap.get(`/news/${want.slug}`)).toBe("2026-11-16");
    }
  });

  it("the Calicut FC catch-up was not approved and is not seeded", () => {
    // v1.4.190: the guard narrows to the FC catch-up itself (Calicut FC,
    // Super League Kerala Shield, Kannur Warriors). The approved PVL
    // Calicut Heroes stories dated 6–7 Dec legitimately mention Calicut
    // (the city and the volleyball team) and must not trip it.
    expect(CONTENT.ARTICLES.some((a: any) => a.slug.includes("calicut-fc"))).toBe(false);
    const text = JSON.stringify(CONTENT).toLowerCase();
    expect(text).not.toContain("calicut fc");
    expect(text).not.toContain("super league kerala shield");
    expect(text).not.toContain("kannur warriors");
  });
});
