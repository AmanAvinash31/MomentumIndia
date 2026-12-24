/**
 * v4.0.9 — Batch 2 first 25 recurring-template profiles + seed-source
 * directory corrections + next-edition roll-forward.
 *
 * Batch 2 (Aman, 13 Dec 2026) folds its first 25 International
 * recurring templates into shared/event-profiles.ts exactly as
 * researched: 118 + 25 = 143 profiled events. Corrections are applied
 * at the seed source — shipped verified-events JSONs + matching
 * data.db rows — so listings stop showing stale fields and a re-import
 * does not revert them.
 *
 * Roll-forward: only v-205 (Ladakh 9–12 Sep 2027), v-203 (Global Chess
 * League Season 5, 3–11 Sep 2027) and v-246 (Himalayan 100, package
 * 22–29 Oct 2027) roll to their verified next edition — their profiles
 * display the next edition and no separate next-edition record exists.
 * v-272/v-196 keep completed-edition identity because their next
 * editions already exist as separate profiled records (v-364/v-387)
 * and their profiles display the completed 2026 edition; v-285's
 * profile likewise displays the completed 2026 edition (11th edition
 * 28 Nov 2027 announced, registration not open). v-421 (tentative AFI
 * calendar) and v-230 (AIMS-listed date) stay provisional/completed.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  EVENT_PROFILES,
  computeEntryState,
  getEventProfile,
  profileGoingAllowed,
  validateEventProfiles,
} from "@shared/event-profiles";
import { mapVerifiedEvent, type ImportDefaultsLog } from "../../scripts/import-verified-events-2026";
import { isGoingAllowedForEvent } from "../../server/registration-overrides";
import { countdownChip, statusLabel } from "../../client/src/components/events/event-detail-helpers";

const read = (p: string) => fs.readFileSync(path.resolve(__dirname, "../..", p), "utf8");
const RESEARCH_DAY = "2026-12-13";
const BATCH = ["v-297","v-504","v-296","v-272","v-285","v-287","v-267","v-275","v-261","v-253","v-251","v-247","v-244","v-246","v-250","v-236","v-392","v-235","v-230","v-210","v-205","v-203","v-196","v-421","v-189"];
const profile = (id: string) => getEventProfile(id)!;
const rows2026 = JSON.parse(read("server/data/verified-events-2026.json")) as any[];
const rows2027 = JSON.parse(read("server/data/verified-events-2027.json")) as any[];
const allRows = [...rows2026, ...rows2027];
const row = (id: string) => allRows.find((r) => r.event_id === id)!;
const log = (): ImportDefaultsLog => ({
  defaultedCoordinates: [], defaultedStateCity: [], defaultedDates: [],
  mappedGender: [], mappedCompleteness: [], unmappedFollowOrParticipate: [],
});
const mapped = (id: string) => mapVerifiedEvent(row(id), log());

describe("v4.0.9 — Batch 2 first-25 validation and shape", () => {
  it("all 168 profiles conform (143 at v4.0.9); the 25 are exactly the researched ids, in order", () => {
    expect(validateEventProfiles()).toEqual([]);
    expect(Object.keys(EVENT_PROFILES)).toHaveLength(268); // v4.0.12 Batch 2 sets 4-6 (193 at v4.0.11) // v4.0.11 Batch 2 set 3 (168 at v4.0.10) // v4.0.10 Batch 2 set 2
    expect(Object.keys(EVENT_PROFILES).slice(118, 143)).toEqual(BATCH); // v4.0.10 set 2 follows
    expect(allRows).toHaveLength(566);
    expect(rows2026).toHaveLength(479);
    expect(rows2027).toHaveLength(87);
    for (const id of Object.keys(EVENT_PROFILES)) {
      expect(allRows.some((r) => r.event_id === id), id).toBe(true);
    }
  });

  it("status split 3 researched / 22 partial; 6 key facts, generic hero, sourced", () => {
    expect(BATCH.filter((id) => profile(id).research_status === "researched"))
      .toEqual(["v-272", "v-267", "v-261"]);
    expect(BATCH.filter((id) => profile(id).research_status === "partial")).toHaveLength(22);
    for (const id of BATCH) {
      const p = profile(id);
      expect(p.last_researched_at, id).toBe(RESEARCH_DAY);
      expect(p.next_recheck_at >= RESEARCH_DAY, id).toBe(true);
      expect(p.display.keyFacts, id).toHaveLength(6);
      expect(p.hero_image.generic, id).toBe(true);
      expect(p.hero_image.alt, id).toMatch(/not a photo of th(is|ese)/i);
      expect(p.sources.length, id).toBeGreaterThanOrEqual(1);
      for (const s of p.sources) {
        expect(s.url, id).toMatch(/^https?:\/\//);
        expect(s.publisher.length, id).toBeGreaterThan(0);
      }
      expect(p.going_reason.length, id).toBeGreaterThan(0);
      expect(p.unpublished_items.length, id).toBeGreaterThanOrEqual(1);
      expect(JSON.stringify(p), id).not.toContain('"LIVE"');
    }
  });
});

describe("v4.0.9 — entry states and Going gating at 2026-12-13", () => {
  it("only v-246 Himalayan 100 is open (balance deadline 31 Aug 2027)", () => {
    const open = BATCH.filter((id) => computeEntryState(profile(id), RESEARCH_DAY).goingAllowed);
    expect(open).toEqual(["v-246"]);
    expect(computeEntryState(profile("v-246"), RESEARCH_DAY).label).toBe("Entries open to 31 Aug");
    expect(profile("v-246").next_recheck_at).toBe("2026-12-16");
    for (const id of BATCH.filter((x) => x !== "v-246")) {
      expect(computeEntryState(profile(id), RESEARCH_DAY).state, id).toBe("unavailable");
      expect(profileGoingAllowed(profile(id), RESEARCH_DAY).allowed, id).toBe(false);
    }
  });

  it("server Going gate agrees for the 25", () => {
    for (const id of BATCH) {
      const r = row(id);
      expect(isGoingAllowedForEvent({
        event_id: id, follow_or_participate: r.follow_or_participate,
        event_status: r.event_status, start_date: r.start_date,
        end_date: r.end_date, registration_deadline: r.registration_deadline,
      } as any, null, RESEARCH_DAY).allowed, id).toBe(id === "v-246");
    }
  });
});

describe("v4.0.9 — next-edition roll-forward (v-205, v-203, v-246)", () => {
  it("v-205 Ladakh rolls to 9–12 Sep 2027, Running, seven races, no stale deadline", () => {
    const r = row("v-205");
    expect(r.event_name).toBe("Ladakh Marathon & Khardung La Challenge 2027");
    expect([r.start_date, r.end_date, r.event_status]).toEqual(["2027-09-09", "2027-09-12", "UPCOMING"]);
    expect(r.sport).toBe("Running");
    expect(r.competition_format).toContain("Siachen Ultra 180 km");
    expect(r.governing_federation).toBeNull();
    expect(r.expected_participants).toBeNull();
    expect(r.registration_deadline).toBeNull();
    expect(r.price_or_registration_fee).toContain("Khardung La Challenge Rs 23,800");
    expect(r.event_description).toContain("registration window is not yet published");
    expect(statusLabel(r as any, null, RESEARCH_DAY)).toBe("Upcoming");
    expect(countdownChip(r as any, RESEARCH_DAY).kind).toBe("countdown");
    expect(mapped("v-205").start_date).toBe("2027-09-09");
  });

  it("v-203 Global Chess League rolls to Season 5, venue/city unpublished", () => {
    const r = row("v-203");
    expect(r.event_name).toBe("Tech Mahindra Global Chess League Season 5");
    expect([r.start_date, r.end_date, r.event_status]).toEqual(["2027-09-03", "2027-09-11", "UPCOMING"]);
    expect(r.city).toBeNull();
    expect(r.state_or_union_territory).toBeNull();
    expect(r.venue).toBeNull();
    expect(r.latitude).toBeNull();
    expect(r.country).toBe("Host to be announced");
    expect(r.event_description).toContain("venue, city, draft, tickets and prize fund are not published");
    expect(statusLabel(r as any, null, RESEARCH_DAY)).toBe("Upcoming");
    const m = mapped("v-203");
    expect(m.city).toBe("Multiple");
    expect(m.state_or_union_territory).toBe("Multiple");
    expect(m.start_date).toBe("2027-09-03");
  });

  it("v-246 Himalayan 100 rolls to the 36th edition package, entry open, no invented closing date", () => {
    const r = row("v-246");
    expect(r.event_name).toBe("Himalayan 100 Mile Stage Race 2027");
    expect(r.official_event_name).toBe("36th Himalayan 100 Mile Stage Race 2027");
    expect([r.start_date, r.end_date, r.event_status]).toEqual(["2027-10-22", "2027-10-29", "UPCOMING"]);
    expect(r.price_or_registration_fee).toContain("US$2,399");
    expect(r.price_or_registration_fee).toContain("balance due before 31 Aug 2027");
    expect(r.registration_deadline).toBeNull();
    expect(r.event_description).toContain("no entry closing date is published");
    expect(r.event_description).toContain("race 24-28 Oct 2027");
    expect(statusLabel(r as any, null, RESEARCH_DAY)).toBe("Upcoming");
    expect(mapped("v-246").registration_deadline).toBeNull();
  });

  it("v-272/v-196/v-285 keep completed identity; next editions are separate records / announced only", () => {
    expect([row("v-272").start_date, row("v-272").end_date, row("v-272").event_status])
      .toEqual(["2026-11-24", "2026-11-29", "COMPLETED"]);
    expect([row("v-364").start_date, row("v-364").end_date]).toEqual(["2027-07-27", "2027-08-01"]);
    expect([row("v-196").start_date, row("v-196").end_date, row("v-196").event_status])
      .toEqual(["2026-08-17", "2026-08-23", "COMPLETED"]);
    expect([row("v-387").start_date, row("v-387").end_date, row("v-387").city])
      .toEqual(["2027-07-14", "2027-07-25", "Mississauga"]);
    expect([row("v-285").start_date, row("v-285").event_status]).toEqual(["2026-11-29", "COMPLETED"]);
    expect(row("v-285").event_description).toContain("11th edition is announced for 28 Nov 2027");
    expect(row("v-285").event_description).toContain("registration not yet open");
    for (const id of ["v-272", "v-196", "v-285"]) {
      expect(statusLabel(row(id) as any, null, RESEARCH_DAY), id).toBe("Completed");
      expect(countdownChip(row(id) as any, RESEARCH_DAY).kind, id).toBe("ended");
    }
  });

  it("v-421/v-230 provisional next editions do not roll forward", () => {
    expect([row("v-421").start_date, row("v-421").event_status]).toEqual(["2026-08-22", "COMPLETED"]);
    expect(row("v-421").venue).toBe("Kalinga Stadium, Bhubaneswar");
    expect(row("v-421").event_description).toContain("listed provisionally in AFI's tentative calendar");
    expect([row("v-230").start_date, row("v-230").event_status]).toEqual(["2026-10-18", "COMPLETED"]);
    expect(row("v-230").sport).toBe("Running");
    expect(row("v-230").event_description).toContain("AIMS lists 17 Oct 2027 provisionally");
    expect(row("v-230").expected_participants).toBeNull();
  });
});

describe("v4.0.9 — seed-source corrections (JSON + import mapping)", () => {
  it("stale UPCOMING/ONGOING statuses are completed; dates corrected", () => {
    for (const id of ["v-297","v-504","v-296","v-272","v-285","v-287","v-267","v-275","v-261","v-253","v-251","v-247"]) {
      expect(row(id).event_status, id).toBe("COMPLETED");
    }
    expect(row("v-504").end_date).toBe("2026-12-09");
    expect(row("v-504").venue).toContain("Utkarsh Bal Vinay Mandir");
    expect(row("v-251").end_date).toBe("2026-11-09");
    expect(row("v-251").recurring_event).toBe(false);
    expect(mapped("v-251").recurring_event).toBe(0);
  });

  it("unverified fees, participants, federations and deadlines are suppressed", () => {
    expect(row("v-287").price_or_registration_fee).toBeNull();
    expect(row("v-275").price_or_registration_fee).toBeNull();
    expect(row("v-272").expected_participants).toBeNull();
    expect(row("v-250").governing_federation).toBeNull();
    expect(row("v-250").expected_participants).toBeNull();
    expect(row("v-247").governing_federation).toBeNull();
    expect(row("v-247").follow_or_participate).toBe("both");
    expect(row("v-210").governing_federation).toBeNull();
    expect(row("v-210").expected_participants).toBeNull();
    expect(row("v-210").registration_deadline).toBeNull();
    expect(row("v-210").follow_or_participate).toBe("both");
    expect(row("v-210").venue_address).toContain("NESCO Centre, Western Express Highway");
    expect(row("v-210").latitude).toBeNull();
    expect(row("v-392").expected_participants).toBeNull();
    expect(row("v-285").governing_federation).toBeNull();
  });

  it("identity, venue, organiser and format corrections land at seed", () => {
    expect(row("v-297").event_type).toBe("Supported cycling tour");
    expect(row("v-297").organizer).toContain("Breakaway Sports Unlimited");
    expect(row("v-296").official_event_name).toContain("Suresh Kalmadi");
    expect(row("v-296").venue).toContain("Tilak Road");
    expect(row("v-272").venue_address).toContain("Gomti Nagar, Lucknow-226010");
    expect(row("v-267").venue).toBe("International Sports Complex, Nathu Barkheda");
    expect(row("v-275").venue).toContain("HEC Hall 5 & 6");
    expect(row("v-253").venue).toContain("Drekhang");
    expect(row("v-244").city).toBe("Jalandhar & Mohali");
    expect(row("v-236").governing_federation).toBe("Asian Chess Federation (ACF)");
    expect(row("v-236").price_or_registration_fee).toContain("US$100 per player");
    expect(row("v-392").competition_format).toContain("Men 13 teams");
    expect(row("v-235").event_description).toContain("approximately 31 countries");
    expect(row("v-230").official_event_url).toBe("https://vedantadelhihalfmarathon.procam.in/");
    expect(row("v-196").competition_format).toContain("group stage plus knockout");
    expect(row("v-421").governing_federation).toContain("World Athletics");
    expect(row("v-189").venue).toBe("Thyagraj Stadium");
    expect(row("v-189").event_description).toContain("25 nations");
    expect(row("v-189").official_event_url).toBe("https://www.cwttc2026.com/about-us");
  });

  it("corrected rows carry the v4.0.9 note and re-import mapping holds", () => {
    for (const id of BATCH) {
      expect(row(id).notes, id).toContain("[v4.0.9, 13 Dec 2026:");
      expect(row(id).last_verified_at, id).toBe("2026-12-13");
      const m = mapped(id);
      expect(m.event_id).toBe(id);
      expect(m.follow_or_participate).toBe(row(id).follow_or_participate);
      expect(m.governing_federation).toBe(row(id).governing_federation);
      expect(m.price_or_registration_fee).toBe(row(id).price_or_registration_fee);
      expect(m.event_status).toBe(row(id).event_status);
      expect(m.start_date).toBe(row(id).start_date);
      expect(m.end_date).toBe(row(id).end_date);
    }
  });

  it("computed counts move only as the corrections require", () => {
    const count = (fn: (r: any) => boolean) => allRows.filter(fn).length;
    expect(count((r) => r.follow_or_participate === "follow")).toBe(343); // v4.0.12 sets 4-6 // v4.0.10: v-149 lane follow
    expect(count((r) => r.follow_or_participate === "both")).toBe(113); // v4.0.12 sets 4-6
    expect(count((r) => r.event_status === "COMPLETED")).toBe(425); // v4.0.12 sets 4-6 // v4.0.10 roll-forward
    expect(count((r) => r.event_status === "UPCOMING")).toBe(136); // v4.0.12 sets 4-6 // v4.0.10
    expect(count((r) => r.event_status === "ONGOING")).toBe(3); // v4.0.12 sets 4-6
    expect(count((r) => r.sport === "Running")).toBe(43); // v4.0.12: v-198 Athletics -> Running // v4.0.10: v-034
    expect(count((r) => r.sport === "Athletics")).toBe(124); // v4.0.12: v-198 // v4.0.10: v-034
    expect(count((r) => !!r.price_or_registration_fee)).toBe(73); // v4.0.12 fees suppressed // v4.0.10: v-406/v-006 fees
    expect(count((r) => !!r.registration_deadline)).toBe(72); // v4.0.12 deadlines published // v4.0.10: v-406/v-006
    expect(count((r) => !!r.venue)).toBe(380); // v4.0.12 venues published // v4.0.10: v-071 venue filled
    expect(count((r) => !!r.governing_federation)).toBe(495); // v4.0.12 governing bodies suppressed
    expect(count((r) => r.verification_status === "CROSS-VERIFIED")).toBe(272); // v4.0.12: 272/294
    expect(count((r) => r.verification_status === "CONFIRMED")).toBe(294); // v4.0.12: 272/294
  });
});

describe("v4.0.9 — PATCH_NOTES", () => {
  it("contains v4.0.9 under v4.0.10, records 143 and the roll-forward decision", () => {
    const notes = read("PATCH_NOTES.md");
    expect(notes).toContain("## v4.0.9"); // v4.0.10 prepended above
    expect(notes).toContain("## v4.0.8");
    expect(notes).toContain("143 profiled");
    expect(notes).toContain("16 Dec");
    for (const id of BATCH) expect(notes, id).toContain(id);
  });
});
