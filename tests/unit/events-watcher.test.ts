/**
 * Events Watcher tests (v1.3.44). Run against a throwaway database:
 * DATA_DIR is pointed at a fresh temp dir BEFORE any server module is
 * imported (dynamic imports), so the work tree's data.db is never touched.
 */
import { describe, it, expect, beforeAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "watcher-test-"));
process.env.DATA_DIR = tmpDir;

let storage: typeof import("../../server/events-storage");
let watcherMod: typeof import("../../server/events-watcher");
let alertsMod: typeof import("../../server/event-alerts");
let mapVerifiedEvent: typeof import("../../scripts/import-verified-events-2026").mapVerifiedEvent;

const baseEvent = (over: Record<string, unknown> = {}) => ({
  event_id: "test-event-1",
  event_name: "Senior National Archery Championships 2026",
  official_event_name: "Senior National Archery Championships 2026",
  sport: "Archery",
  discipline: null,
  sport_category: "Olympic sports",
  event_type: "National Championship",
  competition_level: "National",
  gender_category: "Open",
  age_category: "Senior",
  para_sport: 0,
  international_or_domestic: "Domestic",
  start_date: "2026-11-11",
  end_date: "2026-11-18",
  date_precision: "EXACT",
  date_status: "CONFIRMED",
  country: "India",
  state_or_union_territory: "Meghalaya",
  city: "Shillong",
  district: null,
  venue: "Jawaharlal Nehru Stadium",
  venue_address: null,
  latitude: 25.57,
  longitude: 91.89,
  organizer: "Archery Association of India",
  governing_federation: "Archery Association of India",
  event_description: "Test event",
  competition_format: null,
  registration_url: "https://indianarchery.info/register",
  official_event_url: "https://indianarchery.info/calendar",
  source_urls: JSON.stringify(["https://indianarchery.info/calendar", "https://indianarchery.info/event/archery-2026"]),
  verification_status: "CROSS-VERIFIED",
  last_verified_at: "2026-11-07T00:00:00.000Z",
  event_status: "UPCOMING",
  price_or_registration_fee: "₹1,000",
  registration_deadline: "2026-10-31",
  recurring_event: 1,
  expected_participants: null,
  national_or_international_significance: null,
  data_completeness: 1.0,
  last_updated_at: "2026-11-07T00:00:00.000Z",
  ...over,
});

beforeAll(async () => {
  storage = await import("../../server/events-storage");
  watcherMod = await import("../../server/events-watcher");
  alertsMod = await import("../../server/event-alerts");
  ({ mapVerifiedEvent } = await import("../../scripts/import-verified-events-2026"));
});

