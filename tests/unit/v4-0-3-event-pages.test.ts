/**
 * v4.0.3 — amplified individual event pages.
 *
 * Profile validation, specimen facts (the three approved specimens),
 * entry-state computation + Going gating, the unpublished ledger, and
 * the non-profile fallback collapse. Pure helpers only — no DOM, no DB.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  EVENT_PROFILES,
  computeEntryState,
  fallbackEventPageModel,
  getEventProfile,
  populatedKeyFacts,
  profileGoingAllowed,
  unpublishedLedger,
  validateEventProfiles,
} from "@shared/event-profiles";
import { isGoingAllowedForEvent } from "../../server/registration-overrides";

const read = (p: string) => fs.readFileSync(path.resolve(__dirname, "../..", p), "utf8");
const RESEARCH_DAY = "2026-12-13";

describe("v4.0.3 — profile validation", () => {
  it("all seeded profiles conform (source refs resolve, ids match keys, dates sane)", () => {
    expect(validateEventProfiles()).toEqual([]);
    // v4.0.12: 193 profiles at v4.0.11 + 75 Batch 2 sets 4-6 templates = 268 profiles.
    expect(Object.keys(EVENT_PROFILES).sort()).toEqual([
      "v-006", "v-015", "v-020", "v-028", "v-034", "v-053", "v-057",
      "v-058", "v-061", "v-064", "v-070", "v-071", "v-079", "v-114",
      "v-126", "v-143", "v-149", "v-159", "v-165", "v-172", "v-174",
      "v-186", "v-187", "v-188", "v-189", "v-195", "v-196", "v-197",
      "v-198", "v-199", "v-200", "v-201", "v-202", "v-203", "v-204",
      "v-205", "v-206", "v-207", "v-210", "v-211", "v-214", "v-215",
      "v-217", "v-218", "v-219", "v-220", "v-221", "v-222", "v-223",
      "v-224", "v-225", "v-226", "v-227", "v-228", "v-230", "v-231",
      "v-232", "v-234", "v-235", "v-236", "v-237", "v-238", "v-240",
      "v-241", "v-242", "v-243", "v-244", "v-245", "v-246", "v-247",
      "v-248", "v-249", "v-250", "v-251", "v-253", "v-254", "v-255",
      "v-256", "v-257", "v-258", "v-259", "v-260", "v-261", "v-262",
      "v-263", "v-264", "v-265", "v-266", "v-267", "v-268", "v-269",
      "v-270", "v-271", "v-272", "v-273", "v-274", "v-275", "v-276",
      "v-277", "v-279", "v-280", "v-281", "v-282", "v-283", "v-284",
      "v-285", "v-286", "v-287", "v-288", "v-289", "v-290", "v-291",
      "v-293", "v-294", "v-295", "v-296", "v-297", "v-298", "v-299",
      "v-300", "v-301", "v-302", "v-303", "v-304", "v-305", "v-306",
      "v-307", "v-308", "v-309", "v-310", "v-311", "v-312", "v-313",
      "v-314", "v-315", "v-316", "v-317", "v-318", "v-319", "v-320",
      "v-321", "v-324", "v-325", "v-327", "v-332", "v-333", "v-338",
      "v-339", "v-340", "v-341", "v-342", "v-343", "v-344", "v-345",
      "v-346", "v-347", "v-348", "v-349", "v-350", "v-351", "v-352",
      "v-353", "v-354", "v-355", "v-356", "v-357", "v-358", "v-359",
      "v-360", "v-361", "v-362", "v-363", "v-364", "v-365", "v-366",
      "v-367", "v-368", "v-369", "v-370", "v-371", "v-372", "v-373",
      "v-374", "v-375", "v-376", "v-377", "v-378", "v-379", "v-380",
      "v-381", "v-382", "v-383", "v-384", "v-385", "v-386", "v-387",
      "v-389", "v-390", "v-392", "v-394", "v-395", "v-397", "v-398",
      "v-399", "v-401", "v-402", "v-403", "v-404", "v-405", "v-406",
      "v-411", "v-412", "v-421", "v-422", "v-423", "v-428", "v-429",
      "v-443", "v-444", "v-496", "v-498", "v-499", "v-500", "v-503",
      "v-504", "v-505", "v-509", "v-510", "v-512", "v-513", "v-514",
      "v-515", "v-516", "v-517", "v-518", "v-519", "v-520", "v-521",
      "v-522", "v-523", "v-524", "v-525", "v-526", "v-527", "v-528",
      "v-529", "v-530", "v-531", "v-532", "v-533", "v-545", "v-550",
      "v-551", "v-552", "v-553", "v-554", "v-555", "v-556", "v-557",
      "v-558", "v-559", "v-560", "v-561", "v-562", "v-563", "v-564",
      "v-565", "v-566",
    ]);
  });

  it("validation catches an unsourced fact and a dangling source ref", () => {
    const broken = structuredClone(EVENT_PROFILES);
    broken["v-314"].dek.sourceIds = [];
    broken["v-308"].schedule_items[0].sourceIds = ["no-such-source"];
    broken["v-310"].event_id = "v-999";
    const problems = validateEventProfiles(broken);
    expect(problems.some((p) => p.includes("dek carries no sourceIds"))).toBe(true);
    expect(problems.some((p) => p.includes('unknown source "no-such-source"'))).toBe(true);
    expect(problems.some((p) => p.includes("does not match key"))).toBe(true);
  });

  it("every specimen carries primary sources with publishers", () => {
    // Specimens only (Batch 0 profiles are checked in
    // v4-0-4-batch0-profiles.test.ts; v-313 rests on one primary).
    for (const id of ["v-314", "v-308", "v-310"]) {
      const p = EVENT_PROFILES[id];
      expect(p.sources.length).toBeGreaterThanOrEqual(4);
      for (const s of p.sources) {
        expect(s.url).toMatch(/^https:\/\//);
        expect(s.publisher.length).toBeGreaterThan(0);
      }
      expect(p.hero_image.generic).toBe(true);
      expect(p.hero_image.alt).toMatch(/not a photo of this/i);
    }
  });
});

describe("v4.0.3 — v-314 Tata Steel World 25K specimen", () => {
  const p = getEventProfile("v-314")!;

  it("Ananda Run is 4.8 km, never the directory's 4.5 km", () => {
    const ananda = p.categories.find((c) => c.name === "Ananda Run")!;
    expect(ananda.detail).toContain("4.8 km");
    const rendered = JSON.stringify({
      dek: p.dek,
      about: p.about_long,
      schedule: p.schedule_items,
      categories: p.categories,
      entry: p.entry_rows,
      display: p.display,
    });
    expect(rendered).not.toContain("4.5");
  });

  it("the unverified 18,000 participants never display", () => {
    expect(p.suppress_directory_fields).toContain("expected_participants");
    const rendered = JSON.stringify({
      dek: p.dek,
      about: p.about_long,
      highlights: p.highlight_tiles,
      display: p.display,
      entry: p.entry_rows,
      prizes: p.prizes,
    });
    expect(rendered).not.toContain("18,000");
    expect(unpublishedLedger(p).map((u) => u.field)).toContain("Verified participant total");
  });

  it("categories, fees and prize purse match the research", () => {
    expect(p.categories.map((c) => c.name)).toEqual([
      "World 25K Elite",
      "25K (open)",
      "Open 10K",
      "Champions with Disability",
      "Senior Citizens’ Run",
      "Ananda Run",
      "Corporate Run",
      "Virtual Run",
    ]);
    const fees = Object.fromEntries(p.fee_tiers.map((f) => [f.label, f.amount]));
    expect(fees["25K"]).toBe("₹2,500 / US$50");
    expect(fees["Open 10K"]).toBe("₹1,400 / US$30");
    expect(fees["Ananda Run"]).toBe("₹499 / US$15");
    expect(fees["Senior Citizens’ Run"]).toBe("₹300 / US$10");
    expect(fees["Champions with Disability"]).toContain("buddy ₹300");
    expect(p.prize_summary?.text).toContain("US$174,296");
    expect(p.edition_label).toBe("11th edition");
  });

  it("expo conflict is displayed, not silently resolved", () => {
    expect(p.conflict_notes.some((n) => n.text.includes("17–19 Dec") && n.text.includes("18–19 Dec"))).toBe(true);
  });

  it("entry state on research day: on-ground closed, Virtual open; Going virtual only", () => {
    const entry = computeEntryState(p, RESEARCH_DAY);
    expect(entry.state).toBe("virtual-open");
    expect(entry.label).toBe("On-ground entries closed 27 Nov · Virtual Run open to 18 Dec");
    expect(entry.goingAllowed).toBe(true);
    expect(entry.goingLabel).toBe("Going · Virtual open");
    expect(entry.openCategories).toEqual(["Virtual Run"]);
    // After the virtual deadline Going closes by itself.
    expect(computeEntryState(p, "2026-12-19").goingAllowed).toBe(false);
    expect(computeEntryState(p, "2026-12-19").state).toBe("closed");
    // Before the on-ground deadline entries were simply open.
    expect(computeEntryState(p, "2026-11-09").state).toBe("open");
  });
});

describe("v4.0.3 — v-308 Hockey India Senior Women specimen", () => {
  const p = getEventProfile("v-308")!;

  it("28 teams, 46 matches, three divisions, provisional timings", () => {
    expect(p.dek.text).toContain("46 matches");
    expect(p.highlight_tiles.map((t) => t.value)).toContain("28");
    expect(p.categories.map((c) => c.name)).toEqual(["Division A", "Division B", "Division C"]);
    expect(p.format_bullets[0].text).toContain("12 teams in four pools of three");
    expect(p.format_bullets.some((b) => b.text.includes("three for a win"))).toBe(true);
    const final = p.schedule_items.find((s) => s.label === "Medal matches")!;
    expect(final.time).toBe("3:30 pm");
    expect(final.provisional).toBe(true);
    expect(p.schedule_items.find((s) => s.label === "Quarter-finals")?.provisional).toBe(true);
    expect(p.schedule_items.find((s) => s.label === "Semi-finals")?.provisional).toBe(true);
  });

  it("defending champions and history are as researched", () => {
    expect(p.past_editions[0].winner).toContain("Hockey Jharkhand");
    expect(p.past_editions[0].detail).toContain("4–3 on shootout");
    expect(p.past_editions[1].winner).toContain("Hockey Haryana");
  });

  it("fee/prize/tickets/broadcast stay Not published; Going unavailable", () => {
    expect(p.fee_tiers).toEqual([]);
    expect(p.entry_rows.find((r) => r.label === "Entry fee")?.value).toBe("Not published");
    expect(p.prizes.every((r) => r.detail.startsWith("Not published"))).toBe(true);
    const entry = computeEntryState(p, RESEARCH_DAY);
    expect(entry.state).toBe("unavailable");
    expect(entry.label).toBe("State / UT member-unit teams · 28 teams confirmed");
    expect(entry.goingAllowed).toBe(false);
    expect(entry.goingLabel).toBe("Going unavailable");
    const fields = unpublishedLedger(p).map((u) => u.field);
    expect(fields).toContain("Entry fee");
    expect(fields).toContain("Broadcast");
    expect(fields).toContain("Tickets");
  });
});

describe("v4.0.3 — v-310 Mr Tripura specimen", () => {
  const p = getEventProfile("v-310")!;

  it("organiser and venue are corrected at the display layer", () => {
    expect(p.organiser.name).toBe("Tripura Bodybuilders and Fitness Association (TBFA)");
    expect(p.display.venueLabel).toContain("Rabindra Satabarshiki Bhawan");
    const correction = p.directory_corrections.find((c) => c.field === "Organiser")!;
    expect(correction.directoryValue).toBe("Tripura Bodybuilding and Fitness Association");
  });

  it("no flat ₹500 fee displays as verified", () => {
    expect(p.fee_tiers).toEqual([]);
    expect(p.categories.every((c) => c.fee === undefined)).toBe(true);
    expect(p.entry_rows.find((r) => r.label === "Entry fee")?.value).toBe("Not published");
    expect(p.suppress_directory_fields).toContain("price_or_registration_fee");
    // The figure appears only inside the conflict/correction record
    // that flags it unconfirmed — never as a fee.
    expect(p.conflict_notes.some((n) => n.text.includes("₹500") && n.text.includes("not confirmed"))).toBe(true);
  });

  it("prize total published, breakdown not; Going unavailable after district day", () => {
    expect(p.prize_summary?.text).toContain("₹3,00,000");
    expect(p.prizes.find((r) => r.label === "Prize breakdown")?.detail).toBe("Not published");
    const entry = computeEntryState(p, RESEARCH_DAY);
    expect(entry.state).toBe("closed");
    expect(entry.label).toBe("District registration held 22 Nov");
    expect(entry.goingAllowed).toBe(false);
    expect(p.past_editions[0].detail).toMatch(/Not published/);
  });
});

describe("v4.0.3 — server Going rule consults profiles", () => {
  const base = {
    event_status: "UPCOMING",
    start_date: "2026-12-20",
    end_date: "2026-12-20",
    registration_deadline: "2026-11-27",
  };

  it("v-314: Going allowed via Virtual Run after the on-ground deadline", () => {
    const out = isGoingAllowedForEvent(
      { ...base, event_id: "v-314", follow_or_participate: "participate" },
      null,
      RESEARCH_DAY,
    );
    expect(out).toEqual({ allowed: true, reason: "profile_open" });
    const after = isGoingAllowedForEvent(
      { ...base, event_id: "v-314", follow_or_participate: "participate" },
      null,
      "2026-12-19",
    );
    expect(after.allowed).toBe(false);
  });

  it("v-310: Going refused after district registration day", () => {
    const out = isGoingAllowedForEvent(
      {
        event_id: "v-310",
        follow_or_participate: "both",
        event_status: "UPCOMING",
        start_date: "2026-12-19",
        end_date: "2026-12-20",
        registration_deadline: "2026-11-22",
      },
      null,
      RESEARCH_DAY,
    );
    expect(out).toEqual({ allowed: false, reason: "profile_closed" });
  });

  it("unprofiled events keep the field rule exactly", () => {
    expect(
      isGoingAllowedForEvent(
        { ...base, event_id: "v-999", follow_or_participate: "participate", registration_deadline: null },
        null,
        RESEARCH_DAY,
      ),
    ).toEqual({ allowed: true, reason: "open" });
    expect(profileGoingAllowed(getEventProfile("v-308")!, RESEARCH_DAY).allowed).toBe(false);
  });
});

describe("v4.0.3 — non-profile fallback collapse", () => {
  const sparse = {
    event_id: "v-545",
    event_description: "Rajasthan State Cross Country Championship, Tonk.",
    competition_format: null,
    gender_category: null,
    age_category: null,
    venue: null,
    venue_address: null,
    organizer: "Rajasthan Athletic Association",
    price_or_registration_fee: null,
  };

  it("sparse follow event: no hollow past-editions shell, gaps stay visible", () => {
    const model = fallbackEventPageModel(sparse, {
      today: RESEARCH_DAY,
      lane: "follow",
      liveStatus: "upcoming",
      deadline: null,
      registerUrl: null,
      officialUrl: null,
      timelineCount: 3,
      relatedCount: 3,
    });
    expect(model.sections.about).toBe(true);
    expect(model.sections.schedule).toBe(true);
    expect(model.sections.pastEditions).toBe(false);
    expect(model.entryState).toBe("unavailable");
    expect(model.goingAllowed).toBe(false);
    const fields = model.unpublished.map((u) => u.field);
    expect(fields).toContain("Eligibility");
    expect(fields).toContain("Venue");
    expect(fields).toContain("Tickets");
    expect(model.prizeRows.every((r) => r.value === "Not published")).toBe(true);
  });

  it("participate event with open deadline: entry open, fee gap visible", () => {
    const model = fallbackEventPageModel(
      { ...sparse, gender_category: "Open", age_category: "Senior", venue: "Ground" },
      {
        today: RESEARCH_DAY,
        lane: "participate",
        liveStatus: "upcoming",
        deadline: "2026-12-23",
        registerUrl: "https://example.org/register",
        officialUrl: null,
        timelineCount: 3,
        relatedCount: 3,
      },
    );
    expect(model.entryState).toBe("open");
    expect(model.entryLabel).toBe("Entries open to 23 Dec");
    expect(model.goingAllowed).toBe(true);
    expect(model.unpublished.map((u) => u.field)).toContain("Entry fee");
    expect(model.unpublished.map((u) => u.field)).not.toContain("Registration deadline");
  });

  it("completed event: entry/prize sections collapse, ledger keeps address + broadcaster", () => {
    const model = fallbackEventPageModel(sparse, {
      today: RESEARCH_DAY,
      lane: "follow",
      liveStatus: "completed",
      deadline: null,
      registerUrl: null,
      officialUrl: null,
      timelineCount: 2,
      relatedCount: 3,
    });
    expect(model.sections.howToEnter).toBe(false);
    expect(model.sections.prizeAndTickets).toBe(false);
    expect(model.unpublished.map((u) => u.field)).toEqual(["Venue address", "Broadcaster"]);
  });

  it("rail key facts show populated facts only", () => {
    const rows = populatedKeyFacts([
      { label: "Sport", value: "Athletics" },
      { label: "Venue", value: null },
      { label: "City", value: "Tonk" },
      { label: "Address", value: "" },
    ]);
    expect(rows.map((r) => r.label)).toEqual(["Sport", "City"]);
  });
});

describe("v4.0.3 — page structure (approved preview)", () => {
  const page = read("client/src/pages/event-detail.tsx");
  const css = read("client/src/pages/event-detail.css");

  it("numbered sections, hero, strip, rail ledger and sources are present", () => {
    for (const s of [
      "01 · The event",
      "02 · When it happens",
      "03 · Taking part",
      "04 · Money",
      "05 · History",
      "06 · Keep exploring",
      "Honesty ledger",
      "Primary sources",
      "At a glance",
      "Generic image — not from this event",
      'data-testid="event-hero"',
      'data-testid="event-timeline"',
      'data-testid="event-result"',
      'data-testid="event-related"',
      'variant="rail"',
      'variant="hero"',
      "lg:grid-cols-[minmax(0,1fr)_360px]",
      "lg:sticky",
    ]) {
      expect(page).toContain(s);
    }
  });

  it("dark page body class follows the nm-page/legacy-page pattern", () => {
    expect(page).toContain('document.body.classList.add("event-page")');
    expect(css).toContain('html[data-theme="light"] body.event-page');
    expect(css).toContain("background-color: #050d29");
  });

  it("never labels a tournament LIVE", () => {
    expect(page).not.toContain(">LIVE<");
    expect(page).not.toContain('statusWord = "LIVE"');
    expect(page).toContain('"Ongoing"');
  });

  it("profile format is documented for research batches", () => {
    const doc = read("docs/event-profile-format.md");
    expect(doc).toContain("next-30-days events first");
    expect(doc).toContain("validateEventProfiles()");
    expect(doc).toContain("Minimal example skeleton");
  });
});
