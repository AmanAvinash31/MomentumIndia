/**
 * v4.0.4 — Batch 0 event profiles (first 10 next-30-days events).
 *
 * The 10 researched profiles folded into EVENT_PROFILES exactly as
 * researched 13 Dec 2026 (~/workspace/event-research/batch-0/).
 * Validation, status split, per-profile spot checks, suppressed
 * directory values staying off display surfaces, entry states +
 * Going gating at 2026-12-13, and PATCH_NOTES. Pure helpers only.
 *
 * Known research-deliverable discrepancy, asserted as-is rather
 * than silently fixed in v4.0.4: REPORT.md describes v-313 as
 * "partial" (4 researched / 6 partial), but the profile data
 * carried research_status "researched" for v-313. v4.0.5 flips
 * v-313 to "partial" as its single deliberate deviation, so the
 * split is now 4 researched / 6 partial. See PATCH_NOTES v4.0.5.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  EVENT_PROFILES,
  computeEntryState,
  getEventProfile,
  profileGoingAllowed,
  unpublishedLedger,
  validateEventProfiles,
  type EventProfile,
} from "@shared/event-profiles";
import { isGoingAllowedForEvent } from "../../server/registration-overrides";

const read = (p: string) => fs.readFileSync(path.resolve(__dirname, "../..", p), "utf8");
const RESEARCH_DAY = "2026-12-13";
const BATCH0 = [
  "v-306", "v-307", "v-305", "v-300", "v-394",
  "v-309", "v-333", "v-311", "v-312", "v-313",
] as const;
const profile = (id: string) => getEventProfile(id)!;

/**
 * Rendered-ish surface: everything a reader can see except the
 * correction record (which names directory values as superseded)
 * and, where a value is legitimately named only as unconfirmed,
 * the conflict notes. Never a blanket whole-profile assertion.
 */
function rendered(p: EventProfile, alsoExclude: string[] = []): string {
  const exclude = new Set(["directory_corrections", ...alsoExclude]);
  const o: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(p)) if (!exclude.has(k)) o[k] = v;
  return JSON.stringify(o);
}

