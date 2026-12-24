/**
 * v1.4.124 batch 3 — server-side SEO + sitemap + slug validation.
 *
 * Covers:
 * 1. The server roster loader (disk, cached, graceful) and the merged
 *    slug rule: new roster sitemap slugs = 3,492 = 3,630 merged profiles
 *    minus the 138 on-site profiles; redirecting/duplicate roster slugs
 *    (ankush-panghal, antim-panghal) never appear.
 * 2. renderPage: 200 + Person JSON-LD for a valid roster slug (a
 *    senior-only cricketer with no Games medals, a thin needs-check row,
 *    a verified roster-only medallist, an on-site row with no People
 *    record); 404 for an unknown slug and for redirecting slugs; the
 *    on-site PEOPLE path is untouched.
 * 3. rosterProfileSeo(): verified facts only — never a verified 0-medal
 *    count, never "needs-check", never a guessed sport.
 * 4. rosterSitemapEntries(): 3,492 entries at priority 0.4, lastmod =
 *    31 Dec of the max known Games year capped at the build date, no
 *    years → build date; combined static sitemap stays far under the
 *    50,000-URL limit.
 * 5. /athletes meta carries the 3,630 count, equal to
 *    MERGED_ATHLETES.length; /legacy "138 champions" is unchanged and
 *    the legacy explorer's own dataset (D.CH) still has 138 champions.
 *
 * Storage / shell tests run against a throwaway database: DATA_DIR is
 * pointed at a fresh temp dir BEFORE any server module is imported
 * (dynamic imports), so the work tree's data.db is never touched
 * (the v1-4-54 / v1-4-113 pattern).
 */
import { describe, it, expect, beforeAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { seoFor, rosterProfileSeo, sitemapEntries } from "../../client/src/lib/seo";
import { ROSTER, MERGED_ATHLETES, findMergedAthlete } from "@/data/athletes-all";
import { PEOPLE, ARTICLES } from "@/data/index";
import { LEGACY_HUB_RUNTIME } from "@/pages/legacy-hub-runtime";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "v1-4-124-batch3-test-"));
process.env.DATA_DIR = tmpDir;

let seo: typeof import("../../server/seo");

const ROOT = path.resolve(__dirname, "../..");
const TEMPLATE =
  "<html><head><title>Old</title></head><body><div id=\"root\"></div></body></html>";
const fakeReq = { get: () => "localhost:5000", protocol: "http" } as any;

/** The JSON-LD blocks out of a renderPage HTML string. */
function jsonLdBlocks(html: string): Record<string, any>[] {
  return [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map(
    (m) => JSON.parse(m[1]),
  );
}

function personFromHtml(html: string): Record<string, any> {
  const b = jsonLdBlocks(html).find((x) => x["@type"] === "Person");
  expect(b).toBeDefined();
  return b as Record<string, any>;
}

/** The legacy explorer's own dataset D, extracted from the runtime
    string (brace-matching with string awareness — the data carries
    apostrophes and HTML) and evaluated as an object literal. */
function legacyDataset(): { CH: { n: string }[] } {
  const src = LEGACY_HUB_RUNTIME;
  const start = src.indexOf("{", src.indexOf("const D="));
  expect(start).toBeGreaterThan(0);
  let depth = 0;
  let inStr = false;
  let esc = false;
  let end = -1;
  for (let i = start; i < src.length; i++) {
    const c = src[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === "\\") esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === "{") depth++;
    else if (c === "}") {
      depth--;
      if (depth === 0) {
        end = i + 1;
        break;
      }
    }
  }
  expect(end).toBeGreaterThan(start);
  return new Function(`return (${src.slice(start, end)});`)() as { CH: { n: string }[] };
}

beforeAll(async () => {
  seo = await import("../../server/seo");
});

