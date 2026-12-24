/**
 * v4.0.11 — Batch 2 set 3 (25 profiles, 193 total) + Desk news bake
 * (29 stories, ARTICLES 193 -> 222) + GSC SportsEvent structured-data
 * fix (eventStatus + organizer.url from verified official_event_url).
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
import { buildEventSeo } from "../../server/seo";

const read = (p: string) => fs.readFileSync(path.resolve(__dirname, "../..", p), "utf8");
const DAY = "2026-12-13";
const BATCH = ["v-389","v-384","v-385","v-386","v-165","v-496","v-529","v-289","v-288","v-295","v-532","v-515","v-293","v-273","v-281","v-262","v-404","v-412","v-279","v-283","v-274","v-277","v-512","v-521","v-280"];
const profile = (id: string) => getEventProfile(id)!;
const rows = [...JSON.parse(read("server/data/verified-events-2026.json")), ...JSON.parse(read("server/data/verified-events-2027.json"))] as any[];
const row = (id: string) => rows.find((r) => r.event_id === id)!;
const log = (): ImportDefaultsLog => ({ defaultedCoordinates: [], defaultedStateCity: [], defaultedDates: [], mappedGender: [], mappedCompleteness: [], unmappedFollowOrParticipate: [] });

describe("v4.0.11 — Batch 2 set-3 profiles", () => {
  it("193 profiles validate; the 25 are exactly the researched ids, in order", () => {
    expect(validateEventProfiles()).toEqual([]);
    expect(Object.keys(EVENT_PROFILES)).toHaveLength(268); // v4.0.12: +75
    expect(Object.keys(EVENT_PROFILES).slice(168, 193)).toEqual(BATCH); // v4.0.12 appended after
    expect(rows).toHaveLength(566);
    for (const id of Object.keys(EVENT_PROFILES)) expect(rows.some((r) => r.event_id === id), id).toBe(true);
  });
  it("3 researched / 22 partial; totals; generic hero; no LIVE", () => {
    expect(BATCH.filter((id) => profile(id).research_status === "researched")).toEqual(["v-165", "v-288", "v-273"]);
    const sum = (fn: (p: any) => number) => BATCH.reduce((n, id) => n + fn(profile(id)), 0);
    expect(sum((p) => p.sources.length)).toBe(193);
    expect(sum((p) => p.unpublished_items.length)).toBe(125);
    expect(sum((p) => p.conflict_notes.length)).toBe(59);
    expect(sum((p) => p.directory_corrections.length)).toBe(88);
    for (const id of BATCH) {
      const p = profile(id);
      expect(p.display.keyFacts, id).toHaveLength(6);
      expect(p.highlight_tiles, id).toHaveLength(4);
      expect(p.hero_image.generic, id).toBe(true);
      expect(p.hero_image.alt, id).toMatch(/not a photo of th(is|ese)/i);
      expect(JSON.stringify(p), id).not.toContain('"LIVE"');
    }
  });
  it("entry: v-515 closed, other 24 unavailable; Going withheld on all 25; server agrees", () => {
    for (const id of BATCH) {
      expect(profileGoingAllowed(profile(id), DAY).allowed, id).toBe(false);
      const r = row(id);
      expect(isGoingAllowedForEvent({ event_id: id, follow_or_participate: r.follow_or_participate, event_status: r.event_status, start_date: r.start_date, end_date: r.end_date, registration_deadline: r.registration_deadline } as any, null, DAY).allowed, id).toBe(false);
    }
    expect(computeEntryState(profile("v-515"), DAY).state).toBe("closed");
  });
  it("duplicate pairs cross-link both ways (20 directional entries)", () => {
    expect(Object.keys(EVENT_EDITION_LINKS)).toHaveLength(35); // v4.0.12: +15
    expect(getEditionLink("v-295")?.event_id).toBe("v-294");
    expect(getEditionLink("v-294")?.event_id).toBe("v-295");
    expect(getEditionLink("v-295")?.relation).toBe("Whole championships");
    expect(getEditionLink("v-279")?.event_id).toBe("v-128");
    expect(getEditionLink("v-128")?.event_id).toBe("v-279");
    expect(row("v-128").event_name).toContain("18th National Kalaripayattu");
    expect(row("v-295").event_status).toBe("COMPLETED"); // segment done; parent to 15 Dec
    expect(profile("v-294").display.dateLabel).toContain("5–15 Dec");
  });
  it("v-165 rolled to Jeonju 2027; provisional/TBA not rolled; seed corrections", () => {
    const r = row("v-165");
    expect(r.event_name).toContain("2027");
    expect(r.start_date).toBe("2027-07-02"); expect(r.end_date).toBe("2027-07-11");
    expect(r.city).toBe("Jeonju"); expect(r.country).toBe("South Korea");
    expect(r.event_status).toBe("UPCOMING"); expect(r.price_or_registration_fee).toBeNull();
    expect(r.official_event_url).toContain("awf.sport");
    for (const id of ["v-389", "v-384", "v-385", "v-386"]) {
      expect(row(id).start_date, id).toBeNull();
      expect(row(id).event_status, id).toBe("UPCOMING");
    }
    expect(row("v-389").follow_or_participate).toBe("follow");
    expect(row("v-283").sport).toBe("Running"); // Running separate from Athletics
    expect(row("v-521").governing_federation).toBeNull();
    expect(row("v-521").price_or_registration_fee).toBeNull();
    expect(profile("v-521").fee_tiers).toEqual([]);
    expect(row("v-289").price_or_registration_fee).toBeNull();
    expect(row("v-288").gender_category).toBe("Open");
    expect(row("v-404").end_date).toBe("2026-11-30");
    expect(rows.filter((x) => x.event_status === "COMPLETED")).toHaveLength(425); // v4.0.12
    expect(rows.filter((x) => x.event_status === "UPCOMING")).toHaveLength(136); // v4.0.12
    expect(rows.filter((x) => x.event_status === "ONGOING")).toHaveLength(3); // v4.0.12
    for (const id of BATCH) {
      expect(row(id).last_verified_at, id).toBe("2026-12-13");
      expect(row(id).notes, id).toContain("v4.0.11");
      expect(mapVerifiedEvent(row(id), log()).event_id, id).toBe(id);
    }
  });
});

describe("v4.0.11 — Desk news bake (29 stories)", () => {
  const content = JSON.parse(read("client/src/data/content.json"));
  const arts = content.ARTICLES as any[];
  it("ARTICLES 193 -> 222; baked slugs unique, original dates, /img/ images exist", () => {
    expect(arts).toHaveLength(222);
    const slugs = arts.map((a) => a.slug);
    expect(new Set(slugs).size).toBe(222);
    const baked = arts.slice(0, 29);
    expect(baked.filter((a) => a.date === "2026-12-12")).toHaveLength(12);
    expect(baked.filter((a) => a.date === "2026-12-11")).toHaveLength(16);
    expect(baked.filter((a) => a.date === "2026-12-10")).toHaveLength(1);
    for (const a of baked) {
      expect(a.img, a.slug).toMatch(/^\/img\//);
      expect(fs.existsSync(path.resolve(__dirname, "../..", "client/public", a.img.slice(1))), a.slug).toBe(true);
      expect(a.body.length, a.slug).toBeGreaterThan(200);
      expect(a.dek.length, a.slug).toBeGreaterThan(20);
      expect(a.paras.join("\n\n"), a.slug).toBe(a.body);
    }
    // PVL amendment folded (approved final text); U13 present; Gymnasiade 183 untouched
    const pvl = baked.find((a) => a.slug.startsWith("pvl-day-13"))!;
    expect(pvl.title).toContain("Kolkata beat Kochi");
    expect(pvl.body).toContain("Kolkata Thunderbolts recovered from a set down");
    expect(baked.some((a) => a.slug.includes("u13-badminton"))).toBe(true);
    expect(arts.find((a) => a.slug.includes("gymnasiade"))!.title).toContain("20 medals");
  });
  it("client merge dedupes seeded vs panel by slug, seeded date wins", () => {
    const news = read("client/src/pages/news.tsx");
    expect(news).toContain("bySlug.set(a.slug");
    expect(news).toContain("seeded?.date ??");
  });
});

describe("v4.0.11 — GSC SportsEvent structured data", () => {
  const base = { event_id: "v-165", event_name: "Asian Weightlifting Championships 2027", sport: "Weightlifting", city: "Jeonju", state_or_union_territory: null, start_date: "2027-07-02", end_date: "2027-07-11", date_precision: "EXACT", date_status: "CONFIRMED", event_description: "x", organizer: "Asian Weightlifting Federation", venue: null, country: "South Korea", verification_status: "CONFIRMED", event_status: "UPCOMING", official_event_url: "https://awf.sport/events/asian-championships-2/" };
  const block = (ev: any) => buildEventSeo(ev, "/events/v-165").jsonld.find((j: any) => j["@type"] === "SportsEvent") as any;
  it("eventStatus EventScheduled + organizer.url from verified official url", () => {
    const b = block(base);
    expect(b.eventStatus).toBe("https://schema.org/EventScheduled");
    expect(b.organizer).toEqual({ "@type": "Organization", name: "Asian Weightlifting Federation", url: "https://awf.sport/events/asian-championships-2/" });
  });
  it("no organizer.url when official url missing/invalid — never invented", () => {
    expect(block({ ...base, official_event_url: null }).organizer.url).toBeUndefined();
    expect(block({ ...base, official_event_url: "not-a-url" }).organizer.url).toBeUndefined();
    expect(block({ ...base, organizer: null }).organizer).toBeUndefined();
  });
  it("postponed/cancelled still get no SportsEvent block (v1.4.189 rule)", () => {
    expect(block({ ...base, event_status: "POSTPONED" })).toBeUndefined();
    expect(block({ ...base, event_status: "CANCELLED" })).toBeUndefined();
  });
});

describe("v4.0.11 — PATCH_NOTES", () => {
  it("header entry present", () => {
    expect(read("PATCH_NOTES.md")).toContain("## v4.0.11"); // v4.0.12 prepended
  });
});
