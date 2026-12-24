import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  INDIA_STATES_AND_UTS,
  inferCityTier,
  inferDistrict,
  formatCityTierLabel,
  lookupIndianCityCentroid,
  normalizeIndianState,
} from "../../shared/india-cities";
import {
  applyIndiaDirectoryExtraFilters,
  mapToHubEvent,
} from "../../client/src/components/events/events-hub-model";
import { eventVenue, mapsDirectionsUrl, detectEventPlatforms, detectWatchPlatforms, classifyTicketsAndEntry, extractYouTubeEmbedUrl, matchdayLogisticsUrls } from "../../client/src/components/events/event-plan";
import { decodeHtmlEntities, isPublicArticleRow, validatePublishBody } from "../../shared/article-guards";
import { liveCountdownState } from "../../client/src/components/events/event-detail-helpers";
import { getEventProfile } from "../../shared/event-profiles";
import { athleteCalendar } from "../../client/src/lib/athlete-events";
import { seoFor, shareTitleFor } from "../../client/src/lib/seo";
import { runAutomatedEventsSync } from "../../worker/crons";
import type { DirectoryPageEvent } from "../../client/src/components/events/events-types";

function makeSampleEvent(overrides: Partial<DirectoryPageEvent> = {}): DirectoryPageEvent {
  return {
    event_id: "v-test-1",
    event_name: "Sample District Event",
    official_event_name: null,
    sport: "Chess",
    discipline: null,
    sport_category: "Chess & Mind Sports",
    event_type: "Open",
    competition_level: "National",
    gender_category: "Open",
    age_category: "Open",
    para_sport: 0,
    international_or_domestic: "Domestic",
    start_date: "2027-01-15",
    end_date: "2027-01-17",
    date_precision: "EXACT",
    date_status: "CONFIRMED",
    country: "India",
    state_or_union_territory: "Rajasthan",
    city: "Kota",
    district: "Kota",
    city_tier: "tier_2",
    venue: null,
    venue_address: null,
    latitude: 0,
    longitude: 0,
    coordinate_source: null,
    organizer: "Kota Chess",
    governing_federation: "AICF",
    event_description: "Sample event",
    competition_format: null,
    registration_url: null,
    official_event_url: null,
    watch_url: null,
    source_urls: "[]",
    verification_status: "CONFIRMED",
    last_verified_at: "2026-12-16T00:00:00Z",
    event_status: "UPCOMING",
    price_or_registration_fee: null,
    prize_pool: null,
    registration_deadline: null,
    eligibility: null,
    recurring_event: 1,
    expected_participants: null,
    national_or_international_significance: null,
    data_completeness: 0.9,
    last_updated_at: "2026-12-16T00:00:00Z",
    live_status: "upcoming",
    lane: "follow",
    going_allowed: false,
    going_reason: "No entry route",
    register_url: null,
    effective_registration_deadline: null,
    ...overrides,
  };
}

