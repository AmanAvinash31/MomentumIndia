/**
 * Patch v1.4.147 (on v1.4.146) — meta descriptions too short (Bing).
 * Aman asked 30 Nov 2026 ~07:15 SGT, from a Bing Webmaster Tools
 * screenshot. Athlete profile descriptions from rosterProfileSeo()
 * were 3,407-of-3,615 under 100 chars by the brief's count — measured
 * here from the real function on the served data the number is
 * 2,577 under 100 (median 71); the brief's replication omitted the
 * 28-char "Medal record being verified." clause (1,387 rows) and used
 * the raw roster file's un-normalised sport labels. Either way, the
 * fix is the same: the description now carries the verified
 * participation years, the senior-national-team clause, the Chess
 * Grandmaster clause (with GM year where known), and one identical
 * site-context tail on every profile, so the sparsest profile clears
 * 120 characters. The tail says "Full profile and results on
 * Momentum India — the Pulse of Indian Sport." — it deliberately does
 * NOT say "medal record", so a non-medallist's description never
 * contains the word "medal" (the v1.4.124 guard stays meaningful).
 * The 120–160 band is a target, not a hard cap: 1,930 profiles
 * exceed 160 because their verified facts (years lists + medal
 * counts) are long, and the patch does not truncate verified facts —
 * over-long descriptions are truncated by search engines, not flagged.
 * 14 short static descriptions on real landing pages are lengthened
 * from the pages' own verified facts; legal/privacy/standards pages
 * are left alone. No titles, no page content, no roster data, no new
 * pages, no noindex anywhere. There is no v1.4.143.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { seoFor, rosterProfileSeo } from "../../client/src/lib/seo";
import { ROSTER } from "../../client/src/data/athletes-all";
import { PEOPLE, findPerson } from "../../client/src/data/index";

const ROOT = path.resolve(__dirname, "../..");
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const NOTES = () => read("PATCH_NOTES.md");

/** Served descriptions: the site sport where the server resolves one,
 * exactly as server/seo.ts renderPage does it. */
const servedDescription = (slug: string): string => {
  const r = ROSTER.find((x) => x.slug === slug)!;
  const site = r.on_site && r.site_slug ? findPerson(r.site_slug) : undefined;
  return rosterProfileSeo(r, site?.sport).description;
};

const ALL_SERVED = ROSTER.map((r) => {
  const site = r.on_site && r.site_slug ? findPerson(r.site_slug) : undefined;
  return rosterProfileSeo(r, site?.sport).description;
});

describe("v1.4.147 — PATCH_NOTES stays cumulative", () => {
  it("keeps the v1.4.147 header in history", () => {
    const notes = NOTES();
    expect(notes).toContain("# PATCH NOTES — v1.4.147 (on v1.4.146)");
    expect(notes).toContain("# PATCH NOTES — v1.4.146 (on v1.4.145)");
    expect(notes).toContain("# PATCH NOTES — v1.4.145 (on v1.4.144)");
  });

  it("records the before/after distribution and that there is no v1.4.143", () => {
    const notes = NOTES();
    expect(notes).toContain("2,577");
    expect(notes).toContain("There is no v1.4.143");
  });
});

describe("v1.4.147 — profile description lengths (measured, all 3,615 rows)", () => {
  it("no profile description is under 120 characters any more", () => {
    const lens = ALL_SERVED.map((d) => d.length);
    expect(Math.min(...lens)).toBeGreaterThanOrEqual(150); // v1.4.182: Bing short-description fix
    expect(lens.filter((x) => x < 100)).toHaveLength(0);
    expect(lens.filter((x) => x < 120)).toHaveLength(0);
    const sorted = [...lens].sort((a, b) => a - b);
    expect(sorted[Math.floor(sorted.length / 2)]).toBeGreaterThanOrEqual(120);
  });

  it("every description ends with the identical site-context tail", () => {
    const tail = "Full profile and results on Momentum India — the Pulse of Indian Sport.";
    for (const d of ALL_SERVED) expect(d.endsWith(tail)).toBe(true);
  });

  it("the brief's example (was 68 chars) is now 205, with the verified 1962 year", () => {
    const d = servedDescription("a-palanisamy");
    expect(d).toBe(
      "A. Palanisamy, Volleyball athlete. Represented India at Asian Games (1962). Medal record being verified. Senior national team player. Full profile and results on Momentum India — the Pulse of Indian Sport.",
    );
    expect(d.length).toBe(205);
  });

  it("a multi-Games medallist carries years and the verified medal count", () => {
    const d = servedDescription("saina-nehwal");
    expect(d).toContain("Asian Games (2006, 2010, 2014, 2018)");
    expect(d).toContain("Commonwealth Games (2006, 2010, 2014, 2018)");
    expect(d).toContain("Olympics (2008, 2012, 2016)");
    expect(d).toContain("8 major Games medals: 3 gold, 1 silver, 4 bronze.");
  });

  it("a Grandmaster carries the GM clause with the verified GM year", () => {
    const gm = ROSTER.find((r) => r.chess_gm && r.gm_year)!;
    const d = servedDescription(gm.slug);
    expect(d).toContain(`Chess Grandmaster (since ${gm.gm_year}).`);
    expect(d.length).toBeGreaterThanOrEqual(120);
  });

  it("no year appears where the roster has none — years are never invented", () => {
    for (const r of ROSTER) {
      const hasYears = r.games.some((g) => (r.years[g] ?? []).length > 0);
      if (hasYears || r.chess_gm) continue;
      const d = rosterProfileSeo(r).description;
      expect(d).not.toMatch(/\b(19|20)\d{2}\b/);
    }
  });

  it("no profile description is noindexed", () => {
    for (const slug of ["annu", "a-palanisamy", "saina-nehwal", "neeraj-chopra"]) {
      const r = ROSTER.find((x) => x.slug === slug)!;
      const site = r.on_site && r.site_slug ? findPerson(r.site_slug) : undefined;
      expect(rosterProfileSeo(r, site?.sport).noindex).toBeUndefined();
    }
  });
});

