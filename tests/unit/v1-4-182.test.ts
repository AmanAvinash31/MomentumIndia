/**
 * v1.4.182 — thin-content fix for roster profiles (Bing Webmaster) and
 * the all-athletes crawl links. Summary text comes from verified roster
 * fields only.
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { rosterProfileSummary, sportContext, sameSportRows } from "../../client/src/data/athletes-all-core";
import { rosterProfileSeo, sitemapEntries, isRealDateString } from "../../client/src/lib/seo";

const rows: any[] = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../client/public/athletes-all.json"), "utf8")).rows;

describe("v1.4.182 — roster profile summary", () => {
  it("every profile gets at least 70 words of page-specific text and no zero medal counts", () => {
    for (const r of rows) {
      const sum = rosterProfileSummary(r, sportContext(rows, r));
      const text = [...sum.paragraphs, ...sum.faq.flat()].join(" ");
      expect(text.split(/\s+/).length).toBeGreaterThanOrEqual(70);
      expect(text).not.toMatch(/needs-check|undefined|\bnull\b|\b0 (gold|silver|bronze)\b/);
    }
  });
  it("same-sport peers exclude the athlete and are unique", () => {
    const r = rows.find((x) => x.slug === "aman-sehrawat");
    const peers = sameSportRows(rows, r, 12);
    expect(peers.length).toBe(12);
    expect(peers.some((p) => p.slug === r.slug)).toBe(false);
    expect(new Set(peers.map((p) => p.slug)).size).toBe(12);
  });
});

describe("v1.4.182 — meta descriptions and sitemap dates", () => {
  it("no roster description is under 150 characters", () => {
    for (const r of rows) expect(rosterProfileSeo(r).description.length).toBeGreaterThanOrEqual(150);
  });
  it("every static sitemap lastmod is a real date", () => {
    for (const e of sitemapEntries()) expect(isRealDateString(e.lastmod)).toBe(true);
  });
  it("seo.ts serves the split sitemaps and lists them in robots.txt", () => {
    const src = fs.readFileSync(path.resolve(__dirname, "../../server/seo.ts"), "utf8");
    expect(src).toContain("/sitemap-core.xml");
    expect(src).toContain("/sitemap-athletes.xml");
  });
});

describe("v1.4.182 — researched Games years merged into the roster", () => {
  const bySlug = new Map(rows.map((r) => [r.slug, r]));
  it("Paris 2024 Paralympians and Olympians carry their year", () => {
    expect(bySlug.get("avani-lekhara")!.years["Paralympics"]).toContain(2024);
    expect(bySlug.get("sumit-antil")!.years["Paralympics"]).toEqual(expect.arrayContaining([2020, 2024]));
    expect(bySlug.get("praveen-kumar-2003")!.years["Paralympics"]).toContain(2024);
    expect(bySlug.get("aman-sehrawat")!.years["Olympics"]).toContain(2024);
  });
  it("Hangzhou 2022 Asian Games years are present for medallists", () => {
    for (const slug of ["avinash-sable", "nikhat-zareen", "sunil-chhetri", "jyothi-surekha-vennam", "c-a-bhavani-devi"])
      expect(bySlug.get(slug)!.years["Asian Games"]).toContain(2022);
  });
  it("a year is only ever added for a Games the row already lists", () => {
    for (const r of rows) for (const g of Object.keys(r.years)) expect(r.games).toContain(g);
  });
  it("public and src roster copies are identical", () => {
    const a = fs.readFileSync(path.resolve(__dirname, "../../client/public/athletes-all.json"));
    const b = fs.readFileSync(path.resolve(__dirname, "../../client/src/data/athletes-all.json"));
    expect(a.equals(b)).toBe(true);
  });
});