describe("tidying and material comparison", () => {
  it("treats spelling, spacing, case and punctuation as the same value", () => {
    expect(watcherMod.tidyText("  New Delhi, India ")).toBe(watcherMod.tidyText("new delhi"));
    expect(watcherMod.normalizePlace("New Delhi")).toBe(watcherMod.normalizePlace("Delhi"));
    expect(watcherMod.normalizePlace("Bangalore")).toBe(watcherMod.normalizePlace("Bengaluru"));
    expect(watcherMod.valuesDiffer("city", "New Delhi", "Delhi")).toBe(false);
    expect(watcherMod.valuesDiffer("city", "New Delhi, India", "delhi")).toBe(false);
    expect(watcherMod.valuesDiffer("venue", "Jawaharlal Nehru Stadium ", "jawaharlal nehru stadium")).toBe(false);
  });

  it("compares dates as dates, not as text", () => {
    expect(watcherMod.parseDateLoose("24 Nov 2026")).toBe("2026-11-24");
    expect(watcherMod.parseDateLoose("November 24, 2026")).toBe("2026-11-24");
    expect(watcherMod.parseDateLoose("2026-11-24")).toBe("2026-11-24");
    expect(watcherMod.parseDateLoose("24th Nov 2026")).toBe("2026-11-24");
    expect(watcherMod.valuesDiffer("start_date", "2026-11-24", "24 November 2026")).toBe(false);
    expect(watcherMod.valuesDiffer("start_date", "2026-11-24", "25 November 2026")).toBe(true);
  });

  it("ignores formatting-only fee differences but catches real ones", () => {
    expect(watcherMod.valuesDiffer("price_or_registration_fee", "₹2,500", "Rs. 2500")).toBe(false);
    expect(watcherMod.valuesDiffer("price_or_registration_fee", "₹2,500", "₹3,000")).toBe(true);
  });

  it("only material fields produce changes", () => {
    const rec = baseEvent() as any;
    const changes = watcherMod.computeMaterialChanges(rec, {
      start_date: "2026-11-11",
      city: "Shillong",
      venue: "Jawaharlal Nehru Stadium",
    });
    expect(changes).toEqual([]);
    const real = watcherMod.computeMaterialChanges(rec, {
      start_date: "2026-11-12",
      end_date: "2026-11-19",
      venue: "SARC Ground",
    });
    expect(real.map((c) => c.field_name).sort()).toEqual(["end_date", "start_date", "venue"]);
    expect(real.find((c) => c.field_name === "start_date")?.old_value).toBe("2026-11-11");
  });

  it("extracts date ranges and status wording from page text", () => {
    expect(watcherMod.extractDatesFromText("The championships run 24–29 November 2026 in Lucknow." )).toEqual([
      { start: "2026-11-24", end: "2026-11-29" },
    ]);
    expect(watcherMod.extractStatusFromText("The event has been postponed to December.")).toBe("POSTPONED");
    expect(watcherMod.extractStatusFromText("The event is cancelled.")).toBe("CANCELLED");
    expect(watcherMod.extractStatusFromText("The event will go ahead as planned.")).toBeNull();
  });

  it("ranks cancellation above a date change in a grouped alert", () => {
    expect(watcherMod.classifyAlertType([
      { field_name: "start_date", alert_type: "date_change", old_value: "a", new_value: "b" },
      { field_name: "event_status", alert_type: "cancellation", old_value: "UPCOMING", new_value: "CANCELLED" },
    ])).toBe("cancellation");
  });

  it("classifies official and weak sources", () => {
    const rec = baseEvent() as any;
    expect(watcherMod.isOfficialSource("https://indianarchery.info/calendar", rec)).toBe(true);
    expect(watcherMod.isOfficialSource("https://sportsauthorityofindia.nic.in/calendar", rec)).toBe(true);
    expect(watcherMod.isOfficialSource("https://en.wikipedia.org/wiki/Archery", rec)).toBe(false);
    expect(watcherMod.isWeakSource("https://en.wikipedia.org/wiki/Archery")).toBe(true);
    expect(watcherMod.isWeakSource("https://indianarchery.info/calendar")).toBe(false);
  });
});