describe("v1.4.147 — the 138 on-site PEOPLE profiles use seoFor, not rosterProfileSeo", () => {
  it("every PEOPLE description clears 120 characters and ends with the same tail", () => {
    const tail = "Full profile and results on Momentum India — the Pulse of Indian Sport.";
    for (const p of PEOPLE) {
      const d = seoFor(`/athletes/${p.slug}`).description;
      expect(d.length).toBeGreaterThanOrEqual(120);
      expect(d.endsWith(tail)).toBe(true);
    }
  });

  it("no PEOPLE description renders a verified 0-medal count", () => {
    for (const p of PEOPLE) {
      const d = seoFor(`/athletes/${p.slug}`).description;
      expect(d).not.toMatch(/0 (gold|silver|bronze)/i);
    }
  });

  it("Saina Nehwal — the profile that served 75 chars — now carries years and medals", () => {
    const d = seoFor("/athletes/saina-nehwal").description;
    expect(d.length).toBeGreaterThanOrEqual(120);
    expect(d).toContain("Represented India at Asian Games (2014, 2018)");
    expect(d).toContain("major Games medals:");
    expect(d).not.toMatch(/0 (gold|silver|bronze)/i);
  });

  it("a PEOPLE profile with no medals still clears 120 on tagline + tail alone", () => {
    const d = seoFor("/athletes/srihari-nataraj").description;
    expect(d).toContain("Reached a swimming final at Aichi-Nagoya 2026.");
    expect(d.length).toBeGreaterThanOrEqual(120);
  });

  it("PEOPLE profile titles are unchanged", () => {
    expect(seoFor("/athletes/saina-nehwal").title).toBe("Saina Nehwal: Badminton profile and medals | The Momentum India");
    expect(seoFor("/athletes/neeraj-chopra").title).toBe("Neeraj Chopra: Athletics, javelin profile and medals | The Momentum India");
  });
});

describe("v1.4.147 — static descriptions on real landing pages", () => {
  const LENGTHENED = [
    "/nations",
    "/sports",
    "/schedule",
    "/stories",
    "/women",
    "/contact",
    "/games/ahmedabad-2030",
    "/about",
    "/facilities",
    "/about/sources",
    "/pathway",
    "/leagues",
  ];

  it("all 12 lengthened descriptions clear 120 characters", () => {
    // The 2 lengthened /medals descriptions left with the removed
    // pages: those paths are 404s now, not landing pages.
    expect(LENGTHENED).toHaveLength(12);
    expect(seoFor("/medals/olympics").status).toBe(404);
    expect(seoFor("/medals/asian-games").status).toBe(404);
    for (const p of LENGTHENED) {
      const d = seoFor(p).description;
      expect(d.length).toBeGreaterThanOrEqual(120);
    }
  });

  it("titles on those pages are unchanged", () => {
    expect(seoFor("/nations").title).toBe("Nations: India against Asia and the Commonwealth | The Momentum India");
    expect(seoFor("/medals/olympics").title).toBe("India at the Olympics: all 41 medals since 1900 | The Momentum India");
    expect(seoFor("/women").title).toBe("Women in Indian sport | The Momentum India");
    expect(seoFor("/about").title).toBe("About The Momentum India"); // withSite leaves it — it already ends with the site name
    expect(seoFor("/leagues").title).toBe("Indian sports leagues: ISL, Pro Kabaddi and Hockey India League | The Momentum India");
  });

  it("legal/privacy/standards boilerplate is left exactly as it was", () => {
    expect(seoFor("/about/legal").description).toBe("How The Momentum India handles your data, and the terms of use for the site: what we collect, how it is used, your choices, and the rules for using our content.");
    expect(seoFor("/about/standards").description).toBe("How The Momentum India sources, checks and corrects its reporting on Indian sport: our editorial standards, how we handle errors, and how to report a mistake.");
    expect(seoFor("/privacy").description).toBe("What The Momentum India collects, why it collects it, and what it never does with it. Plain-language privacy policy covering data, cookies, alerts and your choices.");
  });
});
