/**
 * v1.4.87 — one approved Desk draft seeded verbatim (Aman approved it,
 * 22 Nov 2026, ~22:02 SGT; run-35 fresh-news draft):
 * - Railways debutant Jamshed Alam takes four wickets in four balls
 *   on his Twenty20 debut as Railways beat Saurashtra by 29 runs in
 *   SMAT round 5, Indore; Alam 5 for 38 in nine balls — only the
 *   third Indian with four in four in T20s, after Abhimanyu Mithun
 *   and Darshan Nalkande.
 * Dated 2026-11-22; ARTICLES 99 → 100.
 *
 * Distinct from the other SMAT stories already in the site (the
 * round-4 wrap, v1.4.70, and the Bihar SMAT chase, v1.4.48) — a new
 * round with new events, a different slug, no overlap. The facts
 * were verified across IANS/cricketnmore, Sportstar and Onmanorama
 * at draft time and the match is complete.
 *
 * Image: cricket.webp via the existing "smat" branch — no new
 * keyword, no collision (checked: the Test day-4 Wellington story
 * keeps cricket.webp too). The slug contains "smat", so the story
 * also joins the "smat" keyword class (pinned in v1-4-48).
 *
 * What is pinned:
 * - The slug seeded verbatim (title/dek/body/date/g), with paras
 *   carrying the same text as the body (single-paragraph draft, so
 *   paras has one entry); it is "desk" on the 22 Nov window.
 * - Image resolution (cricket.webp) — and the day-4 story keeps
 *   its image.
 * - The story is in the sitemap with the right lastmod.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { ARTICLES, articleImage } from "@/data";
import { storyWindow } from "@/lib/news-window";
import { sitemapEntries } from "@/lib/seo";

const ROOT = path.resolve(__dirname, "../..");
const CONTENT = JSON.parse(
  fs.readFileSync(path.join(ROOT, "client/src/data/content.json"), "utf8"),
);

const ONE = {
  slug: "jamshed-alam-four-in-four-railways-smat-round-5-2026",
  date: "2026-11-22",
  title: "Jamshed Alam takes four in four balls on debut as Railways stun Saurashtra",
  dek: "Railways debutant Jamshed Alam took four wickets in four balls on his Twenty20 debut as round five of the Syed Mushtaq Ali Trophy produced big wins for Baroda, Rajasthan and Himachal Pradesh.",
  body: "Railways debutant Jamshed Alam took four wickets in four balls on his Twenty20 debut as Railways beat Saurashtra by 29 runs in the fifth round of the Syed Mushtaq Ali Trophy in Indore on Sunday. Alam struck in the fourth over of the Saurashtra chase, his first over of the match, removing Harvik Desai, Prerak Mankad, Ruchit Ahir and Sammar Gajjar off consecutive deliveries. He became only the third Indian to take four wickets in four balls in the format, after Karnataka's Abhimanyu Mithun and Vidarbha's Darshan Nalkande, who had both achieved the feat in the same tournament. Alam completed his five-wicket haul in just nine balls, dismissing Siddhant Rana in the sixth over, and finished with figures of 5 for 38 from his four overs. Only two bowlers in the history of the format have taken a five-wicket haul in fewer deliveries, Indonesia's Gede Priandana and Finland's Mahesh Tambe. Saurashtra, chasing 183, were restricted to 153 for 8 despite Harvansh Pangalia's unbeaten 80 off 61 balls, with Mohit Ulva making 22 off 15 and Krains Fuletra an unbeaten 36 off 23. Railways had earlier posted 182 for 5, opener Jayant Lakhan top-scoring with 47 off 39 balls, with Ravi Singh making 32 and Zubair Ali Khan 27. Elsewhere in the round, Rajasthan stayed top of Group A with a 67-run win over Mizoram in Mumbai, powered by wicketkeeper-batter Kunal Singh Rathore's unbeaten 116 off 60 balls. Rajasthan posted 224 for 5 before restricting Mizoram to 157 for 5, with Chinmay Sutar top-scoring with 48, to record a fourth win in five matches. Baroda moved to the top of the overall standings with a four-wicket win over Bengal at the Wankhede Stadium, chasing down 173 with nine balls to spare. Bengal had posted 172 for 6 on the back of Abhimanyu Easwaran's 78, but Shashwat Rawat's 51 and Jitesh Sharma's 54 carried Baroda home, and Baroda now lead the table on 16 points, ahead of Rajasthan on the same tally. Himachal Pradesh also made it four wins from five, beating Tripura by 32 runs in Mohali to stay top of Group C. Himachal defended 183, with medium-pacer Rohit Kumar taking 3 for 16 as Tripura were held to 151 for 8, Lakshay Thareja's half-century coming in a losing cause. Vidarbha beat Gujarat by five wickets in a rain-reduced 13-over match in Kolkata, with Parth Rekhade taking 3 for 15 to hold Gujarat to 128 for 7 before Atharva Taide's 44 and Danish Malewar's 43 saw Vidarbha home in the final over. Kerala beat Puducherry by 18 runs in Mullanpur, posting 204 for 4 on the back of Mohammed Azharuddeen's 78 off 48 balls and Rohan Kunnummal's half-century, before MD Nidheesh's four-wicket haul restricted Puducherry to 186 for 8. Delhi beat Haryana by 43 runs in Indore, posting 232 for 6 before bowling Haryana out for 189 for 8, while Mumbai beat Chhattisgarh by nine wickets in Kolkata, chasing 160 for the loss of one wicket. Hyderabad beat Uttarakhand by four wickets, Jammu and Kashmir beat Punjab by five wickets after chasing 196, and Chandigarh bowled Karnataka out for 95 before winning by seven wickets.",
  img: "/img/cricket.webp",
};

describe("v1.4.87 — Jamshed Alam four in four, Railways beat Saurashtra, seeded", () => {
  it("the slug is seeded with exact title/dek/body, dated 2026-11-22", () => {
    const a = ARTICLES.find((x) => x.slug === ONE.slug)!;
    expect(a, `seeded article missing: ${ONE.slug}`).toBeDefined();
    expect(a.date).toBe(ONE.date);
    expect(a.g).toBe("asian");
    expect(a.title).toBe(ONE.title);
    expect(a.dek).toBe(ONE.dek);
    expect(a.body).toBe(ONE.body);
    // v1.4.11 pattern: paras carry the same sentences as the body —
    // no sentence dropped, none added. Single-paragraph draft, so
    // paras has exactly one entry. 17 sentences, inside the 15–20
    // rule from 20 Nov 2026.
    expect(a.paras.join(" ")).toBe(ONE.body);
    expect(a.paras).toHaveLength(1);
    expect(ONE.body.split(/(?<=[.!?])\s+/).filter(Boolean)).toHaveLength(17);
    // In the Desk window on 22 Nov 2026.
    expect(storyWindow(a.date, new Date("2026-11-22T12:00:00+05:30"))).toBe("desk");
    // No credit line on the card.
    expect(JSON.stringify(a).toLowerCase()).not.toContain("credit");
    // The seeded JSON matches the pinned text exactly.
    const raw = CONTENT.ARTICLES.find((x: any) => x.slug === ONE.slug);
    expect(raw).toBeDefined();
    expect(raw.title).toBe(ONE.title);
    expect(raw.body).toBe(ONE.body);
    // Distinct from the other SMAT stories: different slug, different story.
    expect(ARTICLES.find((x) => x.slug === "smat-round-4-wrap-unadkat-hat-trick-2026")).toBeDefined();
    expect(ONE.slug).not.toBe("smat-round-4-wrap-unadkat-hat-trick-2026");
    expect(ONE.slug).not.toBe("india-declare-720-9-wellington-day-4-pant-sena-2026");
  });

  it("image resolves to cricket.webp — and the day-4 story keeps its image", () => {
    const a = ARTICLES.find((x) => x.slug === ONE.slug)!;
    expect(articleImage(a)).toBe(ONE.img);
    expect(a.img).toBe(ONE.img);
    expect(fs.existsSync(path.join(ROOT, `client/public${ONE.img}`)), `${ONE.img} should exist`).toBe(true);
    expect(
      articleImage(ARTICLES.find((x) => x.slug === "india-declare-720-9-wellington-day-4-pant-sena-2026")!),
    ).toBe("/img/cricket.webp");
  });

  it("the story is in the sitemap with the right lastmod", () => {
    const sitemap = new Map(sitemapEntries().map((e) => [e.path, e.lastmod]));
    expect(sitemap.get(`/news/${ONE.slug}`)).toBe(ONE.date);
  });
});
