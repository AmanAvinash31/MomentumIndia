/**
 * Patch v1.4.174 (on v1.4.173) — sitemap lastmod hardening.
 *
 * The defect (verified 3 Dec 2026): Google Search Console reported
 * "Invalid date ×314" on /sitemap.xml. The live sitemap fetched the
 * same evening validated clean (all 4,546 lastmod values real
 * YYYY-MM-DD dates) and the shipped data is clean too, so the 314
 * came from an earlier Google fetch, most likely while the live
 * database was being rebuilt after the late-November Render free-tier
 * wipes. But the generator had a real hole: it took `updated_at` /
 * `last_updated_at` and emitted `.slice(0, 10)` with NO validation,
 * so any database row holding a date in the wrong shape went straight
 * into the sitemap as an invalid lastmod. The v1.4.126 live code and
 * the v1.4.173 code were identical here.
 *
 * The fix (invisible — no URL, priority or other sitemap content
 * changes, and valid inputs pass through unchanged):
 *  - `isRealDateString` / `sitemapLastmod` in client/src/lib/seo.ts:
 *    a real calendar date in YYYY-MM-DD form (shape AND calendar —
 *    month 13 and 2026-02-30 are rejected), else the fallback.
 *  - every lastmod site in server/seo.ts goes through sitemapLastmod:
 *    DB articles, events, focused hubs, and a final guard over every
 *    emitted row (so a future entry source cannot smuggle one in).
 *  - the news sitemap drops rows with no real date instead of feeding
 *    them to `new Date()` (month 13 used to throw and 500 the route;
 *    30 Feb used to roll over silently to 2 Mar).
 *
 * Pinned here:
 *  1. the validator accepts real dates and rejects wrong shapes,
 *     impossible dates, and non-strings;
 *  2. sitemapLastmod passes valid timestamps through unchanged and
 *     falls back on everything else;
 *  3. recentNewsItems drops impossible dates; buildNewsSitemapXml
 *     skips them instead of throwing;
 *  4. the shipped sitemap entries (content.json articles, roster
 *     profiles) all carry real dates;
 *  5. PATCH_NOTES stays cumulative with the v1.4.174 header on top.
 */

import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  isRealDateString,
  sitemapLastmod,
  sitemapEntries,
  recentNewsItems,
  type NewsSitemapItem,
} from "@/lib/seo";
import { buildNewsSitemapXml, rosterSitemapEntries, collectSitemapEntries } from "../../server/seo";

const ROOT = path.resolve(__dirname, "../..");
const NOTES = () => fs.readFileSync(path.resolve(ROOT, "PATCH_NOTES.md"), "utf8");
const FALLBACK = "2026-12-04";

describe("v1.4.174 — isRealDateString accepts real dates only", () => {
  it("accepts real YYYY-MM-DD dates", () => {
    expect(isRealDateString("2026-12-03")).toBe(true);
    expect(isRealDateString("2026-01-01")).toBe(true);
    expect(isRealDateString("2024-02-29")).toBe(true); // leap year
    expect(isRealDateString("2023-10-08")).toBe(true);
  });

  it("rejects wrong shapes", () => {
    expect(isRealDateString("Dec 3, 2026")).toBe(false);
    expect(isRealDateString("03/12/2026")).toBe(false);
    expect(isRealDateString("2026-12-3")).toBe(false);
    expect(isRealDateString("2026/12/03")).toBe(false);
    expect(isRealDateString("2026-12-03T00:59:15.672Z")).toBe(false);
    expect(isRealDateString("")).toBe(false);
  });

  it("rejects impossible calendar dates", () => {
    expect(isRealDateString("2026-13-01")).toBe(false);
    expect(isRealDateString("2026-00-10")).toBe(false);
    expect(isRealDateString("2026-02-30")).toBe(false);
    expect(isRealDateString("2026-02-29")).toBe(false); // 2026 is not a leap year
    expect(isRealDateString("2026-01-00")).toBe(false);
    expect(isRealDateString("2026-04-31")).toBe(false);
  });

  it("rejects non-strings", () => {
    expect(isRealDateString(null)).toBe(false);
    expect(isRealDateString(undefined)).toBe(false);
    expect(isRealDateString(1762387200)).toBe(false);
    expect(isRealDateString(new Date("2026-12-03"))).toBe(false);
  });
});

