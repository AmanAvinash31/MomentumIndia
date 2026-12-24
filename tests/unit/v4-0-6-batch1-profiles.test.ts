/**
 * v4.0.6 — Batch 1 first 15 event profiles + v-351 hub-card fix.
 *
 * The 15 researched profiles (Batch 1 queue 1–15, International
 * first) folded into EVENT_PROFILES exactly as researched
 * 13 Dec 2026 (~/workspace/event-research/batch-1/), for 53
 * profiled events in total (38 Batch 0/specimens + 15). Directory
 * corrections are display-layer only in this patch: shipped data
 * files are byte-identical to v4.0.5. Also: the v4.0.5 cosmetic
 * defect where v-351 hub cards read "Lahore and Islamabad,
 * Multiple" (state placeholder leaking into the card place line)
 * is fixed at the display derivation (eventPlaceLabel).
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
  type EventProfile,
} from "@shared/event-profiles";
import { eventPlaceLabel } from "@shared/events-directory";
import { placeLabel } from "@/components/events/event-detail-helpers";
import { mapVerifiedEvent, type ImportDefaultsLog } from "../../scripts/import-verified-events-2026";
import { isGoingAllowedForEvent } from "../../server/registration-overrides";

const read = (p: string) => fs.readFileSync(path.resolve(__dirname, "../..", p), "utf8");
const RESEARCH_DAY = "2026-12-13";
const BATCH1 = [
  "v-291", "v-510", "v-343", "v-344", "v-345",
  "v-346", "v-509", "v-518", "v-348", "v-349",
  "v-350", "v-352", "v-353", "v-354", "v-355",
] as const;
const profile = (id: string) => getEventProfile(id)!;

/** Reader-visible surface: everything except the correction record,
 *  which names directory values as superseded/unconfirmed. */
function rendered(p: EventProfile, alsoExclude: string[] = []): string {
  const exclude = new Set(["directory_corrections", ...alsoExclude]);
  const o: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(p)) if (!exclude.has(k)) o[k] = v;
  return JSON.stringify(o);
}

const rows2026 = JSON.parse(read("server/data/verified-events-2026.json")) as any[];
const rows2027 = JSON.parse(read("server/data/verified-events-2027.json")) as any[];
const allRows = [...rows2026, ...rows2027];
const row = (id: string) => allRows.find((r) => r.event_id === id)!;
const log = (): ImportDefaultsLog => ({
  defaultedCoordinates: [], defaultedStateCity: [], defaultedDates: [],
  mappedGender: [], mappedCompleteness: [], unmappedFollowOrParticipate: [],
});
const mapped = (id: string) => mapVerifiedEvent(row(id), log());

