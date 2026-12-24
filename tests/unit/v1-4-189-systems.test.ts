/**
 * v1.4.189 — server-side systems (Worker A).
 *
 * Provenance layer (shared/provenance.ts), fixtures/results/news
 * provenance wiring, the /api/health/content endpoint, feature
 * flags in /api/site-status, and the server-side SEO items
 * (shell order, SportsEvent gate, evergreen FAQPage,
 * SportsActivityLocation, BreadcrumbList, WebPage+dateModified,
 * Person gate).
 *
 * NOTE: DATA_DIR is pointed at a fresh temp dir BEFORE any server
 * module is imported (dynamic imports, the v1.4.144 pattern), so
 * the work tree's data.db is never touched by this file. The
 * health collector's real values are verified against the smoke
 * server, not here — this file covers the pure builders and the
 * routes with stubbed collectors.
 */
import { describe, it, expect, beforeAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import express from "express";
import request from "supertest";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "v1-4-189-test-"));
process.env.DATA_DIR = tmpDir;

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");

// Pure modules: no database access at import time.
import {
  CONFIDENCE_LABELS,
  displayConfidence,
  buildProvenance,
  confidenceForVerificationStatus,
  eventProvenance,
  feedRowProvenance,
  firstSourceUrl,
  urlHostname,
} from "../../shared/provenance";
import { FEATURE_FLAGS, isFeatureEnabled } from "../../shared/feature-flags";
import { publicFixture, type FixtureRow } from "../../server/schedule-data";
import {
  buildContentHealth,
  photoPoliciesAligned,
  STANDARDS_PHOTO_MARKER,
  ABOUT_PHOTO_MARKER,
  PHOTO_CONTRADICTION,
  registerHealthRoutes,
  type ContentHealthValues,
} from "../../server/health-content";
import { CANONICAL_TALLY } from "../../client/src/lib/tally-api";
import { SAI, ACADEMIES } from "../../client/src/data/rise";
import { FAQS } from "../../client/src/data/index";

// Server modules: dynamic imports, after DATA_DIR is set.
let buildEventSeo: typeof import("../../server/seo").buildEventSeo;
let renderPage: typeof import("../../server/seo").renderPage;
let registerMiscRoutes: typeof import("../../server/routes-misc").registerMiscRoutes;

beforeAll(async () => {
  ({ buildEventSeo, renderPage } = await import("../../server/seo"));
  ({ registerMiscRoutes } = await import("../../server/routes-misc"));
});

const jsonldOf = (s: { jsonld?: Record<string, unknown>[] }, type: string) =>
  (s.jsonld ?? []).filter((j) => j["@type"] === type);

const fixtureRow = (over: Partial<FixtureRow> = {}): FixtureRow => ({
  id: 1,
  league: "isl",
  date: "2026-10-10",
  time: "17:00",
  home: "Bengaluru FC",
  away: "Sporting Club Delhi",
  venue: "Kanteerava Stadium, Bengaluru",
  home_score: null,
  away_score: null,
  status: "scheduled",
  score_json: null,
  source: "Official ISL Schedule & TheSportsDB",
  source_url: "https://www.thesportsdb.com/league/4791-Indian-Super-League",
  ingested_at: "2026-10-30T19:49:06.001Z",
  ext_id: "isl-1",
  ...over,
});

const eventRow = (over: Record<string, unknown> = {}) => ({
  event_id: "v-001",
  event_name: "Test Event",
  sport: "Cricket",
  city: "Mumbai",
  state_or_union_territory: "Maharashtra",
  start_date: "2026-12-10",
  end_date: "2026-12-12",
  date_precision: "EXACT",
  date_status: "CONFIRMED",
  event_description: "A test event.",
  organizer: "Board of Control for Cricket in India (BCCI)",
  governing_federation: "Board of Control for Cricket in India (BCCI)",
  venue: "Wankhede Stadium",
  country: "India",
  official_event_url: "https://www.bcci.tv/domestic",
  source_urls: JSON.stringify(["https://sportstar.thehindu.com/cricket/domestic/x"]),
  verification_status: "CROSS-VERIFIED",
  last_verified_at: "2026-11-07T00:00:00.000Z",
  last_updated_at: "2026-11-07T00:00:00.000Z",
  event_status: "UPCOMING",
  ...over,
});

