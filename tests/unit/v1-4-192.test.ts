/**
 * v1.4.192 — homepage hero rule: the hero ALWAYS features an ongoing
 * major event (Aman, 8 Dec 2026 ~18:08 SGT: "Rule: always an ongoing
 * major"). Automatic date-driven rule, shared by the client heroLead
 * and the server seed (shared/hero-lead.ts).
 *
 * Fixture rows below carry the REAL field values from the shipped
 * data.db (read 8 Dec 2026, md5 87ce7b9d638227016eca52e2eb93a0a1):
 * event_type / competition_level / age_category / date_precision /
 * verification_status / dates exactly as stored. The sweep Dec 2026–
 * Mar 2027 over the shipped DB produced exactly the transitions
 * asserted here, on both the 566-row verified set and the full
 * 634-row table (the 68 legacy slug rows change no pick).
 *
 * Gukesh note (directory-only resolution, §192.4): there is NO
 * directory row for the World Chess Championship — 0 rows for
 * Gukesh/Sindarov, and the only "World" chess rows are the national
 * championships (v-288/v-289). No event row is added and no
 * story-to-event mapping is invented here.
 */
import { describe, it, expect, beforeAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "v1-4-192-test-"));
process.env.DATA_DIR = tmpDir;

import { heroLead } from "../../client/src/components/home-f1";
import { pickOngoingMajor, pickNextMajor, isJuniorOnlyAge } from "../../shared/hero-lead";
import type { DirectoryPageEvent } from "../../client/src/components/events/events-types";

const ROOT = path.resolve(__dirname, "../..");
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const NOTES = () => read("PATCH_NOTES.md");
const HERO_SRC = () => read("client/src/components/home-f1.tsx");

/** Fixture event: only the fields the rule reads, plus the display
 *  fields the render uses. Values are the shipped-DB values. */
const ev = (o: {
  event_id: string;
  event_name: string;
  sport?: string;
  city?: string;
  event_type: string | null;
  competition_level: string;
  age_category: string | null;
  date_precision: string;
  verification_status: string;
  start_date: string | null;
  end_date: string | null;
}) =>
  ({
    event_id: o.event_id,
    event_name: o.event_name,
    sport: o.sport ?? "Sport",
    city: o.city ?? "City",
    state_or_union_territory: "State",
    venue: null,
    event_type: o.event_type,
    competition_level: o.competition_level,
    age_category: o.age_category,
    date_precision: o.date_precision,
    verification_status: o.verification_status,
    start_date: o.start_date,
    end_date: o.end_date,
  }) as unknown as DirectoryPageEvent;

/** The sweep fixture: every row the Dec 2026–Mar 2027 transitions
 *  turn on, with shipped-DB values. */