describe("alert storage, dedupe and dismissed-change memory", () => {
  it("creates, lists and counts pending alerts; one open alert per event", () => {
    const id = storage.eventsStorage.createAlert({
      event_id: "test-event-1", alert_type: "date_change", status: "pending",
      confidence: "high", evidence_status: "CROSS-VERIFIED",
      corroborating_source_url: "https://example.org/second",
      confirmed_on_refetch_at: new Date().toISOString(), group_key: "g1",
      field_name: "start_date", old_value: "2026-11-11", new_value: "2026-11-12",
      changes_json: JSON.stringify([{ field_name: "start_date", alert_type: "date_change", old_value: "2026-11-11", new_value: "2026-11-12" }]),
      proposed_record: null, source_url: "https://indianarchery.info/calendar",
      evidence: "test", source_checked_at: new Date().toISOString(),
      run_id: "watcher-1-test", run_number: 1, reviewed_by: null, reviewed_at: null,
      review_note: null, audit_log_id: null, expires_at: null,
    });
    expect(id).toBeGreaterThan(0);
    expect(storage.eventsStorage.countPendingAlerts()).toBe(1);
    expect(storage.eventsStorage.findPendingAlertForEvent("test-event-1")?.id).toBe(id);
    expect(storage.eventsStorage.listAlerts({ status: "pending" }).total).toBe(1);
  });

  it("remembers a dismissed change and expires stale alerts", () => {
    const alert = storage.eventsStorage.findPendingAlertForEvent("test-event-1")!;
    storage.eventsStorage.updateAlert(alert.id, { status: "dismissed", reviewed_by: "tester", reviewed_at: new Date().toISOString() });
    expect(storage.eventsStorage.findDismissedChange("test-event-1", "start_date", "2026-11-12")).toBeTruthy();
    expect(storage.eventsStorage.findDismissedChange("test-event-1", "start_date", "2026-11-13")).toBeFalsy();
    expect(storage.eventsStorage.countPendingAlerts()).toBe(0);
    const id2 = storage.eventsStorage.createAlert({
      event_id: "test-event-1", alert_type: "date_change", status: "pending",
      confidence: "medium", evidence_status: "CONFIRMED", corroborating_source_url: null,
      confirmed_on_refetch_at: null, group_key: "g2",
      field_name: "start_date", old_value: "2026-11-11", new_value: "2026-11-15",
      changes_json: JSON.stringify([{ field_name: "start_date", alert_type: "date_change", old_value: "2026-11-11", new_value: "2026-11-15" }]),
      proposed_record: null, source_url: "https://indianarchery.info/calendar",
      evidence: "test", source_checked_at: new Date().toISOString(),
      run_id: "watcher-2-test", run_number: 2, reviewed_by: null, reviewed_at: null,
      review_note: null, audit_log_id: null, expires_at: "2020-01-01T00:00:00.000Z",
    });
    expect(storage.eventsStorage.expireDueAlerts(new Date().toISOString())).toBe(1);
    expect(storage.eventsStorage.getAlert(id2)?.status).toBe("expired");
  });

  it("marks a source degraded after 3 failures and recovers on a clean fetch", () => {
    const url = "https://example.org/dead-calendar";
    expect(storage.eventsStorage.recordSourceFailure(url, "HTTP 500")).toBe("ok");
    expect(storage.eventsStorage.recordSourceFailure(url, "HTTP 500")).toBe("ok");
    expect(storage.eventsStorage.recordSourceFailure(url, "HTTP 500")).toBe("degraded");
    expect(storage.eventsStorage.getSourceHealth(url)?.state).toBe("degraded");
    storage.eventsStorage.recordSourceSuccess(url);
    expect(storage.eventsStorage.getSourceHealth(url)?.state).toBe("ok");
    expect(storage.eventsStorage.getSourceHealth(url)?.consecutive_failures).toBe(0);
  });

  it("inserts seed events only when missing and applies exactly the shown values", () => {
    const rec = baseEvent() as any;
    expect(storage.eventsStorage.insertEventIfMissing(rec)).toBe(true);
    expect(storage.eventsStorage.insertEventIfMissing(rec)).toBe(false);
    const ok = storage.eventsStorage.applyEventFieldChanges("test-event-1", [
      { field: "start_date", value: "2026-11-12" },
    ], "2026-11-08T00:00:00.000Z");
    expect(ok).toBe(true);
    expect(storage.eventsStorage.getById("test-event-1")?.start_date).toBe("2026-11-12");
    expect(storage.eventsStorage.getById("test-event-1")?.city).toBe("Shillong");
  });
});

