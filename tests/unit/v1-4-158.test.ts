/**
 * NOTE (v1.4.162): the LA28-template pages this file described were
 * REPLACED in v1.4.162 by Aman's chosen Claude design (same routes).
 * The two design-pinning describes (page structure: LA28 template,
 * nine sections; intelligence: sport-wise tally, movers, near misses)
 * were removed here and their replacements live in
 * tests/unit/v1-4-162.test.ts. What stays pinned here: PATCH_NOTES
 * history, the nested routes + 301 redirects, discovery (medals
 * banners, search, SEO), the Part B source corrections, the three
 * published totals (864 / 1,507 / 1,662 unchanged), and the shipped
 * data.db rows — none of those touch the page design.
 *
 * Patch v1.4.158 (on v1.4.157) — two 2026 Games wrap-up story pages on the
 * LA28 template + seven data corrections (Hangzhou 107 -> 106,
 * Birmingham 61 -> 60).
 *
 * Part A — Asian Games 2026 (Aichi-Nagoya) + Commonwealth Games 2026
 * (Glasgow), ported from the two approved LA28-template previews
 * (~/workspace/games-asian-preview.html, ~/workspace/games-glasgow-preview.html),
 * same pattern as /next-major: static dark-dashboard pages, nine sections
 * each (01 Event identity, 02 Act I, 03 Act II, 04 Act III, 05 Sport-wise
 * medal tally, 06 Biggest movers, 07 Near misses, 08 Act IV, 09 Medallists),
 * CSS-only heroes (no <img>), wouter <Link> for page links, in-page
 * anchors for #act2/#act3. Every fact from
 * ~/workspace/games-2026-research-brief.md (211 lines); nothing from its
 * "could not verify" sections is on the pages. Nested URLs only — the
 * short /games/asian-games-2026 and /games/glasgow-2026 paths still
 * 301-redirect to the medals pages (removing those redirects was not
 * approved). The Asian 85-name appendix was compiled from the Sportstar
 * full list and re-checked against the PIB sport-wise table.
 *
 * The glass version built on the v1.4.140 theme is GONE — superseded by
 * Aman's LA28-template instruction (30 Nov 2026). There is no <Tally>
 * component and no ASIAN_GOLD consts on these pages; medallists are JSX
 * lists and the intelligence tables are <details> expandables.
 *
 * Part B — seven corrections, code AND shipped data.db:
 *   1. content.json ASIAN_HISTORY Hangzhou row: b 41 -> 40, note 107 -> 106.
 *   2. content.json ASIAN_MILESTONES 2023: 107 -> 106 medals (28 gold).
 *   3. seo.ts /medals/asian-games: 107-medal -> 106-medal haul.
 *   4. rise.ts: "61 medals at Birmingham" -> 60, "22 golds" -> 21 golds;
 *      "107 medals" (Hangzhou) -> 106.
 *   5. medal_tables glasgow-2026: 22/16/23 = 61 -> 13/17/9 = 39 (DB row;
 *      the seed source was already correct); asian-games-2022 benchmark
 *      28/38/41 = 107 -> 28/38/40 = 106 (source AND DB row).
 *   6. events-seed.ts Asian Games 2026: "41 sports" -> "43 sports"
 *      (source AND shipped DB row; the row's description was already
 *      correct and is untouched).
 *   7. Sweep: every remaining Hangzhou/Birmingham 107/61 figure in
 *      seo.ts, content.json, index.ts, qa-weekly.ts, guide.tsx,
 *      dynamic-sync.ts, manager.ts, fan-zone-weekly.json,
 *      qa-weekly-seed.json + the shipped DB rows (articles id 1,
 *      qa_sets id 1, fan_quizzes id 55) -> 106/60.
 *
 * The three published totals are UNCHANGED by this patch: Asian Games
 * all-time 864, three-Games total 1,507, near-miss total 1,662. The
 * Hangzhou bronze correction moves only the COMPUTED edition sums
 * (863 / 1,506 / 1,661) — those are pinned in v1-4-18, v1-4-35, v1-4-56,
 * v1-4-88 and v1-4-92 with notes. A cascade 864 -> 863 / 1,507 -> 1,506 /
 * 1,662 -> 1,661 was applied by an earlier draft of this build and was
 * REVERTED in full; it is NOT included here and awaits Aman's call.
 *
 * Deliberately kept: the Hangzhou article slug
 * (...-historic-107-medals-benchmark) — URL stability; content.json
 * line 3321 "107" (Myanmar's total, not India's); the "Originally 22
 * golds" Birmingham note (the honest at-close figure, voided by the
 * Sudhir tribunal); the wikipedia-medals.ts:249 code comment; the
 * Glasgow page's at-close-table source note (at close it WAS 61);
 * vision2030.tsx/css untouched; asian-games-2026 (21/27/37 = 85),
 * asian-para (30/35/49 = 114) and olympics-2024 (0/1/5 = 6) rows
 * untouched; hub-glasgow-2026.webp NOT used as a hero (it is Hampden
 * Park, Glasgow 2014 — athletics was at Scotstoun in 2026); the two
 * other "107"s in fan-zone-weekly.json are trivia options for other
 * questions (the Olympic-total question), not Hangzhou.
 * data.db stays 634 rows.
 */