const FIXTURE: DirectoryPageEvent[] = [
  ev({ event_id: "v-257", event_name: "Indian Women's League 2026-27", sport: "Football", city: "Kalyani", event_type: "League", competition_level: "National", age_category: "Senior", date_precision: "EXACT", verification_status: "CONFIRMED", start_date: "2026-11-13", end_date: "2027-01-23" }),
  ev({ event_id: "v-290", event_name: "Prime Volleyball League 2026 (Season 5)", sport: "Volleyball", city: "Hyderabad", event_type: "League", competition_level: "National", age_category: "Senior", date_precision: "EXACT", verification_status: "CONFIRMED", start_date: "2026-11-30", end_date: "2026-12-23" }),
  ev({ event_id: "v-504", event_name: "2nd Junior Roll Ball World Cup", sport: "Roll Ball", city: "Pune", event_type: "World Cup", competition_level: "International", age_category: "Junior", date_precision: "EXACT", verification_status: "CONFIRMED", start_date: "2026-12-06", end_date: "2026-12-10" }),
  ev({ event_id: "v-288", event_name: "National Chess Championship 2026", sport: "Chess", city: "Chennai", event_type: "National Championship", competition_level: "National", age_category: "Senior", date_precision: "EXACT", verification_status: "CROSS-VERIFIED", start_date: "2026-11-29", end_date: "2026-12-09" }),
  ev({ event_id: "v-289", event_name: "National Women Chess Championship 2026", sport: "Chess", city: "Chennai", event_type: "National Championship", competition_level: "National", age_category: "Senior", date_precision: "EXACT", verification_status: "CROSS-VERIFIED", start_date: "2026-11-30", end_date: "2026-12-10" }),
  ev({ event_id: "v-533", event_name: "61st National Cross-Country Championships 2027", sport: "Athletics", city: "Bengaluru", event_type: "National Championship", competition_level: "National", age_category: "Senior", date_precision: "EXACT", verification_status: "CROSS-VERIFIED", start_date: "2027-01-24", end_date: "2027-01-24" }),
  ev({ event_id: "v-344", event_name: "ICC U19 Women's T20 World Cup 2027", sport: "Cricket", city: "Kuala Lumpur", event_type: "World Championship", competition_level: "International", age_category: "U19", date_precision: "EXACT", verification_status: "CONFIRMED", start_date: "2027-01-21", end_date: "2027-02-06" }),
  ev({ event_id: "v-530", event_name: "6th Senior Federation Cup 2027", sport: "Kabaddi", city: "Jaipur", event_type: "National Championship", competition_level: "National", age_category: "Senior", date_precision: "EXACT", verification_status: "CROSS-VERIFIED", start_date: "2027-02-19", end_date: "2027-02-22" }),
  ev({ event_id: "v-531", event_name: "20th National Circle Style Kabaddi Championship 2027", sport: "Kabaddi", city: "Ludhiana", event_type: "National Championship", competition_level: "National", age_category: "Senior", date_precision: "EXACT", verification_status: "CROSS-VERIFIED", start_date: "2027-02-20", end_date: "2027-02-24" }),
  ev({ event_id: "v-346", event_name: "FIH Hockey Pro League 2026-27 - India leg", sport: "Hockey", city: "Bhubaneswar", event_type: "International Tournament", competition_level: "International", age_category: "Senior", date_precision: "EXACT", verification_status: "CONFIRMED", start_date: "2027-02-13", end_date: "2027-02-28" }),
  ev({ event_id: "v-350", event_name: "ITTF World Cup 2027", sport: "Table Tennis", city: "Chengdu", event_type: "World Championship", competition_level: "International", age_category: "Senior", date_precision: "EXACT", verification_status: "CONFIRMED", start_date: "2027-03-29", end_date: "2027-04-04" }),
  // Excluded rows — each fails eligibility for a different reason.
  ev({ event_id: "v-322", event_name: "Khelo India Para Games 2026", sport: "Multi-sport (para)", city: "New Delhi", event_type: "Multi-sport Games", competition_level: "National", age_category: "Senior", date_precision: "TBA", verification_status: "CONFIRMED", start_date: null, end_date: null }),
  ev({ event_id: "khelo-india-para-games-2026", event_name: "Khelo India Para Games 2026", sport: "Multi-sport (para)", city: "New Delhi", event_type: "Multi-sport Games", competition_level: "National", age_category: "Senior", date_precision: "TBA", verification_status: "CONFIRMED", start_date: "2026-12-01", end_date: "2027-01-31" }),
  ev({ event_id: "v-386", event_name: "FIFA U-17 Women's World Cup 2027", sport: "Football", city: "TBD", event_type: "World Championship", competition_level: "International", age_category: "U17", date_precision: "TBA", verification_status: "CONFIRMED", start_date: "2027-01-01", end_date: "2027-12-31" }),
  ev({ event_id: "v-389", event_name: "Archery Asia Cup 2027 - Leg 2 (Delhi)", sport: "Archery", city: "New Delhi", event_type: "International Tournament", competition_level: "International", age_category: "Senior", date_precision: "TBA", verification_status: "CONFIRMED", start_date: "2027-01-01", end_date: "2027-12-31" }),
  ev({ event_id: "v-338", event_name: "Hero Hockey India League 2027", sport: "Hockey", city: "Rourkela", event_type: "League", competition_level: "National", age_category: "Senior", date_precision: "APPROXIMATE", verification_status: "CONFIRMED", start_date: "2027-01-01", end_date: "2027-01-07" }),
];

const byId = (id: string) => FIXTURE.find((e) => e.event_id === id)!;

describe("v1.4.192 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.192 header and keeps the history", () => {
    const notes = NOTES();
    expect(notes).toContain("# PATCH_NOTES — v1.4.192 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.191 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.190 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.189 (on v1.4.182)");
    expect(notes).toContain("## §192.0 What changed (summary)");
    expect(notes).toContain("## §192.1 What changed (files)");
    expect(notes).toContain("## §192.2 Tests");
    expect(notes).toContain("## §192.3 Verification");
    expect(notes).toContain("## §192.4 Gukesh resolution, follow-ups and held");
    expect(notes).toContain("Indian Women's League 2026-27");
    expect(notes).toContain("khelo-india-para-games-2026");
  });
});

