/**
 * v4.0.5 — Batch 0 complete (remaining 25 profiles) + directory-data
 * corrections.
 *
 * The 25 researched profiles (queue 11–35) folded into EVENT_PROFILES
 * exactly as researched 13 Dec 2026 (~/workspace/event-research/
 * batch-0/), for 38 profiled events in total; v-313 research_status
 * flipped "researched" -> "partial" as the single deliberate
 * deviation (matching its research report). Directory corrections
 * are asserted at the seed source (both verified-events JSONs), in
 * the import mapping (re-running an import cannot revert them), and
 * in the listing derivations (live status, next-3, sorting, hero
 * eligibility, Going gating).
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
import {
  liveStatus,
  next3Events,
  sortUpcomingFirst,
  type DirectoryEventInput,
} from "@shared/events-directory";
import { isHeroEligible } from "@shared/hero-lead";
import { validateEventFiles } from "@shared/events-validator";
import { mapVerifiedEvent, type ImportDefaultsLog } from "../../scripts/import-verified-events-2026";
import { isGoingAllowedForEvent } from "../../server/registration-overrides";

const read = (p: string) => fs.readFileSync(path.resolve(__dirname, "../..", p), "utf8");
const RESEARCH_DAY = "2026-12-13";
const REST25 = [
  "v-325", "v-315", "v-550", "v-551", "v-316", "v-317", "v-318", "v-298", "v-319", "v-500",
  "v-320", "v-321", "v-505", "v-545", "v-324", "v-351", "v-338", "v-339", "v-340", "v-341",
  "v-553", "v-522", "v-555", "v-560", "v-342",
] as const;
const ALL38 = [
  "v-314", "v-308", "v-310",
  "v-306", "v-307", "v-305", "v-300", "v-394", "v-309", "v-333", "v-311", "v-312", "v-313",
  ...REST25,
];
// v4.0.6: Batch 1 first 15 join the 38 for 53 profiled in total.
// v4.0.7: Batch 1 sets 2-4 (45 more) join for 98 profiled in total.
const BATCH1_15 = [
  "v-291", "v-510", "v-343", "v-344", "v-345", "v-346", "v-509", "v-518",
  "v-348", "v-349", "v-350", "v-352", "v-353", "v-354", "v-355",
];
const BATCH1_REST45 = [
  "v-257", "v-276", "v-282", "v-290", "v-294", "v-299", "v-301", "v-302", "v-303", "v-304", "v-499", "v-533", "v-556", "v-523", "v-524", "v-368", "v-552", "v-356", "v-357", "v-359", "v-360", "v-361", "v-362", "v-363", "v-387", "v-364", "v-365", "v-366", "v-367", "v-369", "v-370", "v-371", "v-372", "v-373", "v-374", "v-375", "v-376", "v-377", "v-378", "v-379", "v-380", "v-381", "v-382", "v-383", "v-561",
];
const ALL53 = [...ALL38, ...BATCH1_15];
const ALL98 = [...ALL53, ...BATCH1_REST45];
// v4.0.8: Batch 1 sets 5-6 (final 20) join for 118 profiled in total.
const BATCH1_FINAL20 = [
  "v-566", "v-516", "v-525", "v-557", "v-562", "v-526", "v-563", "v-530", "v-531", "v-565", "v-514", "v-527", "v-558", "v-528", "v-347", "v-559", "v-517", "v-358", "v-513", "v-554",
];
const ALL118 = [...ALL98, ...BATCH1_FINAL20];

const rows2026 = JSON.parse(read("server/data/verified-events-2026.json")) as any[];
const rows2027 = JSON.parse(read("server/data/verified-events-2027.json")) as any[];
const allRows = [...rows2026, ...rows2027];
const row = (id: string) => allRows.find((r) => r.event_id === id)!;
const log = (): ImportDefaultsLog => ({
  defaultedCoordinates: [], defaultedStateCity: [], defaultedDates: [],
  mappedGender: [], mappedCompleteness: [], unmappedFollowOrParticipate: [],
});
const mapped = (id: string) => mapVerifiedEvent(row(id), log());

describe("v4.0.5 — Batch 0 complete: validation and shape", () => {
  it("all 118 profiles conform; exact 118 ids (38 Batch 0/specimens + 80 Batch 1, v4.0.8)", () => {
    expect(validateEventProfiles()).toEqual([]);
    expect(Object.keys(EVENT_PROFILES).slice(0, 118).sort()).toEqual([...ALL118].sort()); // v4.0.9: first 118 unchanged, 25 Batch 2 templates appended
    expect(REST25.filter((id) => EVENT_PROFILES[id])).toEqual([...REST25]);
  });

  it("v-313 is partial (single deliberate deviation); status split of the 25", () => {
    expect(getEventProfile("v-313")!.research_status).toBe("partial");
    const byStatus = (s: string) =>
      REST25.filter((id) => getEventProfile(id)!.research_status === s).sort();
    expect(byStatus("researched")).toEqual(["v-316", "v-324", "v-545"]);
    expect(byStatus("partial")).toHaveLength(22);
    for (const id of REST25) {
      const p = getEventProfile(id)!;
      expect(p.last_researched_at, id).toBe(RESEARCH_DAY);
      expect(p.next_recheck_at >= RESEARCH_DAY, id).toBe(true);
      expect(p.display.keyFacts, id).toHaveLength(6);
      expect(p.hero_image.generic, id).toBe(true);
      expect(p.sources.length, id).toBeGreaterThanOrEqual(1);
      for (const s of p.sources) expect(s.url, id).toMatch(/^https:\/\//);
    }
  });

  it("directory JSONs still validate and total 566 (479 + 87, no record moved)", () => {
    expect(rows2026).toHaveLength(479);
    expect(rows2027).toHaveLength(87);
    // v4.0.12: v-220 competition_level and v-237/v-390 gender_category
    // canonicalised at seed source, so the validator is clean again.
    expect(validateEventFiles([
      { label: "verified-events-2026.json", rows: rows2026 },
      { label: "verified-events-2027.json", rows: rows2027 },
    ])).toEqual([]);
    // Corrected records stay in their original files.
    for (const id of ["v-315", "v-298", "v-545", "v-550"]) {
      expect(rows2026.some((r) => r.event_id === id), id).toBe(true);
    }
    for (const id of ["v-351", "v-338", "v-339", "v-341", "v-560", "v-522", "v-555", "v-553"]) {
      expect(rows2027.some((r) => r.event_id === id), id).toBe(true);
    }
  });
});

describe("v4.0.5 — entry states and Going gating at 2026-12-13", () => {
  const expected: Record<string, { state: string; label: string }> = {
    "v-325": { state: "unavailable", label: "Team entry only — through state/member selection" },
    "v-315": { state: "unavailable", label: "Postponed — team entry only; new dates not published" },
    "v-550": { state: "unavailable", label: "Affiliated-unit teams only — entry details not published" },
    "v-551": { state: "unavailable", label: "Age-group national championships — entry details not published" },
    "v-316": { state: "closed", label: "Registration closed 10 Dec 2026" },
    "v-317": { state: "unavailable", label: "State/UT team entry only — no public entry" },
    "v-318": { state: "unavailable", label: "Team championship · no public entry route published" },
    "v-298": { state: "unavailable", label: "Dates and venue not yet published · no entry route published" },
    "v-319": { state: "unavailable", label: "State-selected teams only — no public entry" },
    "v-500": { state: "unavailable", label: "No entry route published — federation listing only" },
    "v-320": { state: "closed", label: "Registration deadline published two ways — organiser 12 Dec (past), listing 14 Dec; check organiser" },
    "v-321": { state: "unavailable", label: "Team entry only — through state/UT associations (online entry by 23 Dec 2026)" },
    "v-505": { state: "unavailable", label: "Affiliated-unit state teams only — entry details not published" },
    "v-545": { state: "unavailable", label: "Entries closed 10 Dec 2026 — district/associate units only" },
    "v-324": { state: "unavailable", label: "Team entry only — through State/UT and departmental units" },
    "v-351": { state: "unavailable", label: "National delegations only — no public entry; India clearance not confirmed" },
    "v-338": { state: "unavailable", label: "Franchise league · squads finalised · no public entry" },
    "v-339": { state: "unavailable", label: "Selection trials · tentative months only · no entry route published" },
    "v-340": { state: "closed", label: "Entries closed — registration ended 25 Nov 2026" },
    "v-341": { state: "unavailable", label: "Team entry only — no public entry" },
    "v-553": { state: "open", label: "Entries open to 23 Dec" },
    "v-522": { state: "unavailable", label: "Ticketing not yet open on the official site; fee and deadline not published" }, // v4.0.8 fee policy
    "v-555": { state: "unavailable", label: "Entries on sale — closing date not published" },
    "v-560": { state: "open", label: "Entries open to 4 Jan" },
    "v-342": { state: "unavailable", label: "Closed team championship — member-association nomination only, no public entry" },
  };

  it("exact state/label for all 25; Going only on v-553, v-560 (v-522 suppressed v4.0.8)", () => {
    for (const id of REST25) {
      const entry = computeEntryState(getEventProfile(id)!, RESEARCH_DAY);
      expect(entry.state, id).toBe(expected[id].state);
      expect(entry.label, id).toBe(expected[id].label);
      const open = ["v-553", "v-560"].includes(id); // v4.0.8: v-522 unavailable
      expect(entry.goingAllowed, id).toBe(open);
      expect(profileGoingAllowed(getEventProfile(id)!, RESEARCH_DAY).allowed, id).toBe(open);
    }
    // 11–20: 9 unavailable + v-316 closed; 21–30: 8 unavailable +
    // v-320/v-340 closed; 31–35: 3 open + 2 unavailable.
    const states = REST25.map((id) => computeEntryState(getEventProfile(id)!, RESEARCH_DAY).state);
    expect(states.filter((s) => s === "unavailable")).toHaveLength(20); // v4.0.8: v-522
    expect(states.filter((s) => s === "closed")).toHaveLength(3);
    expect(states.filter((s) => s === "open")).toHaveLength(2); // v4.0.8: v-522
  });

  it("server Going rule agrees: open two allowed, v-522/postponed/team-only refused (v4.0.8)", () => {
    for (const id of ["v-553", "v-560"]) {
      const r = mapped(id);
      expect(isGoingAllowedForEvent(r, null, RESEARCH_DAY).allowed, id).toBe(true);
    }
    // Lane follow decides first; with a participate lane the
    // postponed guard is what refuses.
    expect(isGoingAllowedForEvent(mapped("v-315"), null, RESEARCH_DAY).allowed).toBe(false);
    expect(isGoingAllowedForEvent(
      { ...mapped("v-315"), follow_or_participate: "both" }, null, RESEARCH_DAY,
    )).toEqual({ allowed: false, reason: "postponed_or_cancelled" });
    for (const id of ["v-522", "v-321", "v-319", "v-341", "v-351"]) {
      expect(isGoingAllowedForEvent(mapped(id), null, RESEARCH_DAY).allowed, id).toBe(false);
    }
  });
});

describe("v4.0.5 — directory-data corrections at seed source + import mapping", () => {
  it("v-315 POSTPONED: Patna December gone from JSON, mapping, listings, hero", () => {
    const r = row("v-315");
    expect(r.event_status).toBe("POSTPONED");
    expect(r.start_date).toBeNull();
    expect(r.end_date).toBeNull();
    expect(r.date_precision).toBe("TBA");
    expect(r.date_status).toBe("TBA");
    expect(r.city).toBeNull();
    expect(r.state_or_union_territory).toBeNull();
    expect(r.venue).toBeNull();
    expect(r.follow_or_participate).toBe("follow");
    expect(r.registration_deadline).toBeNull();
    expect(r.event_description).toContain("POSTPONED");
    expect(r.event_description).toContain("January 2027");
    expect(r.notes).toContain("PTI 10 Dec 2026");
    const m = mapped("v-315");
    expect(m.event_status).toBe("POSTPONED");
    expect(m.start_date).toBeNull();
    expect(liveStatus(m, RESEARCH_DAY)).toBe("postponed");
    expect(liveStatus(m, "2026-12-21")).toBe("postponed");
    expect(isHeroEligible(m)).toBe(false);
    // Never in Next 3, and sorts after upcoming/completed.
    const dir = allRows.map((x) => mapped(x.event_id)) as unknown as DirectoryEventInput[];
    expect(next3Events(dir, RESEARCH_DAY).map((e) => e.event_id)).not.toContain("v-315");
    const sorted = sortUpcomingFirst(dir, RESEARCH_DAY).map((e) => e.event_id);
    expect(sorted.indexOf("v-315")).toBeGreaterThan(sorted.indexOf("v-314"));
  });

  it("v-298 February 2027 Haryana; December/Meghalaya gone", () => {
    const r = row("v-298");
    expect(r.state_or_union_territory).toBe("Haryana");
    expect(r.city).toBeNull();
    expect(r.venue).toBeNull();
    expect(r.date_precision).toBe("MONTH");
    expect(r.date_status).toBe("TBA");
    expect(r.start_date).toBe("2027-02-01");
    expect(r.end_date).toBe("2027-02-28");
    expect(r.event_description).toContain("February 2027 in Haryana");
    expect(r.event_description).not.toContain("Meghalaya");
    const m = mapped("v-298");
    expect(liveStatus(m, RESEARCH_DAY)).toBe("tba");
    expect(isHeroEligible(m)).toBe(false);
  });

  it("v-351 South Asian Games 18–27 Sep 2027, Lahore and Islamabad", () => {
    const r = row("v-351");
    expect(r.start_date).toBe("2027-09-18");
    expect(r.end_date).toBe("2027-09-27");
    expect(r.date_precision).toBe("EXACT");
    expect(r.date_status).toBe("CONFIRMED");
    expect(r.city).toBe("Lahore and Islamabad");
    expect(r.country).toBe("Pakistan");
    expect(r.latitude).toBeNull();
    expect(r.longitude).toBeNull();
    expect(r.event_description).toContain("18-27 September 2027");
    expect(r.event_description).toContain("not finally confirmed");
    expect(r.event_description).not.toContain("postponed for a sixth time");
    expect(r.notes).toContain("POA 27 Nov 2026");
    expect(r.notes).toContain("OCA 29 Nov 2026");
    expect(liveStatus(mapped("v-351"), RESEARCH_DAY)).toBe("upcoming");
  });

  it("v-545 Rajasthan Cross Country 23–24 Dec 2026, Alwar (not Tonk)", () => {
    const r = row("v-545");
    expect(r.start_date).toBe("2026-12-23");
    expect(r.end_date).toBe("2026-12-24");
    expect(r.city).toBe("Alwar");
    expect(r.event_description).toContain("Alwar");
    expect(r.event_description).not.toContain("Tonk");
    expect(r.latitude).toBeNull();
    expect(mapped("v-545").city).toBe("Alwar");
  });

  it("v-339 tentative months only; Final 20 is the squad, not 20 February", () => {
    const r = row("v-339");
    expect(r.date_precision).toBe("MONTH");
    expect(r.date_status).toBe("TENTATIVE");
    expect(r.start_date).toBe("2026-12-01");
    expect(r.end_date).toBe("2027-02-28");
    expect(r.event_description).toContain("20-player squad, not 20 February");
    expect(r.event_description).not.toContain("20 February 2027");
    expect(isHeroEligible(mapped("v-339"))).toBe(false);
  });

  it("v-338 tentative January window only; exact 1–7 Jan days gone", () => {
    const r = row("v-338");
    expect(r.date_precision).toBe("MONTH");
    expect(r.date_status).toBe("TENTATIVE");
    expect(r.start_date).toBe("2027-01-01");
    expect(r.end_date).toBe("2027-01-31");
    expect(r.event_description).toContain("first week of January 2027");
    expect(r.event_description).toContain("exact start date, fixtures and venue are not published");
    expect(isHeroEligible(mapped("v-338"))).toBe(false);
  });

  it("v-341 circular dates kept, AKFI conflict labelled, not resolved", () => {
    const r = row("v-341");
    expect(r.start_date).toBe("2027-01-07");
    expect(r.end_date).toBe("2027-01-10");
    expect(r.city).toBe("Mandya");
    expect(r.date_status).toBe("TENTATIVE");
    expect(r.event_description).toContain("15-18 January 2027");
    expect(r.event_description).toContain("conflict is unresolved");
    expect(mapped("v-341").date_status).toBe("TENTATIVE");
  });

  it("v-560 renamed The Goan Coastal Odyssey; SFI claim dropped", () => {
    const r = row("v-560");
    expect(r.event_name).toBe("The Goan Coastal Odyssey 2027");
    expect(r.official_event_name).toBe("The Goan Coastal Odyssey 2027");
    expect(r.governing_federation).toBeNull();
    expect(r.event_description).not.toContain("Aquatic Crown");
    expect(mapped("v-560").event_name).toBe("The Goan Coastal Odyssey 2027");
    expect(mapped("v-560").governing_federation).toBeNull();
  });

  it("v-522 venue Lulu Mall; AFI claim dropped", () => {
    const r = row("v-522");
    expect(r.venue).toBe("Lulu Mall");
    expect(r.city).toBe("Thiruvananthapuram");
    expect(r.governing_federation).toBeNull();
    expect(mapped("v-522").venue).toBe("Lulu Mall");
  });

  it("v-555 Spectacom Global is producer, not governing federation", () => {
    const r = row("v-555");
    expect(r.governing_federation).toBeNull();
    expect(r.organizer).toContain("Spectacom Global");
    expect(mapped("v-555").governing_federation).toBeNull();
  });

  it("v-553 venue Anna Swimming Pool, Chepauk; deadline 23 Dec 2026", () => {
    const r = row("v-553");
    expect(r.venue).toBe("Anna Swimming Pool, Chepauk");
    expect(r.registration_deadline).toBe("2026-12-23");
    expect(mapped("v-553").venue).toBe("Anna Swimming Pool, Chepauk");
    expect(mapped("v-553").registration_deadline).toBe("2026-12-23");
  });

  it("v-550 provisional, Kokamthan near Shirdi, separate men's/women's stated", () => {
    const r = row("v-550");
    expect(r.date_status).toBe("TENTATIVE");
    expect(r.city).toBe("Kokamthan");
    expect(r.venue).toContain("Kokamthan (near Shirdi)");
    expect(r.event_description).toContain("provisional");
    expect(r.event_description).toContain("separate Senior Men and Senior Women");
    expect(r.event_description).toContain("does not list this championship");
    expect(r.latitude).toBeNull();
    expect(mapped("v-550").city).toBe("Kokamthan");
    expect(mapped("v-550").date_status).toBe("TENTATIVE");
  });

  it("next-30-days start window 38 (v4.0.10: v-006/v-015/v-020 rolled into Jan 2027)", () => {
    const inWindow = allRows.filter(
      (r) => r.start_date && r.start_date >= "2026-12-13" && r.start_date <= "2027-01-12",
    );
    expect(inWindow).toHaveLength(38); // v4.0.10 roll-forward
    for (const id of ["v-315", "v-298", "v-351", "v-339"]) {
      expect(inWindow.some((r) => r.event_id === id), id).toBe(false);
    }
  });
});

describe("v4.0.5 — PATCH_NOTES", () => {
  it("keeps v4.0.5 header (v4.0.6 prepends), keeps v4.0.4/v4.0.3, records deviation and corrections", () => {
    const notes = read("PATCH_NOTES.md");
    expect(notes).toContain("## v4.0.5");
    expect(notes).toContain("## v4.0.4");
    expect(notes).toContain("## v4.0.3 — amplified individual event pages");
    expect(notes).toContain("38 profiled");
    expect(notes).toContain("Single deliberate deviation");
    for (const id of ["v-315", "v-298", "v-351", "v-545", "v-339", "v-338", "v-341", "v-560", "v-522", "v-555", "v-553", "v-550"]) {
      expect(notes, id).toContain(id);
    }
  });
});
