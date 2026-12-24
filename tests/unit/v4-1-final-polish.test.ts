import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import React from "react";
import {
  cleanSportLabel,
  dedupePlaceParts,
  eventCanonicalPath,
  eventCanonicalSlug,
  eventMetaDescription,
  eventMetaTitle,
  eventPlaceLabel,
  googleMapsUrlForEvent,
  isBareEventStub,
  isLocalParticipationEvent,
} from "@shared/events-directory";
import { canonicalIndianCity } from "@shared/india-cities";
import { eventSchema, isSchoolOnlyEvent } from "@shared/event-schema";
import { isIndexableAthlete } from "@shared/athlete-seo";
import { localPlaceSummary, parseLocalPlacePath } from "@shared/events-hubs";
import { eventBrief, isMajorIndianMultiSport, isTier3OrRegionalEvent, medalTallyFor, modified, summarizeLiveEvents, type CoveredEvent } from "@shared/coverage";
import { classifyResultSportName, extractLiteralResultScore, hasIndiaSportsRelevance, hasOutcomeSignal, isOffTopicSportsGossip } from "@shared/results-parser";
import { hubFiltersFromParams } from "@/components/events/events-hub-model";
import { detectWatchPlatforms } from "@/components/events/event-plan";
import { EventFacts, EventFaqsSection, LiveBoard } from "@/components/events/coverage";
import { clusterBeaconSpec, isIndiaHostedEvent, resolveRadarCoords } from "@/components/events/live-radar-utils";
import { isSpectatorMarqueeMajor } from "@/pages/major-events";
import {
  BLIND_RANK_POOL,
  blitzDeck,
  buildArcadeAthleteOptions,
  dealBlindRankFive,
  rankProgress,
  searchArcadeAthletes,
  showdown,
} from "@/data/arcade";
import { CORE_STATIC_SITEMAP_PATHS, FLAGSHIP_ROSTER_SLUGS, LEGACY, canonicalUrl, seoFor } from "@/lib/seo";
import type { SportingEvent } from "@/components/events/events-types";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");

function makeFideEvent(): CoveredEvent & SportingEvent {
  return {
    coverage_json: JSON.stringify({
      tier: 4,
      aliases: ["fide-world-rapid-blitz-championships-2026"],
      contenders: ["Arjun Erigaisi", "Rameshbabu Praggnanandhaa"],
      watch: [
        {
          label: "FIDE Official YouTube (@FIDE_chess)",
          detail: "Official video streams & live commentary",
          url: "https://www.youtube.com/@FIDE_chess",
          kind: "youtube",
        },
        {
          label: "Lichess Live Boards",
          detail: "Real-time board tracking & moves",
          url: "https://lichess.org/broadcast",
          kind: "boards",
        },
      ],
      schedule: [
        { date: "2026-12-26", time: "16:30", label: "Rapid · Open 1–5 / Women 1–4" },
        { date: "2026-12-27", time: "16:30", label: "Rapid · Open 6–9 / Women 5–8" },
      ],
    }),
    event_id: "v-fide-wrb-2026",
    event_name: "FIDE World Rapid & Blitz Championships 2026",
    official_event_name: "FIDE World Rapid & Blitz Championships 2026",
    sport: "Chess",
    discipline: "Rapid & Blitz",
    sport_category: "Chess",
    event_type: "International tournament",
    competition_level: "International",
    gender_category: "Mixed",
    age_category: "Senior",
    para_sport: 0,
    international_or_domestic: "International",
    start_date: "2026-12-26",
    end_date: "2026-12-30",
    date_precision: "EXACT",
    date_status: "CONFIRMED",
    country: "Türkiye",
    state_or_union_territory: "Istanbul",
    city: "Istanbul",
    district: null,
    venue: "WOW Istanbul Hotel & Convention Center",
    venue_address: null,
    latitude: 40.988,
    longitude: 28.826,
    coordinate_source: "venue",
    organizer: "FIDE",
    governing_federation: "FIDE",
    event_description: "World Rapid & Blitz Championships",
    competition_format: "Open and women’s rapid and blitz",
    registration_url: null,
    official_event_url: "https://worldrapidandblitz.fide.com/schedule",
    watch_url: "https://www.youtube.com/@FIDE_chess",
    prize_pool: "€1,050,000",
    source_urls: '["https://worldrapidandblitz.fide.com/schedule"]',
    verification_status: "CONFIRMED",
    last_verified_at: "2026-12-18T12:00:00Z",
    event_status: "UPCOMING",
    price_or_registration_fee: null,
    registration_deadline: null,
    follow_or_participate: "follow",
    recurring_event: 1,
    expected_participants: null,
    national_or_international_significance: null,
    data_completeness: 95,
    last_updated_at: "2026-12-18T12:00:00Z",
  };
}

