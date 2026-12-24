/**
 * v4.0.2 — /medals removed, everything relinked to /legacy.
 *
 * Aman, 12 Dec 2026 ~20:38 SGT: "Just remove /medals and relink to
 * /legacy" — the distinct Medals sections (edition-by-edition,
 * progression, Paralympics, search/compare, greats,
 * downloads/methodology) were NOT folded into Legacy; they went with
 * the page. Old URLs 301 to /legacy via the LEGACY table (client
 * router + server/static.ts both read it). The /api/medals/* data
 * endpoints stay — the homepage tally widget reads them.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { LEGACY, CORE_STATIC_SITEMAP_PATHS, seoFor, sitemapEntries } from "../../client/src/lib/seo";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const exists = (p: string) => fs.existsSync(path.join(ROOT, p));

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const rel = `${dir}/${e.name}`;
    if (e.isDirectory()) out.push(...walk(rel));
    else if (/\.(ts|tsx)$/.test(e.name)) out.push(rel);
  }
  return out;
}

describe("v4.0.2 — /medals removed, relinked to /legacy", () => {
  it("every old medals URL redirects to /legacy", () => {
    const map = new Map(LEGACY);
    for (const from of [
      "/medals", "/medals/overview", "/medals/olympics", "/medals/asian-games",
      "/medals/commonwealth", "/medals/history", "/medals-table", "/medal-story",
      "/medal-history", "/india-medal-history", "/olympic-history", "/cwg-history", "/history",
    ]) {
      expect(map.get(from), from).toBe("/legacy");
    }
    // The 2026 short paths land on the recap pages, Glasgow-style.
    expect(map.get("/asian-games-2026")).toBe("/games/asian-games/aichi-nagoya-2026");
    expect(map.get("/games/asian-games-2026")).toBe("/games/asian-games/aichi-nagoya-2026");
    // No redirect target anywhere still points at a medals page.
    for (const [, to] of LEGACY) expect(to.startsWith("/medals")).toBe(false);
  });

  it("App.tsx carries no medals route or import; Legacy route stays", () => {
    const app = read("client/src/App.tsx");
    expect(app).not.toContain("pages/medals");
    expect(app).not.toContain('path="/medals');
    expect(app).toContain('<Route path="/legacy" component={LegacyHub} />');
  });

  it("the medals page and its medals-only modules are deleted", () => {
    for (const p of [
      "client/src/pages/medals.tsx",
      "client/src/components/tally-hub.tsx",
      "client/src/components/games-journey.tsx",
      "client/src/components/charts.tsx",
      "client/src/data/medal-progression.ts",
    ]) {
      expect(exists(p), p).toBe(false);
    }
    // Shared neighbours stay: homepage widget, canonical data, tally API.
    expect(exists("client/src/components/medal-tally-widget.tsx")).toBe(true);
    expect(exists("client/src/data/medals-canonical.ts")).toBe(true);
    expect(exists("client/src/lib/tally-api.ts")).toBe(true);
  });

  it("no internal link in client/src or shared points at /medals", () => {
    const offenders: string[] = [];
    for (const file of [...walk("client/src"), ...walk("shared")]) {
      const src = read(file);
      for (const line of src.split("\n")) {
        if (line.includes("/api/medals") || line.includes("/api/live/medals")) continue;
        if (file === "client/src/lib/seo.ts" && line.includes('["/medals')) continue; // LEGACY sources
        if (/"\/medals(\/|\")|'\/medals(\/|')|`\/medals\//.test(line)) offenders.push(`${file}: ${line.trim()}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("sitemap and SEO carry no medals pages; /legacy remains", () => {
    expect(CORE_STATIC_SITEMAP_PATHS.some(p => p.startsWith("/medals"))).toBe(false);
    expect(CORE_STATIC_SITEMAP_PATHS).toContain("/legacy");
    expect(sitemapEntries().some(e => e.path.startsWith("/medals"))).toBe(false);
    expect(seoFor("/legacy").status).toBe(200);
    // The crawl nav and llms.txt point at Legacy, never Medals.
    expect(read("client/src/lib/seo.ts")).toContain('["Legacy", "/legacy"]');
    expect(read("client/public/llms.txt")).not.toContain("themomentumindia.com/medals");
  });

  it("PATCH_NOTES prepends the v4.0.2 record and keeps the earlier history", () => {
    const notes = read("PATCH_NOTES.md");
    // v4.0.3 prepends its own record above this one; the v4.0.2
    // record itself must stay in the cumulative history.
    expect(notes).toContain("## v4.0.2 — /medals removed");
    expect(notes).toContain("## v4 — menu-flash fix");
    expect(notes).toContain("## V3.0.1 + v1.4.203–208 — integration record");
  });
});
