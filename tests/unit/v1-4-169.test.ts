/**
 * v1.4.169 (on v1.4.168) — seed the 16 approved panel news stories
 * (ids 159–174, runs 67/68/70/71/72) into content.json ARTICLES, so a
 * deploy carries the past 7 days of news. Aman, 2 Dec 2026 ~11:50 SGT:
 * "Fold them in as well".
 *
 * 113 -> 129 articles. The 16 sit at the top of ARTICLES in id order
 * (159 -> 174); same-date stories order by ARTICLES array order.
 * v1.4.190: 43 newer Desk stories (5–8 Dec, as corrected by v1.4.191) now sit ahead of the 16 in
 * content.json and at the top of ARTICLES — 129 -> 172, 131 -> 174. All 16
 * are verbatim as approved and as pushed to the live panel — the run
 * drafts in fresh-news-pending.md match the live /api/articles rows
 * title/dek/body exactly (checked for all 16 before seeding), and the
 * seed was written from those live rows.
 *
 * - 159 is the CORRECTED six-bronze wrap (live title "Six bronzes for
 *   India at the World Boxing Cup Finals"), NOT the run-67 three-bronze
 *   original still in the runs file.
 * - 166 is the Christchurch Test draw draft from the main chat
 *   (1 Dec ~11:05 SGT), slug
 *   india-new-zealand-christchurch-test-drawn-series-0-0-2026.
 * - 173 carries the Medenova correction: she beat Ruhshona Parpiyeva
 *   5-0, not 0-5.
 * - Dates: 159–166 dated 2026-12-01, 167–174 dated 2026-12-02 (the
 *   push dates, matching each live row's published_at).
 * - Images: only 167 and 171 carry an explicit img ("/img/crowd.webp")
 *   in content.json. The other 14 have no img key, exactly like the
 *   113 existing imageless entries. The four other pushed images
 *   (162 cricket.webp, 163 crowd.webp, 164 hockey.webp, 166
 *   cricket.webp) are reproduced by the existing articleImage keyword
 *   fallback — smat -> cricket, ittf -> crowd, hockey -> hockey,
 *   christchurch -> cricket — so the rendered cards match the panel
 *   without an explicit field. NOTE: the exported ARTICLES (from
 *   "@/data") always carries an img — the index enriches every entry
 *   with `img: articleImage(a)`, overwriting any raw img field — so
 *   the img assertions below check the RAW content.json entries for
 *   the explicit field, and separately pin the ENRICHED img per story
 *   (the image the card actually renders). The exported ARTICLES is
 *   also 2 longer than content.json's: it appends the 2 BLOGS entries
 *   as kind "analysis", so exported length is 131, raw ARTICLES 129.
 * - NOT included: the run-73 Tirkey draft (unapproved, not pushed).
 *
 * The 113 original articles are unchanged. data.db is untouched
 * (articles seed from content.json only when the table is empty; the
 * shipped data.db still holds its 7 legacy rows).
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { ARTICLES } from "@/data";
import { storyWindow } from "@/lib/news-window";

const ROOT = path.resolve(__dirname, "../..");
const NOTES = () =>
  fs.readFileSync(path.join(ROOT, "PATCH_NOTES.md"), "utf8");
/** Raw content.json (the exported ARTICLES enriches + appends BLOGS). */
const CONTENT = JSON.parse(
  fs.readFileSync(path.join(ROOT, "client/src/data/content.json"), "utf8"),
);
const RAW: any[] = CONTENT.ARTICLES;