describe("approve / dismiss decisions", () => {
  it("approves exactly the shown values, writes audit, and refuses a stale alert", () => {
    const actor = { username: "tester", role: "admin" };
    const id = storage.eventsStorage.createAlert({
      event_id: "test-event-1", alert_type: "date_change", status: "pending",
      confidence: "high", evidence_status: "CROSS-VERIFIED",
      corroborating_source_url: "https://example.org/second",
      confirmed_on_refetch_at: new Date().toISOString(), group_key: "g3",
      field_name: "end_date", old_value: "2026-11-18", new_value: "2026-11-19",
      changes_json: JSON.stringify([{ field_name: "end_date", alert_type: "date_change", old_value: "2026-11-18", new_value: "2026-11-19" }]),
      proposed_record: null, source_url: "https://indianarchery.info/calendar",
      evidence: "test", source_checked_at: new Date().toISOString(),
      run_id: "watcher-3-test", run_number: 3, reviewed_by: null, reviewed_at: null,
      review_note: null, audit_log_id: null, expires_at: null,
    });
    const out = alertsMod.approveEventAlert(id, actor, {});
    expect(out.alert.status).toBe("approved");
    expect(out.auditId).toBeGreaterThan(0);
    expect(storage.eventsStorage.getById("test-event-1")?.end_date).toBe("2026-11-19");
    // First decision wins: a second decision is refused.
    expect(() => alertsMod.approveEventAlert(id, actor, {})).toThrow(/already approved/);

    // Stale old value: record moved on, approval must refuse.
    const id2 = storage.eventsStorage.createAlert({
      event_id: "test-event-1", alert_type: "date_change", status: "pending",
      confidence: "high", evidence_status: "CONFIRMED", corroborating_source_url: null,
      confirmed_on_refetch_at: null, group_key: "g4",
      field_name: "end_date", old_value: "2026-11-18", new_value: "2026-11-20",
      changes_json: JSON.stringify([{ field_name: "end_date", alert_type: "date_change", old_value: "2026-11-18", new_value: "2026-11-20" }]),
      proposed_record: null, source_url: "https://indianarchery.info/calendar",
      evidence: "test", source_checked_at: new Date().toISOString(),
      run_id: "watcher-4-test", run_number: 4, reviewed_by: null, reviewed_at: null,
      review_note: null, audit_log_id: null, expires_at: null,
    });
    expect(() => alertsMod.approveEventAlert(id2, actor, {})).toThrow(/has changed since/);
    // Dismissal changes no record.
    const dismissed = alertsMod.dismissEventAlert(id2, actor, "not this week");
    expect(dismissed.alert.status).toBe("dismissed");
    expect(storage.eventsStorage.getById("test-event-1")?.end_date).toBe("2026-11-19");
  });
});

describe("verified-events import mapping", () => {
  it("maps all 479 records with exact verification counts and honest defaults", () => {
    const dataset = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../server/data/verified-events-2026.json"), "utf8"));
    expect(dataset.length).toBe(479);
    const log = { defaultedCoordinates: [], defaultedStateCity: [], defaultedDates: [], mappedGender: [], mappedCompleteness: [], unmappedFollowOrParticipate: [] };
    const mapped = dataset.map((r: any) => mapVerifiedEvent(r, log));
    const counts: Record<string, number> = {};
    for (const m of mapped) counts[m.verification_status] = (counts[m.verification_status] || 0) + 1;
    // v1.4.141 re-tag (rubric: two independent sources AND an official
    // URL): 136 of the 328 CROSS-VERIFIED rows were honestly downgraded.
    expect(counts["CROSS-VERIFIED"]).toBe(243); // v4.0.12 downgrades
    expect(counts["CONFIRMED"]).toBe(236); // v4.0.12
    // 246 rows still have no coordinates (v1.4.141 enriched 127 from
    // CITY_COORDS; the v1.4.146 fold adds 85 more city-coordinated rows
    // to the 2026 file; the rest stay null, never invented).
    expect(log.defaultedCoordinates.length).toBe(261); // v4.0.12 seed corrections: 261 rows carry no coordinates (null lat/lng in JSON)
    // follow_or_participate IS imported since v1.3.45 (it drives the going
    // rule); merged_from / notes are still JSON-only and never leak in.
    const tagCounts: Record<string, number> = {};
    for (const m of mapped) tagCounts[String(m.follow_or_participate)] = (tagCounts[String(m.follow_or_participate)] || 0) + 1;
    // v4.0.5: v-315 postponed, lane both -> follow (276/123/80).
    expect(tagCounts).toEqual({ follow: 300, both: 113, participate: 66 }); // v4.0.12 lane corrections (canEnter both+participate = 179)
    expect(log.unmappedFollowOrParticipate).toHaveLength(0);
    expect((mapped[0] as any).merged_from).toBeUndefined();
    expect((mapped[0] as any).notes).toBeUndefined();
    // Multi-venue leagues get an honest "Multiple", not an invented place.
    expect(mapped.find((m: any) => m.event_id === "v-001")?.state_or_union_territory).toBe("Multiple");
    expect(mapped.find((m: any) => m.event_id === "v-001")?.city).toBe("Multiple");
    // TBA events store NULL dates since v1.4.161 — v-322's
    // placeholder window (2026-12-01–2027-01-31) is gone for good.
    const v322 = mapped.find((m: any) => m.event_id === "v-322")!;
    expect(v322.start_date).toBeNull();
    expect(v322.end_date).toBeNull();
    expect(v322.registration_url).toBeNull();
    expect(v322.date_status).toBe("TBA");
    // v-324 is dated since v1.4.131 (JFI circular): 30 Dec 2026-3 Jan
    // 2027, Dehradun — no longer the December placeholder window.
    const v324 = mapped.find((m: any) => m.event_id === "v-324")!;
    expect(v324.start_date).toBe("2026-12-30");
    expect(v324.end_date).toBe("2027-01-03");
    expect(v324.date_status).toBe("CONFIRMED");
    expect(v324.city).toBe("Dehradun");
    // Idempotent shape: same input maps to the same row.
    const log2 = { defaultedCoordinates: [], defaultedStateCity: [], defaultedDates: [], mappedGender: [], mappedCompleteness: [], unmappedFollowOrParticipate: [] };
    expect(mapVerifiedEvent(dataset[0], log2)).toEqual(mapped[0]);
  });
});

