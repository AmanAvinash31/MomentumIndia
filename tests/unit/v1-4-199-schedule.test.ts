/**
 * v1.4.199 — the "Next six days" panel is dynamic.
 *
 * Aman reported 10 Dec 2026 that the panel still said "Tue 8 Dec,
 * Today" / "Wed 9 Dec, Tomorrow": it rendered the hardcoded
 * NEXT_SIX_DAYS constant (six days from 8 Dec). The window is now
 * computed from the visitor's current IST date (day 0 "Today", day 1
 * "Tomorrow"), entries come from verified directory events plus the
 * explicit marquee Desk fixtures, and an empty day stays empty.
 *
 * The snapshot rule is untouched: the snapshot still derives from the
 * newest STORY date only (v1.4.198) — the window is the visitor's
 * date, the snapshot is the data's date.
 */
import { describe, it, expect } from "vitest";
import {
  sixDayWindow,
  buildSixDaySchedule,
  placeDirectoryEvent,
  dateRangeLabel,
  MARQUEE_SCHEDULE,
  eventPlace,
} from "../../client/src/lib/match-centre-schedule";
import { WCC_GAME13_STARTS_AT, WCC_GAME14_STARTS_AT } from "../../client/src/lib/match-centre-board";
import type { DirectoryEventInput } from "../../shared/events-directory";

/** Minimal verified directory event; fields not under test are blank. */
function ev(over: Partial<DirectoryEventInput>): DirectoryEventInput {
  return {
    event_id: "v-900",
    event_name: "Test Event",
    sport: "Test",
    sport_category: "",
    para_sport: 0,
    gender_category: null,
    start_date: "2026-12-10",
    end_date: "2026-12-10",
    date_status: "CONFIRMED",
    date_precision: "EXACT",
    event_status: "upcoming",
    city: "Pune",
    state_or_union_territory: "Maharashtra",
    venue: null,
    organizer: null,
    country: "India",
    registration_url: null,
    official_event_url: null,
    registration_deadline: null,
    verification_status: "CONFIRMED",
    competition_level: "National",
    latitude: null,
    longitude: null,
    price_or_registration_fee: null,
    ...over,
  } as DirectoryEventInput;
}

describe("v1.4.199 — the six-day window rolls with the visitor's date", () => {
  it("day 0 is today with 'Today', day 1 is 'Tomorrow', days 2–5 untagged", () => {
    const w = sixDayWindow("2026-12-10");
    expect(w.map((d) => d.date)).toEqual([
      "2026-12-10", "2026-12-11", "2026-12-12",
      "2026-12-13", "2026-12-14", "2026-12-15",
    ]);
    expect(w[0].tag).toBe("Today");
    expect(w[1].tag).toBe("Tomorrow");
    expect(w.slice(2).every((d) => d.tag === undefined)).toBe(true);
  });

  it("rolls forward: the window from 11 Dec starts 11 Dec, never 8 Dec", () => {
    expect(sixDayWindow("2026-12-11")[0]).toEqual({ date: "2026-12-11", tag: "Today" });
    expect(sixDayWindow("2026-12-11").map((d) => d.date)).not.toContain("2026-12-08");
    expect(sixDayWindow("2026-12-11").map((d) => d.date)).not.toContain("2026-12-09");
  });

  it("rolls across month and year boundaries (UTC math, no local drift)", () => {
    expect(sixDayWindow("2026-12-30").map((d) => d.date)).toEqual([
      "2026-12-30", "2026-12-31", "2027-01-01",
      "2027-01-02", "2027-01-03", "2027-01-04",
    ]);
    expect(sixDayWindow("2026-02-26").map((d) => d.date)).toEqual([
      "2026-02-26", "2026-02-27", "2026-02-28",
      "2026-03-01", "2026-03-02", "2026-03-03",
    ]);
  });

  it("the old static window is just the window from 8 Dec", () => {
    expect(sixDayWindow("2026-12-08").map((d) => d.date)).toEqual([
      "2026-12-08", "2026-12-09", "2026-12-10",
      "2026-12-11", "2026-12-12", "2026-12-13",
    ]);
  });
});

describe("v1.4.199 — date-range labels", () => {
  it("same month renders '9–12 Dec', cross-month '26 Jun–18 Jul'", () => {
    expect(dateRangeLabel("2026-12-09", "2026-12-12")).toBe("9–12 Dec");
    expect(dateRangeLabel("2026-06-26", "2026-07-18")).toBe("26 Jun–18 Jul");
    expect(dateRangeLabel("2026-12-09", "2026-12-13")).toBe("9–13 Dec");
  });
});