describe("v1.4.124 batch 3 — roster loader + merged slugs", () => {
  it("the loader reads 3,619 roster rows from disk and caches them", () => {
    expect(seo.loadRosterRows().length).toBe(3619);
    expect(seo.loadRosterRows()).toBe(seo.loadRosterRows());
    seo.resetRosterCache();
    expect(seo.loadRosterRows().length).toBe(3619);
  });

  it("PEOPLE is 138 and the merged list is 3,630", () => {
    expect(PEOPLE.length).toBe(138);
    expect(MERGED_ATHLETES.length).toBe(3630);
    expect(ROSTER.length).toBe(3619);
  });

  it("new roster slugs number 3,492 = 3,630 merged minus 138 on-site", () => {
    const fresh = seo.newRosterSlugs();
    expect(fresh.length).toBe(3492);
    expect(fresh.length).toBe(MERGED_ATHLETES.length - PEOPLE.length);
    expect(new Set(fresh).size).toBe(fresh.length);
    expect(fresh).toContain("aakash-chopra");
    expect(fresh).toContain("vipraj-nigam");
    expect(fresh).toContain("a-b-subbaiah");
    // An on-site row with no People record keeps its roster slug, so it
    // IS a new profile (sheetal-devi has no /athletes page today).
    expect(fresh).toContain("sheetal-devi");
  });

  it("redirecting and duplicate roster slugs are excluded from the new slugs", () => {
    const fresh = seo.newRosterSlugs();
    // ankush-panghal retired to the canonical slug 'ankush'; the
    // antim-panghal roster row maps onto on-site 'antim'. Neither merged
    // slug is new, and the old roster slugs are not valid profile slugs.
    expect(fresh).not.toContain("ankush-panghal");
    expect(fresh).not.toContain("antim-panghal");
    expect(seo.rosterProfileBySlug("ankush-panghal")).toBeUndefined();
    expect(seo.rosterProfileBySlug("antim-panghal")).toBeUndefined();
    // The retired slugs map onto their canonical on-site slugs: the
    // "ankush" row itself carries slug "ankush" (batch 1 renamed it),
    // while the "antim-panghal" row maps onto on-site "antim".
    expect(seo.rosterProfileBySlug("ankush")?.slug).toBe("ankush");
    expect(seo.rosterProfileBySlug("ankush")?.name).toBe("Ankush Panghal");
    expect(seo.rosterProfileBySlug("antim")?.slug).toBe("antim-panghal");
    // No new slug collides with an on-site profile slug.
    const people = new Set(PEOPLE.map((p) => p.slug));
    for (const s of fresh) expect(people.has(s)).toBe(false);
  });

  it("the valid slug set is PEOPLE + merged roster slugs (3,630)", () => {
    const valid = seo.validAthleteSlugs();
    expect(valid.size).toBe(3630);
    expect(valid.has("neeraj-chopra")).toBe(true);
    expect(valid.has("aakash-chopra")).toBe(true);
    expect(valid.has("ankush-panghal")).toBe(false);
    expect(valid.has("definitely-not-an-athlete-xyz")).toBe(false);
  });
});

describe("v1.4.124 batch 3 — rosterProfileSeo()", () => {
  it("a verified roster-only medallist gets title, medals and Person JSON-LD", () => {
    const r = ROSTER.find((x) => x.slug === "vipraj-nigam")!;
    const s = rosterProfileSeo(r);
    expect(s.path).toBe("/athletes/vipraj-nigam");
    expect(s.title).toBe("Vipraj Nigam: Cricket profile | The Momentum India");
    expect(s.description).toContain("1 major Games medal: 1 gold.");
    expect(s.description).not.toMatch(/0 (gold|silver|bronze|medals?)/i);
    expect(s.description).not.toContain("needs-check");
    expect(s.image).toBe("/img/relay.webp");
    expect(s.type).toBe("profile");
    expect(s.status).toBe(200);
    expect(s.h1).toBe("Vipraj Nigam");
    expect(s.crumbs).toEqual([["Athletes", "/athletes"]]);
    const ld = s.jsonld![0] as Record<string, unknown>;
    expect(ld["@type"]).toBe("Person");
    expect(ld.name).toBe("Vipraj Nigam");
    expect(ld.nationality).toBe("Indian");
    expect(ld.jobTitle).toBe("Cricket athlete");
    expect(ld.url).toBe("/athletes/vipraj-nigam");
  });

  it("a senior-only cricketer gets no medal clause and no verified 0", () => {
    const r = ROSTER.find((x) => x.slug === "aakash-chopra")!;
    const s = rosterProfileSeo(r);
    // v1.4.147: senior clause + site-context tail; still no medal clause —
    // the tail deliberately says "results", not "medal record", so this
    // /medal/i assertion keeps guarding non-medallists.
    expect(s.description).toBe("Aakash Chopra, Cricket athlete. Senior national team player. Browse the directory of Indian Olympic, Paralympic, Asian and Commonwealth Games athletes. Full profile and results on Momentum India — the Pulse of Indian Sport.");
    expect(s.description).not.toMatch(/medal/i);
    expect(s.description).not.toContain("needs-check");
    expect(s.body).toEqual(["Aakash Chopra — Cricket athlete."]);
  });

  it("a thin needs-check row says the medal record is being verified, with no invented year", () => {
    const r = ROSTER.find((x) => x.slug === "a-b-subbaiah")!;
    const s = rosterProfileSeo(r);
    expect(s.description).toContain("Medal record being verified.");
    expect(s.description).toContain("Represented India at Asian Games, Olympics.");
    expect(s.description).not.toMatch(/\b(19|20)\d{2}\b/);
    expect(s.description).not.toContain("needs-check");
    expect(s.body).toContain("Medal record being verified.");
  });

  it("an empty-sport row never gets a guessed sport or a jobTitle", () => {
    const r = ROSTER.find((x) => x.slug === "ajay-kumar")!;
    expect(r.sport).toBe("");
    const s = rosterProfileSeo(r);
    expect(s.title).toBe("Ajay Kumar profile | The Momentum India");
    expect(s.title).not.toContain(":  profile");
    expect(s.description.startsWith("Ajay Kumar — Indian athlete.")).toBe(true);
    expect((s.jsonld![0] as Record<string, unknown>).jobTitle).toBeUndefined();
  });

  it("an on-site row takes the site slug as its path and the site sport as primary", () => {
    const r = ROSTER.find((x) => x.slug === "neeraj-chopra")!;
    const s = rosterProfileSeo(r, "Athletics");
    expect(s.path).toBe("/athletes/neeraj-chopra");
    expect(s.title).toBe("Neeraj Chopra: Athletics profile | The Momentum India");
  });

  it("no roster row's SEO ever renders a verified 0-medal count or 'needs-check'", () => {
    for (const r of ROSTER) {
      const s = rosterProfileSeo(r);
      expect(s.status).toBe(200);
      expect(s.image).toBe("/img/relay.webp");
      expect(s.path).toBe(`/athletes/${seo.rosterProfileSlug(r)}`);
      const text = JSON.stringify(s);
      expect(text).not.toContain("needs-check");
      expect(text).not.toMatch(/0 (gold|silver|bronze|medals?)/i);
      expect(text).not.toContain("undefined");
    }
  });
});

