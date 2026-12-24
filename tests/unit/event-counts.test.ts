/**
 * People counts tests (v1.3.45). Run against a throwaway database:
 * DATA_DIR is pointed at a fresh temp dir BEFORE any server module is
 * imported (dynamic imports), so the work tree's data.db is never touched.
 * The registration-override seed runs at module load, so the researched
 * closures (Kaveri, Monduro, …) are present in the test DB exactly as in
 * production.
 */
import { describe, it, expect, beforeAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "event-counts-test-"));
process.env.DATA_DIR = tmpDir;

let storage: typeof import("../../server/events-storage");
let overridesMod: typeof import("../../server/registration-overrides");
let mapVerifiedEvent: typeof import("../../scripts/import-verified-events-2026").mapVerifiedEvent;
let DB_PATH: string;
let UniversalSqlite: typeof import("../../server/storage").UniversalSqlite;

const TODAY = "2026-11-09";

const baseEvent = (over: Record<string, unknown> = {}) => ({
  event_id: "v-263",
  event_name: "Chandigarh Half Marathon 2026",
  official_event_name: "Chandigarh Half Marathon 2026",
  sport: "Athletics",
  discipline: null,
  sport_category: "Marathon & Endurance",
  event_type: "Marathon",
  competition_level: "National",
  gender_category: "Open",
  age_category: "Open",
  para_sport: 0,
  international_or_domestic: "Domestic",
  start_date: "2026-11-15",
  end_date: "2026-11-15",
  date_precision: "EXACT",
  date_status: "CONFIRMED",
  country: "India",
  state_or_union_territory: "Chandigarh",
  city: "Chandigarh",
  district: null,
  venue: "Chandigarh Club",
  venue_address: null,
  latitude: 30.73,
  longitude: 76.78,
  organizer: "Run & Thrive",
  governing_federation: "Athletics Federation of India",
  event_description: "Test event",
  competition_format: null,
  registration_url: "https://sportifi.example/chandigarh",
  official_event_url: "https://sportifi.example/chandigarh",
  source_urls: JSON.stringify(["https://sportifi.example/chandigarh"]),
  verification_status: "CROSS-VERIFIED",
  last_verified_at: "2026-11-07T00:00:00.000Z",
  event_status: "UPCOMING",
  price_or_registration_fee: "₹800",
  registration_deadline: null,
  follow_or_participate: "participate",
  recurring_event: 1,
  expected_participants: null,
  national_or_international_significance: null,
  data_completeness: 1.0,
  last_updated_at: "2026-11-07T00:00:00.000Z",
  ...over,
});

const VISITOR_A = "11111111-1111-4111-8111-111111111111";
const VISITOR_B = "22222222-2222-4222-8222-222222222222";

beforeAll(async () => {
  storage = await import("../../server/events-storage");
  overridesMod = await import("../../server/registration-overrides");
  ({ mapVerifiedEvent } = await import("../../scripts/import-verified-events-2026"));
  ({ DB_PATH, UniversalSqlite } = await import("../../server/storage"));
});