describe("watcher run against stubbed sources (smoke test)", () => {
  it("creates one grouped, corroborated alert and stays quiet on formatting-only diffs", async () => {
    // Event A: date + venue change, stated plainly on two official sources.
    // (Values chosen to differ from the ones dismissed by earlier tests.)
    // v1.4.70: the stubbed end date was 21 November 2026, which is today
    // on 21 Nov — Guard 1 in rejectImplausibleDateChanges drops an
    // end_date change equal to the run date, so the test flipped from
    // pass (20 Nov) to fail (21 Nov) with no code change. The end is
    // now 30 November: still a future date change, same span class
    // (18 days vs the stored 8 — far below Guard 2's 7x / +30-day
    // limits), same expected changes. Revisit if the suite runs on or
    // after 30 Nov 2026.
    // v1.4.144: it is 30 Nov 2026, so the 30 November end hit Guard 1
    // again. The end moves to 10 December 2026 (13 Nov–10 Dec, 28 days
    // vs the stored 8 — 3.5x, +20 days, still far below Guard 2's 7x /
    // +30-day limits). Revisit if the suite runs on or after
    // 10 Dec 2026.
    storage.eventsStorage.upsert(baseEvent() as any);
    const pageA = `<html><body><h1>Senior National Archery Championships 2026</h1>
      <p>Venue: SARC Ground, Shillong. The championships run 13 November – 10 December 2026.</p></body></html>`;
    // Event B: only a spelling difference (New Delhi vs Delhi) — no alert.
    const evB = baseEvent({
      event_id: "test-event-2",
      event_name: "National Para Swimming Championships 2026",
      start_date: "2026-11-12", end_date: "2026-11-15",
      city: "Delhi", state_or_union_territory: "Delhi", venue: "Talkatora Pool",
      organizer: "Paralympic Committee of India",
      governing_federation: "Paralympic Committee of India",
      official_event_url: "https://paralympicindia.org.in/calendar",
      registration_url: null,
      source_urls: JSON.stringify(["https://paralympicindia.org.in/calendar"]),
    }) as any;
    const pageB = `<html><body><h1>National Para Swimming Championships 2026</h1>
      <p>Venue: Talkatora Pool, New Delhi. The championships run 12–15 November 2026.</p></body></html>`;
    const fetcher = async (url: string) => {
      if (url === "https://indianarchery.info/calendar" || url === "https://indianarchery.info/event/archery-2026") {
        return { ok: true, status: 200, text: pageA };
      }
      if (url === "https://paralympicindia.org.in/calendar") {
        return { ok: true, status: 200, text: pageB };
      }
      return { ok: false, status: 404, text: "", error: "HTTP 404" };
    };
    storage.eventsStorage.upsert(evB);
    const w = new watcherMod.EventsWatcher({ fetcher, hostPauseMs: 0 });
    const summary = await w.runWatcher();
    expect(summary.error).toBeNull();
    expect(summary.alertsCreated).toBe(1);
    const pending = storage.eventsStorage.listAlerts({ status: "pending" });
    expect(pending.total).toBe(1);
    const alert = pending.items[0];
    expect(alert.event_id).toBe("test-event-1");
    expect(alert.evidence_status).toBe("CROSS-VERIFIED");
    const changes = JSON.parse(alert.changes_json);
    expect(changes.map((c: any) => c.field_name).sort()).toEqual(["end_date", "start_date", "venue"]);
    expect(summary.sourcesChecked).toBeGreaterThanOrEqual(3);

    // Dismiss it, then re-run: the same dismissed change must not re-alert.
    alertsMod.dismissEventAlert(alert.id, { username: "tester", role: "admin" }, "checked manually");
    const summary2 = await w.runWatcher();
    expect(summary2.alertsCreated).toBe(0);
    expect(storage.eventsStorage.countPendingAlerts()).toBe(0);
  });
});