describe("v4.0.6 — Batch 1 validation and shape", () => {
  it("all 118 profiles conform (98 at v4.0.7, 118 at v4.0.8); Batch 1 first 15 are exactly the researched ids", () => {
    expect(validateEventProfiles()).toEqual([]);
    // v4.0.7: sets 2-4 add 45 more, 98 in total.
    expect(Object.keys(EVENT_PROFILES)).toHaveLength(268); // v4.0.12 Batch 2 sets 4-6 (193 at v4.0.11) // v4.0.11 Batch 2 set 3 (168 at v4.0.10) // v4.0.10 Batch 2 set 2 (143 at v4.0.9) (118 at v4.0.8)
    expect(BATCH1.filter((id) => EVENT_PROFILES[id])).toEqual([...BATCH1]);
    // Every profiled id is a real directory record; directory total unchanged.
    expect(allRows).toHaveLength(566);
    for (const id of Object.keys(EVENT_PROFILES)) {
      expect(allRows.some((r) => r.event_id === id), id).toBe(true);
    }
  });

  it("status split 7 researched / 8 partial; 6 key facts, generic hero, sourced", () => {
    const byStatus = (s: string) =>
      BATCH1.filter((id) => profile(id).research_status === s).sort();
    expect(byStatus("researched")).toEqual(
      ["v-291", "v-343", "v-344", "v-345", "v-348", "v-350", "v-352"].sort(),
    );
    expect(byStatus("partial")).toHaveLength(8);
    for (const id of BATCH1) {
      const p = profile(id);
      expect(p.last_researched_at, id).toBe(RESEARCH_DAY);
      expect(p.next_recheck_at >= RESEARCH_DAY, id).toBe(true);
      expect(p.display.keyFacts, id).toHaveLength(6);
      expect(p.hero_image.generic, id).toBe(true);
      expect(p.hero_image.alt, id).toMatch(/not a photo of this/i);
      expect(p.sources.length, id).toBeGreaterThanOrEqual(1);
      for (const s of p.sources) {
        expect(s.url, id).toMatch(/^https:\/\//);
        expect(s.publisher.length, id).toBeGreaterThan(0);
      }
      expect(p.going_reason.length, id).toBeGreaterThan(0);
      expect(p.unpublished_items.length, id).toBeGreaterThanOrEqual(1);
    }
  });
});

describe("v4.0.6 — entry states and Going gating at 2026-12-13", () => {
  const expected: Record<string, { state: string; label: string }> = {
    "v-291": { state: "unavailable", label: "National A teams only — no public entry" },
    "v-510": { state: "unavailable", label: "Entries on sale — closing date not published" },
    "v-343": { state: "open", label: "Entries open to 18 Dec" },
    "v-344": { state: "unavailable", label: "National teams only — no public entry" },
    "v-345": { state: "unavailable", label: "Member-association entry only — no public entry" },
    "v-346": { state: "unavailable", label: "National teams only — no public entry" },
    "v-509": { state: "unavailable", label: "Registration open on official page — closing date not published" },
    "v-518": { state: "open", label: "Entries open to 5 Feb" },
    "v-348": { state: "unavailable", label: "Delegation entry only — no public entry" },
    "v-349": { state: "unavailable", label: "Closed professional field — no public entry" },
    "v-350": { state: "unavailable", label: "Qualification only — no public entry" },
    "v-352": { state: "unavailable", label: "National-federation entry only — no public entry" },
    "v-353": { state: "unavailable", label: "Team event — no public entry" },
    "v-354": { state: "unavailable", label: "Federation entry only — no public entry" },
    "v-355": { state: "unavailable", label: "Registration not yet open — 2027 fees and deadline not published" },
  };

  it("exact state/label for all 15; Going only on v-343 and v-518", () => {
    for (const id of BATCH1) {
      const entry = computeEntryState(profile(id), RESEARCH_DAY);
      expect(entry.state, id).toBe(expected[id].state);
      expect(entry.label, id).toBe(expected[id].label);
      const open = id === "v-343" || id === "v-518";
      expect(entry.goingAllowed, id).toBe(open);
      expect(profileGoingAllowed(profile(id), RESEARCH_DAY).allowed, id).toBe(open);
    }
  });

  it("server Going rule agrees on the mapped directory rows", () => {
    for (const id of BATCH1) {
      const open = id === "v-343" || id === "v-518";
      expect(isGoingAllowedForEvent(mapped(id), null, RESEARCH_DAY).allowed, id).toBe(open);
    }
  });
});

describe("v4.0.6 — spot checks (researched facts, display layer)", () => {
  it("v-291 venue is Wankhede, Mumbai — not Navi Mumbai; Ongoing, never LIVE", () => {
    const p = profile("v-291");
    expect(p.display.venueLabel).toContain("Wankhede Stadium, Mumbai");
    expect(p.display.cityLabel).toBe("Pune & Mumbai, Maharashtra");
    expect(p.display.dateLabel).toContain("Ongoing");
    expect(p.display.chips).toContain("Ongoing");
    expect(p.suppress_directory_fields).toEqual(
      expect.arrayContaining(["event_description", "city", "venue", "state_or_union_territory"]),
    );
    // Navi Mumbai survives only as the superseded May plan, named as such.
    const surface = rendered(p, ["conflict_notes", "history", "venue_notes", "sources"]);
    expect(surface).not.toContain("Navi Mumbai");
    expect(JSON.stringify(p.conflict_notes)).toContain("Navi Mumbai");
    expect(rendered(p)).not.toContain("LIVE");
    expect(p.dek.text).toContain("level 1–1");
  });

  it("v-518 directory fees are suppressed, never published as verified", () => {
    const p = profile("v-518");
    expect(p.fee_tiers).toEqual([]);
    expect(p.suppress_directory_fields).toContain("price_or_registration_fee");
    // v4.0.7: suppressed fees removed at seed source too (card shows none).
    expect(row("v-518").price_or_registration_fee).toBeNull();
    const surface = rendered(p);
    for (const amt of ["3,000", "2,500", "1,500", "1,000"]) {
      expect(surface, amt).not.toContain(amt);
    }
    expect(p.entry_rows.find((r) => r.label === "Entry fee")!.value)
      .toContain("Not published");
    expect(p.unpublished_items.map((u) => u.field)).toContain("Entry fees");
  });

  it("v-355 is the 19th edition, not the directory's 20th; venue unannounced", () => {
    const p = profile("v-355");
    expect(p.edition_label).toBe("19th edition");
    expect(p.display.venueLabel).toBe("Venue not yet announced");
    expect(p.directory_corrections.some((c) => c.correctedDisplay === "19th edition")).toBe(true);
    const surface = rendered(p, ["conflict_notes"]);
    expect(surface).not.toContain("20th");
  });

  it("v-346 venues are labelled reported, not primary-confirmed", () => {
    const p = profile("v-346");
    expect(p.research_status).toBe("partial");
    expect(p.display.venueLabel).toContain("Rajgir");
    expect(p.display.venueLabel).toContain("Rourkela");
    const surface = rendered(p);
    expect(surface).toContain("per fixture reporting");
    expect(surface).toContain("Venues TBC");
    expect(p.unpublished_items.map((u) => u.field))
      .toContain("FIH/Hockey India primary venue confirmation");
    expect(JSON.stringify(p.conflict_notes)).toContain("reported venues");
  });

  it("v-510 dates corrected at display layer to 16–17 Jan 2027", () => {
    const p = profile("v-510");
    expect(p.display.dateLabel).toContain("16");
    expect(p.display.dateLabel).toContain("17 Jan 2027");
    expect(p.suppress_directory_fields).toContain("start_date");
    // v4.0.7: seed row corrected too (was 2027-01-15, display-layer only in v4.0.6).
    expect(row("v-510").start_date).toBe("2027-01-16");
  });

  it("v-345 venue refined; 25th edition labelled directory-only", () => {
    const p = profile("v-345");
    expect(p.display.venueLabel).toContain("Indira Gandhi Sports Complex");
    expect(p.edition_label).toContain("per directory; not stated in prospectus");
    expect(p.suppress_directory_fields).toContain("venue");
  });
});

describe("v4.0.6 — v-351 hub-card place line (Multiple placeholder leak)", () => {
  it("eventPlaceLabel drops Multiple/TBC, keeps real places, invents nothing", () => {
    // The defect: DB row city "Lahore and Islamabad", state "Multiple".
    expect(eventPlaceLabel("Lahore and Islamabad", "Multiple")).toBe("Lahore and Islamabad");
    expect(eventPlaceLabel("Lahore and Islamabad", "Multiple", "Pakistan"))
      .toBe("Lahore and Islamabad, Pakistan");
    expect(eventPlaceLabel("Mumbai", "Maharashtra")).toBe("Mumbai, Maharashtra");
    expect(eventPlaceLabel("Multiple", "Multiple")).toBe("City not published");
    expect(eventPlaceLabel("TBC", "Haryana")).toBe("Haryana");
    expect(eventPlaceLabel(null, null, "India")).toBe("City not published");
    expect(eventPlaceLabel(null, null, "India", "")).toBe("");
    // Event-detail helper delegates to the same derivation.
    expect(placeLabel("Lahore and Islamabad", "Multiple")).toBe("Lahore and Islamabad");
    expect(placeLabel("Kolkata", "West Bengal", "India")).toBe("Kolkata, West Bengal, India");
  });

  it("mapped v-351 row renders a clean hub-card place line; EvCard uses it", () => {
    const m = mapped("v-351");
    expect(m.city).toBe("Lahore and Islamabad");
    expect(m.state_or_union_territory).toBe("Multiple");
    const line = eventPlaceLabel(m.city, m.state_or_union_territory);
    expect(line).toBe("Lahore and Islamabad");
    expect(line).not.toContain("Multiple");
    const card = read("client/src/components/events/events-ev-card.tsx");
    expect(card).toContain("eventPlaceLabel(ev.city, ev.state_or_union_territory)");
    expect(card).not.toContain("{ev.city}, {ev.state_or_union_territory}");
  });
});

describe("v4.0.6 — PATCH_NOTES", () => {
  it("contains v4.0.6 (v4.0.7 prepended), keeps v4.0.5/v4.0.4/v4.0.3, records 53 and the hub fix", () => {
    const notes = read("PATCH_NOTES.md");
    expect(notes).toContain("## v4.0.6"); // v4.0.7 entry prepended above it
    expect(notes).toContain("## v4.0.5");
    expect(notes).toContain("## v4.0.4");
    expect(notes).toContain("## v4.0.3 — amplified individual event pages");
    expect(notes).toContain("53 profiled");
    expect(notes).toContain("Lahore and Islamabad, Multiple");
    for (const id of BATCH1) expect(notes, id).toContain(id);
  });
});