const goodHealth = (over: Partial<ContentHealthValues> = {}): ContentHealthValues => ({
  medalTotal: 1507,
  athleteCount: 3630,
  eventCount: 566,
  latestNewsDate: "2026-12-02",
  facilitiesCount: 313,
  matchCentreResults24h: 0,
  standardsPhotoPolicy: true,
  ...over,
});

describe("v1.4.189 — provenance model (shared/provenance.ts)", () => {
  it("has the disputed level with its label", () => {
    expect(CONFIDENCE_LABELS.disputed).toBe("Disputed");
    expect(CONFIDENCE_LABELS.verified).toBe("Verified");
    expect(Object.keys(CONFIDENCE_LABELS).sort()).toEqual(
      ["disputed", "provisional", "reported", "unverified", "verified"],
    );
  });

  it("displayConfidence marks disputed as under review", () => {
    expect(displayConfidence("disputed")).toBe("Disputed — under review");
    expect(displayConfidence("verified", "2026-12-02T00:00:00.000Z")).toBe("Verified · 2 Dec 2026");
  });

  it("buildProvenance keeps stored values and omits missing ones", () => {
    const full = buildProvenance({
      source: "BCCI",
      sourceUrl: "https://www.bcci.tv/domestic",
      ingestedAt: "2026-11-07T00:00:00.000Z",
      verifiedAt: "2026-11-07",
      confidence: "verified",
      note: "n",
    });
    expect(full).toEqual({
      source: "BCCI",
      sourceUrl: "https://www.bcci.tv/domestic",
      ingestedAt: "2026-11-07T00:00:00.000Z",
      verifiedAt: "2026-11-07",
      confidence: "verified",
      note: "n",
    });
    // No source at all: no provenance object, never an empty claim.
    expect(buildProvenance({ source: "  ", confidence: "verified" })).toBeUndefined();
    // Present source, missing optionals: they are omitted, not invented.
    const sparse = buildProvenance({ source: "BCCI" });
    expect(sparse).toEqual({ source: "BCCI", confidence: "unverified" });
    expect(sparse).not.toHaveProperty("sourceUrl");
    expect(sparse).not.toHaveProperty("ingestedAt");
    expect(sparse).not.toHaveProperty("verifiedAt");
    expect(sparse).not.toHaveProperty("note");
  });

  it("confidenceForVerificationStatus maps only the verified states to verified", () => {
    expect(confidenceForVerificationStatus("CROSS-VERIFIED")).toBe("verified");
    expect(confidenceForVerificationStatus("CONFIRMED")).toBe("verified");
    expect(confidenceForVerificationStatus("PARTIALLY VERIFIED")).toBe("reported");
    expect(confidenceForVerificationStatus("UNCONFIRMED")).toBe("unverified");
    expect(confidenceForVerificationStatus("")).toBe("unverified");
    expect(confidenceForVerificationStatus(null)).toBe("unverified");
  });

  it("firstSourceUrl / urlHostname are defensive", () => {
    expect(firstSourceUrl(JSON.stringify(["https://a.example/x", "https://b.example/y"]))).toBe("https://a.example/x");
    expect(firstSourceUrl("[]")).toBeUndefined();
    expect(firstSourceUrl("not json")).toBeUndefined();
    expect(firstSourceUrl(null)).toBeUndefined();
    expect(urlHostname("https://www.bcci.tv/domestic")).toBe("bcci.tv");
    expect(urlHostname("not a url")).toBeUndefined();
  });

  it("eventProvenance prefers federation, then organiser, then URL hostname", () => {
    const p = eventProvenance(eventRow());
    expect(p).toEqual({
      source: "Board of Control for Cricket in India (BCCI)",
      sourceUrl: "https://www.bcci.tv/domestic",
      ingestedAt: "2026-11-07T00:00:00.000Z",
      verifiedAt: "2026-11-07T00:00:00.000Z",
      confidence: "verified",
    });
    // No federation / organiser: the hostname of the source URL.
    const host = eventProvenance(eventRow({ governing_federation: "", organizer: "", official_event_url: "" }));
    expect(host?.source).toBe("sportstar.thehindu.com");
    expect(host?.sourceUrl).toBe("https://sportstar.thehindu.com/cricket/domestic/x");
    // Partially verified: reported, never silently upgraded.
    expect(eventProvenance(eventRow({ verification_status: "PARTIALLY VERIFIED" }))?.confidence).toBe("reported");
    expect(eventProvenance(eventRow({ verification_status: "UNCONFIRMED" }))?.confidence).toBe("unverified");
    // Nothing at all: undefined.
    expect(eventProvenance({ verification_status: "CONFIRMED" })).toBeUndefined();
  });

  it("feedRowProvenance always reports the feed, provenance only with a source", () => {
    const sourced = feedRowProvenance(fixtureRow());
    expect(sourced.confidence).toBe("reported");
    expect(sourced.provenance).toEqual({
      source: "Official ISL Schedule & TheSportsDB",
      sourceUrl: "https://www.thesportsdb.com/league/4791-Indian-Super-League",
      ingestedAt: "2026-10-30T19:49:06.001Z",
      confidence: "reported",
    });
    // Sourceless row: confidence still reported, no provenance object.
    const bare = feedRowProvenance(fixtureRow({ source: null, source_url: null, ingested_at: null }));
    expect(bare).toEqual({ confidence: "reported" });
    // ingested_at falls back to created.
    const fallback = feedRowProvenance({ source: "X", ingested_at: null, created: "2026-10-01T00:00:00Z" });
    expect(fallback.provenance?.ingestedAt).toBe("2026-10-01T00:00:00.000Z");
  });
});

