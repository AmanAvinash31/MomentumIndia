/**
 * v1.4.112 tests — sitemap work: the empty news sitemap, and per-page
 * lastmod dates for athlete and event pages.
 *
 * Verified 24 Nov 2026 against the running v1.4.111 build (before this
 * patch):
 *  - /news-sitemap.xml was NON-empty from the v1.4.111 code (14 URLs)
 *    but 4 of them were FUTURE-dated (2× 25 Nov, 7 Dec, 9 Dec previews)
 *    — a Google News sitemap must not claim a future publication_date.
 *    And the LIVE news sitemap was EMPTY (171 bytes) because the live
 *    build's newest article is 18 Nov and the 2-day window had slid
 *    past it — the Search Console "Missing XML tag" error. Any deployed
 *    build goes empty 2 days after its newest article, which is the
 *    site's normal state between deploys.
 *  - /sitemap.xml (355 URLs from the base data.db, which holds only the
 *    68 older seed events — the 389 verified rows arrive via the
 *    one-time imports at deploy): athlete lastmods had 13 distinct
 *    values, 115 of 138 sharing the build date; event lastmods were
 *    60 × 2026-10-30 plus 8 re-stamped to the boot date by the server's
 *    event-status refresh.
 *
 * Pins:
 *  - news window is 7 days (NEWS_SITEMAP_WINDOW_DAYS), capped at today,
 *    with a newest-10 fallback: at noon 25 Nov 2026 the list is the 44
 *    articles dated 18–25 Nov, including both 25 Nov stories and
 *    excluding the 7/9 Dec previews; at any real "now" no listed date
 *    is in the future.
 *  - athlete lastmods: the exact distribution — 13 distinct values,
 *    115 sharing the build date. The 115-way tie is a data limit, not
 *    a code bug: career data carries only YEARS (pinned structurally
 *    below), so the v1.4.90 year-end convention capped at the build
 *    date cannot split the 114 athletes whose latest result is in the
 *    build year (plus the 1 athlete with no career record). No
 *    month/day is invented. The improvement over live is 1 distinct
 *    athlete lastmod (pre-v1.4.90 build) → 13.
 *  - event lastmods: the per-event last_updated_at values in the
 *    import sources — 326 × 2026-11-07, 1 × 2026-11-09, 1 × 2026-11-14,
 *    5 × 2026-11-26 (2026 import; the 5 are the v1.4.131 date changes)
 *    and 50 × 2026-11-16, 6 × 2026-11-26 (2027 import; the 6 are the
 *    v1.4.131 date changes) — are the honest dates the sitemap carries
 *    after import; the route still uses each event's own
 *    last_updated_at (v1.4.174: validated via sitemapLastmod, not a
 *    blind .slice(0, 10)).
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

import { PEOPLE } from "../../client/src/data";
import {
  NEWS_SITEMAP_WINDOW_DAYS,
  NEWS_SITEMAP_FALLBACK_COUNT,
  newsSitemapArticles,
  recentNewsItems,
  sitemapEntries,
} from "../../client/src/lib/seo";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");

const NOW_25_NOV = Date.parse("2026-11-25T12:00:00Z");

describe("v1.4.112 — news window is 7 days, capped at today, with a fallback", () => {
  it("the window is 7 days and the fallback is the newest 10", () => {
    expect(NEWS_SITEMAP_WINDOW_DAYS).toBe(7);
    expect(NEWS_SITEMAP_FALLBACK_COUNT).toBe(10);
  });

  it("at noon 25 Nov 2026 the list is the 48 articles dated 18–25 Nov", () => {
    const got = recentNewsItems(newsSitemapArticles(), [], NOW_25_NOV);
    expect(got).toHaveLength(48); // v1.4.114: +1 Desk story dated 2026-11-24 (Vaibhav Sooryavanshi 204). v1.4.120: +1 Desk story dated 2026-11-24 (P. T. Usha steps aside as IOA president). v1.4.127: +2 preview articles re-dated 2026-11-24 (BWF World Tour Finals, Khelo India Youth Games) — they were future-dated in December and outside the window; now they are in it.
    // Both 25 Nov stories are in on their own date …
    expect(got.map(a => a.slug)).toContain("india-u19-women-england-u19-t20-series-2026-preview");
    expect(got.map(a => a.slug)).toContain("new-zealand-vs-india-2nd-test-2026-preview-christchurch");
    // … and the 23–24 Nov stories are in too …
    expect(got.map(a => a.slug)).toContain("india-new-zealand-draw-wellington-test-2026");
    expect(got.map(a => a.slug)).toContain("priyansh-arya-181-highest-t20-score-indian-smat-2026");
    expect(got.map(a => a.slug)).toContain("vaibhav-sooryavanshi-204-fastest-list-a-double-century-uae-2026"); // v1.4.114
    expect(got.map(a => a.slug)).toContain("pt-usha-steps-aside-ioa-president-narang-three-way-race-2026"); // v1.4.120
    // … and the two previews are in too, now dated 24 Nov — v1.4.127
    // corrected them from December, so nothing is future-dated at all.
    expect(got.map(a => a.slug)).toContain("bwf-world-tour-finals-2026-preview-hangzhou");
    expect(got.map(a => a.slug)).toContain("khelo-india-youth-games-2026-preview-telangana");
    expect(got.some(a => a.date > "2026-11-25")).toBe(false);
    const byDate: Record<string, number> = {};
    for (const a of got) byDate[a.date] = (byDate[a.date] ?? 0) + 1;
    expect(byDate).toEqual({
      "2026-11-25": 2, "2026-11-24": 6, "2026-11-23": 2, "2026-11-22": 6,
      "2026-11-21": 8, "2026-11-20": 12, "2026-11-19": 6, "2026-11-18": 6,
    });
  });

  it("at any real now, no listed publication date is in the future", () => {
    const today = new Date().toISOString().slice(0, 10);
    const got = recentNewsItems(newsSitemapArticles(), [], Date.now());
    expect(got.length).toBeGreaterThan(0);
    expect(got.every(a => a.date <= today)).toBe(true);
  });

  it("the server news-sitemap route still reads recentNewsItems()", () => {
    expect(read("server/seo.ts")).toContain("recentNewsItems(");
    expect(read("server/seo.ts")).toContain("/news-sitemap.xml");
  });
});

describe("v1.4.112 — athlete lastmod distribution (honest limit of year-only data)", () => {
  it("career data carries only years — there is no finer per-athlete date in the data", () => {
    for (const p of PEOPLE) {
      for (const c of p.career) {
        expect(Object.keys(c).sort()).toEqual(["event", "games", "medal", "year"]);
        expect(typeof c.year).toBe("number");
      }
      // Honours are plain strings ("Olympic silver, Rio 2016") — years
      // embedded in text, never a date.
      for (const h of p.honours) expect(typeof h).toBe("string");
    }
  });

  it("athlete lastmods have 13 distinct values; 118 share the build date", () => {
    const entries = sitemapEntries();
    const buildIso = entries.find(e => e.path === "/")!.lastmod;
    const dist: Record<string, number> = {};
    for (const e of entries.filter(e => e.path.startsWith("/athletes/"))) {
      dist[e.lastmod] = (dist[e.lastmod] ?? 0) + 1;
    }
    expect(Object.keys(dist).length).toBe(13);
    expect(dist).toEqual({
      [buildIso]: 118,
      "1900-12-31": 1, "1952-12-31": 1, "1960-12-31": 1, "1986-12-31": 1,
      "2000-12-31": 1, "2006-12-31": 1, "2010-12-31": 1, "2014-12-31": 5,
      "2018-12-31": 2, "2019-12-31": 1, "2022-12-31": 4, "2024-12-31": 1,
    });
    // The 118 are the 117 athletes whose latest verified result is in
    // the build year (year-end capped at the build date) plus the one
    // athlete with no career record at all. v1.4.164: +3 (Aman Sehrawat,
    // Neeraj Chopra and Shafali Verma each gained their first 2026 career
    // item — Aichi gold, Glasgow silver and Aichi gold respectively).
    const latest2026 = PEOPLE.filter(p => {
      const yrs = p.career.map(c => c.year).filter(Boolean);
      return yrs.length > 0 && Math.max(...yrs) === Number(buildIso.slice(0, 4));
    }).length;
    const noCareer = PEOPLE.filter(p => p.career.length === 0).length;
    expect(latest2026).toBe(117);
    expect(noCareer).toBe(1);
    expect(latest2026 + noCareer).toBe(118);
    // No athlete lastmod is in the future relative to the build date.
    for (const m of Object.keys(dist)) expect(m <= buildIso).toBe(true);
  });
});

describe("v1.4.112 — event lastmods come from each event's own last_updated_at", () => {
  it("the 2026 import source carries 326 × 2026-11-07, 1 × 2026-11-09, 1 × 2026-11-14, 5 × 2026-11-26, 146 × 2026-11-30", () => {
    const raw = JSON.parse(read("server/data/verified-events-2026.json"));
    const rows: { last_updated_at?: string }[] = Array.isArray(raw) ? raw : raw.events ?? raw.items ?? [];
    expect(rows.length).toBe(479);
    const dist: Record<string, number> = {};
    for (const r of rows) {
      const d = (r.last_updated_at ?? "").slice(0, 10);
      dist[d] = (dist[d] ?? 0) + 1;
    }
    expect(dist).toEqual({ "2026-11-07": 326, "2026-11-09": 1, "2026-11-14": 1, "2026-11-26": 5, "2026-11-30": 146 });
  });

  it("the 2027 import source carries 50 × 2026-11-16, 6 × 2026-11-26, 31 × 2026-11-30", () => {
    const raw = JSON.parse(read("server/data/verified-events-2027.json"));
    const rows: { last_updated_at?: string }[] = Array.isArray(raw) ? raw : raw.events ?? raw.items ?? [];
    expect(rows.length).toBe(87);
    const dist: Record<string, number> = {};
    for (const r of rows) {
      const d = (r.last_updated_at ?? "").slice(0, 10);
      dist[d] = (dist[d] ?? 0) + 1;
    }
    expect(dist).toEqual({ "2026-11-16": 50, "2026-11-26": 6, "2026-11-30": 31 });
  });

  it("the server sitemap route still uses each event's own last_updated_at", () => {
    const src = read("server/seo.ts");
    // v1.4.174: validated now — sitemapLastmod takes the event's own
    // last_updated_at and falls back to today only when it is not a
    // real date, instead of the blind .slice(0, 10).
    expect(src).toContain("sitemapLastmod(ev.last_updated_at, todayIso)");
    expect(src).toContain("/events/${ev.event_id}");
  });
});