/** id -> [slug, date, img] for the 16 seeded stories, in id order. */
const SEEDED: Array<[string, string, string, string | null]> = [
  ["159", "minakshi-rishi-jugnoo-bronze-world-boxing-cup-finals-2026", "2026-12-01", null],
  ["160", "gukesh-loses-sindarov-world-chess-championship-game-6-2026", "2026-12-01", null],
  ["161", "chennai-blitz-beat-ahmedabad-defenders-pvl-season-5-opener-2026", "2026-12-01", null],
  ["162", "smat-super-league-opening-day-rajasthan-vidarbha-andhra-baroda-2026", "2026-12-01", null],
  ["163", "india-beat-singapore-8-3-ittf-mixed-team-world-cup-2026", "2026-12-01", null],
  ["164", "ketan-kushwaha-captain-india-youth-hockey5s-world-cup-2026", "2026-12-01", null],
  ["165", "mohammedan-sporting-withdraw-ifl-financial-crisis-2026", "2026-12-01", null],
  ["166", "india-new-zealand-christchurch-test-drawn-series-0-0-2026", "2026-12-01", null],
  ["167", "hong-kong-beat-india-8-4-ittf-mixed-team-world-cup-2026", "2026-12-02", "/img/crowd.webp"],
  ["168", "northeast-united-beat-punjab-fc-3-0-isl-2026", "2026-12-02", null],
  ["169", "sethu-fc-beat-juba-sangha-6-0-iwl-sushmita-hat-trick-2026", "2026-12-02", null],
  ["170", "jyoti-poonam-saneh-alfiya-world-boxing-cup-finals-2026", "2026-12-02", null],
  ["171", "korea-republic-beat-india-8-5-ittf-mixed-team-world-cup-2026", "2026-12-02", "/img/crowd.webp"],
  ["172", "pvl-season-5-day-2-goa-delhi-wins-2026", "2026-12-02", null],
  ["173", "naina-harsh-choudhary-bronze-world-boxing-cup-finals-2026", "2026-12-02", null],
  ["174", "samara-shankar-tianna-crasto-youth-gymnastics-nationals-grade-10-2026", "2026-12-02", null],
];

const bySlug = new Map<string, any>(ARTICLES.map((a: any) => [a.slug, a]));

