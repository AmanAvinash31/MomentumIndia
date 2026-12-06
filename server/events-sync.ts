import { eventsStorage, type Event2026Record } from "./events-storage";
import { SEED_EVENTS_2026 } from "./events-seed";
import { fetchFeedSafely, cleanText } from "./sports-agent";
import { fetchJsonSafely } from "./providers/safe-fetch";

export class EventsSyncEngine {
  private isSyncing = false;

  /**
   * Initializes baseline dataset and executes initial verification sweep.
   */
  async initialize(): Promise<void> {
    console.log("[events-sync] Initializing India Sports Events 2026 Telemetry Engine...");
    try {
      // 0. Retire entries proven wrong after the fact (the 38th National
      // Games were held in Uttarakhand in Jan-Feb 2025, not 2026). Deleting
      // here, rather than only removing it from the seed, also cleans
      // persistent production databases that the seed alone cannot delete.
      const RETIRED_EVENT_IDS = ["national-games-uttarakhand-2026"];
      for (const id of RETIRED_EVENT_IDS) eventsStorage.remove(id);

      // 1. Seed or ensure baseline events — insert-only. After the 333-event
      // import, re-saving the 68-event seed must NOT overwrite corrected
      // records with older seed values (see v1.3.44 watcher design).
      let inserted = 0;
      for (const ev of SEED_EVENTS_2026) {
        if (eventsStorage.insertEventIfMissing(ev)) inserted++;
      }
      console.log(`[events-sync] Verified baseline 2026 events (${inserted} seed events newly inserted; existing records untouched).`);

      // 2. Perform live lifecycle status refresh
      this.refreshLifecycleStatuses();

      // 3. Run background live telemetry sweep
      await this.runFullSync();
    } catch (err: any) {
      console.error("[events-sync] Initialization error:", err?.message || err);
    }
  }

  /**
   * Run full multi-source synchronization sweep.
   */
  async runFullSync(): Promise<{ discovered: number; updated: number }> {
    if (this.isSyncing) {
      console.log("[events-sync] Sync already in progress, skipping.");
      return { discovered: 0, updated: 0 };
    }

    this.isSyncing = true;
    this.leadSignalsFiled = 0;
    console.log(`[events-sync ${new Date().toISOString()}] Starting multi-source telemetry sweep...`);

    let totalDiscovered = 0;
    let totalUpdated = 0;

    try {
      // 0. Ensure baseline verified events exist — insert-only, so corrected
      // records from the 333-event import are never overwritten by the seed.
      for (const ev of SEED_EVENTS_2026) {
        eventsStorage.insertEventIfMissing(ev);
      }

      // 1. Google News / Google Sports RSS Telemetry — gated (v1.3.44): leads
      // become unconfirmed signals, never direct writes to public data.
      const rssResult = await this.syncFromGoogleSportsRSS();
      totalDiscovered += rssResult.discovered;
      totalUpdated += rssResult.updated;

      // 2. Wikipedia MediaWiki Sports API Telemetry — gated (v1.3.44): same.
      const wikiResult = await this.syncFromWikipedia();
      totalDiscovered += wikiResult.discovered;
      totalUpdated += wikiResult.updated;

      // 3. Refresh lifecycle statuses (UPCOMING / ONGOING / COMPLETED)
      const lifecycle = this.refreshLifecycleStatuses();
      totalUpdated += lifecycle.updated;

      eventsStorage.logSync(
        "MULTI_SOURCE_TELEMETRY",
        totalDiscovered,
        0,
        totalUpdated,
        "SUCCESS"
      );
      console.log(`[events-sync] Sweep finished: discovered ${totalDiscovered}, updated ${totalUpdated}.`);
    } catch (err: any) {
      console.warn("[events-sync] Sweep warning:", err?.message || err);
      eventsStorage.logSync(
        "MULTI_SOURCE_TELEMETRY",
        totalDiscovered,
        0,
        totalUpdated,
        "PARTIAL_ERROR",
        err?.message
      );
    } finally {
      this.isSyncing = false;
    }

    return { discovered: totalDiscovered, updated: totalUpdated };
  }

  /**
   * Evaluates current Indian Standard Time (IST) date and updates event statuses
   */
  refreshLifecycleStatuses(): { updated: number } {
    const now = new Date();
    // Calculate IST Date (UTC + 5:30)
    const istOffsetMs = 5.5 * 60 * 60 * 1000;
    const istDate = new Date(now.getTime() + istOffsetMs);
    const isoDateString = istDate.toISOString().split("T")[0]; // YYYY-MM-DD

    return eventsStorage.updateLifecycleStatuses(isoDateString);
  }