describe("v1.4.192 — sweep transitions (fixture = shipped-DB values)", () => {
  it("picks the Indian Women's League on 8 Dec 2026 (tier 1, earliest start)", () => {
    expect(heroLead(FIXTURE, "2026-12-08")).toEqual({ kind: "ongoing-major", event: byId("v-257") });
  });

  it("still picks the Indian Women's League on 9 Dec (PVL is tier 1 too but started later)", () => {
    expect(heroLead(FIXTURE, "2026-12-09")).toEqual({ kind: "ongoing-major", event: byId("v-257") });
  });

  it("picks the Indian Women's League on its last day, 23 Jan 2027", () => {
    expect(heroLead(FIXTURE, "2027-01-23")).toEqual({ kind: "ongoing-major", event: byId("v-257") });
  });

  it("picks the 61st National Cross-Country Championships on 24 Jan 2027 (tier 3; the U19 World Cup is junior-excluded)", () => {
    expect(heroLead(FIXTURE, "2027-01-24")).toEqual({ kind: "ongoing-major", event: byId("v-533") });
  });

  it("falls through to the next major on 25 Jan 2027 — no ongoing major", () => {
    expect(pickOngoingMajor(FIXTURE, "2027-01-25")).toBeUndefined();
    expect(heroLead(FIXTURE, "2027-01-25")).toEqual({ kind: "major", event: byId("v-344") });
  });

  it("picks the 6th Senior Federation Cup on 19 Feb 2027 (tier 3)", () => {
    expect(heroLead(FIXTURE, "2027-02-19")).toEqual({ kind: "ongoing-major", event: byId("v-530") });
  });

  it("picks the 20th National Circle Style Kabaddi Championship on 23 Feb 2027 (tier 3; Federation Cup ended 22 Feb)", () => {
    expect(heroLead(FIXTURE, "2027-02-23")).toEqual({ kind: "ongoing-major", event: byId("v-531") });
  });

  it("falls through to the next major on 25 Feb 2027 — no ongoing major (Pro League is not a tiered type)", () => {
    expect(pickOngoingMajor(FIXTURE, "2027-02-25")).toBeUndefined();
    expect(heroLead(FIXTURE, "2027-02-25")).toEqual({ kind: "major", event: byId("v-346") });
  });

  it("picks the ITTF World Cup on 29 Mar 2027 (tier 2)", () => {
    expect(heroLead(FIXTURE, "2027-03-29")).toEqual({ kind: "ongoing-major", event: byId("v-350") });
  });
});

describe("v1.4.192 — eligibility and junior guards", () => {
  it("excludes the KIPG twin row even when it would otherwise win step 2 (alone, it falls to the story)", () => {
    const twin = byId("khelo-india-para-games-2026");
    expect(heroLead([twin], "2026-12-08").kind).toBe("story");
    expect(heroLead([twin], "2027-01-25").kind).toBe("story");
    // And inside the full fixture on 25 Jan the twin loses step 2 to v-344.
    expect(pickNextMajor(FIXTURE, "2027-01-25")).toBe(byId("v-344"));
  });

  it("excludes the TBA year-window rows (v-386, v-389) and the APPROXIMATE league (v-338) from both steps", () => {
    expect(heroLead([byId("v-386")], "2027-06-01").kind).toBe("story");
    expect(heroLead([byId("v-389")], "2027-06-01").kind).toBe("story");
    expect(heroLead([byId("v-338")], "2027-01-03").kind).toBe("story");
    // Without the EXACT guard, step 2 on 25 Jan would pick the TWIN
    // row itself (earliest start in the full fixture) — and among
    // the v- rows only, v-389 (earliest start in the verified set);
    // with the guard, it picks v-344.
    const unfiltered = [...FIXTURE]
      .filter((e) => (e.end_date ?? "") >= "2027-01-25")
      .sort((a, b) => (a.start_date ?? "").localeCompare(b.start_date ?? "") || a.event_name.localeCompare(b.event_name))[0];
    expect(unfiltered.event_id).toBe("khelo-india-para-games-2026");
    const unfilteredV = FIXTURE.filter((e) => e.event_id.startsWith("v-"))
      .filter((e) => (e.end_date ?? "") >= "2027-01-25")
      .sort((a, b) => (a.start_date ?? "").localeCompare(b.start_date ?? "") || a.event_name.localeCompare(b.event_name))[0];
    expect(unfilteredV.event_id).toBe("v-389");
    expect(pickNextMajor(FIXTURE, "2027-01-25")!.event_id).toBe("v-344");
  });

  it("excludes the NULL-dated canonical v-322 from both steps", () => {
    expect(heroLead([byId("v-322")], "2026-12-08").kind).toBe("story");
  });

  it("excludes junior-only v-504 in step 1 while keeping senior-inclusive multi-category rows", () => {
    // v-504 alone on a day it runs: no ongoing major, no next major
    // (it ends 10 Dec and nothing else is in this list) → story.
    expect(pickOngoingMajor([byId("v-504")], "2026-12-08")).toBeUndefined();
    expect(isJuniorOnlyAge("Junior")).toBe(true);
    expect(isJuniorOnlyAge("U19")).toBe(true);
    expect(isJuniorOnlyAge("U17")).toBe(true);
    expect(isJuniorOnlyAge("Senior, Junior and Sub-Junior")).toBe(false);
    expect(isJuniorOnlyAge("Senior (open)")).toBe(false);
    expect(isJuniorOnlyAge("Senior")).toBe(false);
    expect(isJuniorOnlyAge(null)).toBe(false);
    // A senior-inclusive multi-category national, running alone, IS
    // picked as an ongoing major (tier 3).
    const multi = ev({ event_id: "v-999", event_name: "National Shooting Championship 2026", sport: "Shooting", city: "Bhopal", event_type: "National Championship", competition_level: "National", age_category: "Senior, Junior and Sub-Junior", date_precision: "EXACT", verification_status: "CONFIRMED", start_date: "2026-12-05", end_date: "2026-12-12" });
    expect(pickOngoingMajor([byId("v-504"), multi], "2026-12-08")).toBe(multi);
  });

  it("step 2 has no junior exclusion and no tier filter, by design", () => {
    // v-344 (U19) is junior-excluded from step 1 but is the step-2
    // next major on 25 Jan; v-346 (International Tournament, no tier)
    // is the step-2 next major on 25 Feb.
    expect(pickOngoingMajor(FIXTURE, "2027-01-25")).toBeUndefined();
    expect(pickNextMajor(FIXTURE, "2027-01-25")).toBe(byId("v-344"));
    expect(pickNextMajor(FIXTURE, "2027-02-25")).toBe(byId("v-346"));
  });
});

