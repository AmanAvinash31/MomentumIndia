import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PEOPLE } from "../../client/src/data";
import { ROSTER } from "../../client/src/data/athletes-all";
import {
  coveredSeo,
  deskArticleSeo,
  indexablePeopleSlugs,
  LEGACY,
  rosterProfileSeo,
  seoFor,
} from "../../client/src/lib/seo";
import { eventOgImage } from "../../shared/event-photo";
import { sportImage } from "../../client/src/data";
import { updatedLabel } from "../../shared/coverage";
import { eventSchema } from "../../shared/event-schema";
import { athleteEventMatches } from "../../shared/athlete-seo";
import { cleanFacilityName, findFacilityBySlug } from "../../client/src/data/rise";
import { dynamicFlagshipEvents, INDEX_ROBOTS, indexEvent, robotsValue } from "../../shared/search-policy";
import { todayIst } from "../../shared/time-ist";
import { discovery, newsSitemap } from "../../worker/discovery";
import { invalidateAllWorkerCaches } from "../../worker/cache";
import { servePage } from "../../worker/pages";
import type { CoveredEvent } from "../../shared/coverage";
import type { Env } from "../../worker/types";

const template = readFileSync("client/index.html", "utf8");

function webpSize(path: string): [number, number] {
  const b = readFileSync("client/public" + path);
  expect(b.toString("ascii", 8, 12)).toBe("WEBP");
  switch (b.toString("ascii", 12, 16)) {
    case "VP8 ": return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    case "VP8X": return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
    case "VP8L": return [1 + (b.readUInt16LE(21) & 0x3fff), 1 + ((b.readUInt32LE(21) >>> 14) & 0x3fff)];
    default: throw new Error("Unknown WebP chunk in " + path);
  }
}

