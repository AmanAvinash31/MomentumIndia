import type { Express } from "express";
import { providerManager } from "./providers/manager";
import { calendarProvider } from "./providers/calendar";
import { wikipediaMedalsProvider } from "./providers/wikipedia-medals";
import { theSportsDbProvider } from "./providers/thesportsdb";
import { publicCache } from "./cache";

export function registerProviderRoutes(app: Express) {

  // Calendar: next 6 upcoming/live events
  app.get("/api/calendar/coming-up", publicCache(300, 900), (req, res) => {
    try {
      const limit = Math.min(Math.max(Number(req.query.limit) || 6, 1), 20);
      const comingUp = providerManager.getComingUp(limit);
      res.json({
        events: comingUp,
        source: "Wikidata & Wikipedia (CC BY-SA)",
        source_url: "https://www.wikidata.org",
        updated_at: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({ message: "Failed to fetch coming up events", error: err?.message });
    }
  });

  // Standings: Football (Indian Super League)
  app.get("/api/standings/football", publicCache(600, 1800), async (_req, res) => {
    try {
      const standings = await providerManager.getStandings();
      res.json(standings);
    } catch (err: any) {
      res.status(500).json({ message: "Failed to retrieve football standings", error: err?.message });
    }
  });

  // Public/Admin status of all providers
  app.get("/api/providers/status", (_req, res) => {
    res.json({
      providers: [
        {
          name: "Wikidata Entity API",
          feeds: "Event calendar dates (P580 start, P582 end)",
          schedule: "Daily at 04:00 IST",
          licence: "CC0 (Public Domain)",
          status: "Active",
          source_url: "https://www.wikidata.org",
        },
        {
          name: "Wikipedia MediaWiki API",
          feeds: "Medal tables (India + Top 10)",
          schedule: "Every 15 min (Live) / Every 6 hours (Ended)",
          licence: "CC BY-SA 4.0",
          status: "Active",
          source_url: "https://en.wikipedia.org",
        },
        {
          name: "TheSportsDB",
          feeds: "Indian Super League (ISL 4791) fixtures & standings",
          schedule: "Every 30 min on match days / 6 hours off-season",
          licence: "TheSportsDB Free API Terms",
          status: "Active",
          source_url: "https://www.thesportsdb.com",
        },
        {
          name: "GDELT DOC 2.0",
          feeds: "Global news headlines for major Indian sporting events",
          schedule: "Every 10 min",
          licence: "Open Data (GDELT Project)",
          status: "Active",
          source_url: "https://blog.gdeltproject.org/gdelt-doc-2-0-api-debuts/",
        },
        {
          name: "Official Portals (PKL, HIL, BCCI)",
          feeds: "Verified official websites, schedule links, and dispatches",
          schedule: "Real-time verified links (no unauthorized scraping)",
          licence: "Official Fair Attribution",
          status: "Active",
          source_url: "https://www.prokabaddi.com",
        },
      ],
      timestamp: new Date().toISOString(),
    });
  });
}