describe("v1.4.192 — fallbacks and the expired Test windows", () => {
  it("falls through to the newest Desk story with no events", () => {
    expect(heroLead(undefined, "2026-12-02").kind).toBe("story");
    expect(heroLead([], "2026-12-02").kind).toBe("story");
    expect(heroLead([], "2027-01-25").kind).toBe("story");
  });

  it("leaves the Wellington window untouched", () => {
    expect(heroLead(undefined, "2026-11-19")).toEqual({ kind: "test-fixture", day: 1 });
    expect(heroLead(undefined, "2026-11-22")).toEqual({ kind: "test-score", day: 4 });
    expect(heroLead(undefined, "2026-11-23")).toEqual({ kind: "test-score", day: 5 });
  });

  it("leaves the Christchurch window untouched", () => {
    expect(heroLead(undefined, "2026-11-27")).toEqual({ kind: "chch-fixture", day: 1 });
    expect(heroLead(undefined, "2026-11-30")).toEqual({ kind: "chch-score", day: 4 });
    expect(heroLead(undefined, "2026-12-01")).toEqual({ kind: "chch-score", day: 5 });
  });
});

describe("v1.4.192 — render: ongoing-major reuses the major layout, only the pill and head change", () => {
  it("adds the ongoing-major kind and labels it Ongoing, never Live", () => {
    const src = HERO_SRC();
    expect(src).toContain('lead.kind === "ongoing-major"');
    expect(src).toContain('? "Ongoing" : "Next Major"');
    expect(src).toContain('const label = lead.kind === "ongoing-major"');
    // The major branches share one render block; neither prints Live
    // as rendered text (the pill class f1-live-pill is pre-existing
    // and lowercase; the "Never Live" wording lives in a code
    // comment, not in the rendered output).
    const start = src.indexOf('lead.kind === "major"');
    const end = src.indexOf('} else {', start);
    const majorBlock = src.slice(start, end);
    expect(majorBlock).not.toContain(">Live<");
    expect(majorBlock).not.toContain("Live ·");
    expect(majorBlock).toContain("View the event");
    expect(majorBlock).toContain("Full calendar");
  });
});

/* ---------- served HTML seed (temp DB, v1-4-116 pattern) ---------- */

let storage: typeof import("../../server/events-storage");
let seo: typeof import("../../server/seo");