describe("v1.4.199 — directory placement: each event appears exactly once", () => {
  const WS = "2026-12-08";
  const WE = "2026-12-13";

  it("multi-day event starting inside the window 'begins' on its start day", () => {
    const p = placeDirectoryEvent(
      ev({ event_id: "v-529", event_name: "36th Sub-Junior National Kabaddi Championship (Boys)", start_date: "2026-12-09", end_date: "2026-12-12", city: "Haridwar" }),
      WS, WE,
    );
    expect(p?.date).toBe("2026-12-09");
    expect(p?.entry.text).toBe("36th Sub-Junior National Kabaddi Championship (Boys) begins, Haridwar (9–12 Dec)");
    expect(p?.entry.eventId).toBe("v-529");
    expect(p?.entry.kind).toBe("directory");
  });

  it("single-day event inside the window renders plain, no verb, no range", () => {
    const p = placeDirectoryEvent(
      ev({ event_id: "v-305", event_name: "Bajaj Pune Marathon", start_date: "2026-12-13", end_date: "2026-12-13", city: "Pune" }),
      WS, WE,
    );
    expect(p?.date).toBe("2026-12-13");
    expect(p?.entry.text).toBe("Bajaj Pune Marathon, Pune");
  });

  it("event that started before the window 'ends' on its end day", () => {
    const p = placeDirectoryEvent(
      ev({ event_id: "v-288", event_name: "National Chess Championship", start_date: "2026-12-01", end_date: "2026-12-09", city: "Varanasi" }),
      WS, WE,
    );
    expect(p?.date).toBe("2026-12-09");
    expect(p?.entry.text).toBe("National Chess Championship ends, Varanasi");
  });

  it("event spanning the whole window 'continues' on day 0 only", () => {
    const p = placeDirectoryEvent(
      ev({ event_id: "v-290", event_name: "Prime Volleyball League Season 5", start_date: "2026-12-01", end_date: "2026-12-20", city: "Ahmedabad" }),
      WS, WE,
    );
    expect(p?.date).toBe("2026-12-08");
    expect(p?.entry.text).toBe("Prime Volleyball League Season 5 continues, Ahmedabad");
  });

  it("an event is placed once even when both its start and end sit inside the window", () => {
    const days = buildSixDaySchedule("2026-12-08", [
      ev({ event_id: "v-529", event_name: "Sub-Junior Kabaddi", start_date: "2026-12-09", end_date: "2026-12-12", city: "Haridwar" }),
    ], []);
    const hits = days.flatMap((d) => d.items).filter((i) => i.eventId === "v-529");
    expect(hits.length).toBe(1);
    expect(days[1].items.map((i) => i.text)).toContain("Sub-Junior Kabaddi begins, Haridwar (9–12 Dec)");
    expect(days[4].items.map((i) => i.text).join(" ")).not.toContain("Sub-Junior Kabaddi");
  });

  it("unverified events never appear", () => {
    for (const status of ["PARTIALLY VERIFIED", "UNCONFIRMED", "TENTATIVE"]) {
      expect(placeDirectoryEvent(ev({ verification_status: status }), WS, WE)).toBeNull();
    }
    expect(placeDirectoryEvent(ev({ verification_status: "CROSS-VERIFIED" }), WS, WE)).not.toBeNull();
  });

  it("TBA-dated events (no fixed start date, null dates) never appear", () => {
    expect(placeDirectoryEvent(
      ev({ event_id: "v-322", start_date: null, end_date: null, date_status: "TBA", date_precision: "MONTH" }),
      WS, WE,
    )).toBeNull();
    expect(placeDirectoryEvent(
      ev({ event_id: "v-323", start_date: "2026-12-10", end_date: "2026-12-10", date_status: "TBA", date_precision: "APPROXIMATE" }),
      WS, WE,
    )).toBeNull();
  });

  it("events entirely outside the window never appear", () => {
    expect(placeDirectoryEvent(ev({ start_date: "2026-12-01", end_date: "2026-12-05" }), WS, WE)).toBeNull();
    expect(placeDirectoryEvent(ev({ start_date: "2026-12-20", end_date: "2026-12-22" }), WS, WE)).toBeNull();
  });

  it("place falls back to state/UT then country, and omits it when none exists", () => {
    expect(eventPlace(ev({ city: "", state_or_union_territory: "Haryana" }))).toBe("Haryana");
    expect(eventPlace(ev({ city: "", state_or_union_territory: "", country: "Sri Lanka" }))).toBe("Sri Lanka");
    expect(eventPlace(ev({ city: "", state_or_union_territory: "", country: "" }))).toBe("");
    const p = placeDirectoryEvent(
      ev({ event_name: "Placeless Event", city: "", state_or_union_territory: "", country: "" }),
      WS, WE,
    );
    expect(p?.entry.text).toBe("Placeless Event");
  });

  it("directory entries within a day sort by (start_date, end_date, event_id)", () => {
    const days = buildSixDaySchedule("2026-12-08", [
      ev({ event_id: "v-999", event_name: "Late Start", start_date: "2026-12-09", end_date: "2026-12-09", city: "X" }),
      ev({ event_id: "v-100", event_name: "Early Long", start_date: "2026-12-01", end_date: "2026-12-09", city: "X" }),
      ev({ event_id: "v-101", event_name: "Early Short", start_date: "2026-12-05", end_date: "2026-12-09", city: "X" }),
    ], []);
    expect(days[1].items.map((i) => i.eventId)).toEqual(["v-100", "v-101", "v-999"]);
  });
});