import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const ROOT = process.cwd();
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const NOTES = () => read("PATCH_NOTES.md");
const SEO = () => read("client/src/lib/seo.ts");
const APP = () => read("client/src/App.tsx");




describe("v1.4.158 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.158 header and keeps the history", () => {
    const notes = NOTES();
    expect(notes).toContain("# PATCH NOTES — v1.4.158 (on v1.4.157)");
    expect(notes).toContain("# PATCH NOTES — v1.4.157 (on v1.4.156)");
    expect(notes).toContain("# PATCH NOTES — v1.4.156 (on v1.4.155)");
  });
});

describe("v1.4.158 — (A) routes: nested URLs, no redirect collision", () => {
  it("both pages are lazy-routed on their nested paths", () => {
    const app = APP();
    expect(app).toContain('"/games/asian-games/aichi-nagoya-2026"');
    expect(app).toContain('"/games/commonwealth-games/glasgow-2026"');
    expect(app).toContain("import(\"@/pages/games-2026\")");
    expect(app).toContain("AsianGames2026");
    expect(app).toContain("CommonwealthGames2026");
  });

  it("the short paths still 301-redirect to the medals pages", () => {
    const seo = SEO();
    expect(seo).toContain('["/games/asian-games-2026", "/medals/asian-games"]');
    expect(seo).toContain('["/games/glasgow-2026", "/medals/commonwealth"]');
  });
});

describe("v1.4.158 — (A) discovery: medals banners, search, SEO", () => {
  it("medals pages are gone; the asian + cwg stories remain, medals paths redirect to /legacy", () => {
    expect(fs.existsSync(path.join(ROOT, "client/src/pages/medals.tsx"))).toBe(false);
    const app = APP();
    expect(app).toContain('"/games/asian-games/aichi-nagoya-2026"');
    expect(app).toContain('"/games/commonwealth-games/glasgow-2026"');
    const seo = SEO();
    expect(seo).toContain('["/medals/asian-games", "/legacy"]');
    expect(seo).toContain('["/medals/commonwealth", "/legacy"]');
    expect(seo).not.toContain("medals-story-banner");
  });

  it("unified search no longer lists either page as a quick link (v1.4.204: Popular Destinations removed)", () => {
    const search = read("client/src/components/unified-search.tsx");
    expect(search).not.toContain("Popular Destinations");
    expect(search).not.toContain('handleSelect("/games/asian-games/aichi-nagoya-2026")');
    expect(search).not.toContain('handleSelect("/games/commonwealth-games/glasgow-2026")');
    expect(search).not.toContain("Asian Games 2026 · India won 85 medals");
    expect(search).not.toContain("Commonwealth Games 2026 · India won 39 medals");
  });

  it("SEO: P entries, corrected figures, SportsEvent + Article JSON-LD", () => {
    const seo = SEO();
    expect(seo).toContain('"/games/asian-games/aichi-nagoya-2026"');
    expect(seo).toContain("Aichi-Nagoya 2026: India won 85 Asian Games medals — 21 gold, 27 silver, 37 bronze");
    expect(seo).toContain('"/games/commonwealth-games/glasgow-2026"');
    expect(seo).toContain("Glasgow 2026: India won 39 Commonwealth Games medals — 13 gold, 17 silver, 9 bronze");
    expect(seo).toContain('"@type": "SportsEvent", name: "20th Asian Games (Aichi-Nagoya 2026)"');
    expect(seo).toContain('"@type": "SportsEvent", name: "23rd Commonwealth Games (Glasgow 2026)"');
    expect(seo).toContain('startDate: "2026-09-19", endDate: "2026-10-04"');
    expect(seo).toContain('startDate: "2026-07-23", endDate: "2026-08-02"');
    expect(seo).toContain("India finished 4th at the 20th Asian Games in Aichi-Nagoya 2026 with 85 medals — 21 gold, 27 silver, 37 bronze");
    expect(seo).toContain("India finished 4th at the 23rd Commonwealth Games in Glasgow 2026 with 39 medals — 13 gold, 17 silver, 9 bronze");
    // No BreadcrumbList hand-built in the 158 jsonld blocks — headTags
    // builds it from crumbs (server/seo.ts). Slice from the first `if`,
    // past the explanatory comment that names BreadcrumbList.
    const block158 = seo.slice(seo.indexOf('if (path === "/games/asian-games/aichi-nagoya-2026")'), seo.indexOf("// v1.4.154: the Vision 2030 page"));
    expect(block158).not.toContain('"@type": "BreadcrumbList"');
  });

  it("OVO Hydro variants are registered in image-fit", () => {
    const fit = read("client/src/lib/image-fit.ts");
    expect(fit).toContain('"ovo-hydro-glasgow.webp": [800, 1200]');
  });
});

