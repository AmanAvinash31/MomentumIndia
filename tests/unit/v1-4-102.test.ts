/**
 * v1.4.102 — remove the unnecessary pages and links (Aman, 23 Nov 2026:
 * "Remove the unnecessary pages and links from the website", then
 * "Fix the safe links and the three bigger items too" + "Remove them").
 * From the v1.4.101 page & link audit
 * (~/workspace/v1.4.101-page-audit-report.md).
 *
 * A1. Homepage "What if?" tile: /near-misses never existed — repoint
 *     the link to /legacy, where the full near-miss list lives.
 * A2. /live redirected to the Para hub — now to /match-centre.
 * B1. /road-to-la-2028 merged into /next-major: the watchlist cards
 *     (photos + athlete links) and the TOPS panel are ported into
 *     /next-major; the five new sports were already in /next-major's
 *     programme card, so only their two Aichi-Nagoya facts needed a
 *     home (one note line). Then /road-to-la-2028 redirects to
 *     /next-major and its inbound links are repointed. The homepage
 *     RoadToLACluster is NOT deleted — it renders on the homepage, so
 *     its links are repointed instead (the audit's "dead code" note
 *     was wrong; home.tsx renders it).
 * B2. About "Data credits" tab removed: its two notes (Birmingham
 *     2022, Manchester 2002) move to /about/sources; /credits and the
 *     FAQ "See Data credits" link repoint to /about/sources.
 * B3. /medals-table redirected to the Asian Games table — now to
 *     /medals.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { LEGACY, CRAWL_NAV, seoFor, sitemapEntries } from "../../client/src/lib/seo";
import { WATCH, NEXT_EVENTS } from "../../client/src/data/live";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const map = new Map(LEGACY);

describe("v1.4.102 — A1: the homepage What-if tile links to /legacy", () => {
  it("no /near-misses link remains; the tile points at /legacy", () => {
    const w = read("client/src/components/medal-tally-widget.tsx");
    expect(w).not.toContain("/near-misses");
    expect(w).toContain('<Link href="/legacy">See them →</Link>');
    // The tile copy itself is unchanged.
    expect(w).toContain("India also owns");
    expect(w).toContain("near misses");
  });
});

describe("v1.4.102 — A2 + B3: the two redirect targets", () => {
  it("/live goes to the live-results page, not the Para hub", () => {
    expect(map.get("/live")).toBe("/match-centre");
  });

  it("/medals-table goes to /legacy, not one Games' table", () => {
    // /medals is removed; the medal history lives on /legacy now.
    expect(map.get("/medals-table")).toBe("/legacy");
    expect(map.get("/medals")).toBe("/legacy");
  });

  it("no LEGACY target is itself a removed page", () => {
    for (const [, to] of LEGACY) {
      expect(["/road-to-la-2028", "/about/credits"]).not.toContain(to);
    }
  });
});

describe("v1.4.102 — B1: /road-to-la-2028 is merged into /next-major", () => {
  it("App.tsx has no /road-to-la-2028 route or RoadToLA import", () => {
    const app = read("client/src/App.tsx");
    expect(app).not.toContain('path="/road-to-la-2028"');
    expect(app).not.toContain("RoadToLA");
    expect(app).toContain('path="/next-major"');
  });

  it("rise.tsx no longer exports RoadToLA or its imports", () => {
    const rise = read("client/src/pages/rise.tsx");
    expect(rise).not.toContain("RoadToLA");
    expect(rise).not.toContain("LA_WATCH");
    expect(rise).not.toContain("LA_NEW");
    expect(rise).not.toContain("LA_TIMELINE");
    expect(rise).not.toContain("LA_OPEN");
    // Pathway, Facilities and Stories still live in the same file.
    expect(rise).toContain("export function Pathway()");
    expect(rise).toContain("export function Facilities()");
    expect(rise).toContain("export function Stories()");
  });

  it("the old URL redirects to /next-major, and /la-2028 goes there directly", () => {
    expect(map.get("/road-to-la-2028")).toBe("/next-major");
    expect(map.get("/la-2028")).toBe("/next-major");
  });

  it("seo.ts has no /road-to-la-2028 page entry and no stale links to it", () => {
    const seo = read("client/src/lib/seo.ts");
    expect(seo).not.toContain('"/road-to-la-2028": {');
    // The only remaining mention is the LEGACY source itself.
    const hits = seo.split("/road-to-la-2028").length - 1;
    expect(hits).toBe(1);
    expect(seo).toContain('["/road-to-la-2028", "/next-major"]');
    // /next-major's own SEO links no longer point at the old page.
    expect(seoFor("/next-major").links ?? []).not.toContain(["Road to LA 2028", "/road-to-la-2028"]);
    // CRAWL_NAV keeps the "Road to LA 2028" label, pointed at /next-major.
    const crawl = new Map(CRAWL_NAV);
    expect(crawl.get("Road to LA 2028")).toBe("/next-major");
    expect(CRAWL_NAV.map(([, p]) => p)).not.toContain("/road-to-la-2028");
    // Neither page is in the sitemap any more.
    const paths = sitemapEntries().map(e => e.path);
    expect(paths).not.toContain("/road-to-la-2028");
    expect(paths).toContain("/next-major");
  });

  it("/next-major carries the ported watchlist: 11 photo cards with athlete links", () => {
    const nm = read("client/src/pages/next-major.tsx");
    // All 11 sports, with the photos and verified profile slugs.
    for (const [sport, slug] of [
      ["Athletics · Javelin", "neeraj-chopra"],
      ["Shooting", "manu-bhaker"],
      ["Wrestling", "aman-sehrawat"],
      ["Cricket", "shafali-verma"],
      ["Boxing", "lovlina-borgohain"],
      ["Weightlifting", "mirabai-chanu"],
      ["Badminton", "pv-sindhu"],
      ["Table tennis", "manush-utpalbhai-shah"],
      ["Squash", "anahat-singh"],
    ] as const) {
      expect(nm).toContain(`sport: "${sport}"`);
      expect(nm).toContain(`slug: "${slug}"`);
    }
    // The two team sports render their names unlinked, as before.
    expect(nm).toContain('sport: "Hockey"');
    expect(nm).toContain('sport: "Archery"');
    // Photo cards: 3:2 box, whole photo, no crop; links to profiles.
    expect(nm).toContain("nm-watch-img");
    expect(nm).toContain("nm-watch-body");
    expect(nm).toContain("<Link href={`/athletes/${w.slug}`}>{w.names}</Link>");
    // Table tennis has no photo in the library — letter tile, not a
    // wrong photo (never the badminton/Sindhu photo).
    expect(nm).toContain('img: ""');
    expect(nm).not.toContain("/img/badminton.webp");
  });

  it("/next-major carries the ported TOPS panel, verbatim", () => {
    const nm = read("client/src/pages/next-major.tsx");
    expect(nm).toContain('data-testid="tops-panel"');
    expect(nm).toContain("Target Olympic Podium Scheme");
    expect(nm).toContain("162 athletes");
    expect(nm).toContain("254 athletes");
    expect(nm).toContain("₹50,000 a month");
    expect(nm).toContain("Lok Sabha reply");
  });

  it("the five new sports' Aichi facts survive as a programme note", () => {
    const nm = read("client/src/pages/next-major.tsx");
    // The five sports themselves were already in the programme card.
    for (const s of ["Cricket", "Squash", "Flag football", "Lacrosse", "Baseball & softball"]) {
      expect(nm).toContain(`name: "${s}"`);
    }
    expect(nm).toContain("India hold both Asian Games T20 golds from Aichi-Nagoya 2026");
    expect(nm).toContain("India won 5 squash medals at Aichi-Nagoya 2026");
  });

  it("inbound links now point at /next-major", () => {
    expect(read("client/src/pages/guide.tsx")).toContain('<Link href="/next-major">Road to LA 2028 &rarr;</Link>');
    expect(read("client/src/pages/guide.tsx")).not.toContain("/road-to-la-2028");
    const watch = WATCH.find(w => w.comp === "LA 2028 Olympics");
    expect(watch?.href).toBe("/next-major");
    expect(NEXT_EVENTS.la28.href).toBe("/next-major");
    const cluster = read("client/src/components/la28-cluster.tsx");
    // No link points at the old page (the file's doc comment still
    // names it, for the merge history — that is not a link).
    expect(cluster).not.toContain('href: "/road-to-la-2028"');
    expect(cluster).not.toContain('href="/road-to-la-2028"');
    expect(cluster).toContain('href: "/next-major"');
    // The cluster itself stays: it renders on the homepage.
    expect(read("client/src/pages/home.tsx")).toContain("<RoadToLACluster />");
  });
});

describe("v1.4.102 — B2: the About Data credits tab is gone", () => {
  it("the About page has no credits tab", () => {
    const ex = read("client/src/pages/explore.tsx");
    expect(ex).not.toContain('"credits"');
    expect(ex).not.toContain("Data credits");
    expect(ex).not.toContain("/about/credits");
    expect(ex).toContain('[["about", "About"], ["standards", "Standards and corrections"], ["legal", "Privacy and terms"]]');
    // Standards and legal tabs are untouched.
    expect(ex).toContain("<StandardsBody />");
  });

  it("the FAQ link and the /credits redirect point at /about/sources", () => {
    const ex = read("client/src/pages/explore.tsx");
    expect(ex).toContain('["See Data sources", "/about/sources"]');
    expect(map.get("/credits")).toBe("/about/sources");
    // No /about/credits page entry or sitemap entry remains.
    const seo = read("client/src/lib/seo.ts");
    expect(seo).not.toContain('"/about/credits": {');
    const paths = sitemapEntries().map(e => e.path);
    expect(paths).not.toContain("/about/credits");
    expect(paths).toContain("/about/sources");
  });

  it("/about/sources carries the two notes, verbatim", () => {
    const src = read("client/src/pages/sources.tsx");
    expect(src).toContain("Birmingham 2022 figures reflect the 2023 disqualification of a para powerlifting gold");
    expect(src).toContain("Manchester 2002 totals follow the Indian Olympic Association record");
  });
});