describe("v4.1 final polish & major upgrades verification", () => {
  it("routes homepage top live strip to /events?status=ongoing and links /live, /events, /facilities, and flagship Games", () => {
    const home = read("client/src/pages/home.tsx");
    expect(home).toContain('href="/events?status=ongoing"');
    expect(home).toContain('href="/live"');
    expect(home).toContain('href="/events"');
    expect(home).toContain('href="/facilities"');
    expect(home).toContain('/events/khelo-india-youth-games-2026');
    expect(home).toContain('/events/khelo-india-beach-games-2027');
    expect(home).toContain('/events/39th-national-games-2027');
    expect(home).toContain('/events/khelo-india-para-games-2026');
    const parsed = hubFiltersFromParams("?status=ongoing");
    expect(parsed.filters.status).toEqual(["Live"]);
  });

  it("deduplicates repeated place parts cleanly across Istanbul and India events", () => {
    expect(dedupePlaceParts("Istanbul", "Istanbul", "Türkiye")).toEqual(["Istanbul", "Türkiye"]);
    expect(eventPlaceLabel("Istanbul", "Istanbul", "Türkiye")).toBe("Istanbul, Türkiye");
    const fide = makeFideEvent();
    expect(googleMapsUrlForEvent(fide)).toContain("WOW%20Istanbul%20Hotel%20%26%20Convention%20Center%2C%20Istanbul%2C%20T%C3%BCrkiye");
    expect(eventCanonicalPath(fide)).toBe("/events/fide-world-rapid-and-blitz-championships-2026");
    expect(eventCanonicalSlug(fide.event_name)).toBe("fide-world-rapid-and-blitz-championships-2026");
  });

  it("renders Matchday Fixture Cards, removes flat table and floating Result line, and hides/collapses FAQs cleanly", () => {
    const fide = makeFideEvent();
    const brief = eventBrief(fide, "2026-12-18");
    expect(brief.place).toBe("WOW Istanbul Hotel & Convention Center, Istanbul, Türkiye");
    expect(brief.format).toContain("€1,050,000");
    expect(brief.watchItems.map((w) => w.url)).toEqual([
      "https://www.youtube.com/@FIDE_chess",
      "https://lichess.org/broadcast",
    ]);
    expect(brief.faq.some(([q, a]) => /format and prize pool/i.test(q) && a.includes("€1,050,000"))).toBe(true);
    expect(brief.faq.every(([, a]) => !/no confirmed india broadcast or stream|\bTBA\b/i.test(a))).toBe(true);

    const watch = detectWatchPlatforms(fide, undefined, fide.official_event_url);
    expect(watch.hasConfirmedStream).toBe(true);
    expect(watch.watchTiles.map((t) => t.name)).toContain("FIDE Official YouTube (@FIDE_chess)");
    expect(watch.watchTiles.map((t) => t.name)).toContain("Lichess Live Boards");

    const html = renderToStaticMarkup(React.createElement(EventFacts, { event: fide, today: "2026-12-18", ssr: true }));
    expect(html).not.toContain("<table");
    expect(html).not.toContain("mi-result-row");
    expect(html).toContain("mi-fixture-card");
    expect(html).toContain("NEXT UP");
    expect(html).toContain("mi-countdown-pill");
    expect(html).toContain("mi-venue-banner");
    expect(html).not.toContain("mi-faq-card");

    const faqHtml = renderToStaticMarkup(React.createElement(EventFaqsSection, { event: fide, today: "2026-12-18" }));
    expect(faqHtml).toContain("mi-faq-card");
    expect(faqHtml).not.toContain("<details open");
    expect(faqHtml).not.toContain("No confirmed India broadcast or stream");
    expect(faqHtml).not.toContain("TBA");

    // Multi-session > 4 renders All | Upcoming | Results filter tabs
    const sixSessionEvent: CoveredEvent & SportingEvent = {
      ...fide,
      coverage_json: JSON.stringify({
        tier: 4,
        schedule: [
          { date: "2026-12-13", time: "14:00", label: "1st ODI", venue: "Visakhapatnam", result: "SL won" },
          { date: "2026-12-16", time: "14:00", label: "2nd ODI", venue: "Bengaluru", result: "IND won" },
          { date: "2026-12-19", time: "14:00", label: "3rd ODI", venue: "Ahmedabad" },
          { date: "2026-12-22", time: "19:00", label: "1st T20I", venue: "Rajkot" },
          { date: "2026-12-24", time: "19:00", label: "2nd T20I", venue: "Cuttack" },
        ],
      }),
    };
    const sixHtml = renderToStaticMarkup(React.createElement(EventFacts, { event: sixSessionEvent, today: "2026-12-18" }));
    expect(sixHtml).toContain("All (5)");
    expect(sixHtml).toContain("Upcoming (3)");
    expect(sixHtml).toContain("Results (2)");
    expect(sixHtml).toContain("mi-fixture-venue");

    // Tier 3 / regional event hides FAQs completely
    const regional: CoveredEvent & SportingEvent = {
      ...fide,
      event_id: "v-regional-test",
      event_name: "District Chess Championship",
      competition_level: "District",
      start_date: "2026-12-18",
      end_date: "2026-12-19",
      event_status: "ONGOING",
      watch_url: null,
      prize_pool: null,
      coverage_json: JSON.stringify({
        schedule: [
          { date: "2026-12-18", time: "10:00", label: "Round 1", venue: "Venue A" },
          { date: "2026-12-19", time: "10:00", label: "Round 2", venue: "Venue B" },
        ],
      }),
    };
    expect(isTier3OrRegionalEvent(regional)).toBe(true);
    const regionalFaqHtml = renderToStaticMarkup(React.createElement(EventFaqsSection, { event: regional, today: "2026-12-18" }));
    expect(regionalFaqHtml).toBe("");

    const multiHtml = renderToStaticMarkup(React.createElement(EventFacts, { event: regional, today: "2026-12-18" }));
    expect(multiHtml).toContain("mi-fixture-venue");
    expect(multiHtml).toContain("LIVE");
  });

  it("renders Quick Facts Summary for major Indian multi-sport events (Khelo India + 39th National Games)", () => {
    const ng: CoveredEvent = {
      event_id: "v-347",
      event_name: "39th National Games 2027",
      sport: "Multi-sport",
      city: "Shillong, Tura & Jowai",
      state_or_union_territory: "Meghalaya",
      country: "India",
      start_date: "2027-03-01",
      end_date: "2027-03-31",
      date_precision: "MONTH",
      date_status: "TENTATIVE",
      event_status: "UPCOMING",
      competition_level: "National",
      event_type: "Multi-sport Games",
      event_description: "39th National Games hosted by Meghalaya.",
      coverage_json: JSON.stringify({
        tier: 3,
        quickFacts: {
          edition: "39th Edition",
          hostState: "Meghalaya",
          hostCities: "Shillong, Jowai, Tura",
          datesLabel: "March 2027 (Target window)",
          totalSports: "36 proposed sports",
          defendingOrBroadcast: "2025 Champion: Services (SSCB)",
        },
        sportsList: ["Aquatics", "Archery", "Athletics", "Boxing", "Wrestling"],
      }),
    };
    expect(isMajorIndianMultiSport(ng)).toBe(true);
    const html = renderToStaticMarkup(React.createElement(EventFacts, { event: ng, today: "2026-12-18", ssr: true }));
    expect(html).toContain("Quick Facts Summary");
    expect(html).toContain("Meghalaya");
    expect(html).toContain("Shillong, Jowai, Tura");
    expect(html).toContain("36 proposed sports");
    expect(html).toContain("Aquatics");
  });

  it("places Event FAQs at the very bottom of event-detail.tsx below Where to Watch Live and Getting There & Stay", () => {
    const detail = read("client/src/pages/event-detail.tsx");
    const watchPos = detail.indexOf("<WatchLiveCard");
    const stayPos = detail.indexOf("<MatchdayLogisticsCard");
    const faqPos = detail.indexOf("<EventFaqsSection");
    expect(watchPos).toBeGreaterThan(-1);
    expect(stayPos).toBeGreaterThan(watchPos);
    expect(faqPos).toBeGreaterThan(stayPos);
  });

  it("computes deterministic lastmod dates instead of stamping arbitrary today on ongoing events", () => {
    const ongoing: CoveredEvent = {
      event_id: "v-test-live",
      event_name: "Live Test Event",
      sport: "Athletics",
      city: "Delhi",
      state_or_union_territory: "Delhi",
      country: "India",
      start_date: "2026-12-15",
      end_date: "2026-12-20",
      date_precision: "EXACT",
      date_status: "CONFIRMED",
      event_status: "ONGOING",
      last_updated_at: "2026-12-16T08:00:00Z",
      coverage_json: JSON.stringify({
        tier: 3,
        schedule: [
          { date: "2026-12-15", label: "Day 1", result: "Finals completed" },
          { date: "2026-12-18", label: "Day 4" },
        ],
      }),
    };
    expect(modified(ongoing, "2026-12-18")).toBe("2026-12-16");
    expect(modified(ongoing, "2026-12-19")).toBe("2026-12-16");
  });

  it("powers FunZone 1-tap arcade modes (Higher/Lower, Blind Rank 5, Rapid Fire, Live Pick'em) and Daily Bonus autocomplete", () => {
    const options = buildArcadeAthleteOptions([
      { slug: "rameshbabu-praggnanandhaa", name: "Rameshbabu Praggnanandhaa", sport: "Chess" },
    ]);
    const matches = searchArcadeAthletes(options, "pragg");
    expect(matches[0]?.name).toBe("R Praggnanandhaa");
    expect(rankProgress(250).currentRank).toBe("District");

    expect(BLIND_RANK_POOL.length).toBeGreaterThanOrEqual(25);
    const deal = dealBlindRankFive("all");
    expect(deal).toHaveLength(5);
    expect(new Set(deal.map((d) => d.slug)).size).toBe(5);
    const s = showdown();
    expect(s.a.value).not.toBe(s.b.value);
    expect(blitzDeck().length).toBeGreaterThanOrEqual(30);

    const fz = read("client/src/pages/funzone.tsx");
    expect(fz).toContain('"higher"');
    expect(fz).toContain("Blind Rank 5");
    expect(fz).toContain("Rapid Fire 60s Blitz");
    expect(fz).toContain("Live Tournament Pick’em");
    expect(fz).toContain("Daily Bonus: Who Am I?");
  });

  it("wires RSS feed discovery, sitemaps, and robots.txt", () => {
    expect(CORE_STATIC_SITEMAP_PATHS).toContain("/live");
    expect(CORE_STATIC_SITEMAP_PATHS).toContain("/funzone");
    const indexHtml = read("client/index.html");
    expect(indexHtml).toContain("https://themomentumindia.com/feed.xml");
    const discovery = read("worker/discovery.ts");
    expect(discovery).toContain('"/sitemap.xml"');
    expect(discovery).toContain('"/feed.xml"');
    expect(discovery).toContain('path === "/feed.xml"');
  });

  it("renders Top 3 Medal Leaders and Daily Score strips on /live and collapsible Current Medal Tally on /events/:slug", () => {
    const kiyg: CoveredEvent = {
      event_id: "v-302",
      event_name: "Khelo India Youth Games 2026",
      sport: "Multi-sport",
      city: "Hyderabad",
      state_or_union_territory: "Telangana",
      country: "India",
      start_date: "2026-12-11",
      end_date: "2026-12-22",
      date_precision: "EXACT",
      date_status: "CONFIRMED",
      event_status: "ONGOING",
      competition_level: "National",
      event_description: "KIYG 2026 across 6 Telangana cities.",
      coverage_json: JSON.stringify({
        tier: 3,
        dailyScoreSummary: {
          seriesStatus: "Maharashtra lead Day 8 medal table (45G)",
          latestScoreline: "Jharkhand & Odisha win hockey golds; 2 athletics meet records",
          asOfLabel: "After Day 8 · 18 Dec IST",
        },
        medalTally: [
          { rank: 1, team: "Maharashtra", gold: 45, silver: 17, bronze: 30, total: 92 },
          { rank: 2, team: "Haryana", gold: 31, silver: 12, bronze: 12, total: 55 },
          { rank: 3, team: "Rajasthan", gold: 12, silver: 9, bronze: 6, total: 27 },
          { rank: 4, team: "Karnataka", gold: 10, silver: 20, bronze: 11, total: 41 },
        ],
        medalTallyAsOf: "After Day 8 · 18 Dec IST",
      }),
    };

    const tally = medalTallyFor(kiyg);
    expect(tally?.asOfLabel).toBe("After Day 8 · 18 Dec IST");
    expect(tally?.entries).toHaveLength(4);
    expect(tally?.entries[0].team).toBe("Maharashtra");

    const liveHtml = renderToStaticMarkup(React.createElement(LiveBoard, { calendar: { events: [kiyg], today: "2026-12-19" } }));
    expect(liveHtml).toContain("live-daily-score");
    expect(liveHtml).toContain("Maharashtra lead Day 8 medal table (45G)");
    expect(liveHtml).toContain("live-medal-leaders");
    expect(liveHtml).toContain("45G");
    expect(liveHtml).toContain("Rajasthan");
    // Live card mini-strip caps at Top 3
    expect(liveHtml).not.toContain("Karnataka");

    const detailHtml = renderToStaticMarkup(React.createElement(EventFacts, { event: kiyg, today: "2026-12-19", ssr: true }));
    expect(detailHtml).toContain("event-daily-score");
    expect(detailHtml).toContain("event-medal-tally");
    expect(detailHtml).toContain("Current Medal Tally");
    expect(detailHtml).toContain("Karnataka");
  });

  it("validates Match Centre dispatcher parser, public contracts, and internal snapshot route", async () => {
    expect(isOffTopicSportsGossip("Injury update on Chelsea Green after WWE SmackDown")).toBe(true);
    expect(classifyResultSportName("India beat Sri Lanka by 96 runs in 2nd ODI", "")).toBe("Cricket");
    expect(extractLiteralResultScore("India beat Sri Lanka by 96 runs in 2nd ODI")).toContain("96 runs");
    expect(hasOutcomeSignal("Janhvi Jadhav wins Asian Cadet Cup fencing gold")).toBe(true);
    expect(hasIndiaSportsRelevance("Haryana win six rowing golds at Khelo India")).toBe(true);

    const crons = read("worker/crons.ts");
    const pub = read("worker/public-routes.ts");
    const internal = read("worker/internal.ts");
    expect(crons).toContain("dispatchMatchCentre");
    expect(pub).toContain("lastUpdated");
    expect(pub).toContain("relatedResults");
    expect(pub).toContain("relatedNews");
    expect(internal).toContain("/api/internal/daily-snapshot");

    const { handleInternalRoutes } = await import("../../worker/internal");
    const res = await handleInternalRoutes(
      new Request("https://themomentumindia.com/api/internal/daily-snapshot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: "india-vs-sri-lanka-mens-series-2026" }),
      }),
      { ASSETS: {} as any, DB: {} as any },
      new URL("https://themomentumindia.com/api/internal/daily-snapshot"),
    );
    expect(res?.status).toBe(401);
  });

  it("upgrades Live Radar map, homepage preview, /major-events Watch vs Participate split, and UnifiedSearch", () => {
    // 1. Live Radar coordinates: India cities plot in India, overseas go to India Abroad
    expect(isIndiaHostedEvent({ country: "India" })).toBe(true);
    expect(isIndiaHostedEvent({ country: "South Africa" })).toBe(false);
    const vizagCoords = resolveRadarCoords({
      event_id: "v-307",
      event_name: "India vs Sri Lanka Men's Series 2026",
      sport: "Cricket",
      city: "Visakhapatnam",
      state_or_union_territory: "Andhra Pradesh",
      country: "India",
      start_date: "2026-12-13",
      end_date: "2026-12-27",
      date_precision: "EXACT",
      date_status: "CONFIRMED",
      event_status: "ONGOING",
      competition_level: "International",
    });
    expect(vizagCoords?.[0]).toBeGreaterThan(15);
    expect(
      resolveRadarCoords({
        event_id: "v-ind-w-sa-2026",
        event_name: "India Women vs South Africa Women 2026",
        sport: "Cricket",
        city: "Gqeberha",
        state_or_union_territory: "Eastern Cape",
        country: "South Africa",
        start_date: "2026-12-09",
        end_date: "2026-12-30",
        date_precision: "EXACT",
        date_status: "CONFIRMED",
        event_status: "ONGOING",
        competition_level: "International",
      }),
    ).toBeNull();

    // Test unified IST live classifier (matches /, /live grid, and /live map pills)
    const sampleSet: CoveredEvent[] = [
      {
        event_id: "v-live-in",
        event_name: "Khelo India Youth Games 2026",
        sport: "Multi-sport",
        city: "Hyderabad",
        state_or_union_territory: "Telangana",
        country: "India",
        start_date: "2026-12-11",
        end_date: "2026-12-22",
        date_precision: "EXACT",
        date_status: "CONFIRMED",
        event_status: "ONGOING",
        competition_level: "National",
      },
      {
        event_id: "v-live-abroad",
        event_name: "India Women vs South Africa Women 2026",
        sport: "Cricket",
        city: "Gqeberha",
        country: "South Africa",
        start_date: "2026-12-09",
        end_date: "2026-12-30",
        date_precision: "EXACT",
        date_status: "CONFIRMED",
        event_status: "ONGOING",
        competition_level: "International",
      },
      {
        event_id: "v-up-abroad",
        event_name: "FIDE World Rapid & Blitz Championships 2026",
        sport: "Chess",
        city: "Doha",
        country: "Qatar",
        start_date: "2026-12-26",
        end_date: "2026-12-30",
        date_precision: "EXACT",
        date_status: "CONFIRMED",
        event_status: "UPCOMING",
        competition_level: "International",
      },
      {
        // Regional tier-0 event should not inflate the live count
        event_id: "v-local-skip",
        event_name: "Darbhanga Corporate Cricket League 2026",
        sport: "Cricket",
        city: "Darbhanga",
        country: "India",
        start_date: "2026-12-10",
        end_date: "2026-12-25",
        date_precision: "EXACT",
        date_status: "CONFIRMED",
        event_status: "ONGOING",
        competition_level: "Regional",
        event_type: "Local league",
      },
    ];
    const unified = summarizeLiveEvents(sampleSet, "2026-12-19");
    expect(unified.liveTotalCount).toBe(2);
    expect(unified.liveIndiaCount).toBe(1);
    expect(unified.liveAbroadCount).toBe(1);
    expect(unified.upcoming14TotalCount).toBe(1);
    expect(unified.upcomingAbroadCount).toBe(1);

    // Proportional marker diameter ladder + no '1' bubble on single pins
    expect(clusterBeaconSpec(1)).toMatchObject({ diameter: 16, showLabel: false });
    expect(clusterBeaconSpec(2)).toMatchObject({ diameter: 26, textClass: "text-xs font-semibold", showLabel: true });
    expect(clusterBeaconSpec(3)).toMatchObject({ diameter: 34, textClass: "text-xs font-bold", showLabel: true });
    expect(clusterBeaconSpec(4)).toMatchObject({ diameter: 34, textClass: "text-xs font-bold", showLabel: true });
    expect(clusterBeaconSpec(5)).toMatchObject({ diameter: 42, textClass: "text-sm font-bold", showLabel: true });
    expect(clusterBeaconSpec(8)).toMatchObject({ diameter: 42, textClass: "text-sm font-bold", showLabel: true });
    expect(clusterBeaconSpec(9)).toMatchObject({ diameter: 50, textClass: "text-sm font-bold", showLabel: true });
    expect(clusterBeaconSpec(24)).toMatchObject({ diameter: 50, textClass: "text-sm font-bold", showLabel: true });

    const radarSrc = read("client/src/components/events/live-radar-map.tsx");
    const covCss = read("client/src/coverage.css");
    expect(radarSrc).toContain("https://tile.openstreetmap.org/{z}/{x}/{y}.png");
    expect(radarSrc).toContain("INDIA_BOUNDS");
    expect(radarSrc).toContain("maxBoundsViscosity: 0.9");
    expect(radarSrc).toContain("zoomSnap: 0");
    expect(radarSrc).toContain("zoomDelta: 0.5");
    expect(radarSrc).toContain("zoomAnimationThreshold: 4");
    expect(radarSrc).toContain("fadeAnimation: true");
    expect(radarSrc).toContain("keepBuffer: 4");
    expect(radarSrc).toContain("updateWhenZooming: false");
    expect(radarSrc).toContain("SmoothWheelZoom");
    expect(radarSrc).toContain("setZoomAround(");
    expect(radarSrc).toContain("requestAnimationFrame");
    expect(radarSrc).toContain("summarizeLiveEvents");
    expect(radarSrc).toContain("map.setView");
    expect(radarSrc).not.toContain("map.flyTo");
    expect(radarSrc).toContain("radar-docked-panel");
    expect(radarSrc).toContain("Click map to zoom");
    expect(radarSrc).not.toContain("bindPopup");
    expect(radarSrc).toContain("India Abroad");
    expect(radarSrc).toContain("Near Me");
    expect(radarSrc).toContain("scrollWheelZoom: false");
    const radarCss = covCss.slice(covCss.indexOf(".mi-radar-shell"));
    expect(radarCss).not.toContain("hue-rotate");
    expect(radarCss).not.toContain("invert(");
    expect(radarCss).not.toContain("backdrop-filter");
    expect(radarSrc).toContain("clusterBeaconSpec");
    expect(radarSrc).toContain("<span>${cluster.count}</span>");
    expect(radarCss).toContain("inset:-14%");
    expect(radarCss).toContain("will-change:transform,opacity");
    expect(radarCss).toContain("animation-play-state:paused");
    expect(radarCss).toContain(".mi-radar-dock-panel");
    expect(radarCss).toContain(".leaflet-control-attribution");

    // 2. Homepage Live Radar preview + /live Match Centre jump + unified counters
    const homeSrc = read("client/src/pages/home.tsx");
    const liveSrc = read("client/src/pages/live-hub.tsx");
    expect(homeSrc).toContain("summarizeLiveEvents");
    expect(homeSrc).toContain("Live Across India Today");
    expect(homeSrc).toContain("Open Full Live Radar");
    expect(liveSrc).toContain("Open Match Centre");
    expect(liveSrc).toContain("LazyLiveRadarMap");

    // 3. Watch vs Participate split on /major-events
    const makeEv = (overrides: Partial<SportingEvent>): SportingEvent => ({
      event_id: "v-x",
      event_name: "Test Event",
      official_event_name: null,
      sport: "Multi-sport",
      discipline: null,
      sport_category: "Olympic",
      event_type: "Multi-sport Games",
      competition_level: "National",
      gender_category: "Open",
      age_category: "Senior",
      para_sport: 0,
      international_or_domestic: "Domestic",
      start_date: "2026-12-11",
      end_date: "2026-12-22",
      date_precision: "EXACT",
      date_status: "CONFIRMED",
      country: "India",
      state_or_union_territory: "Telangana",
      city: "Hyderabad",
      district: null,
      venue: null,
      venue_address: null,
      latitude: null,
      longitude: null,
      organizer: null,
      governing_federation: null,
      event_description: null,
      competition_format: null,
      registration_url: null,
      official_event_url: null,
      source_urls: "[]",
      verification_status: "CONFIRMED",
      last_verified_at: "2026-12-18",
      event_status: "ONGOING",
      price_or_registration_fee: null,
      registration_deadline: null,
      recurring_event: 1,
      expected_participants: null,
      national_or_international_significance: null,
      data_completeness: 0.9,
      last_updated_at: "2026-12-18",
      follow_or_participate: "follow",
      ...overrides,
    });
    expect(isSpectatorMarqueeMajor(makeEv({ event_name: "Khelo India Youth Games 2026" }))).toBe(true);
    expect(isSpectatorMarqueeMajor(makeEv({ event_name: "39th National Games 2027", competition_level: "National" }))).toBe(true);
    expect(isSpectatorMarqueeMajor(makeEv({ event_name: "70th SGFI National School Games 2026-27", sport: "Multi-sport (school)" }))).toBe(false);
    expect(isSpectatorMarqueeMajor(makeEv({ event_name: "Khelo India ASMITA Women's Swimming League", sport: "Swimming", competition_level: "National" }))).toBe(false);

    const majorSrc = read("client/src/pages/major-events.tsx");
    expect(majorSrc).toContain("Tracking today&apos;s live map &amp; scores?");
    expect(majorSrc).toContain("Open Live Radar");
    expect(majorSrc).toContain("Looking for open events to participate in?");
    expect(majorSrc).toContain("Browse Local Events");

    // 4. Read-only /api/search & X-style UnifiedSearch
    const searchSrc = read("client/src/components/unified-search.tsx");
    const pubSrc = read("worker/public-routes.ts");
    expect(searchSrc).toContain("Trending Now");
    expect(searchSrc).toContain("Live &amp; Upcoming Events");
    expect(searchSrc).toContain("Cities &amp; Sports");
    expect(searchSrc).toContain("loadMergedAthletes");
    expect(pubSrc).toContain('path === "/api/search"');
  });

  it("enforces canonical 301 Games redirects, upgraded hub metadata, SportsEvent guards, local city/state hubs, athlete index gating, and curated sitemap", () => {
    // 1. Canonical /games/* 301 redirects (zero duplicate URL cannibalization)
    const legacyMap = new Map(LEGACY);
    expect(legacyMap.get("/games/glasgow-2026")).toBe("/games/commonwealth-games/glasgow-2026");
    expect(legacyMap.get("/games/aichi-nagoya-2026")).toBe("/games/asian-games/aichi-nagoya-2026");
    expect(legacyMap.get("/games/asian-para-games-2026")).toBe("/para");
    expect(legacyMap.get("/games/commonwealth-games/ahmedabad-2030")).toBe("/games/ahmedabad-2030");
    expect(legacyMap.get("/games/la28")).toBe("/next-major");

    // Every canonical sitemap path strips query params and excludes any 301 alias
    expect(canonicalUrl("/live?tab=cricket&ref=home")).toBe("https://themomentumindia.com/live");
    for (const p of CORE_STATIC_SITEMAP_PATHS) {
      expect(legacyMap.get(p)).toBeUndefined();
    }
    expect(CORE_STATIC_SITEMAP_PATHS).toContain("/medals");
    expect(CORE_STATIC_SITEMAP_PATHS).toContain("/games/commonwealth-games/glasgow-2026");
    expect(CORE_STATIC_SITEMAP_PATHS).toContain("/games/asian-games/aichi-nagoya-2026");
    expect(CORE_STATIC_SITEMAP_PATHS).toContain("/games/ahmedabad-2030");

    // 2. Upgraded CTR metadata on /medals, /para, /facilities & directory /sports/:slug hubs
    const medalsSeo = seoFor("/medals");
    expect(medalsSeo.title).toContain("41 Olympic");
    expect(medalsSeo.description).toContain("1,507");
    expect(canonicalUrl("/medals", medalsSeo.canonicalPath)).toBe("https://themomentumindia.com/medals");

    const paraSeo = seoFor("/para");
    expect(paraSeo.title).toContain("Asian Para Games 2026");
    expect(paraSeo.description).toContain("114");

    const facSeo = seoFor("/facilities");
    expect(facSeo.title).toContain("313");
    expect(canonicalUrl("/facilities", facSeo.canonicalPath)).toBe("https://themomentumindia.com/facilities");

    const chessSportSeo = seoFor("/sports/chess");
    expect(chessSportSeo.title).toContain("Chess in India");
    expect(chessSportSeo.noindex).toBeFalsy();

    // 3. Universal /events/:slug SEO + SportsEvent JSON-LD guards
    const makeEv = (overrides: Partial<SportingEvent>): SportingEvent => ({
      event_id: "v-seo-1",
      event_name: "Chennai International Open Grandmaster Chess Tournament 2027",
      official_event_name: null,
      sport: "Chess",
      discipline: null,
      sport_category: "Chess",
      event_type: "International Tournament",
      competition_level: "International",
      gender_category: "Open",
      age_category: "Senior",
      para_sport: 0,
      international_or_domestic: "International",
      start_date: "2027-01-18",
      end_date: "2027-01-25",
      date_precision: "EXACT",
      date_status: "CONFIRMED",
      country: "India",
      state_or_union_territory: "Tamil Nadu",
      city: "Chennai",
      district: null,
      venue: "Jawaharlal Nehru Indoor Stadium",
      venue_address: null,
      latitude: 13.08,
      longitude: 80.27,
      organizer: "All India Chess Federation",
      governing_federation: "FIDE",
      event_description: "GM norm chess open in Chennai.",
      competition_format: null,
      registration_url: null,
      official_event_url: null,
      source_urls: "[]",
      verification_status: "CONFIRMED",
      last_verified_at: "2026-12-18",
      event_status: "UPCOMING",
      price_or_registration_fee: null,
      registration_deadline: null,
      recurring_event: 1,
      expected_participants: null,
      national_or_international_significance: null,
      data_completeness: 0.9,
      last_updated_at: "2026-12-18",
      follow_or_participate: "participate",
      ...overrides,
    });

    const chessEv = makeEv({});
    expect(eventMetaTitle(chessEv)).toContain("Dates, Venue & Schedule | The Momentum India");
    expect(eventMetaDescription(chessEv)).toContain("(Chess): 2027-01-18 to 2027-01-25");
    expect(eventMetaDescription(chessEv)).toContain("Chennai");
    const marathonEv = makeEv({ event_id: "v-seo-2", event_name: "Tata Mumbai Marathon 2026", sport: "Running", city: "Mumbai", state_or_union_territory: "Maharashtra", venue: null, organizer: "Procam International" });
    expect(eventMetaTitle(marathonEv)).toBe("Tata Mumbai Marathon 2026: Dates, Venue, Schedule & Results | The Momentum India");
    expect(eventMetaDescription(marathonEv)).toContain("Procam International");
    const chessSchema = eventSchema(chessEv);
    expect(chessSchema).not.toBeNull();
    expect(chessSchema?.["@type"]).toBe("SportsEvent");
    expect((chessSchema?.location as { name: string })?.name).not.toBe(chessEv.event_name);

    const schoolEv = makeEv({
      event_name: "70th SGFI National School Games 2026-27",
      sport: "Multi-sport (school)",
      venue: null,
    });
    expect(isSchoolOnlyEvent(schoolEv)).toBe(true);
    expect(eventSchema(schoolEv)).toBeNull();

    // 4. Local state (>= 3 indexable) & city (>= 5 indexable), India-only, normalized duplicates
    expect(parseLocalPlacePath("/local-events/city/chennai")).toEqual({ kind: "city", slug: "chennai" });
    expect(parseLocalPlacePath("/local-events/state/maharashtra")).toEqual({ kind: "state", slug: "maharashtra" });
    const sampleEvents: SportingEvent[] = [
      makeEv({ event_id: "c1", event_name: "Chennai Chess", city: "Chennai", state_or_union_territory: "Tamil Nadu", event_status: "UPCOMING", start_date: "2027-01-18" }),
      makeEv({ event_id: "c2", event_name: "Chennai Marathon", sport: "Running", city: "Chennai", state_or_union_territory: "Tamil Nadu", event_status: "UPCOMING", start_date: "2027-02-01" }),
      makeEv({ event_id: "c3", event_name: "Chennai Squash", sport: "Squash", city: "Chennai", state_or_union_territory: "Tamil Nadu", event_status: "ONGOING", start_date: "2026-12-18" }),
      makeEv({ event_id: "c4", event_name: "Chennai Open Tennis", sport: "Tennis", city: "Chennai", state_or_union_territory: "Tamil Nadu", event_status: "UPCOMING", start_date: "2027-02-15" }),
      makeEv({ event_id: "c5", event_name: "Chennai Sailing", sport: "Sailing", city: "Chennai", state_or_union_territory: "Tamil Nadu", event_status: "UPCOMING", start_date: "2027-03-10" }),
      makeEv({ event_id: "k1", event_name: "Kargil Trail Run", sport: "Running", city: "Kargil", state_or_union_territory: "Ladakh", event_status: "UPCOMING", start_date: "2027-05-10" }),
      makeEv({ event_id: "f1", event_name: "Chengdu Cup", sport: "Table Tennis", city: "Chengdu", state_or_union_territory: "Multiple", country: "China", event_status: "UPCOMING", start_date: "2027-04-01" }),
      makeEv({ event_id: "f2", event_name: "Daegu Athletics", sport: "Athletics", city: "Daegu", state_or_union_territory: "Multiple", country: "South Korea", event_status: "UPCOMING", start_date: "2027-04-05" }),
      makeEv({ event_id: "m1", event_name: "National League", sport: "Football", city: "Mumbai City", state_or_union_territory: "Maharashtra", event_status: "UPCOMING", start_date: "2027-01-10" }),
      makeEv({ event_id: "m2", event_name: "Maharashtra State Boxing", sport: "Boxing", city: "Mumbai Suburban", state_or_union_territory: "Maharashtra", event_status: "UPCOMING", start_date: "2027-02-10" }),
      makeEv({ event_id: "m3", event_name: "Pune Marathon", sport: "Running", city: "Multiple", state_or_union_territory: "Maharashtra", event_status: "UPCOMING", start_date: "2027-03-10" }),
    ];
    const placeSummary = localPlaceSummary(sampleEvents, "2026-12-19");
    expect(placeSummary.cities.find((c) => c.slug === "chennai")?.indexable).toBe(true);
    expect(placeSummary.cities.find((c) => c.slug === "mumbai")?.events.length).toBe(2);
    expect(placeSummary.cities.find((c) => c.slug === "mumbai")?.indexable).toBe(false);
    expect(placeSummary.cities.find((c) => c.slug === "kargil")?.indexable).toBe(false);
    expect(placeSummary.cities.map((c) => c.slug)).not.toContain("chengdu");
    expect(placeSummary.cities.map((c) => c.slug)).not.toContain("daegu");
    expect(placeSummary.cities.map((c) => c.slug)).not.toContain("multiple");
    expect(placeSummary.cities.map((c) => c.slug)).not.toContain("mumbai-suburban");
    expect(placeSummary.states.find((s) => s.slug === "maharashtra")?.indexable).toBe(true);
    expect(placeSummary.states.find((s) => s.slug === "ladakh")?.indexable).toBe(false);
    expect(placeSummary.states.map((s) => s.slug)).not.toContain("multiple");
    expect(canonicalIndianCity("SAS Nagar")).toBe("Mohali");
    expect(canonicalIndianCity("Tumkur")).toBe("Tumakuru");
    expect(canonicalIndianCity("Port Blair")).toBe("Sri Vijaya Puram");
    expect(canonicalIndianCity("Ramanagara (Bidadi, South Bengaluru)")).toBe("Ramanagara");
    expect(isLocalParticipationEvent(sampleEvents[0])).toBe(true);
    expect(isBareEventStub({ event_name: "Khelo India Para Games 2026", city: "New Delhi", venue: null, event_description: "" })).toBe(false);
    expect(isBareEventStub({ event_name: "West Zone Junior Championships", city: "TBC", venue: null, event_description: "Short stub" })).toBe(true);
    expect(eventSchema(makeEv({ venue: "Not published" }), "/img/relay.webp")).toBeNull();

    // 5. Tightened athlete gating: bare 1-2 line medal stubs stay noindex, follow while editorial stars stay indexed
    expect(
      isIndexableAthlete({
        slug: "p-b-a-saleh",
        bio: "P.B.A. Saleh is an Indian Football athlete listed in the Momentum India directory.",
        medalsCount: 0,
      }),
    ).toBe(false);
    expect(
      isIndexableAthlete({
        slug: "suraj-karkera",
        bio: "Suraj Karkera, Hockey athlete. Represented India at Asian Games (2026), Commonwealth Games. 1 major Games medal: 1 gold. Senior national team player.",
        medalsCount: 1,
        recentYear: 2026,
        hasLinkedContent: true,
      }),
    ).toBe(false);
    expect(
      isIndexableAthlete({
        slug: "neeraj-chopra",
        bio: "Olympic javelin champion.",
        featured: true,
        careerCount: 8,
        medalsCount: 7,
      }),
    ).toBe(true);
    expect(
      isIndexableAthlete({
        slug: "custom-athlete",
        bio: "Detailed custom career biography written specifically for this athlete describing national championships, domestic circuit breakthroughs, Olympic qualification milestones, senior coaching pathway, Asian Games podium finishes, National Record progressions, federation selection trials, and verified international representation over multiple seasons across Asia, Europe, and Commonwealth competitions.",
        medalsCount: 0,
      }),
    ).toBe(true);
    expect(FLAGSHIP_ROSTER_SLUGS.has("gukesh-d")).toBe(true);
    expect(seoFor("/athletes/neeraj-chopra").noindex).toBeFalsy();
    expect(seoFor("/athletes/p-b-a-saleh").noindex).toBe(true);

    // 6. Worker discovery & SSR SEO wiring checks (sitemap curated + robots allows /athletes/)
    const discoverySrc = read("worker/discovery.ts");
    expect(discoverySrc).toContain("isIndexableAthlete");
    expect(discoverySrc).toContain("isBareEventStub");
    expect(discoverySrc).toContain('"/roster-meta/indexable.json"');
    expect(discoverySrc).not.toContain("Disallow: /athletes/");

    const pagesSrc = read("worker/pages.ts");
    expect(pagesSrc).toContain("index, follow, max-image-preview:large");
    expect(pagesSrc).toContain("localPlaceSummary");
    expect(pagesSrc).toContain("isLocalParticipationEvent");
    expect(pagesSrc).toContain("SPORTS.find");

    const eventsPageSrc = read("client/src/pages/events.tsx");
    expect(eventsPageSrc).toContain("local-top-cities-links");
    expect(eventsPageSrc).toContain("Local &amp; Domestic Events");
  });

  it("declutters Match Centre hero, adds /live fallback stage pills, scales radar beacons, and hides Unspecified sport placeholders", () => {
    // 1. Match Centre hero declutter & synced IST timestamp
    const agentSrc = read("client/src/pages/agent.tsx");
    const heroSection = agentSrc.slice(agentSrc.indexOf('<div className="mc-hero">'), agentSrc.indexOf('data-testid="match-centre-strip"'));
    expect(heroSection).toContain("Geneva · FIDE World Championship 2026");
    expect(heroSection).toContain("Match timeline ▾");
    expect(heroSection).toContain("Sources ⓘ");
    expect(heroSection).toContain("mc-ask-drawer");
    expect(agentSrc).toContain("syncInstantIso");
    expect(heroSection).not.toContain("{WCC_LENS.sourceNote}");
    expect(heroSection).not.toContain("Game 12 result");
    expect(heroSection).not.toContain("WCC_LENS.tiebreak");
    expect(heroSection).not.toContain("Biggest story.");

    // 2. Fallback live stage pill on /live cards without dailyScoreSummary/medalTally
    const ludhianaEv: CoveredEvent = {
      event_id: "v-boxing-ludhiana",
      event_name: "10th Elite Men's National Boxing Championship 2026",
      sport: "Boxing",
      city: "Ludhiana",
      state_or_union_territory: "Punjab",
      country: "India",
      start_date: "2026-12-18",
      end_date: "2026-12-22",
      date_precision: "EXACT",
      date_status: "CONFIRMED",
      event_status: "ONGOING",
      competition_level: "National",
      coverage_json: JSON.stringify({ tier: 3 }),
      last_updated_at: "2026-12-19T06:00:00Z",
    };
    const boardHtml = renderToStaticMarkup(
      React.createElement(LiveBoard, { calendar: { events: [ludhianaEv], today: "2026-12-19" } }),
    );
    expect(boardHtml).toContain("live-stage-pill");
    expect(boardHtml).toContain("Day 2 of 5 · Active in Ludhiana");

    // 3. Proportional map beacon sizing (16 / 26 / 34 / 42 / 50 max)
    expect(clusterBeaconSpec(1)).toMatchObject({ diameter: 16, showLabel: false });
    expect(clusterBeaconSpec(2)).toMatchObject({ diameter: 26, showLabel: true });
    expect(clusterBeaconSpec(4)).toMatchObject({ diameter: 34, showLabel: true });
    expect(clusterBeaconSpec(7)).toMatchObject({ diameter: 42, showLabel: true });
    expect(clusterBeaconSpec(12)).toMatchObject({ diameter: 50, showLabel: true });

    // 4. Clean placeholder sanitization
    expect(cleanSportLabel("Unspecified sport")).toBe("");
    expect(cleanSportLabel("Unspecified")).toBe("");
    expect(cleanSportLabel("Athletics")).toBe("Athletics");
  });
});