describe("v1.4.189 — fixture provenance (schedule-data.ts)", () => {
  it("publicFixture carries confidence reported + provenance, flat fields unchanged", () => {
    const f = publicFixture(fixtureRow());
    expect(f.confidence).toBe("reported");
    expect(f.provenance).toEqual({
      source: "Official ISL Schedule & TheSportsDB",
      sourceUrl: "https://www.thesportsdb.com/league/4791-Indian-Super-League",
      ingestedAt: "2026-10-30T19:49:06.001Z",
      confidence: "reported",
    });
    expect(f.source).toBe("Official ISL Schedule & TheSportsDB");
    expect(f.source_url).toBe("https://www.thesportsdb.com/league/4791-Indian-Super-League");
    expect(f.ingested_at).toBe("2026-10-30T19:49:06.001Z");
    expect(f.league).toBe("isl");
  });

  it("a sourceless fixture still carries confidence, no invented source", () => {
    const f = publicFixture(fixtureRow({ source: null, source_url: null }));
    expect(f.confidence).toBe("reported");
    expect(f).not.toHaveProperty("provenance");
    expect(f.source).toBeNull();
  });
});

describe("v1.4.189 — content health (server/health-content.ts)", () => {
  it("canonical medal total is 1507 and facilities compute to 313", () => {
    expect(CANONICAL_TALLY.total).toBe(1507);
    expect(CANONICAL_TALLY.olympics).toBe(41);
    expect(CANONICAL_TALLY.asianGames).toBe(864);
    expect(CANONICAL_TALLY.commonwealthGames).toBe(602);
    // 99 open SAI centres + 214 Khelo India academies (computed
    // from the data, not hardcoded — the 18 closed SAI centres
    // are not counted).
    expect(SAI.filter((x) => x.st === "open").length).toBe(99);
    expect(ACADEMIES.length).toBe(214);
    expect(SAI.filter((x) => x.st === "open").length + ACADEMIES.length).toBe(313);
  });

  it("buildContentHealth is ok on good values, with the news age", () => {
    const now = new Date("2026-12-08T00:00:00Z");
    const h = buildContentHealth(goodHealth(), now);
    expect(h.ok).toBe(true);
    expect(h.medalTotal).toBe(1507);
    expect(h.newsAgeDays).toBe(6);
    expect(h.newsFresh).toBe(true);
    expect(h.checkedAt).toBe("2026-12-08T00:00:00.000Z");
  });

  it("ok flips false on any zero count, a missing news date, or a photo-policy mismatch", () => {
    const now = new Date("2026-12-08T00:00:00Z");
    expect(buildContentHealth(goodHealth({ medalTotal: 0 }), now).ok).toBe(false);
    expect(buildContentHealth(goodHealth({ athleteCount: 0 }), now).ok).toBe(false);
    expect(buildContentHealth(goodHealth({ eventCount: 0 }), now).ok).toBe(false);
    expect(buildContentHealth(goodHealth({ facilitiesCount: 0 }), now).ok).toBe(false);
    expect(buildContentHealth(goodHealth({ latestNewsDate: null }), now).ok).toBe(false);
    expect(buildContentHealth(goodHealth({ standardsPhotoPolicy: false }), now).ok).toBe(false);
  });

  it("a quiet match day (0 results in 24h) does not flip ok", () => {
    expect(buildContentHealth(goodHealth({ matchCentreResults24h: 0 }), new Date("2026-12-08T00:00:00Z")).ok).toBe(true);
    expect(buildContentHealth(goodHealth({ matchCentreResults24h: 12 }), new Date("2026-12-08T00:00:00Z")).ok).toBe(true);
  });

  it("newsFresh is true at 7 days, false at 8", () => {
    expect(buildContentHealth(goodHealth({ latestNewsDate: "2026-12-01" }), new Date("2026-12-08T00:00:00Z")).newsFresh).toBe(true);
    expect(buildContentHealth(goodHealth({ latestNewsDate: "2026-11-30" }), new Date("2026-12-08T00:00:00Z")).newsFresh).toBe(false);
  });

  it("photoPoliciesAligned reads the real Standards + About strings", () => {
    const standards = read("client/src/components/action-buttons.tsx");
    const about = read("client/src/pages/explore.tsx");
    expect(standards).toContain(STANDARDS_PHOTO_MARKER);
    expect(about).toContain(ABOUT_PHOTO_MARKER);
    expect(photoPoliciesAligned(`${standards}\n${about}`)).toBe(true);
    // The old contradiction fails the check.
    expect(photoPoliciesAligned(`${standards}\n${about}\n${PHOTO_CONTRADICTION}`)).toBe(false);
    // Either sentence missing fails the check.
    expect(photoPoliciesAligned(standards)).toBe(false);
    expect(photoPoliciesAligned(about)).toBe(false);
    expect(photoPoliciesAligned("")).toBe(false);
  });

  it("GET /api/health/content serves the collected values (stubbed collector)", async () => {
    const app = express();
    app.use(express.json());
    registerHealthRoutes(app, async () => goodHealth({ matchCentreResults24h: 3 }));
    const res = await request(app).get("/api/health/content");
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.medalTotal).toBe(1507);
    expect(res.body.facilitiesCount).toBe(313);
    expect(res.body.matchCentreResults24h).toBe(3);
    expect(res.body.standardsPhotoPolicy).toBe(true);
  });

  it("GET /api/health/content answers 503 when collection fails", async () => {
    const app = express();
    app.use(express.json());
    registerHealthRoutes(app, async () => {
      throw new Error("db down");
    });
    const res = await request(app).get("/api/health/content");
    expect(res.status).toBe(503);
    expect(res.body.ok).toBe(false);
  });
});