describe("date plausibility guards (v1.4.13)", () => {
  const tataRec = () => baseEvent({
    event_id: "test-tata-1",
    event_name: "Tata Mumbai Marathon 2026",
    start_date: "2026-01-18",
    end_date: "2026-01-18",
    city: "Mumbai",
    state_or_union_territory: "Maharashtra",
    venue: "Chhatrapati Shivaji Maharaj Terminus",
    organizer: "Procam International",
    governing_federation: "World Athletics",
    official_event_url: "https://worldathletics.org/competitions/world-athletics-label-road-races/calendar-results/7236567/result",
    registration_url: null,
    source_urls: JSON.stringify(["https://worldathletics.org/competitions/world-athletics-label-road-races/calendar-results/7236567/result"]),
  }) as any;
  const tataPage = `<html><body><h1>Tata Mumbai Marathon 2026</h1>
    <p>World Athletics Label Road Races — calendar results for 2026. Season window: 1 January 2026 – 16 November 2026.</p>
    <p>Tata Mumbai Marathon 2026 takes place on 18 January 2026 in Mumbai, India. Results and finishers follow below.</p></body></html>`;
  const tataChanges = [
    { field_name: "start_date", alert_type: "date_change", old_value: "2026-01-18", new_value: "2026-01-01" },
    { field_name: "end_date", alert_type: "date_change", old_value: "2026-01-18", new_value: "2026-11-16" },
  ] as any;

  it("guard 3: picks the real single date, not a bogus range of stray dates (Tata case)", () => {
    const rec = tataRec();
    const obs = watcherMod.observeFromText(tataPage, rec, ["start_date", "end_date"]);
    expect(obs.start_date).toBe("2026-01-18");
    expect(obs.end_date).toBe("2026-01-18");
    expect(watcherMod.computeMaterialChanges(rec, obs)).toEqual([]);
  });

  it("guard 3: still trusts a genuine range that sits near the stored dates", () => {
    const rec = baseEvent() as any;
    const obs = watcherMod.observeFromText(
      `<h1>Senior National Archery Championships 2026</h1><p>The championships run 13–21 November 2026.</p>`,
      rec, ["start_date", "end_date"],
    );
    expect(obs.start_date).toBe("2026-11-13");
    expect(obs.end_date).toBe("2026-11-21");
  });

  it("guard 3: a far range with no nearer single still falls back to the range (genuine far move)", () => {
    const rec = tataRec();
    const obs = watcherMod.observeFromText(
      `<h1>Tata Mumbai Marathon 2026</h1><p>The race will run 20–25 May 2026.</p>`,
      rec, ["start_date", "end_date"],
    );
    expect(obs.start_date).toBe("2026-05-20");
    expect(obs.end_date).toBe("2026-05-25");
  });

  it("guards 1–2: drop the Tata placeholder dates and span explosions, keep the rest", () => {
    const rec = tataRec();
    // Both Tata traps at once (end = fetch date, start = 1 Jan).
    expect(watcherMod.rejectImplausibleDateChanges(rec, tataChanges, "2026-11-16")).toEqual([]);
    // Non-date fields survive a dropped date change.
    const withVenue = [...tataChanges, { field_name: "venue", alert_type: "venue_change", old_value: "CSMT", new_value: "Bandra" }] as any;
    expect(watcherMod.rejectImplausibleDateChanges(rec, withVenue, "2026-11-16").map((c: any) => c.field_name)).toEqual(["venue"]);
    // Span explosion: a 1-day event becoming 10 days (7x rule).
    const span = [
      { field_name: "start_date", alert_type: "date_change", old_value: "2026-01-18", new_value: "2026-01-18" },
      { field_name: "end_date", alert_type: "date_change", old_value: "2026-01-18", new_value: "2026-01-27" },
    ] as any;
    expect(watcherMod.rejectImplausibleDateChanges(rec, span, "2026-11-16")).toEqual([]);
    // Inverted range: end before start.
    const inverted = [
      { field_name: "start_date", alert_type: "date_change", old_value: "2026-01-18", new_value: "2026-01-20" },
      { field_name: "end_date", alert_type: "date_change", old_value: "2026-01-18", new_value: "2026-01-15" },
    ] as any;
    expect(watcherMod.rejectImplausibleDateChanges(rec, inverted, "2026-11-16")).toEqual([]);
    // A moderate genuine move survives: 8-day event, 13–21 Nov (9 days).
    const archery = baseEvent() as any;
    const moderate = [
      { field_name: "start_date", alert_type: "date_change", old_value: "2026-11-11", new_value: "2026-11-13" },
      { field_name: "end_date", alert_type: "date_change", old_value: "2026-11-18", new_value: "2026-11-21" },
    ] as any;
    expect(watcherMod.rejectImplausibleDateChanges(archery, moderate, "2026-11-16")).toEqual(moderate);
  });

  it("guard 4: isBigDateMove flags months-long moves and span jumps, not small ones", () => {
    const rec = tataRec();
    expect(watcherMod.isBigDateMove(rec, tataChanges)).toBe(true);
    const small = [
      { field_name: "start_date", alert_type: "date_change", old_value: "2026-11-11", new_value: "2026-11-13" },
      { field_name: "end_date", alert_type: "date_change", old_value: "2026-11-18", new_value: "2026-11-21" },
    ] as any;
    expect(watcherMod.isBigDateMove(baseEvent() as any, small)).toBe(false);
    // Span-only big: endpoints move 5 days each, but a 3-day event becomes 13 days.
    const spanOnly = [
      { field_name: "start_date", alert_type: "date_change", old_value: "2026-11-11", new_value: "2026-11-06" },
      { field_name: "end_date", alert_type: "date_change", old_value: "2026-11-13", new_value: "2026-11-18" },
    ] as any;
    expect(watcherMod.isBigDateMove(baseEvent({ start_date: "2026-11-11", end_date: "2026-11-13" }) as any, spanOnly)).toBe(true);
  });

  it("results pages never set dates, but calendar pages still do", () => {
    const rec = tataRec();
    const resultsUrl = "https://worldathletics.org/competitions/world-athletics-label-road-races/calendar-results/7236567/result";
    expect(watcherMod.isResultsPage(resultsUrl)).toBe(true);
    expect(watcherMod.isResultsPage("https://indianarchery.info/calendar")).toBe(false);
    expect(watcherMod.isResultsPage("https://worldathletics.org/competitions/world-athletics-label-road-races/calendar")).toBe(false);
    expect(watcherMod.checkerKindFor(resultsUrl, rec)).toBe("results");
    expect(watcherMod.fieldsForChecker("results")).not.toContain("start_date");
    expect(watcherMod.fieldsForChecker("results")).not.toContain("end_date");
    expect(watcherMod.checkerKindFor("https://worldathletics.org/competitions/world-athletics-label-road-races/calendar", rec)).toBe("calendar");
  });

  it("end to end: the Tata results page raises no alert at all", async () => {
    storage.eventsStorage.upsert(tataRec());
    const fetcher = async (url: string) => {
      if (url === "https://worldathletics.org/competitions/world-athletics-label-road-races/calendar-results/7236567/result") {
        return { ok: true, status: 200, text: tataPage };
      }
      return { ok: false, status: 404, text: "", error: "HTTP 404" };
    };
    const w = new watcherMod.EventsWatcher({ fetcher, hostPauseMs: 0 });
    const summary = await w.runWatcher();
    expect(summary.error).toBeNull();
    expect(summary.alertsCreated).toBe(0);
    expect(storage.eventsStorage.findPendingAlertForEvent("test-tata-1")).toBeUndefined();
  });

  it("end to end: a big date move from one official source becomes signals, never an alert", async () => {
    const rec = baseEvent({
      event_id: "test-big-1",
      event_name: "Test Athletics Marathon 2026",
      start_date: "2026-01-18",
      end_date: "2026-01-18",
      city: "Mumbai",
      state_or_union_territory: "Maharashtra",
      venue: "Bandra",
      organizer: "Test Athletics Federation",
      governing_federation: "Test Athletics Federation",
      official_event_url: "https://testathletics.example.org/marathon-2026",
      registration_url: null,
      source_urls: JSON.stringify(["https://testathletics.example.org/marathon-2026"]),
    }) as any;
    storage.eventsStorage.upsert(rec);
    const page = `<html><body><h1>Test Athletics Marathon 2026</h1><p>The race will now take place on 20 April 2026.</p></body></html>`;
    const fetcher = async (url: string) => {
      if (url === "https://testathletics.example.org/marathon-2026") return { ok: true, status: 200, text: page };
      if (url === "https://worldathletics.org/competitions/world-athletics-label-road-races/calendar-results/7236567/result") return { ok: true, status: 200, text: tataPage };
      return { ok: false, status: 404, text: "", error: "HTTP 404" };
    };
    const w = new watcherMod.EventsWatcher({ fetcher, hostPauseMs: 0 });
    const summary = await w.runWatcher();
    expect(summary.error).toBeNull();
    expect(summary.alertsCreated).toBe(0);
    expect(storage.eventsStorage.findPendingAlertForEvent("test-big-1")).toBeUndefined();
    expect(summary.signalsCreated).toBe(2);
    const signals = storage.eventsStorage.listSignals({ status: "open", limit: 200 }).items
      .filter((s: any) => s.event_id === "test-big-1");
    expect(signals.map((s: any) => s.field_name).sort()).toEqual(["end_date", "start_date"]);
    expect(signals.every((s: any) => s.proposed_value === "2026-04-20")).toBe(true);
  });

  it("end to end: the same big move corroborated by a second source alerts at medium, never high", async () => {
    const url1 = "https://testathletics.example.org/half-marathon-2026";
    const url2 = "https://testathletics.example.org/half-marathon-2026/details";
    const rec = baseEvent({
      event_id: "test-big-2",
      event_name: "Test Athletics Half Marathon 2026",
      start_date: "2026-01-18",
      end_date: "2026-01-18",
      city: "Mumbai",
      state_or_union_territory: "Maharashtra",
      venue: "Bandra",
      organizer: "Test Athletics Federation",
      governing_federation: "Test Athletics Federation",
      official_event_url: url1,
      registration_url: null,
      source_urls: JSON.stringify([url1, url2]),
    }) as any;
    storage.eventsStorage.upsert(rec);
    const page = `<html><body><h1>Test Athletics Half Marathon 2026</h1><p>The race will now take place on 20 April 2026.</p></body></html>`;
    const fetcher = async (url: string) => {
      if (url === url1 || url === url2) return { ok: true, status: 200, text: page };
      if (url === "https://testathletics.example.org/marathon-2026") {
        return { ok: true, status: 200, text: `<html><body><h1>Test Athletics Marathon 2026</h1><p>The race will now take place on 20 April 2026.</p></body></html>` };
      }
      if (url === "https://worldathletics.org/competitions/world-athletics-label-road-races/calendar-results/7236567/result") return { ok: true, status: 200, text: tataPage };
      return { ok: false, status: 404, text: "", error: "HTTP 404" };
    };
    const w = new watcherMod.EventsWatcher({ fetcher, hostPauseMs: 0 });
    const summary = await w.runWatcher();
    expect(summary.error).toBeNull();
    expect(summary.alertsCreated).toBe(1);
    const alert = storage.eventsStorage.findPendingAlertForEvent("test-big-2")!;
    expect(alert.evidence_status).toBe("CROSS-VERIFIED");
    expect(alert.confidence).toBe("medium");
    const changes = JSON.parse(alert.changes_json);
    expect(changes.map((c: any) => c.field_name).sort()).toEqual(["end_date", "start_date"]);
    expect(changes.every((c: any) => c.new_value === "2026-04-20")).toBe(true);
  });
});
