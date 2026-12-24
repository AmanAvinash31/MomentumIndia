/**
 * v4.0.10 — Batch 2 set 2: 25 recurring templates + duplicate-edition
 * merges + seed-source directory corrections.
 *
 * Set 2 folds exactly as researched: 143 + 25 = 168 profiled events.
 * Eight templates describe the same next edition as an already-
 * profiled record (v-159↔v-355, v-126↔v-349, v-143↔v-552,
 * v-405↔v-348, v-034↔v-343, v-028↔v-345, v-064↔v-346, v-395↔v-394):
 * one page per edition, cross-linked both ways via
 * EVENT_EDITION_LINKS, with append-only sourced reconciliation
 * additions to v-355/v-349/v-552/v-346 and no fact overwritten.
 * Five records roll to their verified next edition (v-114, v-070,
 * v-020, v-015, v-006); provisional aggregator dates stay
 * provisional and v-058 stays the completed 2026 record (2028 is
 * outside the 2026–27 directory window).
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  EVENT_PROFILES,
  EVENT_EDITION_LINKS,
  computeEntryState,
  getEditionLink,
  getEventProfile,
  profileGoingAllowed,
  validateEventProfiles,
} from "@shared/event-profiles";
import { mapVerifiedEvent, type ImportDefaultsLog } from "../../scripts/import-verified-events-2026";
import { isGoingAllowedForEvent } from "../../server/registration-overrides";
import { countdownChip, statusLabel } from "../../client/src/components/events/event-detail-helpers";

const read = (p: string) => fs.readFileSync(path.resolve(__dirname, "../..", p), "utf8");
const RESEARCH_DAY = "2026-12-13";
const BATCH = ["v-187","v-186","v-174","v-172","v-406","v-159","v-149","v-143","v-126","v-114","v-405","v-058","v-079","v-070","v-071","v-061","v-064","v-057","v-053","v-395","v-034","v-028","v-020","v-015","v-006"];
const PAIRS: [string, string][] = [["v-159","v-355"],["v-126","v-349"],["v-143","v-552"],["v-405","v-348"],["v-034","v-343"],["v-028","v-345"],["v-064","v-346"],["v-395","v-394"]];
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

describe("v4.0.10 — Batch 2 set-2 validation and shape", () => {
  it("all 168 profiles conform; the 25 are exactly the researched ids, in order", () => {
    expect(validateEventProfiles()).toEqual([]);
    expect(Object.keys(EVENT_PROFILES)).toHaveLength(268); // v4.0.12 Batch 2 sets 4-6 (193 at v4.0.11) // v4.0.11 Batch 2 set 3 (168 at v4.0.10)
    expect(Object.keys(EVENT_PROFILES).slice(143, 168)).toEqual(BATCH); // v4.0.11 set 3 follows
    expect(allRows).toHaveLength(566);
    expect(rows2026).toHaveLength(479);
    expect(rows2027).toHaveLength(87);
    for (const id of Object.keys(EVENT_PROFILES)) {
      expect(allRows.some((r) => r.event_id === id), id).toBe(true);
    }
  });

  it("status split 7 researched / 18 partial; 6 key facts, 4 tiles, generic hero, sourced", () => {
    expect(BATCH.filter((id) => profile(id).research_status === "researched"))
      .toEqual(["v-186", "v-172", "v-405", "v-058", "v-034", "v-028", "v-006"]);
    expect(BATCH.filter((id) => profile(id).research_status === "partial")).toHaveLength(18);
    const sum = (fn: (p: any) => number) => BATCH.reduce((n, id) => n + fn(profile(id)), 0);
    expect(sum((p) => p.sources.length)).toBe(182);
    expect(sum((p) => p.unpublished_items.length)).toBe(97);
    expect(sum((p) => p.conflict_notes.length)).toBe(62);
    expect(sum((p) => p.directory_corrections.length)).toBe(72);
    for (const id of BATCH) {
      const p = profile(id);
      expect(p.last_researched_at, id).toBe(RESEARCH_DAY);
      expect(p.next_recheck_at >= RESEARCH_DAY, id).toBe(true);
      expect(p.display.keyFacts, id).toHaveLength(6);
      expect(p.highlight_tiles, id).toHaveLength(4);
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

  it("directed extras ship as researched: v-053 Mumbai title flagged, Pune move in profile", () => {
    expect(profile("v-053").display.title).toContain("Mumbai Open");
    expect(JSON.stringify(profile("v-053"))).toContain("Pune");
    expect(row("v-053").event_name).toContain("Mumbai Open");
    expect(row("v-053").event_description).toContain("L&T Maha Open");
    expect(row("v-053").event_status).toBe("COMPLETED");
    expect(profile("v-057").edition_label).toContain("home tie");
    expect(row("v-057").event_description).toContain("home-tie pattern");
    expect(row("v-070").recurring_event).toBe(true);
  });
});

describe("v4.0.10 — entry states and Going gating at 2026-12-13", () => {
  it("only v-034 and v-006 are open", () => {
    const open = BATCH.filter((id) => computeEntryState(profile(id), RESEARCH_DAY).goingAllowed);
    expect(open).toEqual(["v-034", "v-006"]);
    expect(profile("v-034").next_recheck_at).toBe("2026-12-20");
    expect(profile("v-006").next_recheck_at).toBe("2026-12-28");
    for (const id of BATCH.filter((x) => x !== "v-034" && x !== "v-006")) {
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
      } as any, null, RESEARCH_DAY).allowed, id).toBe(id === "v-034" || id === "v-006");
    }
  });
});

describe("v4.0.10 — duplicate-edition merges", () => {
  it("8 pairs cross-link both ways; 35 directional links (v4.0.12); both records profiled; no duplicate next-edition page", () => {
    expect(Object.keys(EVENT_EDITION_LINKS)).toHaveLength(35); // v4.0.12 sets 4-6 same-series legs // v4.0.11: +v-295/v-294, v-279/v-128
    for (const [a, b] of PAIRS) {
      expect(getEditionLink(a)?.event_id, a).toBe(b);
      expect(getEditionLink(b)?.event_id, b).toBe(a);
      expect(getEventProfile(a), a).toBeDefined();
      expect(getEventProfile(b), b).toBeDefined();
      expect(row(a), a).toBeDefined();
      expect(row(b), b).toBeDefined();
      // template keeps the completed edition; the paired record is the next one
      expect(row(a).event_status, a).toBe("COMPLETED");
      expect(row(a).start_date < row(b).start_date, `${a}<${b}`).toBe(true);
    }
    expect(getEditionLink("v-187")).toBeUndefined();
    expect(getEditionLink(null)).toBeUndefined();
  });

  it("event-detail renders the edition card and excludes the pair from scored related", () => {
    const page = read("client/src/pages/event-detail.tsx");
    expect(page).toContain("getEditionLink");
    expect(page).toContain('data-testid="event-edition-link"');
    expect(page).toContain("editionLink.relation");
    expect(page).toContain("getEditionLink(ev.event_id)?.event_id");
  });

  it("reconciliation additions are sourced and append-only; conflicts not overwritten", () => {
    const p355 = profile("v-355");
    expect(p355.prizes.some((x) => x.detail.includes("USD 210,000") && x.sourceIds.includes("procam-2026-open"))).toBe(true);
    const p349 = profile("v-349");
    expect(p349.prizes.some((x) => x.detail.includes("€375,811.55") && x.sourceIds.includes("dp-prize-2026"))).toBe(true);
    expect(p349.prizes.some((x) => x.detail.includes("3,500 total; 585") && x.sourceIds.includes("dp-prize-2026"))).toBe(true);
    expect(p349.sources.some((s) => s.id === "dp-prize-2026")).toBe(true);
    expect(p349.unpublished_items.some((u) => u.field === "Race to Dubai points")).toBe(false);
    const p552 = profile("v-552");
    const adaptive = p552.categories.find((c) => c.name === "Adaptive")!;
    expect(adaptive.publicEntry).toBe(false);
    expect(adaptive.detail).toContain("2027 confirmation awaited");
    expect(p552.sources.some((s) => s.id === "tribune-2026")).toBe(true);
    const p346 = profile("v-346");
    expect(p346.conflict_notes.some((c) => c.text.includes("free entry") && c.sourceIds.includes("khelnow-tickets-2026"))).toBe(true);
    expect(p346.sources.some((s) => s.id === "khelnow-tickets-2026")).toBe(true);
    // v-343 deadline conflicts already noted; template dates do not overwrite
    const p343 = profile("v-343");
    expect(p343.conflict_notes.some((c) => c.text.includes("5 November 2026") && c.text.includes("8 November 2026"))).toBe(true);
    expect(p343.conflict_notes.some((c) => c.text.includes("18 December 2026") && c.text.includes("22 December 2026"))).toBe(true);
    expect(p343.categories.find((c) => c.name.startsWith("Marathon"))!.deadline).toBe("2026-11-05");
    // Chennai prize money is not transferred to the Delhi leg
    expect(JSON.stringify(profile("v-394"))).not.toContain("USD 10,000");
  });
});

describe("v4.0.10 — roll-forwards (v-114, v-070, v-020, v-015, v-006)", () => {
  it("the five roll to verified 2027 editions, UPCOMING, import mapping holds", () => {
    const rolled: Record<string, [string, string, string]> = {
      "v-114": ["JSW Indian Open 2027 (Squash)", "2027-02-09", "2027-02-13"],
      "v-070": ["KPB Trust ITF Women's Open W100 Bengaluru 2027", "2027-02-14", "2027-02-21"],
      "v-020": ["Tata Steel Chess India Rapid and Blitz 2027", "2027-01-07", "2027-01-10"],
      "v-015": ["Bengaluru Open 2027 (ATP Challenger 125)", "2027-01-04", "2027-01-09"],
      "v-006": ["Chennai International Open Grandmaster Chess Tournament 2027", "2027-01-02", "2027-01-09"],
    };
    for (const [id, [name, start, end]] of Object.entries(rolled)) {
      const r = row(id);
      expect(r.event_name, id).toBe(name);
      expect([r.start_date, r.end_date, r.event_status], id).toEqual([start, end, "UPCOMING"]);
      expect(statusLabel(r as any, null, RESEARCH_DAY), id).toBe("Upcoming");
      expect(countdownChip(r as any, RESEARCH_DAY).kind, id).toBe("countdown");
      expect(mapped(id).start_date, id).toBe(start);
    }
    expect(row("v-114").venue).toContain("Mumbai Gymkhana");
    expect(row("v-114").competition_format).toContain("Silver");
    expect(row("v-070").event_description).toContain("US$100,000");
    expect(row("v-020").event_description).toContain("not published on the official site");
    expect(row("v-015").competition_format).toContain("free spectator entry");
    expect(row("v-006").registration_deadline).toBe("2026-12-27");
    expect(row("v-006").price_or_registration_fee).toContain("Rs 10,000");
    expect(mapped("v-006").registration_deadline).toBe("2026-12-27");
  });

  it("provisional aggregator dates and the 2028 World Cup do not roll", () => {
    for (const id of ["v-172", "v-079", "v-071", "v-061", "v-058"]) {
      expect(row(id).event_status, id).toBe("COMPLETED");
      expect(statusLabel(row(id) as any, null, RESEARCH_DAY), id).toBe("Completed");
      expect(countdownChip(row(id) as any, RESEARCH_DAY).kind, id).toBe("ended");
    }
    expect(row("v-172").event_description).toContain("provisional");
    expect(row("v-079").event_description).toContain("not primary-confirmed");
    expect(row("v-071").event_description).toContain("not primary-confirmed");
    expect(row("v-061").event_description).toContain("not primary-confirmed");
    expect(row("v-058").event_description).toContain("12 Oct-12 Nov 2028");
    expect(row("v-058").recurring_event).toBe(true);
    expect(row("v-058").expected_participants).toBeNull();
  });
});

describe("v4.0.10 — seed-source corrections (JSON + import mapping)", () => {
  it("identity, venue, organiser and format corrections land at seed", () => {
    expect(row("v-187").official_event_url).toBe("https://hyrox.com/find-my-race/");
    expect(row("v-186").competition_format).toContain("no Challengers");
    expect(row("v-186").official_event_url).toBe("https://chennaigrandmasters.com/");
    expect(row("v-174").price_or_registration_fee).toContain("previous edition");
    expect(row("v-172").recurring_event).toBe(true);
    expect(row("v-406").price_or_registration_fee).toContain("No participation fee");
    expect(row("v-406").registration_deadline).toBe("2026-05-15");
    expect(row("v-159").competition_format).toContain("Majja Run (4.2 km in 2026)");
    expect(row("v-159").venue).toContain("Manekshaw Parade Ground");
    expect(row("v-159").expected_participants).toBeNull();
    expect(row("v-149").follow_or_participate).toBe("follow");
    expect(row("v-149").official_event_name).toBe("HCL India Squash Tour — Chennai Leg 2026");
    expect(row("v-143").venue).toContain("Hall 4 confirmed for 2027");
    expect(row("v-126").governing_federation).toContain("co-sanctioning");
    expect(row("v-405").governing_federation).toContain("World Para Athletics (sanctioning body)");
    expect(row("v-405").official_event_url).toBe("https://www.paralympic.org/athletics/competitions/grand-prix");
    expect(row("v-079").start_date).toBe("2026-02-22");
    expect(row("v-079").official_event_name).toContain("PMRDA Powered Maha Open");
    expect(row("v-071").start_date).toBe("2026-02-15");
    expect(row("v-071").venue).toContain("DLTA Complex");
    expect(row("v-061").registration_url).toBeNull();
    expect(row("v-061").official_event_url).toContain("tn-tennis.com");
    expect(row("v-064").official_event_url).toContain("fih.hockey");
    expect(row("v-057").official_event_url).toContain("kslta.com");
    expect(row("v-053").venue).toContain("venue conflict");
    expect(row("v-395").organizer).toContain("Tamil Nadu Cycling Association");
    expect(row("v-395").competition_format).toContain("11 track event types");
    expect(row("v-034").sport).toBe("Running");
    expect(row("v-034").expected_participants).toBeNull();
    expect(row("v-034").competition_format).toContain("Dream Run (5.9 km)");
    expect(row("v-028").venue).toContain("Main Arena (Gymnastic Hall)");
  });

  it("corrected rows carry the v4.0.10 note and re-import mapping holds", () => {
    for (const id of BATCH) {
      expect(row(id).notes, id).toContain("[v4.0.10, 13 Dec 2026:");
      expect(row(id).last_verified_at, id).toBe("2026-12-13");
      const m = mapped(id);
      expect(m.event_id).toBe(id);
      expect(m.follow_or_participate).toBe(row(id).follow_or_participate);
      expect(m.governing_federation).toBe(row(id).governing_federation);
      expect(m.price_or_registration_fee).toBe(row(id).price_or_registration_fee);
      expect(m.event_status).toBe(row(id).event_status);
      expect(m.start_date).toBe(row(id).start_date);
      expect(m.end_date).toBe(row(id).end_date);
      expect(m.recurring_event).toBe(row(id).recurring_event ? 1 : 0);
    }
  });

  it("computed counts move only as the corrections require", () => {
    const count = (fn: (r: any) => boolean) => allRows.filter(fn).length;
    expect(count((r) => r.follow_or_participate === "follow")).toBe(343); // v4.0.12 sets 4-6
    expect(count((r) => r.follow_or_participate === "participate")).toBe(110); // v4.0.12 sets 4-6
    expect(count((r) => r.follow_or_participate === "both")).toBe(113); // v4.0.12 sets 4-6
    expect(count((r) => r.event_status === "COMPLETED")).toBe(425); // v4.0.12 sets 4-6
    expect(count((r) => r.event_status === "UPCOMING")).toBe(136); // v4.0.12 sets 4-6
    expect(count((r) => r.event_status === "ONGOING")).toBe(3); // v4.0.12 sets 4-6
    expect(count((r) => r.sport === "Running")).toBe(43); // v4.0.12: v-198 Athletics -> Running
    expect(count((r) => r.sport === "Athletics")).toBe(124); // v4.0.12: v-198
    expect(count((r) => !!r.price_or_registration_fee)).toBe(73); // v4.0.12 fees suppressed
    expect(count((r) => !!r.registration_deadline)).toBe(72); // v4.0.12 deadlines published
    expect(count((r) => !!r.venue)).toBe(380); // v4.0.12 venues published
    expect(count((r) => !!r.governing_federation)).toBe(495); // v4.0.12 governing bodies suppressed
    expect(count((r) => r.expected_participants != null)).toBe(19); // v4.0.12 unverified totals suppressed
    expect(count((r) => !!r.recurring_event)).toBe(447); // v4.0.12 sets 4-6
    expect(count((r) => r.verification_status === "CROSS-VERIFIED")).toBe(272); // v4.0.12: 272/294
    expect(count((r) => r.verification_status === "CONFIRMED")).toBe(294); // v4.0.12: 272/294
  });
});

describe("v4.0.10 — PATCH_NOTES", () => {
  it("starts with v4.0.10, keeps earlier entries, records 168 and the merges", () => {
    const notes = read("PATCH_NOTES.md");
    expect(notes).toContain("## v4.0.10"); // v4.0.11 prepended above
    expect(notes).toContain("## v4.0.9");
    expect(notes).toContain("168 profiled");
    expect(notes).toContain("EVENT_EDITION_LINKS");
    for (const id of BATCH) expect(notes, id).toContain(id);
    for (const [, b] of PAIRS) expect(notes, b).toContain(b);
  });
});