describe("v1.4.124 batch 3 — renderPage slug validation", () => {
  it("a senior-only cricketer returns 200 + Person JSON-LD, no verified 0", () => {
    const { html, status } = seo.renderPage(TEMPLATE, "/athletes/aakash-chopra", fakeReq);
    expect(status).toBe(200);
    expect(html).toContain("<title>Aakash Chopra: Cricket profile | The Momentum India</title>");
    const person = personFromHtml(html);
    expect(person.name).toBe("Aakash Chopra");
    expect(person.nationality).toBe("Indian");
    expect(person.jobTitle).toBe("Cricket athlete");
    expect(person.url).toBe("https://themomentumindia.com/athletes/aakash-chopra");
    expect(html).toContain('rel="canonical" href="https://themomentumindia.com/athletes/aakash-chopra"');
    expect(html).not.toMatch(/0 medals/i);
    expect(html).not.toContain("needs-check");
    expect(html).not.toContain("Page not found");
  });

  it("a thin needs-check row returns 200 and says the medal record is being verified", () => {
    const { html, status } = seo.renderPage(TEMPLATE, "/athletes/a-b-subbaiah", fakeReq);
    expect(status).toBe(200);
    expect(html).toContain("Medal record being verified");
    expect(html).not.toContain("needs-check");
  });

  it("a verified roster-only medallist returns 200 with the verified count", () => {
    const { html, status } = seo.renderPage(TEMPLATE, "/athletes/vipraj-nigam", fakeReq);
    expect(status).toBe(200);
    expect(html).toContain("1 major Games medal: 1 gold.");
    expect(personFromHtml(html).name).toBe("Vipraj Nigam");
  });

  it("an on-site row with no People record serves on its roster slug", () => {
    const { html, status } = seo.renderPage(TEMPLATE, "/athletes/sheetal-devi", fakeReq);
    expect(status).toBe(200);
    expect(personFromHtml(html).name).toBe("Sheetal Devi");
  });

  it("an unknown slug returns 404, noindex — never a blanket 200", () => {
    const { html, status } = seo.renderPage(TEMPLATE, "/athletes/definitely-not-an-athlete-xyz", fakeReq);
    expect(status).toBe(404);
    expect(html).toContain("<title>Page not found | The Momentum India</title>");
    expect(html).toContain('content="noindex, follow"');
    expect(html).not.toContain('"@type":"Person"');
  });

  it("redirecting roster slugs stay 404 here (the 301 lives in static.ts)", () => {
    expect(seo.renderPage(TEMPLATE, "/athletes/ankush-panghal", fakeReq).status).toBe(404);
    expect(seo.renderPage(TEMPLATE, "/athletes/antim-panghal", fakeReq).status).toBe(404);
  });

  it("an on-site PEOPLE profile is untouched by the roster branch", () => {
    const { html, status } = seo.renderPage(TEMPLATE, "/athletes/neeraj-chopra", fakeReq);
    expect(status).toBe(200);
    expect(personFromHtml(html).name).toBe("Neeraj Chopra");
    // The PEOPLE title keeps its own wording ("… profile and medals"),
    // not the roster helper's ("… profile").
    expect(html).toContain("Neeraj Chopra:");
    expect(html).toContain("profile and medals");
  });
});

