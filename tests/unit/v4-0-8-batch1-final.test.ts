/**
 * v4.0.8 — Batch 1 sets 5–6 (final 20 profiles) + seed-source
 * directory corrections + v-522 aggregator-fee policy alignment.
 *
 * Batch 1 completes in code: 38 Batch 0 + 80 Batch 1 = 118
 * profiled events (every upcoming/ongoing event). The 20 are
 * inserted exactly as researched (13 Dec 2026). Corrections are
 * applied at the seed source — shipped verified-events JSONs +
 * matching data.db rows — so listings stop showing stale fields
 * and a re-import does not revert them.
 *
 * v-522 is the single deliberate deviation from exact insertion:
 * its Batch 0 aggregator-reported fees/deadline are suppressed
 * (fee_tiers [], categories carry no fee/deadline, Going
 * recomputed unavailable), aligning with the Batch 1 nationals
 * line. Aman's call pending; default applied.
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
import { mapVerifiedEvent, type ImportDefaultsLog } from "../../scripts/import-verified-events-2027";
import { isGoingAllowedForEvent } from "../../server/registration-overrides";

const read = (p: string) => fs.readFileSync(path.resolve(__dirname, "../..", p), "utf8");
const RESEARCH_DAY = "2026-12-13";
const SET5 = ["v-566","v-516","v-525","v-557","v-562","v-526","v-563","v-530","v-531","v-565","v-514","v-527","v-558","v-528","v-347"];
const SET6 = ["v-559","v-517","v-358","v-513","v-554"];
const BATCH = [...SET5, ...SET6];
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

describe("v4.0.8 — Batch 1 final validation and shape", () => {
  it("all 118 profiles conform; the 20 are exactly the researched ids, in order", () => {
    expect(validateEventProfiles()).toEqual([]);
    expect(Object.keys(EVENT_PROFILES)).toHaveLength(268); // v4.0.12 Batch 2 sets 4-6 (193 at v4.0.11) // v4.0.11 Batch 2 set 3 (168 at v4.0.10) // v4.0.10 Batch 2 set 2 (143 at v4.0.9)
    expect(Object.keys(EVENT_PROFILES).slice(98, 118)).toEqual(BATCH);
    expect(allRows).toHaveLength(566);
    for (const id of Object.keys(EVENT_PROFILES)) {
      expect(allRows.some((r) => r.event_id === id), id).toBe(true);
    }
  });

  it("status split 1 researched / 19 partial; 6 key facts, generic hero, sourced", () => {
    expect(BATCH.filter((id) => profile(id).research_status === "researched")).toEqual(["v-516"]);
    expect(BATCH.filter((id) => profile(id).research_status === "partial")).toHaveLength(19);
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

describe("v4.0.8 — entry states and Going gating at 2026-12-13", () => {
  it("only v-516 and v-514 (charity) open among the 20; v-523/v-524 carry over", () => {
    const open = BATCH.filter((id) => computeEntryState(profile(id), RESEARCH_DAY).goingAllowed);
    expect(open).toEqual(["v-516", "v-514"]);
    expect(computeEntryState(profile("v-516"), RESEARCH_DAY).label).toBe("Entries open to 26 Jan");
    expect(computeEntryState(profile("v-514"), RESEARCH_DAY).label).toBe("Entries open to 31 Dec");
    for (const id of ["v-523", "v-524"]) {
      expect(profileGoingAllowed(profile(id), RESEARCH_DAY).allowed, id).toBe(true);
      expect(computeEntryState(profile(id), RESEARCH_DAY).label).toBe("Entries open to 27 Jan");
    }
    for (const id of BATCH.filter((x) => !open.includes(x))) {
      expect(computeEntryState(profile(id), RESEARCH_DAY).state, id).toBe("unavailable");
    }
  });

  it("server Going gate agrees for the 20 plus v-522", () => {
    for (const id of [...BATCH, "v-522"]) {
      const expected = ["v-516", "v-514"].includes(id);
      expect(isGoingAllowedForEvent({ event_id: id, follow_or_participate: row(id).follow_or_participate, event_status: row(id).event_status, start_date: row(id).start_date, end_date: row(id).end_date, registration_deadline: row(id).registration_deadline } as any, null, RESEARCH_DAY).allowed, id).toBe(expected);
    }
  });
});

describe("v4.0.8 — v-522 aggregator-fee policy alignment", () => {
  it("fee_tiers empty, no category fee/deadline, Going unavailable, figures gone", () => {
    const p = profile("v-522");
    expect(p.fee_tiers).toEqual([]);
    for (const c of p.categories) {
      expect(c.fee).toBeUndefined();
      expect(c.deadline).toBeUndefined();
      expect(c.publicEntry).toBe(false);
    }
    const e = computeEntryState(p, RESEARCH_DAY);
    expect(e.state).toBe("unavailable");
    expect(e.goingAllowed).toBe(false);
    const text = JSON.stringify(p);
    for (const bad of ["₹1,200", "₹900", "₹700", "11 am on 6 January", "6 Jan 2027"]) {
      expect(text).not.toContain(bad);
    }
    expect(row("v-522").price_or_registration_fee).toBeNull();
    expect(row("v-522").registration_deadline).toBeNull();
    expect(row("v-522").event_description).toContain("Coming Soon");
    expect(mapped("v-522").price_or_registration_fee).toBeNull();
  });
});

describe("v4.0.8 — seed-source corrections (JSON + import mapping)", () => {
  it("v-347 National Games: tentative March window, follow lane, no Senior", () => {
    const r = row("v-347");
    expect([r.start_date, r.end_date, r.date_precision, r.date_status]).toEqual(
      ["2027-03-01", "2027-03-31", "MONTH", "TENTATIVE"]);
    expect(r.follow_or_participate).toBe("follow");
    expect(r.age_category).toBeNull();
    expect(r.organizer).toContain("Government of Meghalaya");
    expect(r.event_description).toContain("exact dates not confirmed");
    expect(mapped("v-347").date_precision).toBe("MONTH");
    expect(mapped("v-347").follow_or_participate).toBe("follow");
  });

  it("v-530/v-531 kabaddi: follow lane; v-530 type, v-531 age suppressed", () => {
    expect(row("v-530").follow_or_participate).toBe("follow");
    expect(row("v-530").event_type).toBe("Federation Cup");
    expect(row("v-530").city).toBeNull();
    expect(row("v-531").follow_or_participate).toBe("follow");
    expect(row("v-531").age_category).toBeNull();
    expect(row("v-531").city).toBeNull();
  });

  it("v-358 IHAI: exact dates removed, tentative stages, follow, no Senior", () => {
    const r = row("v-358");
    expect([r.start_date, r.end_date, r.date_precision, r.date_status]).toEqual(
      ["2027-01-01", "2027-10-31", "TBA", "TENTATIVE"]);
    expect(r.follow_or_participate).toBe("follow");
    expect(r.age_category).toBeNull();
    expect(r.event_description).toContain("League Jan-Mar 2027");
    expect(r.event_description).toContain("20-player squad stage");
    expect(mapped("v-358").start_date).toBe("2027-01-01");
  });

  it("Devils Circuit v-557/v-558/v-559: federation nulled, fees nulled, provisional dates", () => {
    for (const id of ["v-557", "v-558", "v-559"]) {
      expect(row(id).governing_federation, id).toBeNull();
      expect(row(id).price_or_registration_fee, id).toBeNull();
      expect(row(id).official_event_url, id).not.toContain("instagram.com");
      expect(row(id).competition_format, id).toContain("15 obstacles");
    }
    expect(row("v-557").date_status).toBe("CONFIRMED");
    expect(row("v-558").date_status).toBe("TENTATIVE");
    expect(row("v-559").date_status).toBe("TENTATIVE");
    expect(row("v-559").event_description).toContain("Saturday 13 Mar is aggregator-listed and provisional");
  });

  it("SBI legs: AFI nulled, both timed races AIMS, registration truthful", () => {
    for (const id of ["v-525", "v-526", "v-565", "v-527", "v-528", "v-522"]) {
      expect(row(id).governing_federation, id).toBeNull();
      expect(row(id).event_description, id).toMatch(/both (labelled )?AIMS Certified/);
      expect(row(id).event_description, id).not.toContain("Registration open via ticketing partners");
    }
    expect(row("v-565").price_or_registration_fee).toContain("BookMyShow");
    expect(row("v-526").price_or_registration_fee).toContain("ticketing partner");
    for (const id of ["v-525", "v-527", "v-528"]) {
      expect(row(id).price_or_registration_fee, id).toBeNull();
      expect(row(id).event_description, id).toContain("Coming Soon");
    }
  });

  it("v-566 listing-only: fees/deadline/AFI suppressed, organiser labelled", () => {
    const r = row("v-566");
    expect(r.price_or_registration_fee).toBeNull();
    expect(r.registration_deadline).toBeNull();
    expect(r.governing_federation).toBeNull();
    expect(r.organizer).toBe("Omega Events (listing-reported)");
    expect(r.event_description).not.toContain("start 5:30");
  });

  it("v-516 deadline/venue; v-517 organiser/aegis; v-562 fees/AFI/venue/edition", () => {
    expect(row("v-516").registration_deadline).toBe("2027-01-26");
    expect(row("v-516").venue).toContain("KIADB Phase II");
    expect(row("v-517").governing_federation).toBeNull();
    expect(row("v-517").organizer).toBe("HCL Group; professional entry via CFI");
    expect(row("v-517").registration_deadline).toBe("2027-02-28");
    expect(row("v-562").governing_federation).toBeNull();
    expect(row("v-562").venue).toContain("Salt Lake");
    expect(row("v-562").price_or_registration_fee).toContain("from Rs 500");
    expect(row("v-562").event_description).not.toContain("8th edition");
  });

  it("v-563 fees/AFI/age; v-514 charity reopening; v-513 venue/AFI/Label; v-554 fees/ITF", () => {
    expect(row("v-563").price_or_registration_fee).toBeNull();
    expect(row("v-563").governing_federation).toBeNull();
    expect(row("v-563").age_category).toContain("14+");
    expect(row("v-514").registration_deadline).toBe("2026-12-31");
    expect(row("v-514").price_or_registration_fee).toContain("Charity");
    expect(row("v-514").event_description).toContain("charity marathon/half entries open");
    expect(row("v-514").governing_federation).toContain("AFI");
    expect(row("v-513").venue).toBeNull();
    expect(row("v-513").governing_federation).toBeNull();
    expect(row("v-513").event_description).toContain("not yet for 2027");
    expect(row("v-554").price_or_registration_fee).toBeNull();
    expect(row("v-554").governing_federation).toBeNull();
    expect(row("v-554").venue).toContain("Junnar taluka");
    expect(row("v-554").organizer).toContain("series");
  });

  it("corrected rows carry the v4.0.8 note and re-import mapping holds", () => {
    const corrected = [...BATCH, "v-522"];
    for (const id of corrected) {
      expect(row(id).notes, id).toContain("[v4.0.8, 13 Dec 2026:");
      expect(row(id).last_verified_at, id).toBe("2026-12-13");
      const m = mapped(id);
      expect(m.event_id).toBe(id);
      expect(m.follow_or_participate).toBe(row(id).follow_or_participate);
      expect(m.governing_federation).toBe(row(id).governing_federation);
      expect(m.price_or_registration_fee).toBe(row(id).price_or_registration_fee);
    }
    expect(rows2026).toHaveLength(479);
    expect(rows2027).toHaveLength(87);
  });
});

describe("v4.0.8 — PATCH_NOTES", () => {
  it("starts with v4.0.8, keeps earlier entries, records 118 and the v-522 deviation", () => {
    const notes = read("PATCH_NOTES.md");
    expect(notes).toContain("## v4.0.8"); // v4.0.9 entry prepended above it
    expect(notes).toContain("## v4.0.7");
    expect(notes).toContain("118 profiled");
    expect(notes).toContain("single deliberate deviation");
    for (const id of [...BATCH, "v-522"]) expect(notes, id).toContain(id);
  });
});
