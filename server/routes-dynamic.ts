import type { Express } from "express";
import {
  athletesStorage,
  broadcastStorage,
  fanInteractiveStorage,
  paralympicStorage,
  medalEditionsStorage,
  type StoredAthlete,
} from "./storage";
import { publicCache } from "./cache";
import { rosterProfileSlugForName } from "./seo";
import { freshnessLabel } from "../client/src/lib/live-state";
import { publicFail } from "./errors";
import { castVote, hashVoterIp } from "./poll-votes";
import { getManageSecret } from "./manage-token";
import { CANONICAL_TALLY } from "../client/src/lib/tally-api";
import { buildProvenance } from "../shared/provenance";
import { toIso8601Utc } from "../shared/time-ist";
import { editionCounts, scopedAthleteMedals, MEDAL_TOTAL_KINDS } from "./medal-scopes";
import { athletePhotoCredit } from "./athlete-photo-credits";
import { z } from "zod";

/**
 * v1.4.189 (#14): the newest stored time across a set of rows,
 * as ISO 8601 with timezone — the value endpoints report as
 * updatedAt. updated_at where a row carries it, else created_at
 * (quiz rows carry only created_at). Request time is never used:
 * when no row carries a stored time the caller omits updatedAt
 * instead of stamping the request.
 */
function storedTime(rows: { updated_at?: string | null; created_at?: string | null }[]): string | null {
  let best: string | null = null;
  for (const r of rows) {
    const t = toIso8601Utc(r.updated_at ?? r.created_at ?? null);
    if (t && (!best || t > best)) best = t;
  }
  return best;
}

/**
 * v1.4.189 (#4 / #9 / #10 / #11): one athlete, one shape, for
 * both the list and the profile endpoints. Medal totals are
 * qualified (athlete medal entries, never a bare "total medals"):
 * `total` stays as a backward-compatible alias — the client
 * profile page reads medals.G/S/B/total — beside the qualified
 * `athlete_medal_entries_total` and the scoped breakdown
 * computed from the career record. `photo` carries the verified
 * library credit where one exists, else null (credit-less, never
 * invented). updatedAt is the row's stored time, ISO 8601.
 */
function shapeAthlete(a: StoredAthlete) {
  let career: { games?: string | null; medal?: string | null }[] = [];
  let honours = [];
  let games = [];
  try { career = JSON.parse(a.career_json); } catch {}
  try { honours = JSON.parse(a.honours_json); } catch {}
  try { games = JSON.parse(a.games); } catch {}
  const g = a.medals_g || 0;
  const s = a.medals_s || 0;
  const b = a.medals_b || 0;
  const credit = athletePhotoCredit(a.slug);
  return {
    slug: a.slug,
    name: a.name,
    sport: a.sport,
    gender: a.gender,
    tagline: a.tagline,
    games,
    career,
    honours,
    isTeam: a.is_team === 1,
    featured: a.featured === 1,
    img: a.img_url || "/img/crowd.webp",
    bio: a.bio,
    medals: {
      G: g,
      S: s,
      B: b,
      total: g + s + b,
      athlete_medal_entries_total: g + s + b,
      medal_total_kind: MEDAL_TOTAL_KINDS.athleteEntries,
      scoped: scopedAthleteMedals(career, { G: g, S: s, B: b }),
    },
    photo: credit
      ? {
          credit: credit.credit,
          licence: credit.licence,
          attribution: credit.attribution,
          source: credit.source,
          file: credit.file,
          file_url: credit.file_url,
          needs_attribution: credit.needs_attribution,
        }
      : null,
    source: a.source,
    sourceUrl: a.source_url,
    updatedAt: toIso8601Utc(a.updated_at),
  };
}