describe("todayIst", () => {
  it("returns YYYY-MM-DD in Asia/Kolkata, not UTC", () => {
    // 20:00 UTC on 8 Nov is 01:30 IST on 9 Nov.
    expect(overridesMod.todayIst(new Date("2026-11-08T20:00:00Z"))).toBe("2026-11-09");
    expect(overridesMod.todayIst(new Date("2026-11-09T04:30:00Z"))).toBe("2026-11-09");
    expect(overridesMod.todayIst()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("going rule (pure)", () => {
  const ev = (over: Record<string, unknown> = {}) => ({
    follow_or_participate: "participate",
    event_status: "UPCOMING",
    start_date: "2026-11-15",
    end_date: "2026-11-15",
    registration_deadline: null,
    ...over,
  });
  // Lazy: overridesMod is populated by beforeAll, after this block is collected.
  const rule = (...args: Parameters<typeof overridesMod.isGoingAllowedForEvent>) =>
    overridesMod.isGoingAllowedForEvent(...args);

  it("allows a genuinely open Participate event", () => {
    expect(rule(ev(), null, TODAY)).toEqual({ allowed: true, reason: "open" });
  });
  it("refuses a Follow-only event however open its entries are", () => {
    expect(rule(ev({ follow_or_participate: "follow" }), null, TODAY).allowed).toBe(false);
    expect(rule(ev({ follow_or_participate: "follow" }), null, TODAY).reason).toBe("not_participate");
    expect(rule(ev({ follow_or_participate: null }), null, TODAY).allowed).toBe(false);
  });
  it("refuses completed, postponed, cancelled and ended events", () => {
    expect(rule(ev({ event_status: "COMPLETED" }), null, TODAY).reason).toBe("completed");
    expect(rule(ev({ event_status: "POSTPONED" }), null, TODAY).reason).toBe("postponed_or_cancelled");
    expect(rule(ev({ event_status: "CANCELLED" }), null, TODAY).reason).toBe("postponed_or_cancelled");
    expect(rule(ev({ end_date: "2026-11-01" }), null, TODAY).reason).toBe("ended");
  });
  it("refuses when the registration deadline has passed", () => {
    expect(rule(ev({ registration_deadline: "2026-10-31" }), null, TODAY)).toEqual({
      allowed: false,
      reason: "deadline_passed",
    });
    // Deadline today is still open.
    expect(rule(ev({ registration_deadline: TODAY }), null, TODAY).allowed).toBe(true);
  });
  it("refuses every seeded closure, even with no deadline", () => {
    for (const o of overridesMod.REGISTRATION_OVERRIDE_SEED.filter((s) => s.status === "closed")) {
      const out = rule(ev(), o, TODAY);
      expect(out, o.event_id).toEqual({ allowed: false, reason: "override_closed" });
    }
  });
  it("honours the corrected chess deadlines (open until 22 Nov, closed after)", () => {
    const chess = overridesMod.REGISTRATION_OVERRIDE_SEED.find((s) => s.event_id === "v-288")!;
    expect(chess.status).toBe("open");
    expect(chess.deadline).toBe("2026-11-22");
    // National Chess runs 29 Nov-9 Dec, so it has not ended on 22 Nov.
    const chessEv = ev({ start_date: "2026-11-29", end_date: "2026-12-09" });
    expect(rule(chessEv, chess, "2026-11-09").allowed).toBe(true);
    expect(rule(chessEv, chess, "2026-11-22").allowed).toBe(true);
    expect(rule(chessEv, chess, "2026-11-23")).toEqual({ allowed: false, reason: "deadline_passed" });
    const women = overridesMod.REGISTRATION_OVERRIDE_SEED.find((s) => s.event_id === "v-289")!;
    expect(women.deadline).toBe("2026-11-22");
    expect(rule(ev({ start_date: "2026-11-30", end_date: "2026-12-10" }), women, "2026-11-09").allowed).toBe(true);
  });
  it("the seed is exactly the 11 researched rows", () => {
    const ids = overridesMod.REGISTRATION_OVERRIDE_SEED.map((s) => s.event_id).sort();
    expect(ids).toEqual(
      ["v-252", "v-253", "v-265", "v-266", "v-270", "v-277", "v-281", "v-288", "v-289", "v-302", "v-322"].sort(),
    );
    expect(overridesMod.REGISTRATION_OVERRIDE_SEED.filter((s) => s.status === "closed")).toHaveLength(9);
    expect(overridesMod.REGISTRATION_OVERRIDE_SEED.filter((s) => s.status === "open")).toHaveLength(2);
  });
});

describe("follow toggle + dedupe", () => {
  it("follow twice goes 0 -> 1 -> 0, and two visitors both count", () => {
    storage.eventsStorage.upsert(baseEvent() as any);
    expect(storage.eventsStorage.getEventCounts("v-263")).toEqual({ following: 0, going: 0 });
    expect(storage.eventsStorage.toggleFollow("v-263", VISITOR_A)).toEqual({ following: 1, following_by_you: true });
    expect(storage.eventsStorage.toggleFollow("v-263", VISITOR_A)).toEqual({ following: 0, following_by_you: false });
    storage.eventsStorage.toggleFollow("v-263", VISITOR_A);
    storage.eventsStorage.toggleFollow("v-263", VISITOR_B);
    expect(storage.eventsStorage.getEventCounts("v-263").following).toBe(2);
    expect(storage.eventsStorage.getVisitorStates("v-263", VISITOR_A)).toEqual({ following_by_you: true, going_by_you: false });
    expect(storage.eventsStorage.getVisitorStates("v-263", "33333333-3333-4333-8333-333333333333")).toEqual({
      following_by_you: false,
      going_by_you: false,
    });
  });

  it("the PRIMARY KEY dedupes: the same (event, visitor) cannot be inserted twice", async () => {
    const { sqlite } = await import("../../server/storage");
    storage.eventsStorage.upsert(baseEvent({ event_id: "v-999", event_name: "Dedupe Test" }) as any);
    sqlite.prepare("INSERT INTO event_follows (event_id, visitor_id) VALUES (?, ?)").run("v-999", VISITOR_A);
    expect(() =>
      sqlite.prepare("INSERT INTO event_follows (event_id, visitor_id) VALUES (?, ?)").run("v-999", VISITOR_A),
    ).toThrow();
    expect(storage.eventsStorage.getEventCounts("v-999").following).toBe(1);
  });
});

describe("going toggle + server-side enforcement", () => {
  it("allows going on an open event: 0 -> 1 -> 0, two visitors both count", () => {
    // Synthetic unprofiled id (v-263 gained a Batch 2 profile in
    // v4.0.12, so its Going is profile-gated closed at TODAY).
    storage.eventsStorage.upsert(baseEvent({ event_id: "v-995", event_name: "Open Entry Test" }) as any);
    expect(storage.eventsStorage.toggleGoing("v-995", VISITOR_A, TODAY)).toEqual({
      ok: true,
      going: 1,
      going_by_you: true,
    });
    expect(storage.eventsStorage.toggleGoing("v-995", VISITOR_A, TODAY)).toEqual({
      ok: true,
      going: 0,
      going_by_you: false,
    });
    storage.eventsStorage.toggleGoing("v-995", VISITOR_A, TODAY);
    storage.eventsStorage.toggleGoing("v-995", VISITOR_B, TODAY);
    expect(storage.eventsStorage.getEventCounts("v-995").going).toBe(2);
  });

  it("rejects going for Kaveri (profile-gated closed, v4.0.12; override also closed)", () => {
    storage.eventsStorage.upsert(
      baseEvent({
        event_id: "v-270",
        event_name: "Kaveri Trail Marathon 2026",
        start_date: "2026-11-22",
        end_date: "2026-11-22",
        registration_deadline: null,
      }) as any,
    );
    expect(storage.eventsStorage.getGoingEligibility("v-270", TODAY).allowed).toBe(false);
    // v4.0.12: the researched profile layer wins over the override
    // table in the going rule, so the reason is profile_closed.
    expect(storage.eventsStorage.getGoingEligibility("v-270", TODAY).reason).toBe("profile_closed");
    const out = storage.eventsStorage.toggleGoing("v-270", VISITOR_A, TODAY);
    expect(out.ok).toBe(false);
    expect(out.reason).toBe("profile_closed"); // v4.0.12
    expect(storage.eventsStorage.getEventCounts("v-270").going).toBe(0);
  });

  it("rejects going for Goa Swimathon (profile-gated closed, v4.0.12; deadline also passed)", () => {
    storage.eventsStorage.upsert(
      baseEvent({
        event_id: "v-259",
        event_name: "Goa Swimathon 2026",
        start_date: "2026-11-14",
        end_date: "2026-11-15",
        registration_deadline: "2026-10-31",
      }) as any,
    );
    const out = storage.eventsStorage.toggleGoing("v-259", VISITOR_A, TODAY);
    expect(out.ok).toBe(false);
    expect(out.reason).toBe("profile_closed"); // v4.0.12: profile layer wins over the passed 31 Oct deadline
  });

  it("rejects going for a Follow-only event (Syed Modi pattern)", () => {
    storage.eventsStorage.upsert(
      baseEvent({
        event_id: "v-272",
        event_name: "Syed Modi India International 2026",
        follow_or_participate: "follow",
        start_date: "2026-11-24",
        end_date: "2026-11-29",
      }) as any,
    );
    expect(storage.eventsStorage.toggleGoing("v-272", VISITOR_A, TODAY).ok).toBe(false);
    // …but following it is fine.
    expect(storage.eventsStorage.toggleFollow("v-272", VISITOR_A).following_by_you).toBe(true);
  });

  it("un-marking going is always allowed, even after entries close", () => {
    // Synthetic unprofiled id (v-300 gained a Batch 0 profile in
    // v4.0.4, so its Going is profile-gated from the start).
    storage.eventsStorage.upsert(baseEvent({ event_id: "v-998", event_name: "Closes Mid-Test" }) as any);
    expect(storage.eventsStorage.toggleGoing("v-998", VISITOR_A, TODAY).ok).toBe(true);
    // Entries close: the deadline moves into the past.
    storage.eventsStorage.upsert(
      baseEvent({ event_id: "v-998", event_name: "Closes Mid-Test", registration_deadline: "2026-11-01" }) as any,
    );
    expect(storage.eventsStorage.getGoingEligibility("v-998", TODAY).allowed).toBe(false);
    const out = storage.eventsStorage.toggleGoing("v-998", VISITOR_A, TODAY);
    expect(out).toEqual({ ok: true, going: 0, going_by_you: false });
  });
});

describe("counts payload + batch + persistence", () => {
  it("getCountsForVisitor returns counts, own state and going eligibility together", () => {
    // Synthetic unprofiled id (v-301 gained a Batch 1 profile in
    // v4.0.7, so its Going is profile-gated).
    storage.eventsStorage.upsert(baseEvent({ event_id: "v-996", event_name: "Payload Test" }) as any);
    storage.eventsStorage.toggleFollow("v-996", VISITOR_A);
    storage.eventsStorage.toggleFollow("v-996", VISITOR_B);
    storage.eventsStorage.toggleGoing("v-996", VISITOR_A, TODAY);
    storage.eventsStorage.toggleGoing("v-996", VISITOR_B, TODAY);
    const before = storage.eventsStorage.getCountsForVisitor("v-996", VISITOR_A, TODAY);
    expect(before).toMatchObject({
      event_id: "v-996",
      following: 2,
      going: 2,
      following_by_you: true,
      going_by_you: true,
      going_allowed: true,
    });
    const anon = storage.eventsStorage.getCountsForVisitor("v-996", null, TODAY);
    expect(anon.following_by_you).toBe(false);
    expect(anon.going_by_you).toBe(false);
    expect(anon.following).toBe(2);
  });

  it("batch counts cover several events at once", () => {
    storage.eventsStorage.upsert(baseEvent({ event_id: "v-310", event_name: "Batch A" }) as any);
    storage.eventsStorage.upsert(baseEvent({ event_id: "v-311", event_name: "Batch B" }) as any);
    storage.eventsStorage.toggleFollow("v-310", VISITOR_A);
    storage.eventsStorage.toggleGoing("v-310", VISITOR_A, TODAY);
    storage.eventsStorage.toggleGoing("v-310", VISITOR_B, TODAY);
    const batch = storage.eventsStorage.getEventCountsBatch(["v-310", "v-311", "no-such-event"]);
    expect(batch["v-310"]).toEqual({ following: 1, going: 2 });
    expect(batch["v-311"]).toEqual({ following: 0, going: 0 });
    expect(batch["no-such-event"]).toEqual({ following: 0, going: 0 });
  });

  it("counts survive a restart: a fresh connection to the same DB file sees them", () => {
    // Synthetic unprofiled id (v-312 gained a Batch 0 profile in
    // v4.0.4, so its Going is profile-gated).
    storage.eventsStorage.upsert(baseEvent({ event_id: "v-997", event_name: "Restart Test" }) as any);
    storage.eventsStorage.toggleFollow("v-997", VISITOR_A);
    storage.eventsStorage.toggleFollow("v-997", VISITOR_B);
    storage.eventsStorage.toggleGoing("v-997", VISITOR_A, TODAY);
    const fresh = new UniversalSqlite(DB_PATH);
    const f = fresh.prepare("SELECT COUNT(*) as n FROM event_follows WHERE event_id = ?").get("v-997") as { n: number };
    const g = fresh.prepare("SELECT COUNT(*) as n FROM event_going WHERE event_id = ?").get("v-997") as { n: number };
    expect(Number(f.n)).toBe(2);
    expect(Number(g.n)).toBe(1);
  });

  it("the override seed is in the test DB (seeded on boot)", () => {
    const rows = storage.eventsStorage.listRegistrationOverrides();
    expect(rows).toHaveLength(11);
    const kaveri = rows.find((r) => r.event_id === "v-270")!;
    expect(kaveri.status).toBe("closed");
    expect(kaveri.source).toBe("https://kaveritrailmarathon.com/");
    const chess = rows.find((r) => r.event_id === "v-288")!;
    expect(chess.status).toBe("open");
    expect(chess.deadline).toBe("2026-11-22");
  });
});

describe("import maps follow_or_participate", () => {
  it("keeps follow / participate / both, and nulls anything else (fail closed)", () => {
    const log = {
      defaultedCoordinates: [],
      defaultedStateCity: [],
      defaultedDates: [],
      mappedGender: [],
      mappedCompleteness: [],
      unmappedFollowOrParticipate: [],
    };
    const raw = {
      event_id: "v-263",
      event_name: "Chandigarh Half Marathon 2026",
      sport: "Athletics",
      sport_category: "Marathon & Endurance",
      start_date: "2026-11-15",
      end_date: "2026-11-15",
      verification_status: "CROSS-VERIFIED",
      follow_or_participate: "participate",
    };
    expect(mapVerifiedEvent(raw, log).follow_or_participate).toBe("participate");
    expect(mapVerifiedEvent({ ...raw, follow_or_participate: "both" }, log).follow_or_participate).toBe("both");
    expect(mapVerifiedEvent({ ...raw, follow_or_participate: "follow" }, log).follow_or_participate).toBe("follow");
    expect(mapVerifiedEvent({ ...raw, follow_or_participate: "maybe" }, log).follow_or_participate).toBeNull();
    expect(mapVerifiedEvent({ ...raw, follow_or_participate: undefined }, log).follow_or_participate).toBeNull();
    expect(log.unmappedFollowOrParticipate).toHaveLength(2);
  });
});
