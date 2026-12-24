/**
 * v1.4.184 §1–§2 — the nine-state live model and the shared freshness label.
 *
 * The nine states are the union of the API enum (scheduled / live /
 * final / postponed, server/routes-live.ts) and the six display labels
 * (live / soon / underway / upcoming / tbc / done, pages/live.tsx).
 * No tenth state, no invented score, and nothing is ever labelled
 * LIVE — the "live" state displays as "On now" (B57).
 */
import { describe, it, expect } from "vitest";
import {
  LIVE_STATES,
  LIVE_STATE_META,
  STALE_THRESHOLD_MS,
  deriveBroadcastState,
  deriveFixtureState,
  freshnessLabel,
  guideStateFromString,
  isStale,
  liveStateLabel,
} from "@/lib/live-state";

describe("v1.4.184 — nine live states", () => {
  it("is exactly the nine states: the API enum plus the six display labels", () => {
    expect([...LIVE_STATES].sort()).toEqual(
      ["done", "final", "live", "postponed", "scheduled", "soon", "tbc", "underway", "upcoming"].sort(),
    );
    expect(LIVE_STATES).toHaveLength(9);
  });

  it("never labels anything LIVE — the live state displays as On now", () => {
    expect(liveStateLabel("live")).toBe("On now");
    for (const s of LIVE_STATES) {
      expect(LIVE_STATE_META[s].label).not.toMatch(/LIVE/);
    }
    expect(LIVE_STATE_META.underway.label).toBe("Under way");
    expect(LIVE_STATE_META.tbc.label).toBe("To be confirmed");
    expect(LIVE_STATE_META.done.label).toBe("Replays");
    expect(LIVE_STATE_META.final.label).toBe("Full time");
  });

  it("derives fixture states from the API status, scores and the IST date", () => {
    const f = (over: Record<string, unknown>) => ({
      status: "scheduled", date: "2026-12-20", time: "19:30",
      home_score: null, away_score: null, ...over,
    });
    expect(deriveFixtureState(f({ status: "live" }), "2026-12-07")).toBe("live");
    expect(deriveFixtureState(f({ status: "final" }), "2026-12-07")).toBe("final");
    expect(deriveFixtureState(f({ status: "postponed" }), "2026-12-07")).toBe("postponed");
    expect(deriveFixtureState(f({ home_score: 2, away_score: 1 }), "2026-12-07")).toBe("final");
    // Past fixture, no score published: the day is over ("final"), and
    // the row says "Result not published" — never an invented score.
    expect(deriveFixtureState(f({ date: "2026-12-01" }), "2026-12-07")).toBe("final");
    expect(deriveFixtureState(f({ date: "2026-12-07" }), "2026-12-07")).toBe("soon");
    expect(deriveFixtureState(f({ date: "2026-12-20" }), "2026-12-07")).toBe("scheduled");
  });

  it("reconciles the broadcast feed the B57 way (2026 Games done, ISL under way)", () => {
    const b = (over: Record<string, unknown>) => ({ status: "soon", tournament: "Something", event_title: "", ...over });
    expect(deriveBroadcastState(b({ status: "live" }))).toBe("live");
    expect(deriveBroadcastState(b({ tournament: "Asian Games 2026" }))).toBe("done");
    expect(deriveBroadcastState(b({ tournament: "Asian Para Games 2026" }))).toBe("done");
    expect(deriveBroadcastState(b({ tournament: "Indian Super League" }))).toBe("underway");
    expect(deriveBroadcastState(b({ tournament: "Pro Kabaddi League" }))).toBe("tbc");
  });

  it("maps guide status strings, defaulting unknown ones to tbc", () => {
    expect(guideStateFromString("underway")).toBe("underway");
    expect(guideStateFromString("done")).toBe("done");
    expect(guideStateFromString("bogus")).toBe("tbc");
    expect(guideStateFromString(null)).toBe("tbc");
    expect(guideStateFromString(undefined)).toBe("tbc");
  });
});

describe("v1.4.184 — freshnessLabel and the 15-minute stale threshold", () => {
  const NOW = new Date("2026-12-07T10:00:00+05:30").getTime();

  it("pins the threshold at 15 minutes", () => {
    expect(STALE_THRESHOLD_MS).toBe(15 * 60 * 1000);
  });

  it("labels fresh timestamps in minutes and hours", () => {
    expect(freshnessLabel(new Date(NOW - 20 * 1000).toISOString(), NOW)).toBe("Updated just now");
    expect(freshnessLabel(new Date(NOW - 60 * 1000).toISOString(), NOW)).toBe("Updated 1 min ago");
    expect(freshnessLabel(new Date(NOW - 5 * 60 * 1000).toISOString(), NOW)).toBe("Updated 5 min ago");
    expect(freshnessLabel(new Date(NOW - 60 * 60 * 1000).toISOString(), NOW)).toBe("Updated 1 hr ago");
    expect(freshnessLabel(new Date(NOW - 3 * 60 * 60 * 1000).toISOString(), NOW)).toBe("Updated 3 hrs ago");
  });

  it("dates anything older than a day, and never claims fresh data it cannot date", () => {
    expect(freshnessLabel(new Date(NOW - 2 * 24 * 60 * 60 * 1000).toISOString(), NOW)).toBe("Updated 5 Dec 2026");
    expect(freshnessLabel(null, NOW)).toBe("Freshness unknown");
    expect(freshnessLabel(undefined, NOW)).toBe("Freshness unknown");
    expect(freshnessLabel("not-a-date", NOW)).toBe("Freshness unknown");
  });

  it("isStale flips at the threshold, and unknown freshness counts as stale", () => {
    expect(isStale(new Date(NOW - 14 * 60 * 1000).toISOString(), NOW)).toBe(false);
    expect(isStale(new Date(NOW - 15 * 60 * 1000).toISOString(), NOW)).toBe(false);
    expect(isStale(new Date(NOW - 16 * 60 * 1000).toISOString(), NOW)).toBe(true);
    expect(isStale(null, NOW)).toBe(true);
    expect(isStale("garbage", NOW)).toBe(true);
  });
});