describe("v1.4.174 — sitemapLastmod passes valid values through, falls back on the rest", () => {
  it("passes the shapes the database actually holds through unchanged", () => {
    expect(sitemapLastmod("2026-12-03", FALLBACK)).toBe("2026-12-03");
    expect(sitemapLastmod("2026-12-03T00:59:15.672Z", FALLBACK)).toBe("2026-12-03");
    expect(sitemapLastmod("2026-12-03 11:40:00", FALLBACK)).toBe("2026-12-03");
  });

  it("falls back on wrong shapes, impossible dates, pre-2020 dates, future dates and non-strings", () => {
    expect(sitemapLastmod("Dec 3, 2026", FALLBACK)).toBe(FALLBACK);
    expect(sitemapLastmod("03/12/2026", FALLBACK)).toBe(FALLBACK);
    expect(sitemapLastmod("2026-13-01", FALLBACK)).toBe(FALLBACK);
    expect(sitemapLastmod("2026-02-30", FALLBACK)).toBe(FALLBACK);
    expect(sitemapLastmod("1924-12-31", FALLBACK)).toBe(FALLBACK);
    expect(sitemapLastmod("1968-12-31", FALLBACK)).toBe(FALLBACK);
    expect(sitemapLastmod("2019-12-31", FALLBACK)).toBe(FALLBACK);
    expect(sitemapLastmod("2099-01-01", FALLBACK)).toBe(FALLBACK);
    expect(sitemapLastmod(null, FALLBACK)).toBe(FALLBACK);
    expect(sitemapLastmod(undefined, FALLBACK)).toBe(FALLBACK);
    expect(sitemapLastmod(1762387200, FALLBACK)).toBe(FALLBACK);
    expect(sitemapLastmod("", FALLBACK)).toBe(FALLBACK);
  });
});

describe("v1.4.174 — the news sitemap drops impossible dates instead of crashing", () => {
  const NOW = Date.parse("2026-12-03T12:00:00Z");
  const item = (slug: string, title: string, date: string): NewsSitemapItem => ({ slug, title, date });

  it("drops a 30 Feb / month-13 row and keeps the valid ones", () => {
    const got = recentNewsItems(
      [
        item("good", "Good story", "2026-12-02"),
        item("feb30", "Impossible story", "2026-02-30"),
        item("month13", "Impossible story", "2026-13-01"),
      ],
      [],
      NOW,
    );
    expect(got.map((a) => a.slug)).toEqual(["good"]);
  });

  it("buildNewsSitemapXml skips a bad-date item instead of throwing", () => {
    const xml = buildNewsSitemapXml([
      item("good", "Good story", "2026-12-02"),
      item("month13", "Impossible story", "2026-13-01"),
    ]);
    expect(xml).toContain("/news/good");
    expect(xml).not.toContain("/news/month13");
    expect(xml).not.toContain("2026-13-01");
  });

  it("buildNewsSitemapXml still emits the valid item unchanged", () => {
    const xml = buildNewsSitemapXml([item("good", "Good story", "2026-12-02")]);
    expect(xml).toContain("<news:publication_date>2026-12-02T00:00:00.000Z</news:publication_date>");
    expect(xml).toContain("<news:title>Good story</news:title>");
  });
});

describe("v1.4.174 — the shipped sitemap entries all carry real dates", () => {
  it("every sitemapEntries() lastmod is a real YYYY-MM-DD date", () => {
    // Base entries only: static routes + 192 content.json articles +
    // the on-site PEOPLE profiles (the 3,497 merged roster pages come
    // from rosterSitemapEntries(), tested below).
    const entries = sitemapEntries();
    expect(entries.length).toBeGreaterThan(250);
    // 193 content.json articles + the 2 BLOGS (kind "analysis") that
    // the data module folds into ARTICLES. // v1.4.190: +43 Desk stories (6–8 Dec). // v1.4.196: +20 Desk stories (9 Dec). // v1.4.202: +1 Desk story (11 Dec).
    expect(entries.filter((e) => e.path.startsWith("/news/")).length).toBe(224); // v4.0.11: +29 baked
    const bad = entries.filter((e) => !isRealDateString(e.lastmod));
    expect(bad).toEqual([]);
  });

  it("every rosterSitemapEntries() lastmod is a real YYYY-MM-DD date >= 2020-01-01", () => {
    const entries = rosterSitemapEntries("2026-12-04");
    expect(entries.length).toBeGreaterThan(3000);
    const bad = entries.filter((e) => !isRealDateString(e.lastmod) || e.lastmod < "2020-01-01");
    expect(bad).toEqual([]);
  });

  it("collectSitemapEntries() emits zero entries earlier than 2020-01-01 or in the future", () => {
    const { core, athletes, todayIso } = collectSitemapEntries();
    const all = [...core, ...athletes];
    expect(all.length).toBeGreaterThan(3500);
    const bad = all.filter((e) => !isRealDateString(e.lastmod) || e.lastmod < "2020-01-01" || e.lastmod > todayIso);
    expect(bad).toEqual([]);
  });
});

describe("v1.4.174 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.174 header and keeps the history", () => {
    const notes = NOTES();
    expect(notes).toContain("# PATCH_NOTES — v1.4.174 (on v1.4.173)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.173 (on v1.4.172)");
    expect(notes).toContain("## §174.0 What changed (summary)");
    expect(notes).toContain("Invalid date");
  });
});