describe("v1.4.189 — feature flags (shared/feature-flags.ts + /api/site-status)", () => {
  it("flags keep the 185/189 defaults: no mailer-backed flags on", () => {
    expect(FEATURE_FLAGS).toEqual({
      eventsDirectory: true,
      athleteDirectory: true,
      followIndia: true,
      emailBriefing: false,
      whatsappAlerts: false,
      fanFantasy: true,
      cspNonce: false,
    });
    expect(isFeatureEnabled("emailBriefing")).toBe(false);
    expect(isFeatureEnabled("whatsappAlerts")).toBe(false);
    expect(isFeatureEnabled("fanFantasy")).toBe(true);
  });

  it("GET /api/site-status exposes the flags (cspNonce off without the env flag)", async () => {
    const app = express();
    app.use(express.json());
    registerMiscRoutes(app);
    const res = await request(app).get("/api/site-status");
    expect(res.status).toBe(200);
    expect(res.body.featureFlags).toEqual({
      eventsDirectory: true,
      athleteDirectory: true,
      followIndia: true,
      emailBriefing: false,
      whatsappAlerts: false,
      fanFantasy: true,
      cspNonce: false,
    });
  });
});

describe("v1.4.189 — SEO: SportsEvent gate (server/seo.ts buildEventSeo)", () => {
  it("keeps the dateless SportsEvent for a confirmed TBA event (v1.4.144 behaviour)", () => {
    const tba = buildEventSeo(
      { ...eventRow(), date_precision: "TBA", date_status: "TBA", start_date: "2026-12-01", end_date: "2027-01-31" } as never,
      "/events/v-322",
    );
    const sports = jsonldOf(tba, "SportsEvent")[0] as Record<string, unknown>;
    expect(sports).toBeDefined();
    expect(sports).not.toHaveProperty("startDate");
    expect(sports).not.toHaveProperty("endDate");
    expect(tba.description).toContain("Dates to be announced");
  });

  it("keeps real dates for a confirmed dated event", () => {
    const dated = buildEventSeo({ ...eventRow() } as never, "/events/v-001");
    const sports = jsonldOf(dated, "SportsEvent")[0] as Record<string, unknown>;
    expect(sports.startDate).toBe("2026-12-10");
    expect(sports.endDate).toBe("2026-12-12");
  });

  it("omits SportsEvent entirely for unverified, postponed or cancelled events", () => {
    const unverified = buildEventSeo({ ...eventRow(), verification_status: "PARTIALLY VERIFIED" } as never, "/events/v-001");
    expect(jsonldOf(unverified, "SportsEvent")).toHaveLength(0);
    const noStatus = buildEventSeo({ ...eventRow(), verification_status: undefined } as never, "/events/v-001");
    expect(jsonldOf(noStatus, "SportsEvent")).toHaveLength(0);
    const postponed = buildEventSeo({ ...eventRow(), event_status: "POSTPONED" } as never, "/events/v-001");
    expect(jsonldOf(postponed, "SportsEvent")).toHaveLength(0);
    const cancelled = buildEventSeo({ ...eventRow(), event_status: "CANCELLED" } as never, "/events/v-001");
    expect(jsonldOf(cancelled, "SportsEvent")).toHaveLength(0);
    // The page itself still renders (title/description), just
    // without the structured event.
    expect(unverified.title).toContain("Test Event");
  });
});

