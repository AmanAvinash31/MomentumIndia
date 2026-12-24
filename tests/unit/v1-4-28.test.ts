import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { seoFor, sitemapEntries, CRAWL_NAV } from "../../client/src/lib/seo";

// v1.4.28: new /next-major page — Road to the Games preview ported into
// the site (LA28 only, static page, no database layer).
//
// What is pinned:
// - The route exists in the SEO map (so it is in the sitemap and the
//   crawler nav), with the right title / h1 / description / image.
// - The route and the "Next Major" menu item exist in App.tsx, the
//   desktop nav (site.tsx) and the mobile destinations (mobile-nav.tsx).
// - The page component carries the preview's five sections (no section 06)
//   and its verified facts: 7 KPIs + 3 Paralympic KPIs, 12 roadmap
//   entries, 15 tracker entries, 11 watchlist cards, 9 fixture rows,
//   and the countdown target (opening ceremony, 15 Jul 2028 00:00 UTC).
// - Things Aman removed from the preview stay out: hero tagline/dek,
//   "Already qualified" list, section-06 timeline, filter buttons.
// - Nothing is labelled LIVE; the CSS is scoped under .nm with no bare
//   .card selector (the site's global CSS strips borders on .card).
describe("v1.4.28 — /next-major (Road to the Games)", () => {
  const ROOT = path.resolve(__dirname, "../..");
  const read = (rel: string) => fs.readFileSync(path.resolve(ROOT, rel), "utf8");
  const page = read("client/src/pages/next-major.tsx");
  const css = read("client/src/pages/next-major.css");

  it("seoFor('/next-major') is a 200 page with the right title, h1 and image", () => {
    const s = seoFor("/next-major");
    expect(s.status).toBe(200);
    expect(s.title).toContain("Next Major");
    expect(s.title).toContain("LA28");
    expect(s.h1).toBe("Next Major");
    expect(s.description).toContain("Los Angeles 2028");
    expect(s.image).toBe("/img/hub-la28.webp");
    expect(fs.existsSync(path.resolve(ROOT, "client/public/img/hub-la28.webp"))).toBe(true);
  });

  it("the page is in the sitemap and the crawler nav", () => {
    expect(sitemapEntries().map(e => e.path)).toContain("/next-major");
    expect(CRAWL_NAV.map(([, p]) => p)).toContain("/next-major");
  });

  it("the route is wired in App.tsx and the menu links exist", () => {
    const app = read("client/src/App.tsx");
    expect(app).toContain('import("@/pages/next-major")');
    expect(app).toContain('path="/next-major"');
    const nav = read("client/src/components/site.tsx");
    expect(nav).toContain('data-testid="nav-next-major"');
    expect(nav).toContain('href="/next-major"');
    expect(nav).toContain("Next Major");
    const mobile = read("client/src/components/tab-bar.tsx") + read("client/src/lib/tab-bar-203.ts");
    expect(mobile).toContain('href: "/next-major"');
    // v1.4.197: the Top-8 tile (title: "Next Major") is gone; the
    // drawer menu keeps Next Major (label, same route).
    expect(mobile).toContain('label: "Next Major"');
  });

  it("the page has the preview's six sections in review order", () => {
    // v1.4.189 §189.0 item 13: the Next Major campaign hub rebuild —
    // six sections in review order, replacing the old five.
    const ids = ["sec-confirmed", "sec-qual", "sec-watch", "sec-comp", "sec-programme", "sec-medal"];
    let last = -1;
    for (const id of ids) {
      const at = page.indexOf(`id="${id}"`);
      expect(at).toBeGreaterThan(last);
      last = at;
    }
    expect(page).toContain("What is confirmed");
    expect(page).toContain("India qualification tracker");
    expect(page).toContain("Athletes and teams to watch");
    expect(page).toContain("Competition centre");
    expect(page).toContain("Programme changes");
    expect(page).toContain("Medal tracker");
  });

  it("the verified facts are present: KPIs, roadmap, tracker, watchlist, fixtures", () => {
    // 7 KPI boxes + 3 Paralympic KPIs.
    for (const label of ["Days Left", "Countries", "Sports", "Medal Events", "Indian Athletes", "Qualification Slots", "Venues", "Paralympic Sports", "Paralympic Medal Events", "Paralympic Athletes"]) {
      expect(page).toContain(label);
    }
    expect(page).toContain("351");
    expect(page).toContain("40+");
    expect(page).toContain("560");
    expect(page).toContain("4,480");
    // 12 roadmap entries + 15 tracker entries = 27 `status: "..."` literals.
    expect(page.match(/status: "/g)?.length).toBe(27);
    // 11 watchlist cards.
    expect(page.match(/note: "/g)?.length).toBe(11);
    // 9 fixture rows in the "All fixtures" table.
    expect(page.match(/<tr data-cat=/g)?.length).toBe(9);
    expect(page).toContain("All fixtures");
    expect(page).toContain("New and returning sports");
    expect(page).toContain("31 Dec 2026");
    expect(page).toContain("Men’s T20I rankings cut-off");
    // Countdown target: opening ceremony, 15 Jul 2028 00:00 UTC.
    expect(page).toContain("Date.UTC(2028, 6, 15, 0, 0, 0)");
    // Medal section: last two Games.
    expect(page).toContain("Paris 2024 Olympics (rank 71)");
    expect(page).toContain("Tokyo 2020 Olympics");
    // Sources note kept from the preview.
    expect(page).toContain("Sources: LA28 · IOC · IPC · FIH · ICC · World Archery · ISSF · SAI");
    expect(page).toContain("Last verified: 16 Nov 2026");
  });

  it("things removed from the preview stay out, and nothing is labelled LIVE", () => {
    expect(page).not.toContain("Dream. Prepare. Perform.");
    expect(page).not.toContain("Already qualified");
    expect(page).not.toContain("ticker");
    expect(page).not.toContain(">LIVE<");
    expect(page).not.toContain('"LIVE"');
    // No filter buttons on the fixtures table.
    expect(page).not.toContain("filter-btn");
    expect(page).not.toContain("Filter pills");
  });

  it("the page CSS is scoped under .nm with no bare .card selector", () => {
    expect(css).toContain(".nm");
    expect(css).not.toContain(":root");
    expect(css).not.toMatch(/(^|\n)\.card[ ,.{]/);
    for (const renamed of [".track-card", ".watch-card", ".nr-card", ".prog-card"]) {
      expect(css).not.toContain(renamed);
    }
    expect(css).toContain(".nm-track");
    expect(css).toContain(".nm-watch");
    expect(css).toContain(".nr-list");
    expect(css).toContain(".nr-row");
    expect(css).toContain(".nm-prog");
    expect(css).toContain(".nm-pagefoot");
  });
});
