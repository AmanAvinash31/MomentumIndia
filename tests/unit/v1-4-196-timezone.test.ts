/**
 * v1.4.196 — Match Centre timezone selector (IST / SGT / Local).
 *
 * The selector lives in the hero directly under the title (moved
 * there from beside the snapshot line in the final verification:
 * at the old spot it sat under the fixed gold FAB at scroll-0 on a
 * 390px phone) and re-renders every page time in the chosen zone,
 * persisting the choice in localStorage as mc-tz (same pattern as
 * mc-saved / mc-follow), default IST. The two real ISO instants on
 * the page are
 * the board snapshot as-of instant (2026-12-09T20:00:00+08:00) and
 * the Game 13 start (2026-12-10T19:30:00+05:30); everything else is
 * dates only or "time not published".
 *
 * SGT is IST + 2:30, so 7:30 pm IST is 10:00 pm SGT and the 8:00 pm
 * SGT snapshot is 5:30 pm IST. Tests run in Node (system zone UTC),
 * so the Local assertions are computed against the environment's own
 * zone rather than a hardcoded one.
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  BOARD_ITEMS,
  BOARD_SNAPSHOT_DATE,
  BOARD_SNAPSHOT_INSTANT,
  BOARD_SNAPSHOT_LABEL,
  WCC_LENS,
  WCC_GAME13_STARTS_AT,
  WCC_GAME14_STARTS_AT,
  answerBoardQuestion,
  boardResults,
  summariseBoard,
  wccGameLabel,
} from "../../client/src/lib/match-centre-board";
import {
  MC_TZ_KEY,
  DEFAULT_MC_ZONE,
  parseMcZone,
  loadMcZone,
  saveMcZone,
  formatMcTime,
  formatMcDate,
  formatMcDateTime,
  formatSnapshotLabel,
  formatFixtureTime,
  formatTimeInZone,
  fixtureFeedInstant,
  formatFixtureFeedTime,
  snapshotInstant,
} from "../../client/src/lib/match-centre-time";
import { buildSixDaySchedule } from "../../client/src/lib/match-centre-schedule";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const AGENT = () => read("client/src/pages/agent.tsx");

const GAME13 = "2026-12-10T19:30:00+05:30";
const SNAPSHOT = "2026-12-12T20:00:00+08:00"; // v4.0.11 // v1.4.202: snapshot moves 9 Dec -> 11 Dec (Game 13 final).

/** What the environment's own local zone renders for an instant (independent Intl call). */
function localTime(iso: string): string {
  const d = new Date(iso);
  const parts = new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).formatToParts(d);
  const v = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${v("hour")}:${v("minute")} ${v("dayPeriod")} ${v("timeZoneName")}`;
}

describe("v1.4.196 — timezone formatters render both real instants in every zone", () => {
  it("Game 13: 7:30 pm IST, 10:00 pm SGT (IST + 2:30), local time in the visitor zone", () => {
    expect(WCC_GAME13_STARTS_AT).toBe(GAME13);
    expect(formatFixtureTime(GAME13, "IST")).toBe("7:30 pm IST");
    expect(formatFixtureTime(GAME13, "SGT")).toBe("10:00 pm SGT");
    expect(formatFixtureTime(GAME13, "Local")).toBe(localTime(GAME13));
  });

  it("Game 14 carries the same published start time, one day later", () => {
    expect(WCC_GAME14_STARTS_AT).toBe("2026-12-11T19:30:00+05:30");
    expect(formatFixtureTime(WCC_GAME14_STARTS_AT, "IST")).toBe("7:30 pm IST");
    expect(formatFixtureTime(WCC_GAME14_STARTS_AT, "SGT")).toBe("10:00 pm SGT");
  });

  it("snapshot: 8:00 pm SGT as published, 5:30 pm IST, local time in the visitor zone", () => {
    expect(BOARD_SNAPSHOT_INSTANT).toBe(SNAPSHOT);
    expect(formatSnapshotLabel(SNAPSHOT, "SGT")).toBe("Sat 12 Dec 2026, 8:00 pm SGT"); // v4.0.11
    expect(formatSnapshotLabel(SNAPSHOT, "IST")).toBe("Sat 12 Dec 2026, 5:30 pm IST"); // v4.0.11
    expect(formatSnapshotLabel(SNAPSHOT, "Local")).toBe(`Sat 12 Dec 2026, ${localTime(SNAPSHOT)}`); // v4.0.11
  });

  it("the snapshot label also accepts the date-only form (documented 8:00 pm SGT as-of time)", () => {
    expect(BOARD_SNAPSHOT_DATE).toBe("2026-12-12"); // v4.0.11
    expect(snapshotInstant(BOARD_SNAPSHOT_DATE)).toBe(SNAPSHOT);
    expect(formatSnapshotLabel(BOARD_SNAPSHOT_DATE, "SGT")).toBe("Sat 12 Dec 2026, 8:00 pm SGT"); // v4.0.11
    expect(formatSnapshotLabel(BOARD_SNAPSHOT_DATE, "IST")).toBe("Sat 12 Dec 2026, 5:30 pm IST"); // v4.0.11
  });

  it("the snapshot is never a future fixture date", () => {
    expect(formatSnapshotLabel(SNAPSHOT, "IST")).not.toContain("10 Dec");
    expect(formatSnapshotLabel(SNAPSHOT, "SGT")).not.toContain("10 Dec");
    expect(formatSnapshotLabel(SNAPSHOT, "Local")).not.toContain("10 Dec");
  });

  it("a non-IST/SGT zone converts by its own offset (New York: 9:00 am)", () => {
    const ny = formatTimeInZone(GAME13, "America/New_York");
    expect(ny).toMatch(/^9:00 am /);
    expect(ny).not.toMatch(/IST|SGT/);
    expect(formatMcDate(GAME13, "IST")).toBe("10 Dec 2026");
    expect(formatMcDateTime(GAME13, "SGT")).toBe("Thu 10 Dec 2026, 10:00 pm SGT");
  });

  it("unparseable instants render as empty, never as an invented time", () => {
    expect(formatMcTime("not-a-date", "IST")).toBe("");
    expect(formatSnapshotLabel("not-a-date", "SGT")).toBe("");
    expect(formatFixtureTime("", "Local")).toBe("");
  });
});

describe("v1.4.196 — default is IST, choice persists in localStorage as mc-tz", () => {
  const realStorage = (globalThis as any).localStorage;
  let store: Record<string, string>;

  beforeEach(() => {
    store = {};
    (globalThis as any).localStorage = {
      getItem: (k: string) => (k in store ? store[k] : null),
      setItem: (k: string, v: string) => {
        store[k] = v;
      },
      removeItem: (k: string) => {
        delete store[k];
      },
    };
  });
  afterEach(() => {
    (globalThis as any).localStorage = realStorage;
  });

  it("defaults to IST with nothing stored, and rejects unknown stored values", () => {
    expect(DEFAULT_MC_ZONE).toBe("IST");
    expect(loadMcZone()).toBe("IST");
    expect(parseMcZone(null)).toBe("IST");
    expect(parseMcZone("GMT")).toBe("IST");
    expect(parseMcZone("IST")).toBe("IST");
    expect(parseMcZone("SGT")).toBe("SGT");
    expect(parseMcZone("Local")).toBe("Local");
  });

  it("saves and reloads the choice (round-trip), under the mc-tz key", () => {
    expect(MC_TZ_KEY).toBe("mc-tz");
    saveMcZone("SGT");
    expect(store["mc-tz"]).toBe("SGT");
    expect(loadMcZone()).toBe("SGT");
    saveMcZone("Local");
    expect(loadMcZone()).toBe("Local");
    saveMcZone("IST");
    expect(loadMcZone()).toBe("IST");
  });

  it("a missing localStorage never throws (falls back to IST)", () => {
    (globalThis as any).localStorage = undefined;
    expect(loadMcZone()).toBe("IST");
    expect(() => saveMcZone("SGT")).not.toThrow();
  });
});

describe("v1.4.196 — every board time converts through the selector", () => {
  it("the WCC lens labels are zone-aware; IST is byte-identical to the stored labels", () => {
    expect(wccGameLabel(13, "IST")).toBe(WCC_LENS.nextGame.label);
    expect(wccGameLabel(13, "IST")).toBe("Game 13 · Thu 10 Dec, 7:30 pm IST");
    expect(wccGameLabel(13, "SGT")).toBe("Game 13 · Thu 10 Dec, 10:00 pm SGT");
    expect(wccGameLabel(13, "Local")).toBe(`Game 13 · Thu 10 Dec, ${localTime(GAME13)}`);
    expect(wccGameLabel(14, "IST")).toBe("Game 14 · Fri 11 Dec, 7:30 pm IST, if needed");
    expect(wccGameLabel(14, "SGT")).toBe("Game 14 · Fri 11 Dec, 10:00 pm SGT, if needed");
    // The tiebreak was not needed: its label says so and its detail records the final.
    expect(WCC_LENS.tiebreak.label).toBe("Tiebreaks · Sat 12 Dec — not needed");
    expect(WCC_LENS.tiebreak.detail).toMatch(/No tiebreaks were played/);
  });

  it("the Game 13 time still converts from its published instant — now via the lens/panel, not a board card (v1.4.200)", () => {
    // The chess-g13 / bwf-finals board cards are gone with the
    // fixture cards; the Game 13 instant survives as
    // WCC_GAME13_STARTS_AT (lens + "Next six days" panel).
    expect(WCC_GAME13_STARTS_AT).toBe(GAME13);
    expect(formatFixtureTime(WCC_GAME13_STARTS_AT, "SGT")).toBe("10:00 pm SGT");
    expect(formatFixtureTime(WCC_GAME13_STARTS_AT, "IST")).toBe("7:30 pm IST");
    expect(BOARD_ITEMS.find((i) => i.id === "chess-g13")).toBeUndefined();
    expect(BOARD_ITEMS.find((i) => i.id === "bwf-finals")).toBeUndefined();
    expect(BOARD_ITEMS.every((i) => i.kind === "result")).toBe(true);
  });

  it("the next-six-days schedule converts from the WCC instants; only those two lines carry times", () => {
    // v1.4.199: the hardcoded NEXT_SIX_DAYS constant is deleted; the
    // schedule is built by buildSixDaySchedule and the timed lines are
    // the marquee WCC games' startsAt instants.
    const days = buildSixDaySchedule("2026-12-08", []);
    const withStarts = days.flatMap((d) => d.items.filter((i) => i.startsAt));
    expect(withStarts.length).toBe(2);
    expect(withStarts.map((i) => formatFixtureTime(i.startsAt!, "SGT"))).toEqual([
      "10:00 pm SGT",
      "10:00 pm SGT",
    ]);
    expect(withStarts.map((i) => formatFixtureTime(i.startsAt!, "IST"))).toEqual([
      "7:30 pm IST",
      "7:30 pm IST",
    ]);
    // No entry carries a stored IST rendering any more.
    expect(days.flatMap((d) => d.items).every((i) => i.time === undefined)).toBe(true);
  });

  it("the Game 13 answer is the final now — no time left to convert, so every zone returns the same text (v1.4.202)", () => {
    const final =
      "Game 13 was drawn in 69 moves in about five and a half hours on Thu 10 Dec — Sindarov takes the World Chess Championship 7.5–5.5, becoming the first Uzbek world champion. Game 14 was not played and no tiebreaks were needed.";
    expect(answerBoardQuestion("when is game 13")).toBe(final);
    expect(answerBoardQuestion("when is game 13", "SGT")).toBe(final);
    expect(answerBoardQuestion("when is game 13", "Local")).toBe(final);
    expect(answerBoardQuestion("what happened in game 12", "SGT")).toMatch(/7\.5–5\.5/);
    expect(answerBoardQuestion("plan my watching this week", "SGT")).toMatch(/7\.5–5\.5/);
    expect(answerBoardQuestion("what is the biggest story", "SGT")).toMatch(/Sindarov drew Game 13 in 69 moves/);
    expect(answerBoardQuestion("who will win the next World Cup?", "SGT")).toBeNull();
  });

  it("the view summary states the final now — no Game 13 time left to convert (v1.4.202); the fixture sentence is gone (v1.4.200)", () => {
    const summary = summariseBoard(boardResults(BOARD_ITEMS), "SGT");
    expect(summary).toMatch(/Sindarov drew Game 13 in 69 moves to take the World Chess Championship 7\.5–5\.5/);
    expect(summariseBoard(boardResults(BOARD_ITEMS), "IST")).toMatch(/Sindarov drew Game 13 in 69 moves to take the World Chess Championship 7\.5–5\.5/);
    expect(summary).not.toMatch(/7:30 pm IST|10:00 pm SGT/);
    expect(summary).not.toMatch(/Also on the board/);
    expect(summary).not.toMatch(/No fixtures are listed/);
    expect(summariseBoard([])).toBe("There is nothing in this view to summarise.");
  });

  it("the fixtures-feed wall time derives its instant from date + IST time", () => {
    expect(fixtureFeedInstant("2026-12-10", "19:30")).toBe("2026-12-10T19:30:00+05:30");
    expect(formatFixtureFeedTime("2026-12-10", "19:30", "SGT")).toBe("10:00 pm SGT");
    expect(formatFixtureFeedTime("2026-12-10", "19:30", "IST")).toBe("7:30 pm IST");
    expect(fixtureFeedInstant(undefined, "19:30")).toBeNull();
    expect(fixtureFeedInstant("2026-12-10", undefined)).toBeNull();
    expect(fixtureFeedInstant("2026-12-10", "7:30 pm")).toBeNull();
    expect(formatFixtureFeedTime(undefined, "19:30", "SGT")).toBe("");
  });

  it("the stored snapshot label itself is unchanged (the old SGT rendering stays the fallback)", () => {
    expect(BOARD_SNAPSHOT_LABEL).toBe("Sat 12 Dec 2026, 8:00 pm SGT"); // v4.0.11
    expect(formatSnapshotLabel(BOARD_SNAPSHOT_DATE, "SGT")).toBe(BOARD_SNAPSHOT_LABEL);
  });
});

describe("v1.4.196 — the selector is wired into the page", () => {
  it("agent.tsx imports the timezone lib + CSS and renders the segmented control in the hero", () => {
    const agent = AGENT();
    expect(agent).toContain(`import "./mc-timezone.css";`);
    expect(agent).toContain(`from "@/lib/match-centre-time"`);
    expect(agent).toContain(`loadMcZone`);
    expect(agent).toContain(`className="mc-tz"`);
    expect(agent).toContain(`aria-label="Timezone for times on this page"`);
    expect(agent).toContain(`(["IST", "SGT", "Local"] as McZone[])`);
    expect(agent).toContain(`aria-pressed={tz === z}`);
    expect(agent).toContain(`onClick={() => setTz(z)}`);
  });

  it("agent.tsx renders every page time through the selector (no hardcoded IST time left in a render path)", () => {
    const agent = AGENT();
    expect(agent).toContain(`Board snapshot: {formatSnapshotLabel(snapshotInstantValue, tz)}.`);
    // v1.4.202: the brief no longer renders a Game 13 time — the match is
    // over, so it states the finish instead.
    expect(agent).toContain(`<b>The finish.</b> Game 14 was not played and no tiebreaks were needed — Sindarov had already reached 7.5 points.`);
    expect(agent).toContain(`{wccGameLabel(13, tz)}`);
    expect(agent).toContain(`{wccGameLabel(14, tz)}`);
    expect(agent).toContain(`formatFixtureTime(it.startsAt, tz)`);
    expect(agent).toContain(`answerBoardQuestion(q, tz)`);
    expect(agent).toContain(`summariseBoard(filteredBoard, tz)`);
    expect(agent).toContain(`formatFixtureTime(it.startsAt, tz)`);
    expect(agent).toContain(`Board snapshot {formatSnapshotLabel(snapshotInstantValue, tz)}.`);
    expect(agent).toContain(`formatFixtureFeedTime(fx.date, fx.time, tz)`);
    expect(agent).toContain(`formatMcTime(item.published_at, tz)`);
    expect(agent).toContain(`formatMcDate(item.published_at, tz)`);
    // The absolute ingest instant renders beside each relative "Last checked".
    expect(agent).toContain('Last checked {newsData?.lastUpdated ? timeAgo(newsData.lastUpdated) : "—"}{lastCheckedAbs ? ` (${lastCheckedAbs})` : ""}');
    expect(agent).toContain('Last checked {timeAgo(lastIngest)}{lastCheckedAbs ? ` (${lastCheckedAbs})` : ""}.');
    expect(agent).toContain('Last updated {timeAgo(newsData.lastUpdated)}{lastCheckedAbs ? ` (${lastCheckedAbs})` : ""}');
    // A zone switch re-answers the last asked question and re-summarises
    // the current view — neither may go stale in the old zone.
    expect(agent).toContain(`const [askedQ, setAskedQ] = useState<string | null>(null);`);
    expect(agent).toContain(`setAskedQ(q);`);
    expect(agent).toContain(`const answer = answerBoardQuestion(askedQ, tz);`);
    expect(agent).toContain(`if (summary !== null) setSummary(summariseBoard(filteredBoard, tz));`);
    // No hardcoded clock time survives in a render path.
    expect(agent).not.toContain(`7:30 pm IST. Sindarov needs half a point`);
    expect(agent).not.toContain(`{WCC_LENS.nextGame.label}`);
    expect(agent).not.toContain(`{WCC_LENS.game14.label}`);
  });

  it("the selector CSS exists and uses the page's own theme tokens (no hardcoded colours)", () => {
    const css = read("client/src/pages/mc-timezone.css");
    expect(css).toContain(".mc-tz-btn[aria-pressed=\"true\"]");
    expect(css).toContain("var(--mc-green)");
    expect(css).toContain("var(--mc-text)");
    expect(css).toContain(":focus-visible");
  });
});