describe("v4.0.4 — Batch 0 validation and shape", () => {
  it("all 118 profiles conform (98 at v4.0.7); Batch 0 first ten are exactly the 10 researched ids", () => {
    expect(validateEventProfiles()).toEqual([]);
    // v4.0.7: Batch 1 sets 2-4 added — 98 profiles in total.
    expect(Object.keys(EVENT_PROFILES)).toHaveLength(268); // v4.0.12 Batch 2 sets 4-6 (193 at v4.0.11) // v4.0.11 Batch 2 set 3 (168 at v4.0.10) // v4.0.10 Batch 2 set 2 (143 at v4.0.9) (118 at v4.0.8)
    expect(BATCH0.filter((id) => EVENT_PROFILES[id])).toEqual([...BATCH0]);
  });

  it("research status split (v-313 flipped to partial in v4.0.5)", () => {
    const byStatus = (s: string) =>
      BATCH0.filter((id) => profile(id).research_status === s).sort();
    // v4.0.5 deliberate deviation: v-313 "researched" -> "partial",
    // matching its research report (single primary source).
    expect(byStatus("researched")).toEqual(["v-306", "v-307", "v-312", "v-394"]);
    expect(byStatus("partial")).toEqual(["v-300", "v-305", "v-309", "v-311", "v-313", "v-333"]);
    for (const id of BATCH0) {
      expect(profile(id).last_researched_at).toBe(RESEARCH_DAY);
      expect(profile(id).next_recheck_at >= RESEARCH_DAY).toBe(true);
    }
  });

  it("6 key facts, sourced publishers and generic hero imagery on every Batch 0 profile", () => {
    for (const id of BATCH0) {
      const p = profile(id);
      expect(p.display.keyFacts).toHaveLength(6);
      expect(p.sources.length).toBeGreaterThanOrEqual(1);
      for (const s of p.sources) {
        expect(s.url).toMatch(/^https:\/\//);
        expect(s.publisher.length).toBeGreaterThan(0);
        expect(s.label.length).toBeGreaterThan(0);
      }
      expect(p.hero_image.generic).toBe(true);
      expect(p.hero_image.alt).toMatch(/not a photo of this/i);
      expect(unpublishedLedger(p).length).toBeGreaterThanOrEqual(4);
      expect(p.going_reason.length).toBeGreaterThan(0);
    }
    // v-313 rests on a single primary source (KSBA schedule PDF).
    expect(profile("v-313").sources).toHaveLength(1);
    expect(profile("v-313").sources[0].publisher).toContain("KSBA");
    // The other nine carry at least five sources each.
    for (const id of BATCH0.filter((i) => i !== "v-313")) {
      expect(profile(id).sources.length).toBeGreaterThanOrEqual(5);
    }
  });
});

describe("v4.0.4 — entry states and Going gating at 2026-12-13", () => {
  const expected: Record<string, { state: string; label: string }> = {
    "v-306": { state: "closed", label: "Entries closed — no race-day bibs" },
    "v-307": { state: "unavailable", label: "National teams only — no public entry" },
    "v-305": { state: "unavailable", label: "Race day 13 Dec — no entry route published as open" },
    "v-300": { state: "unavailable", label: "Team entry only — entries by name closed 1 Dec" },
    "v-394": { state: "unavailable", label: "National-team entry · 12 nations confirmed" },
    "v-309": { state: "unavailable", label: "Member-association entry · entries closed 28 Nov 2026" },
    "v-333": { state: "unavailable", label: "No public entry route published" },
    "v-311": { state: "unavailable", label: "Registration closed — official page shows ‘Expired’" },
    "v-312": { state: "unavailable", label: "Domestic team championship · Elite and Plate divisions" },
    "v-313": { state: "unavailable", label: "National championship categories · entry route not published" },
  };

  it("exact state/label for all 10; Going offered on none", () => {
    for (const id of BATCH0) {
      const entry = computeEntryState(profile(id), RESEARCH_DAY);
      expect(entry.state, id).toBe(expected[id].state);
      expect(entry.label, id).toBe(expected[id].label);
      expect(entry.goingAllowed, id).toBe(false);
      expect(entry.goingLabel, id).toBe("Going unavailable");
      expect(entry.openCategories, id).toEqual([]);
      expect(profileGoingAllowed(profile(id), RESEARCH_DAY).allowed, id).toBe(false);
    }
  });

  it("server Going rule refuses representative closed/unavailable Batch 0 profiles", () => {
    const cases = [
      { event_id: "v-306", follow_or_participate: "participate", start_date: "2026-12-13", end_date: "2026-12-13", registration_deadline: "2026-12-12" },
      { event_id: "v-311", follow_or_participate: "participate", start_date: "2026-12-19", end_date: "2026-12-20", registration_deadline: null },
      // Lane "both" so the profile gate, not the lane gate, decides.
      { event_id: "v-307", follow_or_participate: "both", start_date: "2026-12-13", end_date: "2026-12-27", registration_deadline: null },
      { event_id: "v-312", follow_or_participate: "both", start_date: "2026-12-19", end_date: "2027-01-10", registration_deadline: null },
      { event_id: "v-300", follow_or_participate: "both", start_date: "2026-12-15", end_date: "2026-12-20", registration_deadline: "2026-12-01" },
    ];
    for (const c of cases) {
      expect(
        isGoingAllowedForEvent({ ...c, event_status: "UPCOMING" }, null, RESEARCH_DAY),
        c.event_id,
      ).toEqual({ allowed: false, reason: "profile_closed" });
    }
  });
});

describe("v4.0.4 — v-306 SKF Goa River Marathon (researched)", () => {
  const p = profile("v-306");
  it("16th edition, five distances, flag-offs, fees and purse as researched", () => {
    expect(p.edition_label).toBe("16th edition");
    expect(p.display.venueLabel).toBe("Chicalim Panchayat Ground");
    expect(p.categories.map((c) => c.name)).toEqual([
      "42K Full Marathon", "32K 20 Miler", "21K Half Marathon",
      "10K Timed Run", "5K Fun Run",
    ]);
    expect(p.schedule_items.filter((s) => s.label.includes("flag-off")).map((s) => s.time))
      .toEqual(["4:00 am", "4:30 am", "5:30 am", "6:15 am", "8:30 am", "8:35 am"]);
    expect(Object.fromEntries(p.fee_tiers.map((f) => [f.label, f.amount]))["42K Full Marathon"])
      .toBe("₹4,000 per runner");
    expect(p.prize_summary?.text).toContain("₹8,00,000");
    expect(p.prize_summary?.text).toContain("96 individual awards");
    expect(p.past_editions[0].winner).toContain("Nilesh Kulaye 2:48:52");
    expect(p.directory_corrections.map((c) => c.field)).toEqual(["official_event_url"]);
    const fields = unpublishedLedger(p).map((u) => u.field);
    expect(fields).toContain("Minimum ages and 42K qualifying standard");
    expect(fields).toContain("Broadcast / livestream");
  });
});

describe("v4.0.4 — v-307 Sri Lanka tour (researched)", () => {
  const p = profile("v-307");
  it("six venues, ODI/T20I times and captains as researched", () => {
    expect(p.schedule_items).toHaveLength(6);
    expect(p.schedule_items.map((s) => s.time)).toEqual([
      "2:00 pm IST", "2:00 pm IST", "2:00 pm IST",
      "7:00 pm IST", "7:00 pm IST", "7:00 pm IST",
    ]);
    expect(p.categories[0].detail).toContain("13 Dec Visakhapatnam");
    expect(p.categories[0].detail).toContain("Shubman Gill");
    expect(p.categories[1].detail).toContain("Shreyas Iyer");
    expect(p.venue_notes?.text).toContain("Narendra Modi Stadium, Ahmedabad");
    expect(p.venue_notes?.text).toContain("Barabati Stadium, Cuttack");
    expect(p.fee_tiers).toEqual([]);
    expect(unpublishedLedger(p).map((u) => u.field)).toContain("Broadcast / streaming outlet");
  });

  it("stale Delhi opener never displays as venue/city/opener; moved-from context only", () => {
    expect(p.suppress_directory_fields).toEqual(
      expect.arrayContaining(["event_description", "venue", "city", "state_or_union_territory"]),
    );
    const display = JSON.stringify(p.display);
    expect(display).not.toContain("Delhi");
    expect(p.display.cityLabel).toBe("Six cities across India");
    // Opener venue is Visakhapatnam; Delhi appears in the schedule
    // only inside the "(moved from Delhi)" qualifier.
    expect(p.schedule_items[0].detail).toBe(
      "Dr Y. S. Rajasekhara Reddy ACA-VDCA Cricket Stadium, Visakhapatnam (moved from Delhi).",
    );
    expect(JSON.stringify(p.schedule_items.slice(1))).not.toContain("Delhi");
    expect(JSON.stringify(p.categories)).not.toContain("Delhi");
    // Delhi survives only as moved-from context.
    expect(p.significance_long?.text).toContain("after the Delhi venue shift");
    expect(p.highlight_tiles.some((t) => t.label.includes("moved Delhi → Visakhapatnam"))).toBe(true);
    // No broadcaster published as fact while secondary sources
    // conflict (named only in conflict/ledger/source labels).
    const factSurface = rendered(p, ["conflict_notes", "unpublished_items", "sources"]);
    expect(factSurface).not.toContain("Star Sports");
    expect(factSurface).not.toContain("Sony");
  });
});

describe("v4.0.4 — v-305 Bajaj Pune Marathon (partial)", () => {
  const p = profile("v-305");
  it("7th edition, four timed races, same-price current fees", () => {
    expect(p.edition_label).toBe("7th edition");
    expect(p.categories.map((c) => c.name)).toEqual([
      "Full Marathon", "Half Marathon", "10K Timed Run", "5K Timed Run",
    ]);
    expect(p.fee_tiers.map((f) => f.amount)).toEqual(["₹2,700", "₹1,800", "₹1,200", "₹800"]);
    expect(p.fee_tiers.every((f) => f.label.includes("men and women"))).toBe(true);
    expect(p.display.levelLabel).toBe("World Athletics Label Road Race");
    expect(p.schedule_items).toHaveLength(1);
    expect(p.schedule_items[0].provisional).toBe(true);
    expect(unpublishedLedger(p)).toHaveLength(12);
  });

  it("suppressed venue/organiser/level and women's half-price fees stay off display", () => {
    expect(p.suppress_directory_fields).toEqual(
      expect.arrayContaining(["venue", "price_or_registration_fee", "organizer", "competition_level"]),
    );
    expect(p.display.venueLabel).toBe("Start venue not published — Pune");
    const surface = rendered(p, ["conflict_notes"]);
    expect(surface).not.toContain("Mahalunge");
    expect(surface).not.toContain("Balewadi");
    expect(surface).not.toContain("National Games Park");
    expect(surface).not.toContain("India Running"); // directory organiser spelling
    expect(p.display.keyFacts.find((f) => f.label === "Level")?.value)
      .toBe("World Athletics Label Road Race");
    // Women's half-price figures never appear as current fees.
    const fees = JSON.stringify({ tiers: p.fee_tiers, categories: p.categories, entry: p.entry_rows });
    for (const half of ["₹1,350", "₹900", "₹600", "₹400"]) expect(fees).not.toContain(half);
    expect(p.entry_rows[0].value).toContain("same listed price for men and women");
  });
});

describe("v4.0.4 — v-300 Elite Women's Boxing (partial, honest labelling)", () => {
  const p = profile("v-300");
  it("ships partial: news-corroborated window, provisional schedule, no BFI primary", () => {
    expect(p.research_status).toBe("partial");
    expect(p.display.dateLabel).toBe("15–20 Dec 2026");
    expect(p.display.cityLabel).toBe("Chhatrapati Sambhajinagar, Maharashtra");
    expect(p.display.venueLabel).toBe("Venue not published — Chhatrapati Sambhajinagar");
    expect(p.schedule_items.every((s) => s.provisional)).toBe(true);
    expect(p.conflict_notes[0].text).toContain("No BFI primary release");
    expect(p.conflict_notes[0].text).toContain("marked partial");
    expect(unpublishedLedger(p).map((u) => u.field))
      .toContain("BFI prospectus / official release for rescheduled event");
    // Faction context exactly as researched.
    expect(p.organiser_notes?.text).toContain("does not recognise either faction");
    expect(p.past_editions[0].winner).toContain("Nikhat Zareen (51kg)");
    expect(p.past_editions[1].winner).toContain("Lovlina Borgohain (75kg)");
  });

  it("suppressed directory fee and bout format never display as verified", () => {
    expect(p.suppress_directory_fields).toEqual(
      expect.arrayContaining(["price_or_registration_fee", "competition_format"]),
    );
    expect(p.fee_tiers).toEqual([]);
    expect(p.categories.every((c) => c.fee === undefined)).toBe(true);
    expect(p.entry_rows.find((r) => r.label === "Entry fee")?.value)
      .toBe("Not published in primary sources checked");
    const surface = rendered(p, ["conflict_notes"]);
    expect(surface).not.toContain("1,000");
    expect(surface).not.toContain("3,000");
    expect(surface).not.toContain("3-minute");
    expect(surface).not.toContain("10-point");
  });
});

describe("v4.0.4 — v-394 Track Asia Cup II (researched)", () => {
  const p = profile("v-394");
  it("UCI CL1, 12 nations, 58 Indian riders, Elite+Junior categories", () => {
    expect(p.display.title).toBe("Track Asia Cup II 2026 — New Delhi");
    expect(p.display.levelLabel).toBe("International · UCI Class 1");
    expect(p.categories.map((c) => c.name)).toEqual([
      "Men Elite", "Women Elite", "Men Junior", "Women Junior",
    ]);
    expect(p.entry_rows.find((r) => r.label === "Confirmed field")?.value)
      .toContain("58 Indian riders (India A 29, India B 29)");
    expect(p.schedule_items.every((s) => s.provisional)).toBe(true);
    expect(p.past_editions[0].detail).toContain("10 gold, 8 silver and 7 bronze");
    expect(p.conflict_notes.some((n) => n.text.includes("Pakistan and Bangladesh"))).toBe(true);
  });

  it("directory age_category 'Senior' is suppressed off display surfaces", () => {
    expect(p.suppress_directory_fields).toContain("age_category");
    expect(rendered(p, ["conflict_notes"])).not.toContain("Senior");
    expect(p.display.keyFacts.find((f) => f.label === "Level")?.value)
      .toBe("International · UCI Class 1");
  });
});

describe("v4.0.4 — v-309 Senior National Badminton (partial)", () => {
  const p = profile("v-309");
  it("88th Senior + 79th Inter State–Inter Zonal, Bhubaneswar, 3×15, entries closed", () => {
    expect(p.display.title).toContain("79th Inter State–Inter Zonal & 88th Senior National");
    expect(p.display.cityLabel).toBe("Bhubaneswar, Odisha");
    expect(p.categories).toHaveLength(6);
    expect(p.categories.every((c) => c.deadline === "2026-11-28" && !c.publicEntry)).toBe(true);
    expect(p.format_bullets.some((b) => b.text.includes("best of three games to 15 points"))).toBe(true);
    expect(p.past_editions[0].winner).toContain("Rithvik Sanjeevi S");
    expect(p.organiser.name).toBe("Badminton Association of India (BAI)");
  });

  it("single-secondary ₹60 lakh prize and aggregator January dates stay unpublished", () => {
    const surface = rendered(p, ["conflict_notes"]);
    expect(surface).not.toContain("60 lakh");
    expect(surface).not.toContain("2–9 January");
    expect(p.prizes.find((r) => r.label === "Prize money")?.detail)
      .toBe("Not published in accessible primary sources");
    expect(p.fee_tiers).toEqual([]);
  });
});

describe("v4.0.4 — v-333 50th K1000 Rally (partial, sparse)", () => {
  const p = profile("v-333");
  it("50th edition, INRC Round 4, provisional window, no day split invented", () => {
    expect(p.edition_label).toBe("50th edition");
    expect(p.display.dateLabel).toBe("18–20 Dec 2026");
    expect(p.display.venueLabel).toBe("Stage venue not published");
    expect(p.schedule_items).toHaveLength(1);
    expect(p.schedule_items[0].provisional).toBe(true);
    expect(p.categories.map((c) => c.name)).toContain("INRC 3T");
    expect(p.past_editions[0].winner).toContain("Dean Mascarenhas");
    expect(p.conflict_notes[0].text).toContain("two-wheel MRF Mogrip K1000");
  });

  it("'third-oldest / since 1975' and gravel stay off fact surfaces", () => {
    expect(p.suppress_directory_fields).toEqual(expect.arrayContaining([
      "event_description", "national_or_international_significance", "competition_format",
    ]));
    const factSurfaces = JSON.stringify({
      dek: p.dek, about: p.about_long, significance: p.significance_long,
      format: p.format_summary, bullets: p.format_bullets,
      display: p.display, highlights: p.highlight_tiles, categories: p.categories,
    });
    expect(factSurfaces).not.toContain("third-oldest");
    expect(factSurfaces).not.toContain("1975");
    expect(factSurfaces.toLowerCase()).not.toContain("gravel");
    // Named only as unconfirmed in ledger/conflict/correction record.
    expect(unpublishedLedger(p).map((u) => u.field).join(" ")).toContain("Third-oldest");
  });
});

describe("v4.0.4 — v-311 Border Ultra Marathon (partial)", () => {
  const p = profile("v-311");
  it("three distances, cut-offs, finishes and noon start as researched", () => {
    expect(p.edition_label).toBe("9th edition (organiser-stated)");
    expect(p.categories.map((c) => c.name)).toEqual([
      "50 km — The Frontline Dash", "100 km — The Soldier's March",
      "100 miles — The Battlefront of the Brave",
    ]);
    expect(p.format_summary?.text).toContain("50 km in 8 hours, 100 km in 16 hours");
    expect(p.venue_notes?.text).toContain("Laungewala War Memorial (100 miles)");
    expect(p.schedule_items.find((s) => s.label.includes("Flag-off"))?.time).toBe("12:00 noon");
    expect(p.past_editions[0].winner).toContain("Kashinath Katare");
    expect(p.highlight_tiles.some((t) => t.value === "1,200" && t.label.includes("capacity"))).toBe(true);
  });

  it("suppressed directory fees absent from every fee/display surface", () => {
    expect(p.suppress_directory_fields).toContain("price_or_registration_fee");
    expect(p.fee_tiers).toEqual([]);
    expect(p.categories.every((c) => c.fee === undefined)).toBe(true);
    const surface = JSON.stringify({
      tiers: p.fee_tiers, categories: p.categories, entry: p.entry_rows,
      display: p.display, prizes: p.prizes, dek: p.dek, highlights: p.highlight_tiles,
    });
    for (const fee of ["16,499", "12,950", "7,450"]) expect(surface).not.toContain(fee);
    expect(p.entry_rows[0].value).toContain("Not published on the official registration page");
  });
});

describe("v4.0.4 — v-312 Senior Women's One Day Trophy (researched)", () => {
  const p = profile("v-312");
  it("Elite 31 + Plate 6 = 37 teams, league and knockout windows as researched", () => {
    expect(p.format_summary?.text).toContain("Elite: 31 teams");
    expect(p.format_summary?.text).toContain("Plate: six teams");
    expect(p.schedule_items.map((s) => s.dateLabel)).toEqual([
      "19–31 Dec 2026", "19–27 Dec 2026", "29 Dec 2026", "4–10 Jan 2027",
    ]);
    expect(p.categories.map((c) => c.name)).toEqual(["Elite division", "Plate division"]);
    expect(p.past_editions[0].detail).toContain("no defending champion is named");
    expect(p.sources.every((s) => s.publisher === "BCCI")).toBe(true);
  });

  it("Chennai is knockouts-only, never the sole city/state", () => {
    expect(p.suppress_directory_fields).toEqual(
      expect.arrayContaining(["city", "state_or_union_territory"]),
    );
    expect(p.display.cityLabel)
      .toBe("Cuttack · Jaipur · Baroda · Raipur · Kolkata · Chennai (knockouts only)");
    expect(p.display.venueLabel).toContain("Elite knockouts: Chennai");
    expect(p.display.keyFacts.find((f) => f.label === "Cities")?.value)
      .toContain("Chennai knockouts");
    expect(rendered(p, ["conflict_notes"])).not.toContain("Tamil Nadu");
  });
});

describe("v4.0.4 — v-313 National Billiards & Snooker (single primary)", () => {
  const p = profile("v-313");
  it("20 events, Masters closes 16–20 Jan, senior snooker main 13–18 Jan", () => {
    expect(p.edition_label).toBe("93rd edition");
    expect(p.schedule_items).toHaveLength(20);
    const masters = p.schedule_items.find((s) => s.label === "Masters Snooker")!;
    expect(masters.dateLabel).toBe("16-20 Jan 2027");
    expect(p.schedule_items.find((s) => s.label === "Senior Men Snooker Main")?.dateLabel)
      .toBe("13-18 Jan 2027");
    expect(p.schedule_items.find((s) => s.label === "Women 6 Red Snooker")?.provisional).toBe(true);
    expect(p.display.dateLabel).toBe("20 Dec 2026 – 20 Jan 2027");
    expect(p.organiser.name).toBe("Billiards & Snooker Federation of India (BSFI)");
    expect(p.fee_tiers).toEqual([]);
    expect(unpublishedLedger(p).map((u) => u.field)).toContain("Entry fee");
  });
});

describe("v4.0.4 — PATCH_NOTES", () => {
  it("keeps the v4.0.4 header, keeps v4.0.3, records the queue", () => {
    const notes = read("PATCH_NOTES.md");
    // v4.0.5 prepends its own entry; cumulative notes keep v4.0.4.
    expect(notes).toContain("## v4.0.4");
    expect(notes).toContain("## v4.0.3 — amplified individual event pages");
    expect(notes).toContain("38 events");
    expect(notes).toContain("25 remain");
  });
});