describe("Pan-India Tier-2 & Tier-3 Coverage & Features", () => {
  it("covers all 28 Indian states and 8 union territories (36 total)", () => {
    const states = INDIA_STATES_AND_UTS.filter((s) => s.kind === "State");
    const uts = INDIA_STATES_AND_UTS.filter((s) => s.kind === "UT");
    expect(states).toHaveLength(28);
    expect(uts).toHaveLength(8);
    expect(normalizeIndianState("Orissa")).toBe("Odisha");
    expect(normalizeIndianState("Pondicherry")).toBe("Puducherry");
  });

  it("classifies Tier-1, Tier-2, Tier-3, and rural cities & resolves districts and map centroids", () => {
    expect(inferCityTier("Mumbai", "Maharashtra", "India")).toBe("tier_1");
    expect(inferCityTier("Kota", "Rajasthan", "India")).toBe("tier_2");
    expect(inferCityTier("Darbhanga", "Bihar", "India")).toBe("tier_3");
    expect(inferCityTier("Siliguri", "West Bengal", "India")).toBe("tier_3");
    expect(inferCityTier("Narainpur", "Chhattisgarh", "India")).toBe("rural");
    expect(formatCityTierLabel("tier_3")).toBe("Tier 3 Town");
    expect(inferDistrict("Siliguri", "West Bengal")).toBe("Darjeeling");
    expect(inferDistrict("Hubballi", "Karnataka")).toBe("Dharwad");
    expect(lookupIndianCityCentroid("Darbhanga", "Bihar")).toEqual([26.1542, 85.8918]);
    expect(lookupIndianCityCentroid("Kota", "Rajasthan")).toEqual([25.2138, 75.8648]);
  });

  it("filters HubEvents by city_tier, district, and prize_pool", () => {
    const evs = [
      mapToHubEvent(makeSampleEvent({ event_id: "v-1", city: "Darbhanga", state_or_union_territory: "Bihar", district: "Darbhanga", city_tier: "tier_3", prize_pool: "₹1,00,000" }), "2026-12-16"),
      mapToHubEvent(makeSampleEvent({ event_id: "v-2", city: "Mumbai", state_or_union_territory: "Maharashtra", district: "Mumbai", city_tier: "tier_1", prize_pool: null }), "2026-12-16"),
      mapToHubEvent(makeSampleEvent({ event_id: "v-3", city: "Siliguri", state_or_union_territory: "West Bengal", district: "Darjeeling", city_tier: "tier_3", prize_pool: "₹4,50,000" }), "2026-12-16"),
    ];
    expect(applyIndiaDirectoryExtraFilters(evs, { tier: "tier_3", district: "", hasPrize: false })).toHaveLength(2);
    expect(applyIndiaDirectoryExtraFilters(evs, { tier: "", district: "Darjeeling", hasPrize: true }).map((e) => e.id)).toEqual(["v-3"]);
    expect(applyIndiaDirectoryExtraFilters(evs, { tier: "tier_1", district: "", hasPrize: true })).toHaveLength(0);
  });

  it("builds Google Maps Directions fallback even when venue name is null", () => {
    const v = eventVenue(makeSampleEvent({ city: "Darbhanga", state_or_union_territory: "Bihar", venue: null }));
    expect(v.destination).toContain("Darbhanga");
    expect(v.destination).toContain("Bihar");
    const url = mapsDirectionsUrl(v.destination!, "Laheriasarai");
    expect(url).toContain("https://www.google.com/maps/dir/?api=1&destination=");
    expect(url).toContain("origin=Laheriasarai");
  });

  it("cross-links athlete calendars by sport, history, and home state", () => {
    const evs = [
      makeSampleEvent({ event_id: "v-s1", event_name: "Javelin Meet", sport: "Athletics", city: "Bhubaneswar", state_or_union_territory: "Odisha" }),
      makeSampleEvent({ event_id: "v-r1", event_name: "Hisar Fencing Cup", sport: "Fencing", city: "Hisar", state_or_union_territory: "Haryana" }),
    ];
    const cal = athleteCalendar(evs, ["Athletics"], "2026-12-16", { region: "Haryana", historyTerms: [] });
    expect(cal.cards.map((c) => c.event.event_id)).toEqual(["v-s1"]);
    expect(cal.regionalState).toBe("Haryana");
    expect(cal.regionalCards.map((c) => c.event.event_id)).toEqual(["v-r1"]);
  });

  it("contains GTM-KMCXRWQN at top of client/index.html head without duplicate gtag loader in analytics.ts", () => {
    const html = readFileSync("client/index.html", "utf8");
    expect(html.indexOf("GTM-KMCXRWQN")).toBeGreaterThan(html.indexOf("<head>"));
    expect(html.indexOf("GTM-KMCXRWQN")).toBeLessThan(html.indexOf("</head>"));
    const analytics = readFileSync("client/src/lib/analytics.ts", "utf8");
    expect(analytics).not.toContain("googletagmanager.com/gtag/js");
    expect(analytics).toContain("page_view");
  });

  it("enforces The Momentum India brand mark and | The Momentum India share previews", () => {
    const site = readFileSync("client/src/components/site.tsx", "utf8");
    expect(site).not.toContain("MomentumIndia");
    expect(site).toContain('aria-label="The Momentum India home"');
    expect(shareTitleFor(seoFor("/").title)).toBe("Indian Sports Events, Athletes & News | The Momentum India");
    expect(shareTitleFor(seoFor("/major-events").title)).toMatch(/\| The Momentum India$/);
    expect(shareTitleFor(seoFor("/local-events").title)).toMatch(/\| The Momentum India$/);
    expect(shareTitleFor(seoFor("/events").title)).toMatch(/\| The Momentum India$/);
    expect(shareTitleFor(seoFor("/about").title)).toMatch(/\| The Momentum India$/);
  });

  it("aligns portrait/news image containers without portrait object-contain cropping", () => {
    const news = readFileSync("client/src/pages/news.tsx", "utf8");
    expect(news).toContain("aspect-[16/9]");
    expect(news).not.toContain("Photo: real photography from verified public sources");
    const athletes = readFileSync("client/src/pages/athletes.tsx", "utf8");
    expect(athletes).not.toContain('fit={photo ? "contain"');
    expect(athletes).toContain("object-[50%_20%]");
    const roster = readFileSync("client/src/components/roster-athlete-profile.tsx", "utf8");
    expect(roster).toContain("aspect-[4/5]");
    expect(roster).toContain("object-[50%_20%]");
  });

  it("wires automated event rollover, RSS pending staging & entity decoding, event news strip, and SSR directory bootstrap", async () => {
    const cronsSrc = readFileSync("worker/crons.ts", "utf8");
    expect(cronsSrc).toContain("runAutomatedEventsSync");
    expect(cronsSrc).toContain("'pending'");
    expect(cronsSrc).toContain("decodeHtmlEntities");
    expect(cronsSrc).not.toContain("status = 'published'");

    expect(decodeHtmlEntities("Title&nbsp;&nbsp;&amp;&amp;&lt;b&gt;Win&#8217;s&lt;/b&gt; &amp;nbsp; India"))
      .toBe("Title && Win’s India");
    expect(decodeHtmlEntities("AIFF&amp;nbsp;&amp;nbsp;Release &ndash; Game&#8217;s On")).toBe("AIFF Release – Game’s On");
    expect(isPublicArticleRow({ status: "published", reporting_mode: "rss-draft", body: "Real copy" })).toBe(false);
    expect(isPublicArticleRow({ status: "published", reporting_mode: null, body: "Source draft wired from ESPN — review facts and add Desk reporting before publishing." })).toBe(false);
    expect(isPublicArticleRow({ status: "published", reporting_mode: "desk-reported", body: "Full original Desk reporting on the tournament finals." })).toBe(true);
    expect(validatePublishBody({ body: "Source draft wired from ESPN", reportingMode: "rss-draft" })).not.toBeNull();

    const pagesSrc = readFileSync("worker/pages.ts", "utf8");
    expect(pagesSrc).toContain("directoryBootstrap");
    expect(pagesSrc).toContain('["/events", "/local-events", "/major-events"]');

    const eventsSrc = readFileSync("worker/events.ts", "utf8");
    expect(eventsSrc).toContain("(counts|follow|going|news|hype)");

    const detailSrc = readFileSync("client/src/pages/event-detail.tsx", "utf8");
    expect(detailSrc).toContain('data-testid="event-news-updates"');
    expect(detailSrc).toContain("/news`");

    // Verify runtime status rollover using a minimal mock D1 database
    const updates: { sql: string; args: unknown[] }[] = [];
    const mockDb = {
      prepare(sql: string) {
        return {
          bind(...args: unknown[]) {
            return {
              first: async () => null,
              all: async () => ({ results: [] }),
              run: async () => {
                updates.push({ sql, args });
                return { meta: { changes: 1 } };
              },
            };
          },
          first: async () => null,
          all: async () => ({
            results: [
              {
                event_id: "v-past-1",
                start_date: "2020-01-01",
                end_date: "2020-01-05",
                date_precision: "EXACT",
                date_status: "CONFIRMED",
                event_status: "UPCOMING",
              },
            ],
          }),
          run: async () => ({ meta: { changes: 0 } }),
        };
      },
    };
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async () => new Response(JSON.stringify({ events: [] }), { status: 200 })) as typeof fetch;
    try {
      const res = await runAutomatedEventsSync({ ASSETS: { fetch: async () => new Response("") }, DB: mockDb });
      expect(res.statusUpdated).toBe(1);
      expect(updates.some((u) => u.sql.includes("UPDATE events_2026") && u.args[0] === "COMPLETED")).toBe(true);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("overhauls event detail to remove .ics/duplicates, isolate newspaper citations, and extract real platform logos", () => {
    const hubSrc = readFileSync("client/src/components/events/event-action-hub.tsx", "utf8");
    expect(hubSrc).not.toContain("action-ics");
    expect(hubSrc).not.toContain("calendarFile(");
    expect(hubSrc).not.toContain("Download .ics");
    expect(hubSrc).not.toContain("Add to Calendar");
    expect(hubSrc).not.toContain("More Calendar");
    expect(hubSrc).not.toContain("Save / Follow");
    expect(hubSrc).toContain("action-gcal");
    expect(hubSrc).toContain("action-gmaps");
    expect(hubSrc).toContain("action-share");
    expect(hubSrc).toContain("IRCTC Trains");

    const detailSrc = readFileSync("client/src/pages/event-detail.tsx", "utf8");
    expect(detailSrc).toContain("event-sources-accordion");
    expect(detailSrc).not.toContain("Check official dates");
    expect(detailSrc).not.toContain("Sparkles");
    expect(detailSrc).not.toMatch(/\b0[1-5]\s*·/);
    expect(hubSrc).toContain("bento-watch-live");
    expect(hubSrc).toContain("bento-tickets-entry");
    expect(hubSrc).toContain("bento-logistics");
    expect(hubSrc).not.toContain("TV &amp; Stream Guide");
    expect(hubSrc).not.toMatch(/\b0[1-5]\s*·/);
    expect(detailSrc).toContain("bento-specs");

    const kiEvent = makeSampleEvent({
      event_id: "v-in-khammam-kiyg-archery-2026",
      event_name: "Khelo India Youth Games 2026 - Archery",
      sport: "Archery",
      city: "Khammam",
      state_or_union_territory: "Telangana",
      start_date: "2026-05-10",
    });
    const kiWatch = detectWatchPlatforms(kiEvent, undefined, "https://kheloindia.gov.in/");
    expect(kiWatch.watchTiles.some((t) => t.id === "prasarbharati" && t.url.includes("@PrasarBharatiSports"))).toBe(true);
    expect(kiWatch.watchTiles.some((t) => t.id === "ddsports" && t.url.includes("wavespb.com"))).toBe(true);
    expect(kiWatch.watchTiles.some((t) => t.id === "sai")).toBe(true);
    expect(kiWatch.watchTiles.some((t) => t.id === "youtube" && t.url.includes("youtube.com/results"))).toBe(true);
    const kiEntry = classifyTicketsAndEntry(kiEvent, undefined, null, "https://kheloindia.gov.in/");
    expect(kiEntry.badgeLabel).toBe("Free Spectator Entry");

    const nraiEvent = makeSampleEvent({
      event_id: "v-282",
      event_name: "69th National Shooting Championship Competitions - Rifle",
      sport: "Shooting",
      organizer: "National Rifle Association of India (NRAI)",
    });
    const nraiWatch = detectWatchPlatforms(nraiEvent, getEventProfile("v-282"), "https://www.thenrai.in/");
    expect(nraiWatch.watchTiles.some((t) => t.id === "nrai" && t.url.includes("@nationalrifleassociationof1214"))).toBe(true);
    expect(nraiWatch.watchTiles.some((t) => t.id === "youtube")).toBe(true);
    expect(extractYouTubeEmbedUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");

    const iwlProfile = getEventProfile("v-257");
    const iwlEvent = makeSampleEvent({
      event_id: "v-257",
      event_name: "Indian Women's League 2026-27",
      sport: "Football",
      city: "Kalyani",
      state_or_union_territory: "West Bengal",
    });
    const platforms = detectEventPlatforms(iwlEvent, iwlProfile, null, "https://www.the-aiff.com/competitions/iwl");
    expect(platforms.some((p) => p.id === "aiff" && p.url.includes("@IndianFootball"))).toBe(true);
    expect(platforms.some((p) => p.id === "youtube")).toBe(true);
    expect(platforms.some((p) => /bridge|timesofindia|tribune/i.test(p.name) || /thebridge|theneels|tribune/i.test(p.url))).toBe(false);

    const logUrls = matchdayLogisticsUrls("Kalyani Stadium, Kalyani, West Bengal", "Kalyani, West Bengal");
    expect(logUrls.irctcUrl).toContain("irctc.co.in");
    expect(logUrls.flightsUrl).toContain("google.com/travel/flights");
    expect(logUrls.hotelsUrl).toContain("google.com/travel/hotels");

    // Regional inter-college chess without watch_url must NEVER blindly claim national channels
    const collegeChess = makeSampleEvent({
      event_id: "v-local-darbhanga-chess-2026",
      event_name: "LNMU Inter-College Chess 2026",
      sport: "Chess",
      city: "Darbhanga",
      state_or_union_territory: "Bihar",
      city_tier: "tier_3",
      competition_level: "Regional",
      organizer: "Lalit Narayan Mithila University",
      watch_url: null,
    });
    const chessWatch = detectWatchPlatforms(collegeChess, undefined, null);
    expect(chessWatch.hasConfirmedStream).toBe(false);
    expect(chessWatch.watchTiles.some((t) => t.id === "chessbase" || t.id === "sonyliv")).toBe(false);
    expect(chessWatch.watchTiles.some((t) => t.id === "youtube" && t.url.includes("LNMU") && t.url.includes("Darbhanga"))).toBe(true);
    expect(chessWatch.watchTiles.some((t) => t.name.includes("Chess-Results"))).toBe(true);

    const cdUpcoming = liveCountdownState(makeSampleEvent({ start_date: "2027-01-20", end_date: "2027-01-25" }), "2027-01-10", Date.parse("2027-01-10T00:00:00+05:30"));
    expect(cdUpcoming.kind).toBe("upcoming");
    expect(cdUpcoming.days).toBe(10);

    const wranglerCfg = readFileSync("wrangler.jsonc", "utf8");
    expect(wranglerCfg).toContain("0 */6 * * *");
  });
});