function makeMockEnv(opts?: {
  events?: Record<string, unknown>[];
  articles?: Record<string, unknown>[];
  dbAthletes?: Record<string, unknown>[];
  rosterMap?: Record<string, unknown>;
  indexableRoster?: string[];
}): Env {
  const events = opts?.events ?? [
    {
      event_id: "v-347",
      event_name: "39th National Games 2027",
      sport: "Multi-sport",
      sport_category: "multi-sport",
      competition_level: "National",
      country: "India",
      state_or_union_territory: "Meghalaya",
      city: "Shillong, Tura & Jowai",
      venue: "JN Sports Complex",
      organizer: "IOA",
      start_date: "2027-03-01",
      end_date: "2027-03-31",
      date_status: "TENTATIVE",
      date_precision: "MONTH",
      event_status: "UPCOMING",
      verification_status: "CONFIRMED",
      last_updated_at: "2026-12-18T18:00:00Z",
      event_description: "39th National Games in Meghalaya.",
    },
    {
      event_id: "v-in-shillong-national-games-2027",
      event_name: "39th National Games of India 2027 (Meghalaya)",
      sport: "Multi-sport",
      sport_category: "multi-sport",
      competition_level: "National",
      country: "India",
      state_or_union_territory: "Meghalaya",
      city: "Shillong",
      venue: null,
      organizer: "IOA",
      start_date: null,
      end_date: null,
      date_status: "CONFIRMED",
      date_precision: "YEAR",
      event_status: "UPCOMING",
      verification_status: "CROSS-VERIFIED",
      last_updated_at: "2026-12-18T18:00:00Z",
    },
    {
      event_id: "v-237",
      event_name: "MTB Shimla 2026",
      sport: "Cycling",
      sport_category: "individual",
      competition_level: "National",
      country: "India",
      state_or_union_territory: "Himachal Pradesh",
      city: "Shimla",
      venue: "The Ridge",
      organizer: "HASTPA",
      start_date: "2026-10-23",
      end_date: "2026-10-25",
      date_status: "CONFIRMED",
      date_precision: "EXACT",
      event_status: "COMPLETED",
      verification_status: "CONFIRMED",
      last_updated_at: "2026-10-26T10:00:00Z",
    },
    {
      event_id: "v-local-darbhanga-chess-2026",
      event_name: "LNMU Inter-College Chess 2026",
      sport: "Chess",
      sport_category: "individual",
      competition_level: "Regional",
      country: "India",
      state_or_union_territory: "Bihar",
      city: "Darbhanga",
      venue: "C.M. College",
      organizer: "Lalit Narayan Mithila University",
      start_date: "2026-12-22",
      end_date: "2026-12-24",
      date_status: "CONFIRMED",
      date_precision: "EXACT",
      event_status: "UPCOMING",
      verification_status: "CROSS-VERIFIED",
      last_updated_at: "2026-12-16T16:28:00Z",
    },
    {
      event_id: "v-local-darbhanga-corporate-cricket-2026",
      event_name: "Darbhanga Corporate Cricket League 2026",
      sport: "Cricket",
      sport_category: "team",
      competition_level: "Regional",
      country: "India",
      state_or_union_territory: "Bihar",
      city: "Darbhanga",
      venue: null,
      organizer: null,
      start_date: "2026-11-30",
      end_date: "2026-12-25",
      date_status: "CONFIRMED",
      date_precision: "EXACT",
      event_status: "ONGOING",
      verification_status: "CONFIRMED",
      last_updated_at: "2026-12-16T16:28:00Z",
    },
  ];
  const articles = opts?.articles ?? [];
  const dbAthletes = opts?.dbAthletes ?? [];
  const rosterMap = opts?.rosterMap ?? {};
  const indexableRoster = opts?.indexableRoster ?? ["suraj-karkera"];

  return {
    ASSETS: {
      fetch: async (input: RequestInfo | URL) => {
        const u = new URL(typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url);
        if (u.pathname === "/roster-meta/indexable.json") {
          return new Response(JSON.stringify(indexableRoster), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        if (u.pathname.startsWith("/roster-meta/")) {
          return new Response(JSON.stringify(rosterMap), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        if (u.pathname === "/coverage-index.json") {
          return new Response(JSON.stringify({ names: {}, schedules: {} }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        return new Response(template, { status: 200, headers: { "Content-Type": "text/html" } });
      },
    },
    DB: {
      prepare: (sql: string) => {
        const stmt = {
          bind: (...args: unknown[]) => ({
            first: async () => {
              if (sql.includes("FROM athletes WHERE slug=")) {
                return dbAthletes.find((a) => a.slug === args[0]) ?? null;
              }
              if (sql.includes("FROM events_2026 WHERE event_id=")) {
                return events.find((e) => e.event_id === args[0]) ?? null;
              }
              return null;
            },
            all: async () => ({ results: [] }),
          }),
          all: async () => {
            if (sql.includes("FROM worker_revisions")) return { results: [] };
            if (sql.includes("FROM events_2026")) return { results: events };
            if (sql.includes("FROM articles")) return { results: articles };
            if (sql.includes("FROM athletes")) return { results: dbAthletes };
            return { results: [] };
          },
          first: async () => null,
          run: async () => ({ success: true }),
        };
        return stmt;
      },
    },
  } as unknown as Env;
}

describe("SEO & Discover Upgrade Regressions", () => {
  it("matches X-Robots-Tag HTTP header and HTML robots meta across indexable and gated routes", async () => {
    invalidateAllWorkerCaches();
    const surajRow = ROSTER.find((r) => r.slug === "suraj-karkera")!;
    const salehRow = ROSTER.find((r) => r.slug === "p-b-a-saleh")!;
    const surajSeo = rosterProfileSeo(surajRow);
    const salehSeo = rosterProfileSeo(salehRow);

    expect(surajSeo.noindex).toBe(false);
    expect(salehSeo.noindex).toBe(true);

    const env = makeMockEnv({
      dbAthletes: [
        {
          slug: "neeraj-chopra",
          name: "Neeraj Chopra",
          sport: "Athletics",
          tagline: "Olympic Gold & Silver Medallist",
          bio: "Neeraj Chopra VSM PVSM is an Indian track and field athlete who is a World Champion and double Olympic medallist in the men's javelin throw.",
          is_team: 0,
        },
      ],
      rosterMap: {
        "suraj-karkera": surajSeo,
        "p-b-a-saleh": salehSeo,
      },
    });

    const cases: [string, string][] = [
      ["/", INDEX_ROBOTS],
      ["/athletes/neeraj-chopra", INDEX_ROBOTS],
      ["/athletes/suraj-karkera", INDEX_ROBOTS],
      ["/athletes/p-b-a-saleh", "noindex, follow"],
      ["/events/city/shimla", "noindex, follow"],
      ["/events/darbhanga-corporate-cricket-league-2026", "noindex, follow"],
      ["/events/lnmu-inter-college-chess-2026", INDEX_ROBOTS],
    ];

    for (const [path, expected] of cases) {
      const res = await servePage(new URL(`https://themomentumindia.com${path}`), env);
      expect(res.status, path).toBe(200);
      expect(res.headers.get("X-Robots-Tag"), `header ${path}`).toBe(expected);
      const html = await res.text();
      expect(html, `meta ${path}`).toContain(`<meta name="robots" content="${expected}" />`);
    }

    expect(robotsValue(true, true)).toBe("noindex, nofollow");
  });

  it("qualifies all 14 featured champions and gates sparse local events without venue/organiser", () => {
    const qualifiedSet = new Set(indexablePeopleSlugs());
    const featured = PEOPLE.filter((p) => p.featured);
    expect(featured).toHaveLength(14);
    for (const champ of featured) {
      expect(qualifiedSet.has(champ.slug), champ.slug).toBe(true);
      expect(seoFor(`/athletes/${champ.slug}`).noindex, champ.slug).toBe(false);
    }

    const completeLocal: CoveredEvent = {
      event_id: "v-local-darbhanga-chess-2026",
      event_name: "LNMU Inter-College Chess 2026",
      sport: "Chess",
      country: "India",
      city: "Darbhanga",
      state_or_union_territory: "Bihar",
      venue: "C.M. College",
      organizer: "Lalit Narayan Mithila University",
      start_date: "2026-12-22",
      end_date: "2026-12-24",
      date_status: "CONFIRMED",
      date_precision: "EXACT",
      event_status: "UPCOMING",
      competition_level: "Regional",
    };
    const sparseLocal: CoveredEvent = {
      ...completeLocal,
      event_id: "v-local-darbhanga-corporate-cricket-2026",
      event_name: "Darbhanga Corporate Cricket League 2026",
      venue: null,
      organizer: null,
    };
    expect(indexEvent(completeLocal, "2026-12-21")).toBe(true);
    expect(indexEvent(sparseLocal, "2026-12-21")).toBe(false);
  });

  it("separates 48-hour news-sitemap.xml from permanent archive news in sitemap.xml with zero redirects/noindex/priority", async () => {
    invalidateAllWorkerCaches();
    const nowMs = Date.UTC(2026, 11, 21, 8, 30, 0);
    const freshIso = new Date(nowMs - 4 * 3600_000).toISOString();
    const oldIso = new Date(nowMs - 10 * 24 * 3600_000).toISOString();
    const articles = [
      {
        slug: "fresh-dec-21-story",
        title: "Fresh Indian sports story",
        published_at: freshIso,
        updated_at: freshIso,
        published_seconds: Math.floor(Date.parse(freshIso) / 1000),
        excerpt: "Fresh story",
      },
      {
        slug: "older-dec-11-story",
        title: "Archived Indian sports story",
        published_at: oldIso,
        updated_at: oldIso,
        published_seconds: Math.floor(Date.parse(oldIso) / 1000),
        excerpt: "Archive story",
      },
    ];
    const env = makeMockEnv({ articles });

    const newsXml = await newsSitemap(
      articles.map((a) => ({ ...a, dek: a.excerpt })),
      nowMs,
    ).text();
    expect(newsXml).toContain("/news/fresh-dec-21-story");
    expect(newsXml).not.toContain("/news/older-dec-11-story");
    expect(newsXml).toContain("<news:name>The Momentum India</news:name>");
    expect(newsXml).toContain("<news:language>en</news:language>");

    const sitemapXml = await (await discovery("/sitemap.xml", env))!.text();
    expect(sitemapXml).toContain("/news/fresh-dec-21-story");
    expect(sitemapXml).toContain("/news/older-dec-11-story");
    expect(sitemapXml).toContain("/events/39th-national-games-2027");
    expect(sitemapXml).not.toContain("/events/39th-national-games-of-india-2027-meghalaya");
    expect(sitemapXml).not.toContain("/events/darbhanga-corporate-cricket-league-2026");
    expect(sitemapXml).toContain("/events/lnmu-inter-college-chess-2026");
    expect(sitemapXml).toContain("<loc>https://themomentumindia.com/facilities</loc>");
    expect(sitemapXml).not.toContain("/facilities/sai-ncoe-guwahati-assam");
    expect(sitemapXml).not.toContain("/facilities/aradhana-public-school-shimla-boys-and-girls-shimla-himachal-pradesh");
    expect(sitemapXml).toContain("/athletes/suraj-karkera");
    expect(sitemapXml).not.toContain("/athletes/p-b-a-saleh");
    expect(sitemapXml).not.toMatch(/<priority>|<changefreq>/);
    expect(sitemapXml).toMatch(/\/news<\/loc><lastmod>\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}\+05:30<\/lastmod>/);

    // Confirm zero redirect sources leak into sitemap.xml
    for (const [from] of LEGACY) {
      expect(sitemapXml, from).not.toContain(`<loc>https://themomentumindia.com${from}</loc>`);
    }
  });

  it("removes deprecated FAQPage markup and enforces >=1200px Discover og:images", () => {
    const faqPage = seoFor("/faq");
    expect((faqPage.jsonld ?? []).some((j) => j["@type"] === "FAQPage")).toBe(false);

    const art = deskArticleSeo("/news/test-article", {
      slug: "test-article",
      title: "India wins hockey series",
      body: "Full report",
      published_at: "2026-12-21T08:00:00Z",
    });
    expect((art.jsonld ?? []).some((j) => j["@type"] === "FAQPage")).toBe(false);
    expect((art.jsonld ?? []).some((j) => j["@type"] === "NewsArticle")).toBe(true);
    expect(webpSize(art.image)[0]).toBeGreaterThanOrEqual(1200);

    for (const route of ["/", "/live", "/major-events", "/next-major", "/funzone", "/games/asian-para-games-2026"]) {
      const p = seoFor(route);
      if (p.image.endsWith(".webp")) {
        expect(webpSize(p.image)[0], route).toBeGreaterThanOrEqual(1200);
      }
    }

    const evImg = eventOgImage({
      event_id: "v-kibg-2027",
      event_name: "Khelo India Beach Games 2027",
      sport: "Multi-sport (beach sports)",
    });
    expect(webpSize(evImg)[0]).toBeGreaterThanOrEqual(1200);

    const datedSchema = eventSchema(
      {
        event_id: "v-kibg-2027",
        event_name: "Khelo India Beach Games 2027",
        sport: "Multi-sport (beach sports)",
        city: "Diu",
        state_or_union_territory: "Dadra and Nagar Haveli and Daman and Diu",
        country: "India",
        venue: "Ghoghla Beach",
        start_date: "2027-01-09",
        end_date: "2027-01-14",
        date_precision: "EXACT",
        date_status: "CONFIRMED",
        event_status: "UPCOMING",
      },
      evImg,
    );
    expect(datedSchema?.startDate).toBe("2027-01-09T00:00:00+05:30");
    expect(datedSchema?.endDate).toBe("2027-01-14T23:59:59+05:30");
    expect(datedSchema?.name).toBe("Khelo India Beach Games 2027");
    expect((coveredSeo({
      event_id: "v-322",
      event_name: "Khelo India Para Games 2026",
      sport: "Multi-sport (para)",
      city: "New Delhi",
      state_or_union_territory: "Delhi",
      country: "India",
      venue: null,
      start_date: null,
      end_date: null,
      date_precision: "TBA",
      date_status: "TBA",
      event_status: "UPCOMING",
    }).jsonld ?? []).some((j) => j["@type"] === "FAQPage")).toBe(false);
  });

  it("handles IST midnight rollover cleanly (00:00–05:30 IST)", () => {
    // 2026-12-20 20:00 UTC === 2026-12-21 01:30 IST
    expect(todayIst(new Date("2026-12-20T20:00:00Z"))).toBe("2026-12-21");
    // 2026-12-20 18:29 UTC === 2026-12-20 23:59 IST
    expect(todayIst(new Date("2026-12-20T18:29:00Z"))).toBe("2026-12-20");
    // 2026-12-20 18:30 UTC === 2026-12-21 00:00 IST
    expect(todayIst(new Date("2026-12-20T18:30:00Z"))).toBe("2026-12-21");
  });

  it("rotates dynamic IST flagship links between Dec 21, 2026 and post-Jan-15, 2027", () => {
    const sampleEvents: CoveredEvent[] = [
      {
        event_id: "v-fide-wrb-2026",
        event_name: "FIDE World Rapid & Blitz Championships 2026",
        sport: "Chess",
        competition_level: "International",
        country: "Turkey",
        city: "Istanbul",
        state_or_union_territory: "Istanbul",
        venue: "WOW Istanbul",
        start_date: "2026-12-26",
        end_date: "2026-12-30",
        date_status: "CONFIRMED",
        date_precision: "EXACT",
        event_status: "UPCOMING",
      },
      {
        event_id: "v-020",
        event_name: "Tata Steel Chess India 2027",
        sport: "Chess",
        competition_level: "International",
        country: "India",
        city: "Kolkata",
        state_or_union_territory: "West Bengal",
        venue: "Dhono Dhanyo Auditorium",
        start_date: "2027-01-07",
        end_date: "2027-01-10",
        date_status: "CONFIRMED",
        date_precision: "EXACT",
        event_status: "UPCOMING",
      },
      {
        event_id: "v-wijk-2027",
        event_name: "Tata Steel Chess Tournament 2027",
        sport: "Chess",
        competition_level: "International",
        country: "Netherlands",
        city: "Wijk aan Zee",
        state_or_union_territory: "North Holland",
        venue: "Dorpshuis De Moriaan",
        start_date: "2027-01-15",
        end_date: "2027-01-31",
        date_status: "CONFIRMED",
        date_precision: "EXACT",
        event_status: "UPCOMING",
      },
      {
        event_id: "v-kibg-2027",
        event_name: "Khelo India Beach Games 2027",
        sport: "Multi-sport (beach sports)",
        competition_level: "National",
        country: "India",
        city: "Diu",
        state_or_union_territory: "Dadra and Nagar Haveli and Daman and Diu",
        venue: "Ghoghla Beach",
        start_date: "2027-01-09",
        end_date: "2027-01-14",
        date_status: "CONFIRMED",
        date_precision: "EXACT",
        event_status: "UPCOMING",
      },
      {
        event_id: "v-345",
        event_name: "India Open 2027 (BWF World Tour Super 750)",
        sport: "Badminton",
        competition_level: "International",
        country: "India",
        city: "New Delhi",
        state_or_union_territory: "Delhi",
        venue: "KD Jadhav Indoor Hall",
        start_date: "2027-02-02",
        end_date: "2027-02-07",
        date_status: "CONFIRMED",
        date_precision: "EXACT",
        event_status: "UPCOMING",
      },
    ];

    const dec21 = dynamicFlagshipEvents(sampleEvents, "2026-12-21", 8).map((e) => e.event_id);
    expect(dec21.slice(0, 3)).toEqual(["v-fide-wrb-2026", "v-020", "v-kibg-2027"]);

    const jan20 = dynamicFlagshipEvents(sampleEvents, "2027-01-20", 8).map((e) => e.event_id);
    expect(jan20).not.toContain("v-fide-wrb-2026");
    expect(jan20).not.toContain("v-020");
    expect(jan20).not.toContain("v-kibg-2027");
    expect(jan20).toEqual(["v-wijk-2027", "v-345"]);
  });

  it("ensures /sports/running resolves og:image >= 1200px wide and hides misleading Updated stamps", () => {
    expect(sportImage("Running")).toBe("/img/marathon-austin-2019.webp");
    const runningPage = seoFor("/sports/running");
    expect(webpSize(runningPage.image)[0]).toBeGreaterThanOrEqual(1200);

    const scheduleFlipEv: CoveredEvent = {
      event_id: "v-325",
      event_name: "Senior National Wrestling Championships 2026",
      sport: "Wrestling",
      start_date: "2026-12-21",
      end_date: "2026-12-23",
      date_status: "CONFIRMED",
      date_precision: "EXACT",
      event_status: "ONGOING",
      last_updated_at: "2026-12-20T00:00:11.095Z",
    };
    expect(updatedLabel(scheduleFlipEv, "2026-12-21")).toMatch(/^Last verified .+ · Schedule$/);

    const staleScoreEv: CoveredEvent = {
      ...scheduleFlipEv,
      event_id: "v-307",
      last_updated_at: "2026-12-19T05:00:00Z",
      coverage_json: JSON.stringify({ dailyScoreSummary: { seriesStatus: "Series tied 1-1" } }),
    };
    expect(updatedLabel(staleScoreEv, "2026-12-21", Date.parse("2026-12-21T09:00:00Z"))).toMatch(/^Last verified 19 Dec 2026 · 10:30 IST$/);
  });

  it("gates all /facilities/:slug pages as noindex,follow, cleans punctuation/title, and keeps /facilities standalone", async () => {
    invalidateAllWorkerCaches();
    const env = makeMockEnv();

    const overviewRes = await servePage(new URL("https://themomentumindia.com/facilities"), env);
    expect(overviewRes.status).toBe(200);
    expect(overviewRes.headers.get("X-Robots-Tag")).toBe(INDEX_ROBOTS);
    const overviewHtml = await overviewRes.text();
    expect(overviewHtml).toContain(`<meta name="robots" content="${INDEX_ROBOTS}" />`);
    expect(overviewHtml).not.toMatch(/href="\/facilities\/[^"]+"/);
    expect(overviewHtml).toContain("Open training facilities by state and union territory");

    const childPath = "/facilities/aradhana-public-school-shimla-boys-and-girls-shimla-himachal-pradesh";
    const childRes = await servePage(new URL(`https://themomentumindia.com${childPath}`), env);
    expect(childRes.status).toBe(200);
    expect(childRes.headers.get("X-Robots-Tag")).toBe("noindex, follow");
    const childHtml = await childRes.text();
    expect(childHtml).toContain('<meta name="robots" content="noindex, follow" />');
    expect(childHtml).not.toContain("School , Shimla");
    const titleMatch = childHtml.match(/<title>([^<]+)<\/title>/);
    expect(titleMatch?.[1]).toContain("Aradhana Public School, Shimla");
    expect(titleMatch?.[1]).not.toMatch(/\.\.\.|…/);
    expect(cleanFacilityName("Army Marksmanship Unit, Mhow ,Madhya Pradesh (Boys & Girls)")).toBe(
      "Army Marksmanship Unit, Mhow, Madhya Pradesh (Boys & Girls)",
    );
    expect(findFacilityBySlug("aradhana-public-school-shimla-boys-and-girls-shimla-himachal-pradesh")?.name).toBe(
      "Aradhana Public School, Shimla (Boys & Girls)",
    );
  });

  it("mirrors full roster facts into SSR HTML and filters athlete related events by gender and age", async () => {
    invalidateAllWorkerCaches();
    const surajRow = ROSTER.find((r) => r.slug === "suraj-karkera")!;
    const abhishekRow = ROSTER.find((r) => r.slug === "abhishek-sharma")!;
    const deepikaRow = ROSTER.find((r) => r.slug === "deepika-kumari")!;
    const surajSeo = rosterProfileSeo(surajRow);
    const abhishekSeo = rosterProfileSeo(abhishekRow);
    const deepikaSeo = rosterProfileSeo(deepikaRow);
    expect(deepikaSeo.noindex).toBe(false);
    expect(surajSeo.noindex).toBe(false);
    for (const stubSlug of ["ajit-singh-hockey", "harwant-kaur", "nalani-buob"]) {
      const stubRow = ROSTER.find((r) => r.slug === stubSlug)!;
      expect(rosterProfileSeo(stubRow).noindex, stubSlug).toBe(true);
    }
    for (const slug of ["neeraj-chopra", "pv-sindhu", "manu-bhaker", "mirabai-chanu"]) {
      expect(seoFor(`/athletes/${slug}`).noindex, slug).toBe(false);
    }

    expect(surajSeo.gender).toBe("M");
    expect(abhishekSeo.gender).toBe("M");
    expect(surajSeo.body.join(" ").split(/\s+/).length).toBeGreaterThanOrEqual(80);
    expect(surajSeo.body.join(" ")).toContain("Senior national team: Hockey.");
    expect(surajSeo.body.join(" ")).toContain("Asian Games (2026)");
    expect(surajSeo.sources?.[0]?.[1]).toBe("https://www.wikidata.org/wiki/Q43013500");

    const env = makeMockEnv({
      events: [
        {
          event_id: "v-hockey-men",
          event_name: "FIH Men’s Hockey Pro League Rajgir 2027",
          sport: "Hockey",
          gender_category: "Men",
          competition_level: "International",
          country: "India",
          state_or_union_territory: "Bihar",
          city: "Rajgir",
          venue: "Rajgir Hockey Stadium",
          start_date: "2027-02-13",
          end_date: "2027-02-20",
          date_status: "CONFIRMED",
          date_precision: "EXACT",
          event_status: "UPCOMING",
          verification_status: "CONFIRMED",
        },
        {
          event_id: "v-hockey-girls",
          event_name: "70th SGFI National School Games – Hockey U-14 Girls (Gwalior)",
          sport: "Hockey",
          gender_category: "Girls",
          competition_level: "National",
          country: "India",
          state_or_union_territory: "Madhya Pradesh",
          city: "Gwalior",
          venue: "Sports Complex",
          start_date: "2026-12-20",
          end_date: "2026-12-25",
          date_status: "CONFIRMED",
          date_precision: "EXACT",
          event_status: "ONGOING",
          verification_status: "CONFIRMED",
        },
        {
          event_id: "v-cricket-men",
          event_name: "ICC Men's Cricket World Cup 2027",
          sport: "Cricket",
          gender_category: "Men",
          competition_level: "International",
          country: "South Africa",
          state_or_union_territory: "Gauteng",
          city: "Johannesburg",
          venue: "Wanderers",
          start_date: "2027-10-02",
          end_date: "2027-11-26",
          date_status: "CONFIRMED",
          date_precision: "EXACT",
          event_status: "UPCOMING",
          verification_status: "CONFIRMED",
        },
        {
          event_id: "v-cricket-women",
          event_name: "ICC Women's Champions Trophy 2027",
          sport: "Cricket",
          gender_category: "Women",
          competition_level: "International",
          country: "India",
          state_or_union_territory: "Maharashtra",
          city: "Mumbai",
          venue: "Wankhede Stadium",
          start_date: "2027-02-14",
          end_date: "2027-02-28",
          date_status: "CONFIRMED",
          date_precision: "EXACT",
          event_status: "UPCOMING",
          verification_status: "CONFIRMED",
        },
        {
          event_id: "v-cricket-u19w",
          event_name: "ICC U19 Women's T20 World Cup 2027",
          sport: "Cricket",
          gender_category: "Women",
          competition_level: "International",
          country: "Bangladesh",
          state_or_union_territory: "Dhaka",
          city: "Dhaka",
          venue: "Mirpur",
          start_date: "2027-01-21",
          end_date: "2027-02-05",
          date_status: "CONFIRMED",
          date_precision: "EXACT",
          event_status: "UPCOMING",
          verification_status: "CONFIRMED",
        },
      ],
      rosterMap: {
        "suraj-karkera": surajSeo,
        "abhishek-sharma": abhishekSeo,
      },
    });

    const surajRes = await servePage(new URL("https://themomentumindia.com/athletes/suraj-karkera"), env);
    const surajHtml = await surajRes.text();
    expect(surajHtml).toContain("FIH Men’s Hockey Pro League Rajgir 2027");
    expect(surajHtml).not.toContain("U-14 Girls");
    expect(surajHtml).not.toContain("Page not found");
    expect(surajHtml).toContain('"h1":"Suraj Karkera"');

    const abhishekRes = await servePage(new URL("https://themomentumindia.com/athletes/abhishek-sharma"), env);
    const abhishekHtml = await abhishekRes.text();
    expect(abhishekHtml).toContain("ICC Men&#39;s Cricket World Cup 2027".replace("&#39;", "&apos;"));
    expect(abhishekHtml).not.toContain("ICC Women&apos;s Champions Trophy 2027");
    expect(abhishekHtml).not.toContain("ICC U19 Women&apos;s T20 World Cup 2027");

    expect(athleteEventMatches({ event_name: "Hero Hockey India League 2027", gender_category: "Mixed" }, { gender: "M" })).toBe(true);
    expect(athleteEventMatches({ event_name: "Women's Premier League 2026", gender_category: "Women" }, { gender: "F" })).toBe(true);
    expect(athleteEventMatches({ event_name: "Men's Asian Champions Trophy 2026", gender_category: "Men" }, { gender: "F" })).toBe(false);
    expect(athleteEventMatches({ event_name: "70th SGFI National School Games – Hockey U-14 Girls", gender_category: "Girls" }, { gender: "F" })).toBe(false);
  });
});
