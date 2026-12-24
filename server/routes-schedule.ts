/**
 * Schedule / leagues API (v1.4.188 §189.2).
 *
 * GET /api/schedule — fixtures grouped by IST date, with the spec's
 * filters (window today/tomorrow/week/all, sport, league, status).
 * GET /api/leagues — one card per league with real fixtures: next
 * fixture, latest result, sport, source freshness. Only leagues with
 * fixtures are listed; a league with no upcoming fixtures carries
 * the spec's "No upcoming fixtures in the current feed." note.
 * GET /api/leagues/:slug — one league, all its fixtures. A known
 * league with no fixtures yet returns 200 with an empty list and a
 * note (an honest empty state, not a stale shell); an unknown slug
 * is a 404.
 *
 * All three read the fixtures table through `live.allFixtures()` —
 * the same rows /api/fixtures serves, normalised at read time (see
 * server/schedule-data.ts). Freshness is the real ingest time
 * (ingested_at, falling back to created); request time is never
 * used as an update time. There is no confidence value for fixtures
 * anywhere in the tree, so none is invented — see schedule-data.ts.
 */
import type { Express } from "express";
import { live } from "./storage";
import { todayIst } from "../shared/time-ist";
import { COUNTDOWNS } from "../client/src/data/index";
import {
  buildScheduleResponse,
  buildLeaguesResponse,
  buildLeagueDetail,
  buildCountdownsResponse,
  parseScheduleWindow,
  isKnownLeagueSlug,
  normalizeLeagueSlug,
  type FixtureRow,
  type ScheduleQuery,
} from "./schedule-data";

const allFixtures = (): FixtureRow[] => live.allFixtures() as unknown as FixtureRow[];

export function registerScheduleRoutes(app: Express): void {
  app.get("/api/schedule", (req, res) => {
    try {
      const query: ScheduleQuery = {
        window: parseScheduleWindow(req.query.window),
        ...(typeof req.query.sport === "string" && req.query.sport ? { sport: req.query.sport } : {}),
        ...(typeof req.query.league === "string" && req.query.league ? { league: req.query.league } : {}),
        ...(typeof req.query.status === "string" && req.query.status ? { status: req.query.status } : {}),
      };
      res.set("Cache-Control", "no-cache");
      res.json(buildScheduleResponse(allFixtures(), query, todayIst()));
    } catch {
      res.status(500).json({ message: "Schedule is unavailable right now." });
    }
  });

  app.get("/api/leagues", (_req, res) => {
    try {
      res.set("Cache-Control", "no-cache");
      res.json(buildLeaguesResponse(allFixtures(), todayIst()));
    } catch {
      res.status(500).json({ message: "Leagues are unavailable right now." });
    }
  });

  app.get("/api/leagues/:slug", (req, res) => {
    try {
      const slug = normalizeLeagueSlug(req.params.slug);
      if (!isKnownLeagueSlug(slug)) {
        return res.status(404).json({ message: "Unknown league." });
      }
      res.set("Cache-Control", "no-cache");
      res.json(buildLeagueDetail(allFixtures(), slug, todayIst()));
    } catch {
      res.status(500).json({ message: "League is unavailable right now." });
    }
  });

  /* v1.4.189 (dataset validation #22): major-event countdowns
     with a server-computed lifecycle. The entries are the same
     COUNTDOWNS list the client renders (one source of truth for
     the event); the lifecycle (upcoming / ongoing / completed /
     tba) is computed from dates in server/schedule-data.ts, so a
     completed event — the Asian Para Games, 18–24 Oct 2026 — is
     completed, never upcoming at zero days. The Schedule page
     should render `upcoming` first and never count down to a
     completed entry. */
  app.get("/api/schedule/countdowns", (_req, res) => {
    try {
      res.set("Cache-Control", "no-cache");
      res.json(buildCountdownsResponse(COUNTDOWNS, todayIst()));
    } catch {
      res.status(500).json({ message: "Countdowns are unavailable right now." });
    }
  });
}