export function registerDynamicRoutes(app: Express) {

  /**
   * Dynamic Paralympic telemetry
   */
  app.get("/api/paralympics", publicCache(10, 30), (_req, res) => {
    try {
      const list = paralympicStorage.list();
      const active = list.find((p) => p.year === 2026) || list[0];

      let topAthletes = [];
      let table = [];
      try {
        if (active?.top_athletes_json) topAthletes = JSON.parse(active.top_athletes_json);
        if (active?.table_json) table = JSON.parse(active.table_json);
      } catch {}
      // v1.4.144 (item 2): resolve each top athlete to their profile
      // page server-side — the client must never import the 2.2 MB
      // roster JSON. profileSlug is null where no (unambiguous) page
      // exists, and the page renders plain text then.
      topAthletes = topAthletes.map((a: any) => ({
        ...a,
        profileSlug: rosterProfileSlugForName(a?.name ?? "") ?? null,
      }));

      const telemetryUpdatedAt = storedTime(list);
      res.json({
        active: active ? {
          ...active,
          topAthletes,
          table,
        } : null,
        editions: list.map((p) => ({
          id: p.id,
          name: p.games_name,
          year: p.year,
          host: p.host,
          dates: p.dates,
          indiaRank: p.india_rank,
          gold: p.gold,
          silver: p.silver,
          bronze: p.bronze,
          total: p.total,
          source: p.source,
        })),
        /* v1.4.189 (#14): the stored telemetry time, not the
           request time. Omitted when no row carries one. */
        ...(telemetryUpdatedAt ? { telemetryTimestamp: telemetryUpdatedAt } : {}),
      });
    } catch (err: any) {
      res.status(500).json({ message: "Failed to retrieve paralympics telemetry", error: err?.message, status: "offline" });
    }
  });

  /**
   * Dynamic Athlete Directory & Profiles
   */
  app.get("/api/athletes", publicCache(10, 30), (req, res) => {
    try {
      const sport = typeof req.query.sport === "string" ? req.query.sport : undefined;
      const gender = typeof req.query.gender === "string" ? req.query.gender : undefined;
      const search = typeof req.query.q === "string" ? req.query.q : undefined;
      const featured = req.query.featured === "true" ? true : undefined;
      const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 200);
      const offset = Math.max(Number(req.query.offset) || 0, 0);

      const result = athletesStorage.list({ sport, gender, search, featured, limit, offset });

      const parsedAthletes = result.athletes.map(shapeAthlete);
      const listUpdatedAt = storedTime(result.athletes);

      res.json({
        athletes: parsedAthletes,
        total: result.total,
        limit,
        offset,
        source: "Momentum India Athlete Telemetry Database",
        ...(listUpdatedAt ? { updatedAt: listUpdatedAt } : {}),
      });
    } catch (err: any) {
      res.status(500).json({ message: "Failed to retrieve athletes", error: err?.message, status: "offline" });
    }
  });

  app.get("/api/athletes/:slug", publicCache(10, 30), (req, res) => {
    try {
      const slug = String(req.params.slug).toLowerCase();
      const a = athletesStorage.get(slug);
      if (!a) {
        return res.status(404).json({ message: "Athlete not found", status: "offline" });
      }

      res.json({
        athlete: shapeAthlete(a),
      });
    } catch (err: any) {
      res.status(500).json({ message: "Failed to retrieve athlete profile", error: err?.message, status: "offline" });
    }
  });

  /**
   * Live Broadcaster Guides & Streaming Telemetry
   */
  app.get("/api/watch/schedule", publicCache(10, 30), (req, res) => {
    try {
      const liveOnly = req.query.live === "true";
      const rawBroadcasts = broadcastStorage.list(liveOnly);
      const broadcasts = rawBroadcasts.map((b) => ({
        ...b,
        streaming_platform: b.stream_app,
        official_link: b.stream_url,
        time_window_ist: b.start_time_ist + (b.end_time_ist ? ` – ${b.end_time_ist}` : ""),
        status: b.is_live ? "live" : "soon",
      }));
      const updatedAt = storedTime(rawBroadcasts);
      res.json({
        broadcasts,
        source: "Official Broadcaster Schedules (Sony Sports, Star Sports, JioHotstar)",
        /* v1.4.189 (#14): the stored schedule time, not the
           request time. Omitted with the freshness label when no
           broadcast row carries one. */
        ...(updatedAt ? { updatedAt } : {}),
        /* v1.4.184 §2: the freshness label is the shared freshnessLabel
           (client/src/lib/live-state) — the Live Centre shows this
           exact string, so server and page can never disagree. */
        ...(updatedAt ? { freshness: freshnessLabel(updatedAt) } : {}),
      });
    } catch (err: any) {
      res.status(500).json({ message: "Failed to retrieve broadcast schedule", error: err?.message, status: "offline" });
    }
  });

  /**
   * Dynamic Fan Zone: Quizzes & Polls
   */
  app.get("/api/fan/quizzes", publicCache(10, 30), (_req, res) => {
    try {
      const questions = fanInteractiveStorage.getQuizRound(5);
      const parsed = questions.map((q) => {
        let options: string[] = [];
        try { options = JSON.parse(q.options_json); } catch {}
        return {
          id: q.id,
          sport: q.sport,
          question: q.question,
          options,
          answerIndex: q.answer_index,
          explanation: q.explanation,
          category: q.category,
        };
      });

      const quizUpdatedAt = storedTime(questions);
      res.json({
        round: parsed,
        source: "Momentum India Dynamic Sports Trivia Engine",
        /* v1.4.189 (#14): the newest stored question time, not
           the request time. Omitted when no row carries one. */
        ...(quizUpdatedAt ? { updatedAt: quizUpdatedAt } : {}),
      });
    } catch (err: any) {
      res.status(500).json({ message: "Failed to retrieve quiz round", error: err?.message, status: "offline" });
    }
  });

  app.get("/api/fan/polls", publicCache(10, 30), (_req, res) => {
    try {
      const polls = fanInteractiveStorage.listPolls("active");
      const parsed = polls.map((p) => {
        let options: string[] = [];
        let votes: Record<string, number> = {};
        try { options = JSON.parse(p.options_json); } catch {}
        try { votes = JSON.parse(p.votes_json); } catch {}
        // v1.3.41 fix: the Fan page reads topic/question/total_votes/
        // telemetry_source/updated_at, but this endpoint only returned
        // title/category/source/updatedAt — so question rendered blank
        // and total_votes.toLocaleString() threw, breaking the whole
        // Live Polls tab. Return the fields the client reads.
        const total_votes = Object.values(votes).reduce((a, b) => a + (Number(b) || 0), 0);
        return {
          id: p.id,
          title: p.title,
          topic: p.category,
          question: p.title,
          category: p.category,
          options,
          votes,
          total_votes,
          status: p.status,
          /* v1.4.189 (#24 / #26): this row is a real site poll
             (demo event polls are rendered client-side and never
             enter this payload), and its updated time is the last
             vote or poll edit — the stored updated_at, ISO 8601 —
             never the request time. */
          demo: false,
          updatedAt: toIso8601Utc(p.updated_at ?? p.created_at ?? null),
        };
      });

      const pollsUpdatedAt = storedTime(polls);
      res.json({
        count: parsed.length,
        /* v1.4.189 (#24): real and demo polls counted separately.
           active_real_polls is the DB active-poll count (2 on the
           shipped data: the LA 2028 and Sporting Nation polls).
           Demo event polls live only on the client (polls.tsx
           demoVotes) and are never counted as active polls here. */
        active_real_polls: parsed.length,
        demo_polls: 0,
        polls: parsed,
        source: "Momentum India Community Telemetry",
        telemetry_source: "Momentum India Community Telemetry",
        ...(pollsUpdatedAt ? { updatedAt: pollsUpdatedAt, updated_at: pollsUpdatedAt } : {}),
      });
    } catch (err: any) {
      res.status(500).json({ message: "Failed to retrieve polls", error: err?.message, status: "offline" });
    }
  });

  /* v1.4.185 §1.5 — one vote per IP per poll, option index
     validated against the poll's own options, closed polls
     rejected. The IP is stored only as a salted hash (poll_votes
     table); a repeat vote gets 409 and the count is untouched. */
  app.post("/api/fan/polls/:id/vote", (req, res) => {
    try {
      const id = parseInt(req.params.id, 10);
      const optionIndex = parseInt(req.body?.optionIndex, 10);
      if (isNaN(id) || isNaN(optionIndex)) {
        return res.status(400).json({ message: "Invalid poll vote selection" });
      }
      const poll = fanInteractiveStorage.getPoll(id);
      let options: string[] = [];
      try {
        options = JSON.parse(poll?.options_json || "[]");
      } catch {}
      const ip = req.ip ?? req.socket.remoteAddress ?? "?";
      const ipHash = hashVoterIp(ip, getManageSecret());
      const outcome = castVote(
        fanInteractiveStorage,
        poll && poll.id !== undefined ? { id: poll.id, status: poll.status, closes_at: poll.closes_at ?? null, options } : undefined,
        optionIndex,
        ipHash,
      );
      if (!outcome.ok) return res.status(outcome.status).json({ message: outcome.message });

      const updated = fanInteractiveStorage.getPoll(id);
      let votes = {};
      try { votes = JSON.parse(updated?.votes_json || "{}"); } catch {}
      /* v1.4.189 (#26): the poll's new last-vote time — the
         stored updated_at, never the request time. */
      res.json({ ok: true, votes, updatedAt: toIso8601Utc(updated?.updated_at ?? updated?.created_at ?? null) });
    } catch (err: any) {
      // §1.6: a public 500 carries a reference, never err.message.
      publicFail(res, 500, "Failed to record vote.", req);
    }
  });

  /**
   * Dynamic Medal Database Overview & History
   */
  app.get("/api/medals/overview", publicCache(10, 30), (_req, res) => {
    try {
      const allEditions = medalEditionsStorage.getAll();

      const oly = allEditions.filter((e) => e.games_type === "olympics");
      const cwg = allEditions.filter((e) => e.games_type === "commonwealth");
      const asian = allEditions.filter((e) => e.games_type === "asian-games");

      const sumMedals = (list: typeof allEditions) =>
        list.reduce(
          (acc, e) => ({
            gold: acc.gold + e.gold,
            silver: acc.silver + e.silver,
            bronze: acc.bronze + e.bronze,
            total: acc.total + e.total,
          }),
          { gold: 0, silver: 0, bronze: 0, total: 0 }
        );

      const olySum = sumMedals(oly);
      const cwgSum = sumMedals(cwg);
      const asianSum = sumMedals(asian);
      const grandSum = sumMedals(allEditions);

      /* v1.4.189: provenance. The per-edition rows are verified
         against the official archives (IOC / OCA / CGF), so a Games
         row whose stored total matches the pinned canonical split
         (tally-api.ts CANONICAL_TALLY — 41 / 864 / 602 = 1,507) is
         "verified". A row that does not match is "provisional" with
         a note naming the gap — today the Commonwealth editions
         table is missing the Glasgow 2026 rows, so it sums to 563
         against the canonical 602 (the known wrinkle from
         v1.4.158, still open with Aman; no cascade here). The
         top-level provenance carries the same source and the
         mismatch note, so the aggregate never presents as settled
         while a Games is under reconciliation. No verifiedAt: the
         editions table stores no verification date (updated_at is a
         row-write time, not a verification time), so none is
         claimed. */
      const MEDAL_SOURCE = "International Olympic Committee (IOC), OCA & CGF Official Archives";
      const canonicalByKey: Record<string, number> = {
        oly: CANONICAL_TALLY.olympics,
        asian: CANONICAL_TALLY.asianGames,
        cwg: CANONICAL_TALLY.commonwealthGames,
      };
      const rowProvenance = (key: string, name: string, total: number) => {
        const canonical = canonicalByKey[key];
        const match = total === canonical;
        return buildProvenance({
          source: MEDAL_SOURCE,
          confidence: match ? "verified" : "provisional",
          ...(match ? {} : { note: `${name} total is under reconciliation — stored ${total}, canonical ${canonical}.` }),
        });
      };
      const mismatchNotes = ([
        ["Olympic Games", "oly", olySum.total],
        ["Asian Games", "asian", asianSum.total],
        ["Commonwealth Games", "cwg", cwgSum.total],
      ] as [string, string, number][])
        .filter(([, key, total]) => total !== canonicalByKey[key])
        .map(([name, key, total]) => `${name} total is under reconciliation — stored ${total}, canonical ${canonicalByKey[key]}.`);
      const overviewProvenance = buildProvenance({
        source: MEDAL_SOURCE,
        confidence: mismatchNotes.length === 0 ? "verified" : "provisional",
        ...(mismatchNotes.length ? { note: mismatchNotes.join(" ") } : {}),
      });

      /* v1.4.189 (#3): edition counts, split four ways — held /
         participated / with medals / in dataset (see
         server/medal-scopes.ts for the definitions). The 21st
         Asian row is the 2030 Doha upcoming placeholder: it
         counts in editions_in_dataset only. */
      const olyEditions = editionCounts(oly);
      const cwgEditions = editionCounts(cwg);
      const asianEditions = editionCounts(asian);
      const grandEditions = {
        editions_held: olyEditions.editions_held + cwgEditions.editions_held + asianEditions.editions_held,
        editions_india_participated: olyEditions.editions_india_participated + cwgEditions.editions_india_participated + asianEditions.editions_india_participated,
        editions_with_medals: olyEditions.editions_with_medals + cwgEditions.editions_with_medals + asianEditions.editions_with_medals,
        editions_in_dataset: olyEditions.editions_in_dataset + cwgEditions.editions_in_dataset + asianEditions.editions_in_dataset,
      };
      const overviewUpdatedAt = storedTime(allEditions);

      res.json({
        /* v1.4.189 (#4): the grand total is qualified as a
           national event-medal total. total_medals stays as a
           backward-compatible alias — the medals page reads it
           (the homepage tally widget) — and per-row `total`
           stays for the same reason; the qualified field is the
           one new readers should use. */
        total_medals: grandSum.total,
        national_event_medal_total: grandSum.total,
        medal_total_kind: MEDAL_TOTAL_KINDS.nationalEvent,
        telemetry_source: MEDAL_SOURCE,
        ...(overviewUpdatedAt ? { updated_at: overviewUpdatedAt, updatedAt: overviewUpdatedAt } : {}),
        overview: [
          { key: "oly", name: "Olympic Games", slug: "olympics", gold: olySum.gold, silver: olySum.silver, bronze: olySum.bronze, total: olySum.total, national_event_medal_total: olySum.total, editions: olyEditions, sub: "Since Paris 1900, all at the Summer Games", provenance: rowProvenance("oly", "Olympic Games", olySum.total) },
          { key: "asian", name: "Asian Games", slug: "asian-games", gold: asianSum.gold, silver: asianSum.silver, bronze: asianSum.bronze, total: asianSum.total, national_event_medal_total: asianSum.total, editions: asianEditions, sub: "All-time since 1951, ranked 5th", provenance: rowProvenance("asian", "Asian Games", asianSum.total) },
          { key: "cwg", name: "Commonwealth Games", slug: "commonwealth", gold: cwgSum.gold, silver: cwgSum.silver, bronze: cwgSum.bronze, total: cwgSum.total, national_event_medal_total: cwgSum.total, editions: cwgEditions, sub: "19 Games since 1934, fourth all-time", provenance: rowProvenance("cwg", "Commonwealth Games", cwgSum.total) },
        ],
        totals: {
          olympics: olySum,
          commonwealth: cwgSum,
          asianGames: asianSum,
          grandTotal: grandSum,
        },
        counts: {
          olympicEditions: olyEditions.editions_in_dataset,
          cwgEditions: cwgEditions.editions_in_dataset,
          asianEditions: asianEditions.editions_in_dataset,
          editions: {
            olympics: olyEditions,
            commonwealth: cwgEditions,
            asianGames: asianEditions,
            grand: grandEditions,
          },
        },
        source: MEDAL_SOURCE,
        provenance: overviewProvenance,
      });
    } catch (err: any) {
      res.status(500).json({ message: "Failed to retrieve medals overview", error: err?.message, status: "offline" });
    }
  });

  app.get("/api/medals/history/:gamesType", publicCache(10, 30), (req, res) => {
    try {
      const raw = String(req.params.gamesType).toLowerCase();
      const type = raw === "asian" || raw === "asian-games" ? "asian-games" : raw === "oly" || raw === "olympics" ? "olympics" : raw === "cwg" || raw === "commonwealth" ? "commonwealth" : raw;
      const stored = medalEditionsStorage.listByType(type);

      const editions = stored.map(e => ({
        y: e.year,
        host: e.host,
        g: e.gold,
        s: e.silver,
        b: e.bronze,
        rank: e.rank ? (isNaN(+e.rank) ? e.rank : +e.rank) : undefined,
        ath: e.athletes_count ?? undefined,
        dnp: e.status === "dnp",
        upcoming: e.status === "upcoming",
        status: e.status,
        /* v1.4.189: per-edition provenance from the stored source
           columns (official archive per edition). No verifiedAt —
           the table stores no verification date. */
        provenance: buildProvenance({ source: e.source, sourceUrl: e.source_url, confidence: "verified" }),
      }));

      const historyUpdatedAt = storedTime(stored);
      res.json({
        gamesType: type,
        editions,
        count: editions.length,
        /* v1.4.189 (#3 / #4): the edition split for this Games,
           and the qualified kind of every total in this payload
           (national event-medal totals, one entry per medal
           event). `count` stays the row count (editions in the
           dataset, upcoming placeholders included). */
        edition_counts: editionCounts(stored),
        medal_total_kind: MEDAL_TOTAL_KINDS.nationalEvent,
        source: "Official Games Archives (IOC / OCA / CGF)",
        telemetry_source: "Official Games Archives (IOC / OCA / CGF)",
        ...(historyUpdatedAt ? { updatedAt: historyUpdatedAt, updated_at: historyUpdatedAt } : {}),
      });
    } catch (err: any) {
      res.status(500).json({ message: "Failed to retrieve medals history", error: err?.message, status: "offline" });
    }
  });
}