describe("v1.4.158 — (B) source corrections: 107 -> 106, 61 -> 60", () => {
  it("content.json: Hangzhou row, milestone, article, blog", () => {
    const content = JSON.parse(read("client/src/data/content.json"));
    const hangzhou = content.ASIAN_HISTORY.find((r: { y: number }) => r.y === 2022);
    expect([hangzhou.g, hangzhou.s, hangzhou.b]).toEqual([28, 38, 40]);
    expect(hangzhou.note).toContain("106 medals");
    const m2023 = content.ASIAN_MILESTONES.find((m: string[]) => m[0] === "2023");
    expect(m2023[2]).toContain("historic 106 medals (28 gold)");
    const art = content.ARTICLES.find((a: { slug: string }) => a.slug === "hangzhou-2022-historic-107-medals-benchmark");
    expect(art.slug).toBe("hangzhou-2022-historic-107-medals-benchmark"); // slug kept: URL stability
    expect(art.title).toContain("106-Medal");
    expect(art.body).toContain("28 gold, 38 silver, and 40 bronze");
    expect(art.paras[0]).toContain("106 medals and 28 gold");
    const raw = read("client/src/data/content.json");
    expect(raw).toContain("106 medals (28 gold, 38 silver, 40 bronze)");
    expect(raw).not.toContain("107 medals (28 gold, 38 silver, 41 bronze)");
  });

  it("seo.ts: homepage body; the Asian Games medals description is gone with /medals", () => {
    const seo = SEO();
    expect(seo).toContain("historic record haul of 106 medals at the Hangzhou Asian Games and 60 medals at Birmingham");
    // The /medals/asian-games page entry (and its 106-medal-haul
    // description) was deleted; the path redirects to /legacy.
    expect(seo).not.toContain("historic 106-medal haul at Hangzhou 2022");
    expect(seo).not.toContain('"/medals/asian-games": {');
    expect(seo).toContain('["/medals/asian-games", "/legacy"]');
    expect(seo).not.toContain("107-medal haul");
    expect(seo).not.toContain("107 medals at the Hangzhou");
  });

  it("rise.ts, index.ts, guide.tsx, dynamic-sync.ts, manager.ts", () => {
    const rise = read("client/src/data/rise.ts");
    expect(rise).toContain('t: "60 medals at Birmingham"');
    expect(rise).toContain("India finishes fourth with 21 golds");
    expect(rise).toContain('t: "106 medals"');
    expect(rise).not.toContain("61 medals at Birmingham");
    expect(rise).not.toContain("22 golds");
    const index = read("client/src/data/index.ts");
    expect(index).toContain("India's record haul: 106 medals.");
    expect(index).toContain("Official record haul of 106 medals (28 gold, 38 silver, 40 bronze)");
    const guide = read("client/src/pages/guide.tsx");
    expect(guide).toContain("a record 106 medals at");
    const sync = read("server/dynamic-sync.ts");
    expect(sync).toContain('"106 medals"');
    expect(sync).toContain("haul of 106 medals (28 gold, 38 silver, 40 bronze)");
    const manager = read("server/providers/manager.ts");
    expect(manager).toContain("106 medals at Hangzhou — 28 gold, 38 silver, and 40 bronze");
    expect(manager).toContain("totalMedals: 106,");
  });

  it("qa-weekly.ts + seed: Q39 and Q46 carry 106, no 107 medals", () => {
    for (const p of ["client/src/data/qa-weekly.ts", "server/data/qa-weekly-seed.json"]) {
      const src = read(p);
      expect(src).toContain("with 106 medals, which remains the high-water mark");
      expect(src).toContain("after the 106 medals won at Hangzhou 2022");
      expect(src).not.toContain("107 medals");
    }
  });

  it("fan-zone-weekly.json: Hangzhou trivia answer is 106 (the other 107s are options for other questions)", () => {
    const raw = read("server/data/fan-zone-weekly.json");
    expect(raw).not.toContain("107 medals");
    expect(raw).toContain("Hangzhou 106");
    expect(raw).toContain('"source": "Hangzhou 2022 (held 2023): 106 medals, India\'s first 100+ Asian Games haul"');
    // The two remaining bare 107s are trivia OPTIONS for other questions
    // (the Olympic-total question and one more) — not Hangzhou figures.
    expect(raw).toContain("How many medals has India won in total at the Olympic Games?");
  });

  it("wikipedia-medals.ts: asian-games-2022 benchmark 28/38/40 = 106; glasgow already 13/17/9 = 39", () => {
    const src = read("server/providers/wikipedia-medals.ts");
    expect(src).toContain("benchmarkIndia: { rank: 4, gold: 28, silver: 38, bronze: 40, total: 106, sports: 22 }");
    expect(src).toContain("benchmarkIndia: { rank: 4, gold: 13, silver: 17, bronze: 9, total: 39, sports: 16 }");
    expect(src).not.toContain("bronze: 41, total: 107");
  });

  it("vision2030 untouched by this patch", () => {
    const page = read("client/src/pages/vision2030.tsx");
    expect(page).not.toContain("Draft for verification"); // v1.4.170 removed the mark on Aman's call.
  });
});

