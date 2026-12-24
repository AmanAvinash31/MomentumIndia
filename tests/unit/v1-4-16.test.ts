import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { seoFor, sitemapEntries, CRAWL_NAV } from "../../client/src/lib/seo";

// v1.4.16: orphan /sources page, WebP conversion, breadcrumb data.
describe("v1.4.16 — /sources, WebP, breadcrumbs", () => {
  it("/about/sources is linked in the crawler nav and the sitemap", () => {
    expect(CRAWL_NAV.map(([, p]) => p)).toContain("/about/sources");
    expect(sitemapEntries().map(e => e.path)).toContain("/about/sources");
  });

  it("seoFor('/sources') resolves to the Data Sources page (alias of /about/sources)", () => {
    const s = seoFor("/sources");
    expect(s.status).toBe(200);
    expect(s.title).toContain("Data Sources");
    expect(s.path).toBe("/about/sources");
  });

  it("article and event-detail pages carry breadcrumb data", () => {
    expect(seoFor("/news/lakshya-sen-wins-kumamoto-masters-title-2026").crumbs).toEqual([["News", "/news"]]);
    expect(seoFor("/events/v-254").crumbs).toEqual([["Events", "/events"]]);
    // /medals is removed: its breadcrumb is gone (404) and the Games
    // story page crumbs to /legacy instead.
    expect(seoFor("/medals/olympics").status).toBe(404);
    expect(seoFor("/medals/olympics").crumbs).toBeUndefined();
    expect(seoFor("/games/asian-games/aichi-nagoya-2026").crumbs).toEqual([["Legacy", "/legacy"]]);
    expect(seoFor("/").crumbs).toBeUndefined();
  });

  it("the 13 converted photos exist as WebP and the JPG originals are gone", () => {
    const converted = [
      "badminton-rally", "hub-asian-games-2026", "hub-asian-para-games-2026",
      "hub-glasgow-2026", "hub-la28", "real-glasgow-hampden",
      "real-nagoya-stadium", "real-neeraj-chopra", "real-poovamma-action",
      "real-pramod-bhagat", "real-relay-action", "real-sheetal-devi",
      "real-sumit-antil",
    ];
    for (const base of converted) {
      const webp = path.resolve(__dirname, `../../client/public/img/${base}.webp`);
      expect(fs.existsSync(webp), `missing ${base}.webp`).toBe(true);
      const buf = fs.readFileSync(webp);
      expect(buf.subarray(0, 4)).toEqual(Buffer.from("RIFF"));
      expect(buf.subarray(8, 12)).toEqual(Buffer.from("WEBP"));
      expect(fs.existsSync(path.resolve(__dirname, `../../client/public/img/${base}.jpg`)), `${base}.jpg should be deleted`).toBe(false);
    }
  });

  it("the 4 unreferenced images are still present and documented as orphans (not converted)", () => {
    for (const f of ["hero-athletes.png", "hero-headline.png", "hero-poster.jpg", "real-neeraj-la28.jpg"]) {
      expect(fs.existsSync(path.resolve(__dirname, `../../client/public/img/${f}`)), `orphan ${f} should still exist`).toBe(true);
    }
  });
});