const row = (over: Record<string, unknown> = {}) => ({
  event_id: "v-901",
  event_name: "Test Event",
  official_event_name: null,
  sport: "Athletics",
  discipline: null,
  sport_category: "Marathon & Endurance",
  event_type: null,
  competition_level: "National",
  gender_category: "Open",
  age_category: "Senior",
  para_sport: 0,
  international_or_domestic: "Domestic",
  start_date: "2026-11-15",
  end_date: "2026-11-15",
  date_precision: "EXACT",
  date_status: "CONFIRMED",
  country: "India",
  state_or_union_territory: "Maharashtra",
  city: "Pune",
  district: null,
  venue: null,
  venue_address: null,
  latitude: 18.5,
  longitude: 73.8,
  organizer: null,
  governing_federation: null,
  event_description: null,
  competition_format: null,
  registration_url: null,
  official_event_url: null,
  source_urls: "[]",
  verification_status: "CROSS-VERIFIED",
  last_verified_at: "2026-11-07T00:00:00.000Z",
  event_status: "UPCOMING",
  price_or_registration_fee: null,
  registration_deadline: null,
  follow_or_participate: "follow",
  recurring_event: 1,
  expected_participants: null,
  national_or_international_significance: null,
  data_completeness: 1.0,
  last_updated_at: "2026-11-07T00:00:00.000Z",
  ...over,
});

const TEMPLATE =
  "<html><head><title>Old</title></head><body><div id=\"root\"></div></body></html>";
const fakeReq = { get: () => "localhost:5000", protocol: "http" } as any;

function todayIst(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}
function plusDays(iso: string, n: number): string {
  const d = new Date(iso + "T00:00:00+05:30");
  d.setDate(d.getDate() + n);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d);
}

function seedFrom(html: string) {
  const m = html.match(/window\.__MI_HERO__=(\{.*?\})<\/script>/);
  expect(m, "hero seed present").not.toBeNull();
  return JSON.parse(m![1]);
}

beforeAll(async () => {
  storage = await import("../../server/events-storage");
  seo = await import("../../server/seo");
  const today = todayIst();
  // Ongoing tier-1 league (earliest start), ongoing tier-3 national,
  // and a TBA twin-like row with the earliest start of all — the seed
  // must be the league, never the TBA row.
  storage.eventsStorage.upsert(row({ event_id: "v-910", event_name: "Ongoing League", city: "Pune", event_type: "League", start_date: plusDays(today, -10), end_date: plusDays(today, 10) }) as any);
  storage.eventsStorage.upsert(row({ event_id: "v-911", event_name: "Ongoing National", city: "Nagpur", event_type: "National Championship", start_date: plusDays(today, -5), end_date: plusDays(today, 5) }) as any);
  storage.eventsStorage.upsert(row({ event_id: "v-912", event_name: "TBA Twin-like Row", city: "Mumbai", event_type: "Multi-sport Games", date_precision: "TBA", start_date: plusDays(today, -20), end_date: plusDays(today, 20) }) as any);
});

describe("v1.4.192 — server seed applies the identical rule", () => {
  it("seeds the ongoing tier-1 league, not the tier-3 national or the TBA row", () => {
    const { html } = seo.renderPage(TEMPLATE, "/", fakeReq);
    const hero = seedFrom(html);
    expect(hero.event_id).toBe("v-910");
    expect(hero.event_name).toBe("Ongoing League");
    // The seed carries the rule fields, so heroLead([seed]) agrees.
    expect(hero.date_precision).toBe("EXACT");
    expect(hero.verification_status).toBe("CROSS-VERIFIED");
    expect(hero.event_type).toBe("League");
    expect(hero.competition_level).toBe("National");
    expect(hero.age_category).toBe("Senior");
  });

  it("first paint and post-query agree: heroLead([seed]) picks the same event as an ongoing-major", () => {
    const { html } = seo.renderPage(TEMPLATE, "/", fakeReq);
    const hero = seedFrom(html);
    const lead = heroLead([hero as unknown as DirectoryPageEvent], todayIst());
    expect(lead).toEqual({ kind: "ongoing-major", event: hero });
  });

  it("with no ongoing major the seed is the next EXACT major, never the TBA row", () => {
    // Remove the two ongoing rows; the TBA row still runs today and
    // starts earliest, but it is ineligible for both steps.
    storage.eventsStorage.remove("v-910");
    storage.eventsStorage.remove("v-911");
    storage.eventsStorage.upsert(row({ event_id: "v-913", event_name: "Next Exact Major", city: "Mumbai", event_type: "National Championship", start_date: plusDays(todayIst(), 1), end_date: plusDays(todayIst(), 5) }) as any);
    const { html } = seo.renderPage(TEMPLATE, "/", fakeReq);
    const hero = seedFrom(html);
    expect(hero.event_id).toBe("v-913");
    const lead = heroLead([hero as unknown as DirectoryPageEvent], todayIst());
    expect(lead).toEqual({ kind: "major", event: hero });
  });
});