describe("v1.4.169 — 16 panel stories seeded into content.json", () => {
  it("ARTICLES grows 129 -> 193, the 16 behind the 64 newer Desk stories", () => {
    expect(RAW.length).toBe(222); // v4.0.11: +29 baked // v1.4.202: +1 Desk story dated 2026-12-11 (WCC Game 13 final, panel id 213) -> 193. // v1.4.196: +20 Desk stories dated 2026-12-09 (ids 173–192) -> 192. // v1.4.190: +43 Desk stories dated 2026-12-06 (13), 2026-12-07 (25) and 2026-12-08 (5) -> 172. // v1.4.191: the same 43, re-dated — 2026-12-05 (4), 2026-12-06 (16), 2026-12-07 (18), 2026-12-08 (5).
    // v1.4.190: the 43 new stories are prepended, so the 16 now sit at
    // content.json positions 43–58, in id order. // v1.4.196: the 20 new 9 Dec stories prepend ahead of those, so the 16 now sit at positions 63–78. // v1.4.202: the 1 new 11 Dec story prepends ahead of those, so the 16 now sit at positions 64–79.
    expect(RAW.slice(93, 109) /* v4.0.11 */.map((a: any) => a.slug)).toEqual(
      SEEDED.map(([, slug]) => slug),
    );
    // The exported ARTICLES appends the 2 BLOGS as kind "analysis",
    // and sorts everything by date descending (stable, so same-date
    // entries keep file order): the 1 new 11 Dec story leads, then the 20 9 Dec stories, then the 43 (5–8 Dec), then the
    // 2 Dec group, then 1 Dec.
    expect(ARTICLES.length).toBe(224); // v4.0.11 // v1.4.202: +1 -> 195 (193 seeded + 2 BLOGS analysis entries). // v1.4.196: +20 -> 194 (192 seeded + 2 BLOGS analysis entries). // v1.4.190: +43 -> 174 (172 seeded + 2 BLOGS analysis entries).
    expect(ARTICLES.slice(93, 109) /* v4.0.11 */.map((a: any) => a.slug)).toEqual([
      ...SEEDED.slice(8).map(([, slug]) => slug),
      ...SEEDED.slice(0, 8).map(([, slug]) => slug),
    ]);
    expect(
      ARTICLES.filter((a: any) => a.kind === "analysis").map(
        (a: any) => a.slug,
      ),
    ).toEqual([
      "how-to-read-a-medal-table",
      "olympic-moments-that-shaped-indian-sport",
    ]);
  });

  it("no duplicate slugs anywhere in ARTICLES", () => {
    expect(new Set(RAW.map((a: any) => a.slug)).size).toBe(222); // v4.0.11 // v1.4.190: 129 + 43. // v1.4.196: +20 -> 192. // v1.4.202: +1 -> 193.
    const slugs = ARTICLES.map((a: any) => a.slug);
    expect(new Set(slugs).size).toBe(224); // v4.0.11 // v1.4.190: 131 + 43. // v1.4.196: +20 -> 194. // v1.4.202: +1 -> 195.
  });

  it("all 16 carry their exact date, title and dek", () => {
    const expected: Record<string, [string, string, string]> = {
      "minakshi-rishi-jugnoo-bronze-world-boxing-cup-finals-2026": [
        "2026-12-01",
        "Six bronzes for India at the World Boxing Cup Finals",
        "India finished the World Boxing Cup Finals in Tashkent with six bronze medals after Sanamacha Chanu, Akash and Malsawmtluanga joined Minakshi Hooda, Rishi Singh and Jugnoo in losing their semi-finals on Monday, while Poonam reached the women's 54kg semi-final on a walkover.",
      ],
      "gukesh-loses-sindarov-world-chess-championship-game-6-2026": [
        "2026-12-01",
        "Sindarov beats Gukesh again in Game 6 to take a commanding 4-2 lead",
        "Javokhir Sindarov won a second successive game against D Gukesh, beating the defending champion in just 25 moves in Game 6 of the World Chess Championship in Geneva on Monday to open a two-point lead.",
      ],
      "chennai-blitz-beat-ahmedabad-defenders-pvl-season-5-opener-2026": [
        "2026-12-01",
        "Chennai Blitz beat Ahmedabad Defenders 3-1 to open Prime Volleyball League Season 5",
        "Chennai Blitz opened the fifth season of the Prime Volleyball League with a 3-1 win over hosts Ahmedabad Defenders at the Veer Sawarkar Sports Complex on Monday, with Jerome Vinith named player of the match.",
      ],
      "smat-super-league-opening-day-rajasthan-vidarbha-andhra-baroda-2026": [
        "2026-12-01",
        "Chahar, Taide, Prasad and Jitesh star as the Syed Mushtaq Ali Trophy Super League begins",
        "Deepak Chahar's four wickets, Atharva Taide's 88, SDNV Prasad's unbeaten fifty and Jitesh Sharma's blistering half-century headlined the opening day of the Syed Mushtaq Ali Trophy Super League in Nagpur on Monday.",
      ],
      "india-beat-singapore-8-3-ittf-mixed-team-world-cup-2026": [
        "2026-12-01",
        "India beat Singapore 8-3 for their first win at the Mixed Team World Cup",
        "India registered their first victory at the ITTF Mixed Team World Cup in Chengdu on Monday, beating Singapore 8-3 in their Group 1 tie after opening defeats to China and France.",
      ],
      "ketan-kushwaha-captain-india-youth-hockey5s-world-cup-2026": [
        "2026-12-01",
        "Ketan Kushwaha to lead India at the inaugural Youth Hockey5s World Cup",
        "Ketan Kushwaha will captain India's 10-member squad at the inaugural FIH Youth Hockey5s World Cup in Cairo next week, with former India captain Sardar Singh as coach.",
      ],
      "mohammedan-sporting-withdraw-ifl-financial-crisis-2026": [
        "2026-12-01",
        "Mohammedan Sporting pull out of the Indian Football League amid financial crisis",
        "Century-old Mohammedan Sporting Club have withdrawn from the Indian Football League midway through the season, citing mounting debts and the absence of a sponsor, with the All India Football Federation confirming it has received the club's letter.",
      ],
      "india-new-zealand-christchurch-test-drawn-series-0-0-2026": [
        "2026-12-01",
        "Rain saves India in Christchurch as the Test and the series end drawn",
        "KL Rahul and Devdutt Padikkal's unbroken 107-run stand carried India to 150 for 1 before rain washed out the final day in Christchurch, leaving the two-match series 0-0.",
      ],
      "hong-kong-beat-india-8-4-ittf-mixed-team-world-cup-2026": [
        "2026-12-02",
        "Hong Kong beat India 8-4 for a third defeat at the Mixed Team World Cup",
        "Hong Kong, China beat India 8-4 in Chengdu on Tuesday, leaving India seventh in Group 1 with one win from four ties at the ITTF Mixed Team World Cup.",
      ],
      "northeast-united-beat-punjab-fc-3-0-isl-2026": [
        "2026-12-02",
        "Ajaraie's brace powers NorthEast United to a 3-0 win over Punjab FC",
        "Alaaeddine Ajaraie scored twice as NorthEast United beat ten-man Punjab FC 3-0 in Guwahati on Monday to climb to second in the Indian Super League.",
      ],
      "sethu-fc-beat-juba-sangha-6-0-iwl-sushmita-hat-trick-2026": [
        "2026-12-02",
        "Jadhav's hat-trick powers Sethu FC to a 6-0 win as they go top of the IWL",
        "Sushmita Jadhav scored the first hat-trick of the Indian Women's League season as Sethu FC thrashed Juba Sangha FC 6-0 at Kalyani on Monday to move top of the table.",
      ],
      "jyoti-poonam-saneh-alfiya-world-boxing-cup-finals-2026": [
        "2026-12-02",
        "Four Indian women boxers reach the World Boxing Cup Finals in Tashkent",
        "Jyoti Gulia, Poonam, Saneh and Alfiya Pathan won their semi-finals in Tashkent on Tuesday to reach the gold-medal matches at the World Boxing Cup Finals, a day after six of their team-mates settled for bronze.",
      ],
      "korea-republic-beat-india-8-5-ittf-mixed-team-world-cup-2026": [
        "2026-12-02",
        "Korea Republic beat India 8-5 for a fourth defeat at the Mixed Team World Cup",
        "Korea Republic beat India 8-5 in Chengdu on Tuesday, leaving India with one win from five ties at the ITTF Mixed Team World Cup.",
      ],
      "pvl-season-5-day-2-goa-delhi-wins-2026": [
        "2026-12-02",
        "Goa Guardians fight back to beat Kochi in five sets as Delhi Toofans down Telugu Black Hawks",
        "Goa Guardians came from 2-1 down to beat Kochi Blue Spikers 3-2 on day two of Prime Volleyball League Season 5 in Ahmedabad, while Delhi Toofans beat Telugu Black Hawks 3-1.",
      ],
      "naina-harsh-choudhary-bronze-world-boxing-cup-finals-2026": [
        "2026-12-02",
        "Naina and Harsh Choudhary settle for bronze at the World Boxing Cup Finals",
        "Naina and Harsh Choudhary both lost their semi-finals 0-5 in Tashkent on Tuesday, taking India's bronze tally at the World Boxing Cup Finals to eight.",
      ],
      "samara-shankar-tianna-crasto-youth-gymnastics-nationals-grade-10-2026": [
        "2026-12-02",
        "Samara Shankar and Tianna Crasto take Grade 10 all-around titles as Youth Gymnastics Nationals close",
        "Samara Shankar and Tianna Crasto won the Grade 10 all-around titles on the final day of the first Youth Artistic Gymnastics National Championships at INS Hamla in Mumbai.",
      ],
    };
    for (const [id, slug, date] of SEEDED) {
      const a = bySlug.get(slug);
      expect(a, `id ${id} slug ${slug} present`).toBeDefined();
      expect(a.date).toBe(date);
      expect(a.title).toBe(expected[slug][1]);
      expect(a.dek).toBe(expected[slug][2]);
      expect(a.g).toBe("asian");
      // Single-paragraph Desk body, same convention as the other
      // single-paragraph seeded articles: body == paras[0].
      expect(a.paras).toEqual([a.body]);
      expect(a.body.length).toBeGreaterThan(200);
    }
  });

  it("159 is the six-bronze wrap, not the three-bronze original", () => {
    const a = bySlug.get(
      "minakshi-rishi-jugnoo-bronze-world-boxing-cup-finals-2026",
    );
    expect(a.title).toBe("Six bronzes for India at the World Boxing Cup Finals");
    for (const name of [
      "Minakshi Hooda",
      "Rishi Singh",
      "Jugnoo",
      "Sanamacha Chanu",
      "Akash",
      "Malsawmtluanga",
    ]) {
      expect(a.body).toContain(name);
    }
    expect(a.body).toContain("six bronze medals");
    expect(a.title).not.toContain("settle for bronze");
  });

  it("173 carries the Medenova correction (5-0, not 0-5)", () => {
    const a = bySlug.get(
      "naina-harsh-choudhary-bronze-world-boxing-cup-finals-2026",
    );
    expect(a.body).toContain(
      "Medenova beat Uzbekistan's Ruhshona Parpiyeva 5-0",
    );
    expect(a.body).not.toContain("Parpiyeva 0-5");
  });

  it("only 167 and 171 carry an explicit img in content.json", () => {
    const rawBySlug = new Map<string, any>(RAW.map((a: any) => [a.slug, a]));
    for (const [id, slug, , img] of SEEDED) {
      const a = rawBySlug.get(slug);
      if (img) {
        expect(a.img).toBe("/img/crowd.webp");
      } else {
        expect(a.img, `id ${id} has no img field`).toBeUndefined();
      }
    }
    expect(
      fs.existsSync(path.join(ROOT, "client/public/img/crowd.webp")),
    ).toBe(true);
  });

  it("the rendered card image matches the panel for all 16", () => {
    // The exported ARTICLES enriches every entry with
    // img: articleImage(a); these are the images the cards render.
    const expectedImg: Record<string, string> = {
      "minakshi-rishi-jugnoo-bronze-world-boxing-cup-finals-2026":
        "/img/boxing.webp",
      "gukesh-loses-sindarov-world-chess-championship-game-6-2026":
        "/img/chess-olympiad-2026.webp",
      "chennai-blitz-beat-ahmedabad-defenders-pvl-season-5-opener-2026":
        "/img/stadium.webp",
      "smat-super-league-opening-day-rajasthan-vidarbha-andhra-baroda-2026":
        "/img/cricket.webp",
      "india-beat-singapore-8-3-ittf-mixed-team-world-cup-2026":
        "/img/crowd.webp",
      "ketan-kushwaha-captain-india-youth-hockey5s-world-cup-2026":
        "/img/hockey.webp",
      "mohammedan-sporting-withdraw-ifl-financial-crisis-2026":
        "/img/stadium.webp",
      "india-new-zealand-christchurch-test-drawn-series-0-0-2026":
        "/img/cricket.webp",
      "hong-kong-beat-india-8-4-ittf-mixed-team-world-cup-2026":
        "/img/crowd.webp",
      "northeast-united-beat-punjab-fc-3-0-isl-2026": "/img/crowd.webp",
      "sethu-fc-beat-juba-sangha-6-0-iwl-sushmita-hat-trick-2026":
        "/img/stadium.webp",
      "jyoti-poonam-saneh-alfiya-world-boxing-cup-finals-2026":
        "/img/boxing.webp",
      "korea-republic-beat-india-8-5-ittf-mixed-team-world-cup-2026":
        "/img/crowd.webp",
      "pvl-season-5-day-2-goa-delhi-wins-2026": "/img/crowd.webp",
      "naina-harsh-choudhary-bronze-world-boxing-cup-finals-2026":
        "/img/boxing.webp",
      "samara-shankar-tianna-crasto-youth-gymnastics-nationals-grade-10-2026":
        "/img/crowd.webp",
    };
    for (const [, slug] of SEEDED) {
      expect(bySlug.get(slug).img, slug).toBe(expectedImg[slug]);
      expect(
        fs.existsSync(
          path.join(ROOT, "client/public", expectedImg[slug]),
        ),
        `${slug} image file exists`,
      ).toBe(true);
    }
  });

  it("the run-73 Tirkey draft is NOT seeded", () => {
    expect(
      bySlug.get("dilip-tirkey-opts-out-hockey-india-president-race-rp-singh-2026"),
    ).toBeUndefined();
    expect(
      ARTICLES.some((a: any) => String(a.title).includes("Tirkey")),
    ).toBe(false);
  });

  it("the 113 originals are unchanged (spot-check by slug+date)", () => {
    const rest = RAW.slice(109); // v4.0.11: +29 // v1.4.190: the 43 new stories + the 16 sit ahead of the 113 originals. // v1.4.196: the 20 new 9 Dec stories sit ahead of those too, so the slice starts at 79. // v1.4.202: the 1 new 11 Dec story sits ahead of those too, so the slice starts at 80.
    expect(rest.length).toBe(113);
    expect(rest[0].slug).toBe("biten-singh-ironman-703-goa-course-record");
    expect(rest[0].date).toBe("2026-11-01");
    const orig = new Map<string, string>(
      rest.map((a: any) => [a.slug, a.date]),
    );
    expect(orig.get("hangzhou-2022-historic-107-medals-benchmark")).toBe(
      "2023-10-08",
    );
    expect(orig.get("khelo-india-2026-31-outlay")).toBe("2026-08-23");
    expect(orig.get("lakshya-sen-wins-kumamoto-masters-title-2026")).toBe(
      "2026-11-15",
    );
    expect(
      orig.get("new-zealand-vs-india-2nd-test-2026-preview-christchurch"),
    ).toBe("2026-11-25");
    expect(
      orig.get("india-u19-women-england-u19-t20-series-2026-preview"),
    ).toBe("2026-11-25");
    // None of the 16 seeded slugs collides with an original.
    for (const [, slug] of SEEDED) {
      expect(orig.has(slug)).toBe(false);
    }
  });

  it("on 2 Dec the 16 sit in the Desk window with the 25 Nov pair and the 63 future-dated Dec stories", () => {
    const today = new Date(2026, 11, 2, 12, 0, 0); // 2 Dec 2026, noon
    for (const [, slug, date] of SEEDED) {
      expect(storyWindow(date, today), slug).toBe("desk");
    }
    expect(storyWindow("2026-11-25", today)).toBe("desk");
    expect(storyWindow("2026-11-24", today)).toBe("archive");
    const desk = ARTICLES.filter(
      (a: any) => storyWindow(String(a.date), today) === "desk",
    );
    // 1 future-dated 11 Dec story + 20 future-dated 9 Dec stories + 43 (5–8 Dec, as corrected by v1.4.191, always "desk") + 16 seeded + the
    // 2x 25 Nov originals = 82 Desk stories. // v1.4.196 // v1.4.202: +1 (11 Dec)
    expect(desk.length).toBe(111); // v4.0.11: +29 future-dated baked
  });
});

describe("v1.4.169 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.169 header and keeps the history", () => {
    const notes = NOTES();
    expect(notes).toContain("# PATCH_NOTES — v1.4.169 (on v1.4.168)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.168 (on v1.4.167)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.167 (on v1.4.166)");
    expect(notes).toContain("# PATCH NOTES — v1.4.163 (on v1.4.162)");
    expect(notes).toContain("six-bronze wrap");
    expect(notes).toContain("Tirkey");
  });
});
