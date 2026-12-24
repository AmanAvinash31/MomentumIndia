/**
 * v4.0.12 — Batch 2 sets 4-6 (75 profiles, 268 total).
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  EVENT_PROFILES, EVENT_EDITION_LINKS, computeEntryState, getEditionLink,
  getEventProfile, profileGoingAllowed, validateEventProfiles,
} from "@shared/event-profiles";
import { mapVerifiedEvent, type ImportDefaultsLog } from "../../scripts/import-verified-events-2026";
import { isGoingAllowedForEvent } from "../../server/registration-overrides";

const read = (p: string) => fs.readFileSync(path.resolve(__dirname, "../..", p), "utf8");
const DAY = "2026-12-13";
const BATCH = ["v-284","v-286","v-268","v-411","v-271","v-332","v-266","v-269","v-270","v-258","v-520","v-260","v-243","v-403","v-254","v-402","v-256","v-259","v-264","v-265","v-398","v-255","v-263","v-234","v-249","v-248","v-390","v-245","v-238","v-240","v-242","v-231","v-429","v-232","v-224","v-207","v-237","v-241","v-226","v-228","v-503","v-428","v-223","v-227","v-519","v-399","v-498","v-219","v-220","v-397","v-214","v-221","v-222","v-225","v-218","v-215","v-217","v-401","v-206","v-211","v-204","v-200","v-423","v-201","v-202","v-422","v-444","v-198","v-564","v-199","v-197","v-327","v-443","v-188","v-195"];
const profile = (id: string) => getEventProfile(id)!;
const rows = [...JSON.parse(read("server/data/verified-events-2026.json")), ...JSON.parse(read("server/data/verified-events-2027.json"))] as any[];
const row = (id: string) => rows.find((r) => r.event_id === id)!;
const log = (): ImportDefaultsLog => ({ defaultedCoordinates: [], defaultedStateCity: [], defaultedDates: [], mappedGender: [], mappedCompleteness: [], unmappedFollowOrParticipate: [] });

describe("v4.0.12 — Batch 2 sets 4-6 profiles", () => {
  it("268 profiles validate; the 75 are exactly the researched ids, in order", () => {
    expect(validateEventProfiles()).toEqual([]);
    expect(Object.keys(EVENT_PROFILES)).toHaveLength(268);
    expect(Object.keys(EVENT_PROFILES).slice(193)).toEqual(BATCH);
    expect(rows).toHaveLength(566);
    for (const id of Object.keys(EVENT_PROFILES)) expect(rows.some((r) => r.event_id === id), id).toBe(true);
  });
  it("2 researched / 73 partial; totals; generic hero; no LIVE", () => {
    expect(BATCH.filter((id) => profile(id).research_status === "researched")).toEqual(["v-260", "v-243"]);
    const sum = (fn: (p: any) => number) => BATCH.reduce((n, id) => n + fn(profile(id)), 0);
    expect(sum((p) => p.sources.length)).toBe(470);
    expect(sum((p) => p.unpublished_items.length)).toBe(395);
    expect(sum((p) => p.conflict_notes.length)).toBe(171);
    expect(sum((p) => p.directory_corrections.length)).toBe(293);
    for (const id of BATCH) {
      const p = profile(id);
      expect(p.display.keyFacts, id).toHaveLength(6);
      expect(p.highlight_tiles, id).toHaveLength(4);
      expect(p.hero_image.generic, id).toBe(true);
      expect(JSON.stringify(p), id).not.toContain('"LIVE"');
    }
  });
  it("entry: v-398 closed, other 74 unavailable; Going withheld on all 75; server agrees", () => {
    for (const id of BATCH) {
      expect(profileGoingAllowed(profile(id), DAY).allowed, id).toBe(false);
      const r = row(id);
      expect(isGoingAllowedForEvent({ event_id: id, follow_or_participate: r.follow_or_participate, event_status: r.event_status, start_date: r.start_date, end_date: r.end_date, registration_deadline: r.registration_deadline } as any, null, DAY).allowed, id).toBe(false);
    }
    expect(computeEntryState(profile("v-398"), DAY).state).toBe("closed");
  });
  it("same-series pairs cross-link (35 directional entries); v-403/v-400 left", () => {
    expect(Object.keys(EVENT_EDITION_LINKS)).toHaveLength(35);
    expect(getEditionLink("v-284")?.event_id).toBe("v-264");
    expect(getEditionLink("v-264")?.event_id).toBe("v-284");
    expect(getEditionLink("v-207")?.event_id).toBe("v-256");
    expect(getEditionLink("v-256")?.event_id).toBe("v-207");
    expect(getEditionLink("v-211")?.event_id).toBe("v-332");
    expect(getEditionLink("v-332")?.event_id).toBe("v-211");
    expect(getEditionLink("v-443")?.event_id).toBe("v-444");
    expect(getEditionLink("v-444")?.event_id).toBe("v-423");
    expect(getEditionLink("v-221")?.event_id).toBe("v-202");
    expect(getEditionLink("v-199")?.event_id).toBe("v-227");
    expect(getEditionLink("v-398")?.event_id).toBe("v-399");
    expect(getEditionLink("v-399")?.event_id).toBe("v-398");
    expect(getEditionLink("v-403")).toBeUndefined(); // v-400 not in these sets
    expect(getEventProfile("v-400")).toBeUndefined();
  });
  it("v-260 rolled to Sail India 2027; v-520 postponed tentative; v-399 date fixed", () => {
    const r = row("v-260");
    expect(r.event_name).toBe("Sail India 2027");
    expect(r.start_date).toBe("2027-01-27"); expect(r.end_date).toBe("2027-02-02");
    expect(r.venue).toContain("Girgaon Chowpatty");
    expect(r.event_status).toBe("UPCOMING");
    const s = row("v-520");
    expect(s.event_status).toBe("POSTPONED");
    expect(s.start_date).toBe("2027-01-31"); expect(s.date_status).toBe("TENTATIVE");
    expect(s.governing_federation).toBeNull();
    expect(row("v-399").start_date).toBe("2026-10-18");
    expect(row("v-399").end_date).toBe("2026-10-18");
    expect(row("v-256").city).toBe("Coimbatore");
    expect(row("v-256").start_date).toBe("2026-12-11");
    expect(row("v-198").sport).toBe("Running");
    expect(row("v-234").end_date).toBe("2027-02-03");
  });
  it("authority disputes labelled; seed counts; all 75 stamped + mappable", () => {
    expect(row("v-220").competition_level).toBe("National"); // dispute in governing/description/profile, level enum canonical
    expect(row("v-220").governing_federation).toContain("disputed");
    expect(row("v-218").verification_status).toBe("CONFIRMED");
    expect(row("v-215").governing_federation).toBeNull();
    expect(row("v-215").organizer).toBeNull();
    expect(rows.filter((x) => x.event_status === "COMPLETED")).toHaveLength(425);
    expect(rows.filter((x) => x.event_status === "UPCOMING")).toHaveLength(136);
    expect(rows.filter((x) => x.event_status === "ONGOING")).toHaveLength(3);
    expect(rows.filter((x) => x.event_status === "POSTPONED")).toHaveLength(2);
    for (const id of BATCH) {
      expect(row(id).last_verified_at, id).toBe("2026-12-13");
      expect(row(id).notes, id).toContain("v4.0.12");
      expect(mapVerifiedEvent(row(id), log()).event_id, id).toBe(id);
    }
  });
});

describe("v4.0.12 — PATCH_NOTES", () => {
  it("header entry present", () => {
    expect(read("PATCH_NOTES.md").startsWith("## v4.0.12")).toBe(true);
  });
});