describe("v1.4.158 — (B) the three published totals are UNCHANGED", () => {
  it("TALLYALL IND row stays 204 / 266 / 394 = 864", () => {
    const content = JSON.parse(read("client/src/data/content.json"));
    const ind = content.TALLYALL.find((r: unknown[]) => r[1] === "IND");
    expect(ind).toEqual([5, "IND", 204, 266, 394, 864]);
  });

  it("legacy totals stay 1,507, What-If 1,662", () => {
    expect(SEO()).toContain("India's Sporting Legacy: 1,507 medals, 1900–2026");
    expect(SEO()).toContain("the 1,507-medal hexagon orbit");
    const hub = read("client/src/pages/legacy-hub.tsx");
    expect(hub).toContain('(1507).toLocaleString("en-IN")');
    expect(hub).toContain("1,507 to 1,662");
    expect(hub).not.toContain("1,506 to 1,661");
    const widget = read("client/src/components/medal-tally-widget.tsx");
    expect(widget).toContain("The verified tally stays 1,507");
    expect(widget).not.toContain("The verified tally stays 1,506");
    const guide = read("client/src/pages/guide.tsx");
    expect(guide).toContain("<b>864 medals</b>");
    expect(guide).toContain("Asian Games 864,");
  });

  it("vendored legacy data: runtime ED sums to 41/863/602 (correction consequence), body totals stay 1,507/1,662", () => {
    const rt = read("client/src/pages/legacy-hub-runtime.ts");
    expect(rt).toContain("[2022,28,38,40]");
    expect(rt).not.toContain("[2022,28,38,41]");
    expect(rt).toContain("never added into the 1,507 three-Games total");
    const body = read("client/src/pages/legacy-hub-body.ts");
    expect(body).not.toContain("1,506");
    expect(body).not.toContain("1,661");
    expect(body).not.toContain("Counted against the pre-correction edition totals");
    expect(body).toContain("the roster names 1,503 of the 1,507 three-Games medals");
    expect(body).toContain("Asian Games: 863 of 864 named");
    expect(body).toContain("155 near misses would lift the total from <b>1,507</b> to <b>1,662</b>");
  });

  it("Q39/Q41 carry the published totals 864 / 1,507 / 1,662 in both Q&A sources", () => {
    for (const p of ["client/src/data/qa-weekly.ts", "server/data/qa-weekly-seed.json"]) {
      const src = read(p);
      expect(src).toContain("India have won 864 Asian Games medals in total");
      expect(src).toContain("The site's total is 864");
      expect(src).toContain("India have won 1,507 medals in total across the three great Games: 41 at the Olympics, 864 at the Asian Games and 602 at the Commonwealth Games");
      expect(src).toContain("which would take the total to 1,662");
      expect(src).toContain("The 1,507 is the number that matters");
      expect(src).not.toContain("India have won 863 Asian Games medals in total");
      expect(src).not.toContain("1,506 medals in total across the three great Games");
    }
  });
});