describe("v1.4.189 — SEO: renderPage (server/seo.ts)", () => {
  const template = () => read("client/index.html");
  const fakeReq = { get: () => null, protocol: "http", hostname: "localhost" } as any;
  const ldScripts = (html: string): Record<string, unknown>[] => {
    const out: Record<string, unknown>[] = [];
    for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      try {
        out.push(JSON.parse(m[1]));
      } catch {}
    }
    return out;
  };

  it("serves main content before the nav on /medals and /para", () => {
    for (const p of ["/medals", "/para", "/about/sources", "/contact"]) {
      const { html, status } = renderPage(template(), p, fakeReq);
      expect(status).toBe(200);
      const h1 = html.indexOf("<h1>");
      const nav = html.indexOf('aria-label="Primary"');
      expect(h1).toBeGreaterThan(-1);
      expect(nav).toBeGreaterThan(-1);
      expect(h1).toBeLessThan(nav);
    }
  });

  it("/faq FAQPage carries the 8 evergreen FAQs only, not the weekly set", () => {
    const { html, status } = renderPage(template(), "/faq", fakeReq);
    expect(status).toBe(200);
    const faqs = ldScripts(html).filter((j) => j["@type"] === "FAQPage");
    expect(faqs).toHaveLength(1);
    const entities = (faqs[0].mainEntity ?? []) as Record<string, unknown>[];
    expect(entities).toHaveLength(FAQS.length);
    expect(FAQS.length).toBe(8);
    // Exactly the standing questions — no weekly Desk question.
    expect(entities.map((e) => e.name)).toEqual(FAQS.map(([q]) => q));
  });

  it("every top-level 200 page carries a BreadcrumbList", () => {
    for (const p of ["/legacy", "/facilities", "/contact", "/about", "/news"]) { // /medals removed; /legacy is its successor top-level page.
      const { html, status } = renderPage(template(), p, fakeReq);
      expect(status).toBe(200);
      const crumbs = ldScripts(html).filter((j) => j["@type"] === "BreadcrumbList");
      expect(crumbs.length).toBeGreaterThanOrEqual(1);
      expect(JSON.stringify(crumbs[0])).toContain('"name":"Home"');
    }
  });

  it("About pages carry WebPage with dateModified; privacy uses its stated date", () => {
    const sources = renderPage(template(), "/about/sources", fakeReq);
    expect(sources.status).toBe(200);
    const webSources = ldScripts(sources.html).filter((j) => j["@type"] === "WebPage");
    expect(webSources).toHaveLength(1);
    expect(typeof webSources[0].dateModified).toBe("string");
    expect(/^\d{4}-\d{2}-\d{2}$/.test(String(webSources[0].dateModified))).toBe(true);

    const privacy = renderPage(template(), "/privacy", fakeReq);
    const webPrivacy = ldScripts(privacy.html).filter((j) => j["@type"] === "WebPage");
    expect(webPrivacy).toHaveLength(1);
    expect(webPrivacy[0].dateModified).toBe("2026-11-21");
    const aboutPrivacy = renderPage(template(), "/about/privacy", fakeReq);
    const webAboutPrivacy = ldScripts(aboutPrivacy.html).filter((j) => j["@type"] === "WebPage");
    expect(webAboutPrivacy[0].dateModified).toBe("2026-11-21");
  });

  it("/facilities carries a 313-item SportsActivityLocation ItemList (open centres + academies)", () => {
    const { html, status } = renderPage(template(), "/facilities", fakeReq);
    expect(status).toBe(200);
    const lists = ldScripts(html).filter((j) => j["@type"] === "ItemList");
    expect(lists).toHaveLength(1);
    expect(lists[0].numberOfItems).toBe(313);
    const items = (lists[0].itemListElement ?? []) as Record<string, unknown>[];
    expect(items).toHaveLength(313);
    expect(items.every((li) => (li.item as Record<string, unknown>)["@type"] === "SportsActivityLocation")).toBe(true);
    expect(items.every((li) => typeof (li.item as Record<string, unknown>).name === "string")).toBe(true);
  });

  it("a verified roster profile keeps its Person JSON-LD", () => {
    // Neeraj Chopra is on-site (PEOPLE branch); A B Subbaiah is
    // roster-only (Hockey, Asian Games + Olympics) — the roster
    // branch, where the v1.4.189 Person gate runs and must keep
    // the block for a verified identity.
    for (const slug of ["neeraj-chopra", "a-b-subbaiah"]) {
      const { html, status } = renderPage(template(), `/athletes/${slug}`, fakeReq);
      expect(status).toBe(200);
      const persons = ldScripts(html).filter((j) => j["@type"] === "Person");
      expect(persons.length).toBeGreaterThanOrEqual(1);
    }
  });
});
