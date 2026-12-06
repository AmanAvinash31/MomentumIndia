/**
 * v1.4.94 — three approved Desk drafts seeded verbatim (Aman approved
 * all three, 23 Nov 2026 ~08:51 SGT, "Add it"; run-36 fresh-news drafts
 * for stories 1–2, run-37 for story 3):
 * 1. Women's hockey: Deepika's hat-trick powers India to a 7-0 rout of
 *    Thailand and a semi-final place (Women's Asian Champions Trophy,
 *    Bhopal). Deepika 10', 11', 56'; Navneet Kaur two penalty strokes
 *    4', 56'; Mumtaz Khan 28'; Sunelita Toppo 32'. India 9 pts from
 *    3 wins, GD +11 above Japan (+6); next match vs China Tue 24 Nov;
 *    Mon 23 Nov is a rest day. The draft uses 56' for the late goals
 *    (the majority of sources), not The Hindu's 55'.
 * 2. National squash: Abhay Singh wins a third national title as
 *    Akanksha Salunkhe takes her maiden crown. Abhay beat Veer
 *    Chotrani 11-6, 11-4, 11-9 (third senior title, fifth successive
 *    final); Akanksha beat Shameena Riaz 11-6, 11-4, 11-4 (maiden
 *    crown, third consecutive final; returned from an ACL injury).
 *    ProCoach: Atul Kumar Yadav beat Abhishek 11-7, 11-7, 4-11, 11-0.
 *    394 entries. No Akanksha photo exists in the library.
 * 3. India A cricket: Tilak Varma's hundred in vain as Pakistan
 *    Shaheens beat India A by 48 runs (Rising Stars Asia Cup, Doha).
 *    Pakistan 313 (Hasan Nawaz 79, Maaz Sadaqat 59, Farhan Yousaf 56;
 *    Nigam 2-46); India A 265 chasing 314 (Tilak 100 off 149,
 *    Abhishek 70 off 42, Shahbaz 56 off 49; Nawaz 3-45, Ali Raza
 *    3-56). Shedge's bowling figure is deliberately NOT stated —
 *    sources conflict on it (Cricinfo 2-45, Gulf News 2-55).
 * Dated 2026-11-22; ARTICLES 100 → 103.
 *
 * Images: hockey.webp via the existing "asian-champions-trophy"
 * branch; cricket.webp via the existing "tilak" branch; the squash
 * story via the NEW "abhay" branch in articleImage (v1.4.94) — without
 * it the "squash" keyword would have given it badminton.webp, the
 * Sindhu photo. The "abhay" keyword class is pinned in v1-4-48.
 *
 * What is pinned:
 * - Each slug seeded verbatim (title/dek/body/date/g), with paras
 *   carrying the same text as the body (single-paragraph drafts, so
 *   paras has one entry); each is "desk" on the 22 Nov window.
 * - Sentence counts (13 / 14 / 14) — under the 15–20 range from the
 *   20 Nov 2026 length rule, not padded: the drafted material only.
 *   (The squash story counts 14, not 12 as first noted — the two
 *   quoted blocks hold four sentences between them.)
 * - Image resolution for all three — and the day-4 Test story keeps
 *   cricket.webp, the hockey Centenary story keeps hockey.webp.
 * - Each story is in the sitemap with the right lastmod.
 * - Shedge's bowling figure appears nowhere in the India A story.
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

const STORIES = [
  {
    slug: "india-beat-thailand-7-0-womens-asian-champions-trophy-2026",
    date: "2026-11-22",
    title: "Deepika's hat-trick powers India to a 7-0 rout of Thailand and a semi-final place",
    dek: "Defending champions India thrashed Thailand 7-0 in Bhopal on Sunday to seal their place in the semi-finals of the Women's Asian Champions Trophy with a third straight win.",
    body: "Defending champions India confirmed their place in the semi-finals of the Women's Asian Champions Trophy with an emphatic 7-0 victory over Thailand at the International Sports Complex in Nathu Barkheda, Bhopal, on Sunday. Deepika struck a hat-trick, Navneet Kaur converted two penalty strokes, and Mumtaz Khan and Sunelita Toppo scored a goal each as India registered their third successive win and maintained their unbeaten record in the tournament. India raced to a 3-0 lead inside the first ten minutes, leaving the result in little doubt from the early stages. Navneet opened the scoring from a penalty stroke in the fourth minute. Deepika then struck twice in quick succession, converting penalty corners in the 10th and 11th minutes. Mumtaz Khan made it 4-0 in the 28th minute, and Sunelita Toppo added a fifth from a penalty corner right at the start of the third quarter in the 32nd minute. Deepika completed her hat-trick in the 56th minute, again from a penalty corner, and Navneet converted her second penalty stroke moments later to complete the rout. The result took India to nine points from three wins in three matches. Their superior goal difference of plus 11 placed them above Japan, who also have nine points but a goal difference of plus six. India and Japan have thus secured their semi-final berths with two round-robin fixtures still to play. Earlier on Sunday, Japan beat China 3-1 and Malaysia beat South Korea 3-1. India had opened their title defence with a 4-1 win over Malaysia on Thursday, followed by a 2-1 win over South Korea on Saturday. Monday is a rest day in the tournament, and India next take on China on Tuesday, 24 November.",
    img: "/img/hockey.webp",
    sentences: 13,
  },
  {
    slug: "abhay-singh-akanksha-salunkhe-national-squash-champions-2026",
    date: "2026-11-22",
    title: "Abhay Singh wins a third national squash title as Akanksha Salunkhe takes her maiden crown",
    dek: "Abhay Singh beat Veer Chotrani in straight games to win his third senior National squash title in Mumbai on Sunday, while Akanksha Salunkhe beat Shameena Riaz to claim her maiden crown.",
    body: "Asian Games medallist Abhay Singh and Goa's Akanksha Salunkhe emerged as the men's and women's champions respectively at the 82nd National Squash Championships at the Otters Club in Mumbai on Sunday. Top seed Abhay, ranked 26th in the world and winner of the individual silver medal at the 2026 Asian Games, defeated second seed Veer Chotrani 11-6, 11-4, 11-9 to secure his third senior National crown. It was his fifth successive final at the National Championships. After sealing the match, Abhay revealed he had battled injury in the lead-up to the Asian Games. \"I had a brutal summer. I was out injured on bed rest for six weeks. I played the Asian Games with one leg,\" he said, adding that he had been told he should not play and still ended up winning the singles silver. In the women's final, qualifier Akanksha Salunkhe was a class apart in her 3-0 win over Tamil Nadu's Shameena Riaz, taking the match 11-6, 11-4, 11-4. It was her maiden senior National title in what was her third consecutive final, having lost the 2024 and 2025 finals to Anahat Singh. The two-time National Games winner from Goa had recently returned to competition after an anterior cruciate ligament injury suffered last year. \"After having a career-threatening injury, there is a lot on the line after that,\" she said, adding that the comeback had made her mentally stronger. Shameena, who had edged top seed Rathika Seelan in five games in the semi-final, struggled to get going in the final and revealed she had battled blisters on her leg. In the ProCoach category, Atul Kumar Yadav beat Abhishek 11-7, 11-7, 4-11, 11-0 to take the title. The championship drew 394 entries, underlining the growing depth of squash in the country as the sport prepares to make its Olympic debut at Los Angeles 2028.",
    img: "/img/real-abhay-singh.webp",
    sentences: 14,
  },
  {
    slug: "india-a-lose-pakistan-shaheens-rising-stars-2026",
    date: "2026-11-22",
    title: "Tilak Varma's hundred in vain as Pakistan Shaheens beat India A by 48 runs",
    dek: "Captain Tilak Varma's second century of the tournament could not save India A, who lost by 48 runs to Pakistan Shaheens in their Asia Cup Rising Stars group match in Doha.",
    body: "Pakistan Shaheens beat India A by 48 runs in their Asia Cup Rising Stars group match at the West End Park International Cricket Stadium in Doha on Sunday. Chasing 314, India A were bowled out for 265 in 49.1 overs despite captain Tilak Varma's fighting century. The match began with an unusual toss, which the officials had to correct after the match referee first announced the wrong call, leaving Pakistan to bat first. Pakistan posted 313 in 49.2 overs, built on half-centuries from Hasan Nawaz, Maaz Sadaqat and Farhan Yousaf. Nawaz top-scored with 79 off 82 balls, Sadaqat made 59 off 63 and Farhan 56 off 48, while Vipraj Nigam was India's most successful bowler with two for 46. India's chase began brightly through Abhishek Sharma, who smashed 70 off 42 balls, but the innings unravelled once he fell and the side slipped to 129 for six. Vaibhav Sooryavanshi fell for 11, and Rinku Singh and Suryansh Shedge both went for single-figure scores. Tilak, struggling for fluency early on and reaching eight off 36 balls before his first boundary, found an ally in Shahbaz Ahmed. The pair added 112 runs for the seventh wicket, taking India to 241 and briefly bringing the target back within reach. Shahbaz fell for 56 off 49 balls, and with the asking rate climbing, Tilak carried the fight alone into the final over. He reached his century in the 49th over, his second hundred of the tournament after his 107 against Nepal, but was the last man out in the final over, caught by wicketkeeper Rohail Nazir off Ahmed Daniyal for 100 off 149 balls. Nawaz completed a fine all-round performance with three for 45 and was named player of the match, with Ali Raza also taking three for 56. The win confirmed Pakistan's place in the semi-finals. India A must now beat the United Arab Emirates in their final group match on Tuesday to join them.",
    img: "/img/cricket.webp",
    sentences: 14,
  },
];

describe("v1.4.94 — three approved Desk drafts seeded verbatim", () => {
  it.each(STORIES)("the slug $slug is seeded with exact title/dek/body, dated 2026-11-22", (ONE) => {
    const a = ARTICLES.find((x) => x.slug === ONE.slug)!;
    expect(a, `seeded article missing: ${ONE.slug}`).toBeDefined();
    expect(a.date).toBe(ONE.date);
    expect(a.g).toBe("asian");
    expect(a.title).toBe(ONE.title);
    expect(a.dek).toBe(ONE.dek);
    expect(a.body).toBe(ONE.body);
    // v1.4.11 pattern: paras carry the same sentences as the body —
    // no sentence dropped, none added. Single-paragraph draft, so
    // paras has exactly one entry.
    expect(a.paras.join(" ")).toBe(ONE.body);
    expect(a.paras).toHaveLength(1);
    expect(ONE.body.split(/(?<=[.!?])\s+/).filter(Boolean)).toHaveLength(ONE.sentences);
    // In the Desk window on 22 Nov 2026.
    expect(storyWindow(a.date, new Date("2026-11-22T12:00:00+05:30"))).toBe("desk");
    // No credit line on the card.
    expect(JSON.stringify(a).toLowerCase()).not.toContain("credit");
    // The seeded JSON matches the pinned text exactly.
    const raw = CONTENT.ARTICLES.find((x: any) => x.slug === ONE.slug);
    expect(raw).toBeDefined();
    expect(raw.title).toBe(ONE.title);
    expect(raw.body).toBe(ONE.body);
  });

  it("images resolve as specified — and the older stories keep theirs", () => {
    for (const ONE of STORIES) {
      const a = ARTICLES.find((x) => x.slug === ONE.slug)!;
      expect(articleImage(a)).toBe(ONE.img);
      expect(a.img).toBe(ONE.img);
      expect(fs.existsSync(path.join(ROOT, `client/public${ONE.img}`)), `${ONE.img} should exist`).toBe(true);
    }
    expect(
      articleImage(ARTICLES.find((x) => x.slug === "india-declare-720-9-wellington-day-4-pant-sena-2026")!),
    ).toBe("/img/cricket.webp");
    expect(
      articleImage(ARTICLES.find((x) => x.slug === "india-win-hockey-centenary-series-new-zealand-2026")!),
    ).toBe("/img/hockey.webp");
  });

  it("each story is in the sitemap with the right lastmod", () => {
    const sitemap = new Map(sitemapEntries().map((e) => [e.path, e.lastmod]));
    for (const ONE of STORIES) {
      expect(sitemap.get(`/news/${ONE.slug}`)).toBe(ONE.date);
    }
  });

  it("the India A story states no Shedge bowling figure anywhere", () => {
    const a = ARTICLES.find((x) => x.slug === "india-a-lose-pakistan-shaheens-rising-stars-2026")!;
    // Shedge IS named — as a batter ("Suryansh Shedge both went for
    // single-figure scores") — but no bowling figure is given for him:
    // the sources conflict (Cricinfo 2-45, Gulf News 2-55), so the
    // draft deliberately omits it.
    expect(a.body).toContain("Suryansh Shedge both went for single-figure scores");
    expect(a.body).not.toMatch(/Shedge[^.]*\b\d+\s*for\s*\d+\b/);
    expect(a.body).not.toContain("2-45");
    expect(a.body).not.toContain("2-55");
  });
});