describe("v1.4.199 — marquee Desk fixtures (not in the directory)", () => {
  it("Game 13 is on 10 Dec with its published start instant", () => {
    const days = buildSixDaySchedule("2026-12-10", [], MARQUEE_SCHEDULE);
    const g13 = days[0].items.find((i) => i.key === "mq:wcc-game-13");
    expect(g13?.text).toBe("World Chess Championship, Game 13 — Sindarov has White");
    expect(g13?.startsAt).toBe(WCC_GAME13_STARTS_AT);
    expect(g13?.kind).toBe("marquee");
    expect(g13?.eventId).toBeUndefined();
  });

  it("Game 14 is on 11 Dec, tiebreaks on 12 Dec, BWF final day on 13 Dec", () => {
    const days = buildSixDaySchedule("2026-12-08", [], MARQUEE_SCHEDULE);
    expect(days[3].items.find((i) => i.key === "mq:wcc-game-14")?.startsAt).toBe(WCC_GAME14_STARTS_AT);
    expect(days[3].items.find((i) => i.key === "mq:wcc-game-14")?.text).toBe("World Chess Championship, Game 14 — if needed");
    expect(days[4].items.find((i) => i.key === "mq:wcc-tiebreak")?.text).toContain("tiebreaks, if the match is 7–7");
    expect(days[5].items.find((i) => i.key === "mq:bwf-finals-final-day")?.text).toBe(
      "BWF World Tour Finals — final day of the 9–13 Dec window, Hangzhou",
    );
  });

  it("BWF begins 9 Dec and the WCC rest day is 9 Dec", () => {
    const days = buildSixDaySchedule("2026-12-08", [], MARQUEE_SCHEDULE);
    expect(days[1].items.find((i) => i.key === "mq:bwf-finals-begins")?.text).toContain("BWF World Tour Finals begin, Hangzhou (9–13 Dec)");
    expect(days[1].items.find((i) => i.key === "mq:wcc-rest-day")?.text).toBe("World Chess Championship — rest day, Geneva");
  });

  it("only the two WCC games carry a published time", () => {
    const withStarts = MARQUEE_SCHEDULE.filter((m) => m.startsAt);
    expect(withStarts.map((m) => m.key)).toEqual(["wcc-game-13", "wcc-game-14"]);
    expect(withStarts.map((m) => m.startsAt)).toEqual([WCC_GAME13_STARTS_AT, WCC_GAME14_STARTS_AT]);
  });

  it("marquee entries fall out of the window once their dates pass", () => {
    const days = buildSixDaySchedule("2026-12-20", [], MARQUEE_SCHEDULE);
    expect(days.flatMap((d) => d.items)).toEqual([]);
  });
});

describe("v1.4.199 — the built schedule", () => {
  it("marquee entries render first within a day, then directory entries", () => {
    const days = buildSixDaySchedule("2026-12-10", [
      ev({ event_id: "v-288", event_name: "National Chess Championship", start_date: "2026-12-01", end_date: "2026-12-10", city: "Varanasi" }),
    ]);
    expect(days[0].items[0].kind).toBe("marquee");
    expect(days[0].items[0].key).toBe("mq:wcc-game-13");
    expect(days[0].items[1].kind).toBe("directory");
    expect(days[0].items[1].text).toBe("National Chess Championship ends, Varanasi");
  });

  it("a day with no entries from either source keeps its row with no items — nothing invented", () => {
    const days = buildSixDaySchedule("2026-12-20", [], MARQUEE_SCHEDULE);
    expect(days.map((d) => d.date)).toEqual([
      "2026-12-20", "2026-12-21", "2026-12-22",
      "2026-12-23", "2026-12-24", "2026-12-25",
    ]);
    expect(days.every((d) => d.items.length === 0)).toBe(true);
    expect(days[0].tag).toBe("Today");
  });

  it("the window from 10 Dec carries the WCC games and no 8–9 Dec lines", () => {
    const days = buildSixDaySchedule("2026-12-10", []);
    const text = days.flatMap((d) => d.items.map((i) => i.text)).join(" ");
    expect(text).toContain("World Chess Championship, Game 13");
    expect(text).toContain("World Chess Championship, Game 14");
    expect(text).not.toContain("rest day");
    expect(text).not.toContain("BWF World Tour Finals begin");
  });
});