  /**
   * Geocode a stadium or city using OpenStreetMap Nominatim with local cache
   */
  async geocodeVenue(venue: string, city: string, state: string): Promise<{ lat: number; lng: number } | null> {
    const query = `${venue}, ${city}, ${state}, India`.trim();
    const cached = eventsStorage.getCachedGeocode(query);
    if (cached) {
      return { lat: cached.latitude, lng: cached.longitude };
    }

    const fallbackQuery = `${city}, ${state}, India`.trim();
    const cachedCity = eventsStorage.getCachedGeocode(fallbackQuery);
    if (cachedCity) {
      return { lat: cachedCity.latitude, lng: cachedCity.longitude };
    }

    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=in&q=${encodeURIComponent(query)}&limit=1`;
      const res = await fetch(url, {
        headers: {
          "User-Agent": "MomentumIndia-SportsEventsBot/1.0 (sports@themomentum.in)",
          "Accept": "application/json",
        },
      });

      if (!res.ok) return null;
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        const lat = parseFloat(data[0].lat);
        const lng = parseFloat(data[0].lon);
        eventsStorage.cacheGeocode(query, lat, lng, data[0].display_name || query);
        return { lat, lng };
      }

      // Try city fallback
      const cityUrl = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=in&q=${encodeURIComponent(fallbackQuery)}&limit=1`;
      const cityRes = await fetch(cityUrl, {
        headers: {
          "User-Agent": "MomentumIndia-SportsEventsBot/1.0 (sports@themomentum.in)",
          "Accept": "application/json",
        },
      });
      if (cityRes.ok) {
        const cityData = await cityRes.json();
        if (Array.isArray(cityData) && cityData.length > 0) {
          const lat = parseFloat(cityData[0].lat);
          const lng = parseFloat(cityData[0].lon);
          eventsStorage.cacheGeocode(fallbackQuery, lat, lng, cityData[0].display_name || fallbackQuery);
          return { lat, lng };
        }
      }
    } catch {
      // Nominatim rate limiting or network issues handled gracefully
    }
    return null;
  }

  // Cap on leads filed per sync run: with 333 events in the table, a loose
  // keyword match would otherwise file thousands of near-duplicate signals
  // per run and drown the signals list. One run files at most this many.
  private leadSignalCap = 100;
  private leadSignalsFiled = 0;

  /**
   * File a discovery lead as an unconfirmed signal. The 6-hour sync is a
   * wide net, not a verifier: nothing it finds writes to the public events
   * table. A signal can only become an alert when the weekly watcher
   * corroborates it (see server/events-watcher.ts).
   */
  private fileLeadSignal(eventId: string | null, fieldName: string, proposedValue: string | null, sourceUrl: string, evidence: string): void {
    if (this.leadSignalsFiled >= this.leadSignalCap) return;
    const runNumber = eventsStorage.getLatestWatcherRun()?.run_number ?? 0;
    const existing = eventsStorage.findOpenSignal(eventId, fieldName, sourceUrl);
    if (existing) {
      eventsStorage.updateSignal(existing.id, { last_seen_run: runNumber, check_count: existing.check_count + 1, evidence });
      return;
    }
    eventsStorage.createSignal({
      event_id: eventId,
      field_name: fieldName,
      proposed_value: proposedValue,
      source_url: sourceUrl,
      evidence,
      first_seen_run: runNumber,
      last_seen_run: runNumber,
      check_count: 1,
      status: "open",
    });
    this.leadSignalsFiled++;
  }

  /**
   * Distinctive words of an event name: generic words (national,
   * championship, senior, trophy, ...) match half the table and must never
   * count as evidence that a headline is about this event.
   */
  private distinctiveKeywords(eventName: string): string[] {
    const GENERIC = new Set(["national", "championship", "championships", "senior", "junior", "india", "indian", "trophy", "cup", "games", "league", "open", "tournament", "tournaments", "youth", "women", "mens", "men", "girls", "boys", "elite", "federation", "association", "grand", "prix", "classic", "india open"]);
    return eventName.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 3 && !GENERIC.has(w));
  }

  /**
   * Google Sports / News RSS feed queries for Indian sporting events.
   * GATED (v1.3.44): findings are filed as unconfirmed signals only. The
   * previous behaviour — appending the link to the event's source_urls and
   * upgrading verification_status — wrote unverified leads straight into
   * public data and is removed.
   */
  private async syncFromGoogleSportsRSS(): Promise<{ discovered: number; updated: number }> {
    const RSS_QUERIES = [
      {
        url: "https://news.google.com/rss/search?q=India+national+championship+2026+sport&hl=en-IN&gl=IN&ceid=IN:en",
        name: "Google News - National Championships 2026"
      },
      {
        url: "https://news.google.com/rss/search?q=marathon+India+2026+schedule&hl=en-IN&gl=IN&ceid=IN:en",
        name: "Google News - Marathon & Endurance 2026"
      },
      {
        url: "https://news.google.com/rss/search?q=Khelo+India+2026+schedule&hl=en-IN&gl=IN&ceid=IN:en",
        name: "Google News - Khelo India 2026"
      },
      {
        url: "https://news.google.com/rss/search?q=chess+tournament+India+2026&hl=en-IN&gl=IN&ceid=IN:en",
        name: "Google News - Chess Tournaments 2026"
      },
      {
        url: "https://news.google.com/rss/search?q=HYROX+IRONMAN+India+2026&hl=en-IN&gl=IN&ceid=IN:en",
        name: "Google News - HYROX & IRONMAN 2026"
      }
    ];

    let discovered = 0;
    let updated = 0;

    for (const query of RSS_QUERIES) {
      try {
        const res = await fetchFeedSafely(query.url, query.name, 8000);
        if (!res.ok || res.itemBlocks.length === 0) continue;

        for (const block of res.itemBlocks.slice(0, 15)) {
          const itemText = block[0];
          const titleMatch = itemText.match(/<title>([\s\S]*?)<\/title>/i);
          const linkMatch = itemText.match(/<link>([\s\S]*?)<\/link>/i);
          const pubDateMatch = itemText.match(/<pubDate>([\s\S]*?)<\/pubDate>/i);

          const title = cleanText(titleMatch ? titleMatch[1] : "");
          const link = cleanText(linkMatch ? linkMatch[1] : "");
          const pubDate = pubDateMatch ? pubDateMatch[1] : new Date().toISOString();

          if (!title || !title.toLowerCase().includes("2026")) continue;

          discovered++;

          // Gated (v1.3.44): a news mention is a lead, not verification.
          // File it as an unconfirmed signal; the weekly watcher may
          // corroborate it later. No event record is touched here.
          // One lead per headline, attached to the single best-matching
          // event (by distinctive name words) — filing one per event that
          // merely shares generic words would flood the signals list.
          const existingList = eventsStorage.list({ limit: 1000 }).items;
          let best: { ev: (typeof existingList)[number]; score: number } | null = null;
          for (const ev of existingList) {
            const keywords = this.distinctiveKeywords(ev.event_name);
            if (!keywords.length) continue;
            const score = keywords.filter((k) => title.toLowerCase().includes(k)).length;
            if (score >= 2 && (!best || score > best.score)) best = { ev, score };
          }
          if (best) {
            this.fileLeadSignal(
              best.ev.event_id,
              "rss_mention",
              title,
              link || query.url,
              `Google News mention (${query.name}): "${title}" — published ${pubDate}. Uncorroborated lead; check the event's official source before acting.`,
            );
          } else {
            this.fileLeadSignal(
              null,
              "new_event",
              title,
              link || query.url,
              `Google News mention with no matching event in the database (${query.name}): "${title}" — published ${pubDate}. Possible new event; needs an official source before it can be proposed.`,
            );
          }
        }
      } catch (err: any) {
        console.warn(`[events-sync] RSS feed error for ${query.name}:`, err?.message || err);
      }
    }

    return { discovered, updated };
  }

  /**
   * MediaWiki API - Query 2026 in Indian Sport & Federation Schedules.
   * GATED (v1.3.44): findings are filed as unconfirmed signals only. The
   * previous behaviour — appending Wikipedia links and upgrading
   * verification_status to CROSS-VERIFIED — is removed for the same reason
   * as the RSS gate above.
   */
  private async syncFromWikipedia(): Promise<{ discovered: number; updated: number }> {
    let discovered = 0;
    let updated = 0;

    try {
      const endpoint = "https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=2026+in+Indian+sport+championship&format=json&origin=*";
      const result = await fetchJsonSafely<any>(endpoint, { timeoutMs: 8000 });

      if (result && result.ok && result.data && result.data.query && Array.isArray(result.data.query.search)) {
        for (const item of result.data.query.search.slice(0, 10)) {
          discovered++;
          const title = item.title;
          const snippet = item.snippet;

          // Gated (v1.3.44): a Wikipedia mention is a lead, not verification.
          // Same discipline as the RSS gate: one lead per hit, attached to
          // the single best-matching event by distinctive name words. (The
          // old code matched on sport alone, which would attach every
          // cricket hit to every cricket event.)
          const existingList = eventsStorage.list({ limit: 1000 }).items;
          const haystack = `${title} ${snippet}`.toLowerCase();
          let best: { ev: (typeof existingList)[number]; score: number } | null = null;
          for (const ev of existingList) {
            const keywords = this.distinctiveKeywords(ev.event_name);
            if (!keywords.length) continue;
            const score = keywords.filter((k) => haystack.includes(k)).length;
            if (score >= 2 && (!best || score > best.score)) best = { ev, score };
          }
          const wikiUrl = `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`;
          if (best) {
            this.fileLeadSignal(
              best.ev.event_id,
              "wikipedia_mention",
              title,
              wikiUrl,
              `Wikipedia search hit for "${title}". Uncorroborated lead; an encyclopaedia mention alone never verifies a change.`,
            );
          } else {
            this.fileLeadSignal(
              null,
              "new_event",
              title,
              wikiUrl,
              `Wikipedia search hit with no matching event in the database: "${title}". Possible new event; needs an official source before it can be proposed.`,
            );
          }
        }
      }
    } catch (err: any) {
      console.warn("[events-sync] Wikipedia query error:", err?.message || err);
    }

    return { discovered, updated };
  }
}

export const eventsSyncEngine = new EventsSyncEngine();