describe("v1.4.158 — (B) shipped data.db agrees with the sources", () => {
  it("medal_tables: glasgow 13/17/9 = 39, asian-2022 28/38/40 = 106; others untouched", () => {
    const db = new Database(path.join(ROOT, "data.db"), { readonly: true });
    const row = (id: string) =>
      db.prepare("SELECT india_gold, india_silver, india_bronze, india_total, table_data, warnings FROM medal_tables WHERE games_id = ?").get(id) as { india_gold: number; india_silver: number; india_bronze: number; india_total: number; table_data: string; warnings: string };
    const g = row("glasgow-2026");
    expect([g.india_gold, g.india_silver, g.india_bronze, g.india_total]).toEqual([13, 17, 9, 39]);
    expect(g.table_data).toContain('"gold":13,"silver":17,"bronze":9,"total":39');
    expect(g.warnings).toContain("reports 39 medals");
    const a = row("asian-games-2022");
    expect([a.india_gold, a.india_silver, a.india_bronze, a.india_total]).toEqual([28, 38, 40, 106]);
    expect(a.table_data).toContain('"gold":28,"silver":38,"bronze":40,"total":106');
    expect(a.warnings).toContain("reports 106 medals");
    const n = row("asian-games-2026");
    expect([n.india_gold, n.india_silver, n.india_bronze, n.india_total]).toEqual([21, 27, 37, 85]);
    const p = row("asian-para-games-2026");
    expect([p.india_gold, p.india_silver, p.india_bronze, p.india_total]).toEqual([30, 35, 49, 114]);
    const o = row("olympics-2024");
    expect([o.india_gold, o.india_silver, o.india_bronze, o.india_total]).toEqual([0, 1, 5, 6]);
    db.close();
  });

  it("articles id 1, qa_sets id 1, fan_quizzes id 55, events row", () => {
    const db = new Database(path.join(ROOT, "data.db"), { readonly: true });
    const art = db.prepare("SELECT slug, title, dek, body, paras FROM articles WHERE id = 1").get() as { slug: string; title: string; dek: string; body: string; paras: string };
    expect(art.slug).toBe("hangzhou-2022-historic-107-medals-benchmark");
    expect(art.title).toContain("106-Medal");
    expect(art.dek).toContain("28 gold, 38 silver, and 40 bronze");
    expect(art.body).toContain("106 medals and 28 gold");
    expect(art.paras).toContain("106 medals and 28 gold");
    expect(art.body).not.toContain("107 medals");
    const qa = db.prepare("SELECT questions FROM qa_sets WHERE id = 1").get() as { questions: string };
    expect(qa.questions).toContain("with 106 medals, which remains the high-water mark");
    expect(qa.questions).toContain("after the 106 medals won at Hangzhou 2022");
    expect(qa.questions).not.toContain("107 medals");
    expect(qa.questions).toContain("India have won 864 Asian Games medals in total");
    expect(qa.questions).toContain("India have won 1,507 medals in total across the three great Games: 41 at the Olympics, 864 at the Asian Games and 602 at the Commonwealth Games");
    expect(qa.questions).not.toContain("1,506");
    const quiz = db.prepare("SELECT options_json, explanation FROM fan_quizzes WHERE id = 55").get() as { options_json: string; explanation: string };
    expect(JSON.parse(quiz.options_json)).toEqual(["85 medals", "101 medals", "106 medals", "111 medals"]);
    expect(quiz.explanation).toContain("106 medals (28 gold, 38 silver, 40 bronze)");
    const ev = db.prepare("SELECT competition_format, event_description FROM events_2026 WHERE event_id = 'asian-games-2026'").get() as { competition_format: string; event_description: string };
    expect(ev.competition_format).toBe("Multi-sport Games across 43 sports");
    expect(ev.event_description).toContain("85 medals — 21 gold, 27 silver, 37 bronze");
    expect(db.prepare("SELECT COUNT(*) AS n FROM events_2026").get()).toEqual({ n: 634 });
    db.close();
  });
});