describe("v1.4.124 batch 3 — roster sitemap entries", () => {
  it("3,492 new profile entries at priority 0.4, none colliding with PEOPLE", () => {
    const entries = seo.rosterSitemapEntries("2027-06-01");
    expect(entries.length).toBe(3492);
    expect(entries.length).toBe(seo.newRosterSlugs().length);
    const paths = entries.map((e) => e.path);
    expect(new Set(paths).size).toBe(paths.length);
    for (const e of entries) {
      expect(e.path.startsWith("/athletes/")).toBe(true);
      expect(e.priority).toBe(0.4);
      expect(e.lastmod).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(e.lastmod <= "2027-06-01").toBe(true);
    }
    expect(paths).toContain("/athletes/aakash-chopra");
    expect(paths).toContain("/athletes/vipraj-nigam");
    expect(paths).not.toContain("/athletes/ankush-panghal");
    expect(paths).not.toContain("/athletes/antim-panghal");
    const peoplePaths = new Set(PEOPLE.map((p) => `/athletes/${p.slug}`));
    for (const p of paths) expect(peoplePaths.has(p)).toBe(false);
    // Same set as the new slugs, in the same order.
    expect(paths).toEqual(seo.newRosterSlugs().map((s) => `/athletes/${s}`));
  });

  it("lastmod uses DB timestamps when provided and falls back to clamped buildIso (never historical years)", () => {
    const todayIso = new Date().toISOString().split("T")[0];
    const dbMap = new Map([["vipraj-nigam", "2026-10-30 19:48:59"]]);
    const entries = seo.rosterSitemapEntries("2026-11-01", dbMap);
    const byPath = new Map(entries.map((e) => [e.path, e.lastmod]));
    expect(byPath.get("/athletes/vipraj-nigam")).toBe("2026-10-30");
    expect(byPath.get("/athletes/aakash-chopra")).toBe("2026-11-01");
    // Future build dates are clamped to todayIso.
    const clampedFuture = seo.rosterSitemapEntries("2099-06-01");
    expect(clampedFuture.find((e) => e.path === "/athletes/vipraj-nigam")!.lastmod).toBe(todayIso);
    expect(clampedFuture.find((e) => e.path === "/athletes/aakash-chopra")!.lastmod).toBe(todayIso);
    // Zero entries emit a year earlier than 2020.
    for (const e of entries) expect(e.lastmod >= "2020-01-01").toBe(true);
  });

  it("the static sitemap stays far under the 50,000-URL / 50 MB limits", () => {
    // Static baseline: 38 P pages (42 − the 4 removed /medals entries)
    // + ARTICLES (193 in content.json + 2 appended by data/index.ts)
    // + 138 PEOPLE profiles = 371; plus the 3,492 new roster
    // profiles = 3,863. (v1.4.169: +16 Desk article URLs; v1.4.190: +43 Desk article URLs; v1.4.196: +20 Desk article URLs; v1.4.202: +1 Desk article URL.) The live route adds the DB
    // articles, the 389 directory events and the focused hubs on top
    // (~838 live today → ~4,380 with the roster).
    expect(sitemapEntries().length).toBe(38 + ARTICLES.length + PEOPLE.length);
    expect(sitemapEntries().length).toBe(400); // v4.0.11: +29 baked stories in sitemap;
    expect(sitemapEntries().map((e) => e.path)).not.toContain("/medals");
    const total = sitemapEntries().length + seo.rosterSitemapEntries("2027-06-01").length;
    expect(total).toBe(3892); // v4.0.11: +29
    expect(total).toBeLessThan(50000);
  });
});

describe("v1.4.124 batch 3 — /athletes meta + /legacy untouched", () => {
  it("/athletes meta carries the 3,630 count, equal to MERGED_ATHLETES.length", () => {
    const s = seoFor("/athletes");
    expect(s.title).toContain("3,630");
    expect(s.description).toContain("3,630 athletes and teams");
    expect(s.description).toContain("every India representative at the Olympics");
    const m = s.description.match(/([\d,]+) athletes and teams/);
    expect(m).not.toBeNull();
    expect(Number(m![1].replace(/,/g, ""))).toBe(MERGED_ATHLETES.length);
    expect(MERGED_ATHLETES.length).toBe(3630);
    // findMergedAthlete still resolves a roster-only slug for the page.
    expect(findMergedAthlete("aakash-chopra")?.name).toBe("Aakash Chopra");
  });

  it("/legacy '138 champions' is unchanged and the explorer dataset still has 138", () => {
    expect(seoFor("/legacy").description).toContain("138 champions");
    expect(fs.readFileSync(path.join(ROOT, "client/src/lib/seo.ts"), "utf8")).toContain("138 champions");
    const d = legacyDataset();
    expect(d.CH.length).toBe(138);
    expect(d.CH[0].n).toBe("Neeraj Chopra");
  });
});
