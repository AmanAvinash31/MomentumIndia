/**
 * v4.0.7 — Batch 1 sets 2–4 (45 profiles) + seed-source directory
 * corrections + v-291 duplicate Ongoing chip fix.
 *
 * The 45 researched profiles (Batch 1 profiles 16–60, researched
 * 13 Dec 2026, ~/workspace/event-research/batch-1/) folded into
 * EVENT_PROFILES exactly as researched, for 98 profiled events in
 * total (53 + 45). Unlike v4.0.6's display-layer corrections, the
 * queued corrections are applied at the seed source — shipped
 * verified-events JSONs + matching data.db rows — so listing/hub
 * cards, sorting and search stop showing stale raw fields and a
 * re-import does not revert them.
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
import { eventPlaceLabel } from "@shared/events-directory";
import { dedupeHeroChips } from "@/components/events/event-detail-helpers";
import { eventDateLine } from "@/components/events/events-directory";
import { mapVerifiedEvent, type ImportDefaultsLog } from "../../scripts/import-verified-events-2026";
import { isGoingAllowedForEvent } from "../../server/registration-overrides";

const read = (p: string) => fs.readFileSync(path.resolve(__dirname, "../..", p), "utf8");
const RESEARCH_DAY = "2026-12-13";
const SET2 = ["v-257","v-276","v-282","v-290","v-294","v-299","v-301","v-302","v-303","v-304","v-499","v-533","v-556","v-523","v-524"];
const SET3 = ["v-368","v-552","v-356","v-357","v-359","v-360","v-361","v-362","v-363","v-387","v-364","v-365","v-366","v-367","v-369"];
const SET4 = ["v-370","v-371","v-372","v-373","v-374","v-375","v-376","v-377","v-378","v-379","v-380","v-381","v-382","v-383","v-561"];
const BATCH = [...SET2, ...SET3, ...SET4];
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

describe("v4.0.7 — Batch 1 sets 2–4 validation and shape", () => {
  it("all 118 profiles conform (98 at v4.0.7, 118 at v4.0.8); the 45 are exactly the researched ids, in order", () => {
    expect(validateEventProfiles()).toEqual([]);
    expect(Object.keys(EVENT_PROFILES)).toHaveLength(268); // v4.0.12 Batch 2 sets 4-6 (193 at v4.0.11) // v4.0.11 Batch 2 set 3 (168 at v4.0.10) // v4.0.10 Batch 2 set 2 (143 at v4.0.9) (118 at v4.0.8)
    expect(Object.keys(EVENT_PROFILES).slice(53, 98)).toEqual(BATCH); // v4.0.8 appends 20 more
    expect(allRows).toHaveLength(566);
    for (const id of Object.keys(EVENT_PROFILES)) {
      expect(allRows.some((r) => r.event_id === id), id).toBe(true);
    }
  });

  it("status split 4 researched / 41 partial; 6 key facts, generic hero, sourced", () => {
    const byStatus = (s: string) => BATCH.filter((id) => profile(id).research_status === s).sort();
    expect(byStatus("researched")).toEqual(["v-290", "v-370", "v-377", "v-382"].sort());
    expect(byStatus("partial")).toHaveLength(41);
    for (const id of BATCH) {
      const p = profile(id);
      expect(p.last_researched_at, id).toBe(RESEARCH_DAY);
      expect(p.next_recheck_at >= RESEARCH_DAY, id).toBe(true);
      expect(p.display.keyFacts, id).toHaveLength(6);
      expect(p.hero_image.generic, id).toBe(true);
      expect(p.hero_image.alt, id).toMatch(/not a photo of this/i);
      expect(p.sources.length, id).toBeGreaterThanOrEqual(1);
      for (const s of p.sources) {
        // v-369 carries one http:// UWW source URL exactly as researched.
        expect(s.url, id).toMatch(/^https?:\/\//);
        expect(s.publisher.length, id).toBeGreaterThan(0);
      }
      expect(p.going_reason.length, id).toBeGreaterThan(0);
      expect(p.unpublished_items.length, id).toBeGreaterThanOrEqual(1);
      expect(JSON.stringify(p), id).not.toContain('"LIVE"');
    }
  });
});

describe("v4.0.7 — entry states and Going gating at 2026-12-13", () => {
  const expected: Record<string, string> = {
    "v-257": "Club league — no public entry",
    "v-276": "Entries closed — federation championship",
    "v-282": "Entries closed — federation championship",
    "v-290": "Franchise league — no public entry",
    "v-294": "State/UT unit entry only — entries closed 20 Nov 2026",
    "v-299": "State/UT/forces teams only — no public entry",
    "v-301": "Entry closed — state-association entries ended 4 December 2026",
    "v-302": "No public entry — state/UT contingents only",
    "v-303": "Entry closed — Bengaluru leg under way 12–13 December 2026",
    "v-304": "Entries closed 21 Nov 2026 — State/UT teams only",
    "v-499": "State contingents only — championship ongoing, no public entry published",
    "v-533": "Affiliated-unit entry only — online entries 20 Dec 2026 to 10 Jan 2027",
    "v-556": "Entries on sale — closing date not published",
    "v-523": "Entries open to 27 Jan",
    "v-524": "Entries open to 27 Jan",
    "v-368": "National-team entry — no public entry",
    "v-552": "Tickets not yet on sale",
    "v-356": "Federation entry — no public entry",
    "v-357": "Federation entry only — no public entry",
    "v-359": "Federation entry only — no public entry",
    "v-360": "Top-two national teams only — no public entry",
    "v-361": "NPC entry only — no public entry",
    "v-362": "National teams by qualification — India not qualified",
    "v-363": "National federation entry only — no public entry",
    "v-387": "Elite world championship — no public entry",
    "v-364": "Elite World Tour event — no public entry",
    "v-365": "Qualified field only — no public entry; host and dates provisional",
    "v-366": "Delegation Games — no public entry",
    "v-367": "National-team championship — no public entry published",
    "v-369": "National-team championship — no public entry published",
    "v-370": "No public entry — qualification and federation entry only",
    "v-371": "No public entry — national-team entry only",
    "v-372": "No public entry — national-team qualification only",
    "v-373": "National-team entry — no public entry",
    "v-374": "Federation entry — no public entry; exact dates to be confirmed",
    "v-375": "Federation entry — no public entry",
    "v-376": "National-federation entry — no public entry",
    "v-377": "National-team World Cup — no public entry; ticket ballot closed 21 Nov 2026",
    "v-378": "Federation entry for veteran wrestlers (35–60) — 2027 deadline not yet published",
    "v-379": "Registration not yet open — 2027 entry details not published",
    "v-380": "National-team entry — no public entry",
    "v-381": "National-team entry — no public entry",
    "v-382": "National-team entry — no public entry",
    "v-383": "Federation entry — no public entry",
    "v-561": "Registration not yet confirmed by organiser",
  };

  it("exact label for all 45; Going only on v-523 and v-524", () => {
    for (const id of BATCH) {
      const entry = computeEntryState(profile(id), RESEARCH_DAY);
      const open = id === "v-523" || id === "v-524";
      expect(entry.state, id).toBe(open ? "open" : "unavailable");
      expect(entry.label, id).toBe(expected[id]);
      expect(entry.goingAllowed, id).toBe(open);
      expect(profileGoingAllowed(profile(id), RESEARCH_DAY).allowed, id).toBe(open);
    }
  });

  it("server Going rule agrees on the mapped directory rows (spot checks)", () => {
    for (const id of ["v-523", "v-524", "v-561", "v-379", "v-364", "v-368", "v-556", "v-302", "v-290"]) {
      const open = id === "v-523" || id === "v-524";
      expect(isGoingAllowedForEvent(mapped(id), null, RESEARCH_DAY).allowed, id).toBe(open);
    }
  });
});

describe("v4.0.7 — seed-source directory corrections (JSON + import mapping)", () => {
  it("v-368 Asian Relays: 12–13 Aug 2027 Chandigarh, tentative, follow lane", () => {
    const r = row("v-368");
    expect(r.start_date).toBe("2027-08-12");
    expect(r.end_date).toBe("2027-08-13");
    expect(r.date_precision).toBe("EXACT");
    expect(r.date_status).toBe("TENTATIVE");
    expect(r.city).toBe("Chandigarh");
    expect(r.follow_or_participate).toBe("follow");
    expect(r.event_description).toContain("12-13 August 2027");
    expect(r.event_description).not.toContain("exact dates TBA");
    const m = mapped("v-368");
    expect(m.start_date).toBe("2027-08-12");
    expect(eventDateLine(m as never, RESEARCH_DAY)).toContain("Aug 2027");
    expect(eventDateLine(m as never, RESEARCH_DAY)).not.toContain("May");
  });

  it("v-387 BWF Worlds: 31st edition, venue and host at seed", () => {
    const r = row("v-387");
    expect(r.event_description).toContain("31st edition");
    expect(r.event_description).not.toContain("30th edition");
    expect(r.venue).toBe("Mississauga Sport and Event Centre");
    expect(r.organizer).toContain("Badminton Canada");
    expect(mapped("v-387").venue).toBe("Mississauga Sport and Event Centre");
  });

  it("v-364 Syed Modi: lane follow (Super 100, no public entry)", () => {
    expect(row("v-364").follow_or_participate).toBe("follow");
    expect(mapped("v-364").follow_or_participate).toBe("follow");
    expect(isGoingAllowedForEvent(mapped("v-364"), null, RESEARCH_DAY).allowed).toBe(false);
  });

  it("v-365 Archery WC Final: 21st Hyundai name, host TBA country at seed", () => {
    const r = row("v-365");
    expect(r.event_name).toBe("21st Hyundai Archery World Cup Final 2027");
    expect(r.official_event_name).toContain("tentative dates, host TBA");
    expect(r.country).toBe("Host to be announced");
    expect(mapped("v-365").country).toBe("Host to be announced");
  });

  it("v-366 FISU Chungcheong: four areas, venues, age, no open-entry note", () => {
    const r = row("v-366");
    expect(r.city).toBe("Daejeon, Sejong, Chungcheongbuk-do and Chungcheongnam-do");
    expect(r.state_or_union_territory).toBe("Chungcheong"); // region retained; city carries the four areas
    expect(r.venue).toContain("Sejong Central Park");
    expect(r.age_category).toBe("Student-athletes 18-25");
    expect(r.notes).not.toContain("Open entry for India");
    expect(r.event_description).toContain("No public entry");
    const m = mapped("v-366");
    expect(eventPlaceLabel(m.city, m.state_or_union_territory)).toContain("Daejeon");
    expect(eventPlaceLabel(m.city, m.state_or_union_territory)).toContain("Chungcheong");
  });

  it("v-367/v-369 wrestling discipline includes women's wrestling", () => {
    for (const id of ["v-367", "v-369"]) {
      expect(row(id).discipline, id).toBe("Men's freestyle, men's Greco-Roman and women's wrestling");
      expect(mapped(id).discipline, id).toContain("women's wrestling");
    }
  });

  it("v-561 Bengaluru Mountain Festival: provisional, fees and AFI claim removed", () => {
    const r = row("v-561");
    expect(r.date_status).toBe("TENTATIVE");
    expect(r.verification_status).toBe("CONFIRMED");
    expect(r.price_or_registration_fee).toBeNull();
    expect(r.governing_federation).toBeNull();
    expect(r.organizer).toContain("Mountain Festival Adventures");
    expect(r.event_description).toContain("provisional");
    const m = mapped("v-561");
    expect(m.price_or_registration_fee).toBeNull();
    // EXACT+TENTATIVE carries no "(Tentative)" date-line suffix
    // (v-341 precedent: exact listed day, happening provisional);
    // the provisional state shows on the profile page and at seed.
    expect(m.date_status).toBe("TENTATIVE");
    expect(eventDateLine(m as never, RESEARCH_DAY)).toBe("31 Jan 2027");
  });

  it("v-382 Commonwealth Youth Games: venue set, organiser, para, note fixed", () => {
    const r = row("v-382");
    expect(r.venue).toContain("Marsalforn Bay");
    expect(r.venue).toContain("Tal-Qroqq National Pool");
    expect(r.venue).not.toContain("Marsa Sports Complex");
    expect(r.organizer).toBe("Commonwealth Sport Malta with Commonwealth Sport");
    expect(r.para_sport).toBe(true);
    expect(r.notes).not.toContain("Open entry for India");
    expect(mapped("v-382").para_sport).toBe(1);
  });

  it("v-518 Jaipur Marathon: suppressed fees removed at seed (card shows none)", () => {
    expect(row("v-518").price_or_registration_fee).toBeNull();
    expect(mapped("v-518").price_or_registration_fee).toBeNull();
    expect(JSON.stringify(row("v-518"))).not.toContain("3,000");
  });

  it("v-291 India A women: Pune & Mumbai / Wankhede geography at seed", () => {
    const r = row("v-291");
    expect(r.city).toBe("Pune & Mumbai");
    expect(r.venue).toContain("Wankhede Stadium, Mumbai");
    expect(r.event_description).not.toContain("Navi Mumbai");
    expect(r.event_description).not.toContain("ODI");
    expect(r.competition_format).toContain("one-day");
    const m = mapped("v-291");
    expect(eventPlaceLabel(m.city, m.state_or_union_territory)).toBe("Pune & Mumbai, Maharashtra");
  });

  it("v-510 HYROX Noida: starts 16 Jan, MuscleBlaze name at seed", () => {
    const r = row("v-510");
    expect(r.start_date).toBe("2027-01-16");
    expect(r.end_date).toBe("2027-01-17");
    expect(r.event_name).toBe("MuscleBlaze HYROX Noida 2027");
    expect(eventDateLine(mapped("v-510") as never, RESEARCH_DAY)).toContain("16");
    expect(eventDateLine(mapped("v-510") as never, RESEARCH_DAY)).not.toContain("15");
  });

  it("v-378 Veteran Wrestling: gender Men at seed", () => {
    expect(row("v-378").gender_category).toBe("Men");
    expect(mapped("v-378").gender_category).toBe("Men");
    expect(row("v-378").discipline).toContain("Men's freestyle");
  });

  it("v-372 FIFA U20 WC: unconfirmed 6 venues removed at seed", () => {
    const r = row("v-372");
    expect(r.competition_format).toBe("24 teams; host cities and venues not yet published");
    expect(r.event_description).not.toContain("6 venues");
    expect(mapped("v-372").competition_format).not.toContain("6 venues");
  });

  it("corrected rows carry 2026-12-13 verification dates and correction notes", () => {
    for (const id of ["v-368","v-387","v-364","v-365","v-366","v-367","v-369","v-561","v-382","v-518","v-291","v-510","v-378","v-372"]) {
      expect(row(id).last_verified_at, id).toBe("2026-12-13");
      expect(row(id).last_updated_at, id).toBe("2026-12-13");
      expect(row(id).notes, id).toContain("[v4.0.7, 13 Dec 2026:");
    }
  });

  it("computed counts move only as the corrections require", () => {
    const lane = (v: string) => allRows.filter((r) => r.follow_or_participate === v).length;
    expect(lane("follow")).toBe(343); // v4.0.12 sets 4-6 lane corrections // v4.0.10: v-149 participate -> follow
    expect(lane("participate")).toBe(110); // v4.0.12 sets 4-6 // v4.0.10: v-149
    expect(allRows.filter((r) => r.verification_status === "CROSS-VERIFIED")).toHaveLength(272); // v4.0.12: 3 downgraded (272/294)
    expect(allRows.filter((r) => r.para_sport)).toHaveLength(24); // v-382
    expect(allRows.filter((r) => r.price_or_registration_fee)).toHaveLength(73); // v4.0.12 fees suppressed // v4.0.10 fees; v4.0.9: v-287/v-275 suppressed, v-205 added
  });
});

describe("v4.0.7 — v-291 duplicate Ongoing chip renders once", () => {
  it("dedupeHeroChips drops the profile chip repeating the status word", () => {
    const chips = profile("v-291").display.chips;
    expect(chips).toContain("Ongoing"); // researched profile data unchanged
    const rendered = dedupeHeroChips("Ongoing", [...chips, "National A teams only — no public entry"]);
    expect(rendered.filter((c) => c === "Ongoing")).toHaveLength(0); // status chip itself is the one
    expect(rendered).toContain("T20s 3–0 India A");
    expect(dedupeHeroChips("Upcoming · Starts in 9 days", ["A", "A", "B"])).toEqual(["A", "B"]);
    const page = read("client/src/pages/event-detail.tsx");
    expect(page).toContain("dedupeHeroChips(");
    expect(page).toContain("statusChip,");
  });
});

describe("v4.0.7 — PATCH_NOTES", () => {
  it("contains v4.0.7 (v4.0.8 prepended), keeps earlier entries, records 98 and seed corrections", () => {
    const notes = read("PATCH_NOTES.md");
    expect(notes).toContain("## v4.0.7"); // v4.0.8 entry prepended
    expect(notes).toContain("## v4.0.6");
    expect(notes).toContain("## v4.0.5");
    expect(notes).toContain("98 profiled");
    for (const id of BATCH) expect(notes, id).toContain(id);
  });
});
