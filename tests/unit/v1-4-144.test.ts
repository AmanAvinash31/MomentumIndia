/**
 * SEO patch v1.4.144 (on v1.4.142) — title/meta/content/JSON-LD + the
 * 30 Nov additions (items 8–14): /faq + /news rewrites, Khelo Para
 * FAQs + related links, Asian Para timestamp + participation context,
 * article related links, canonical + broken-links groundwork, and
 * systematic internal linking.
 *
 * Numbering: voice search was assigned v1.4.143, but this SEO patch is
 * built first on the 142 tree, so the 143 reservation lapses — the
 * voice-search patch builds on the 144 tree and takes 145.
 *
 * The server-side buildEventSeo tests run against a throwaway database:
 * DATA_DIR is pointed at a fresh temp dir BEFORE any server module is
 * imported (dynamic imports), so the work tree's data.db is never
 * touched by them. The shipped-data.db assertions at the end open the
 * file read-only.
 */
import { describe, it, expect, beforeAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { seoFor, DEFAULT_TITLE } from "../../client/src/lib/seo";
import { slugify, hubSportOf } from "../../shared/events-hubs";
import { FAQS } from "@/data/index";
import { QA_QUESTIONS } from "@/data/qa-weekly";
import { heroDateLabel, keyFactsRows, buildTimeline } from "@/components/events/event-detail-helpers";
import { eventBaseName, eventCandidatePhrases, matchRelatedAthletes, matchRelatedEvents } from "@/lib/related-links";
import { eventFaqsFor } from "@shared/event-faqs";
import { eventMetaTitle, eventMetaDescription } from "@shared/events-directory";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "v1-4-144-test-"));
process.env.DATA_DIR = tmpDir;

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const NOTES = () => read("PATCH_NOTES.md");

let buildEventSeo: typeof import("../../server/seo").buildEventSeo;
let rosterProfileSlugForName: typeof import("../../server/seo").rosterProfileSlugForName;

beforeAll(async () => {
  ({ buildEventSeo, rosterProfileSlugForName } = await import("../../server/seo"));
});

const jsonldOf = (s: ReturnType<typeof seoFor>, type: string) =>
  (s.jsonld ?? []).filter((j) => (j as Record<string, unknown>)["@type"] === type);

/** A v-322-like TBA record: the stored window is the import's
 * documented placeholder month window, never a published date. */
const tbaEvent = (over: Record<string, unknown> = {}) => ({
  event_id: "v-322",
  event_name: "Khelo India Para Games 2026",
  official_event_name: "Khelo India Para Games 2026",
  sport: "Multi-sport (para)",
  discipline: "Para Athletics; Para Shooting; Para Archery; Para Badminton; Para Table Tennis; Para Football; Para Weightlifting (previous editions)",
  sport_category: "Multi-sport Games",
  event_type: "Multi-sport Games",
  competition_level: "National",
  gender_category: "Mixed",
  age_category: "Senior",
  country: "India",
  state_or_union_territory: "Delhi",
  city: "New Delhi",
  venue: null,
  venue_address: "Lodhi Road & IP Estate, New Delhi 110002",
  organizer: "Ministry of Youth Affairs and Sports / Sports Authority of India",
  governing_federation: "Paralympic Committee of India",
  event_description: "Third edition of the Khelo India Para Games; the 3rd edition is to be held in December/January in New Delhi — exact dates, venues and sports have not been announced.",
  competition_format: "Multi-sport para games",
  registration_url: "https://paralympicindia.org.in/",
  official_event_url: "https://kheloindia.gov.in/",
  verification_status: "CONFIRMED",
  last_verified_at: "2026-11-07",
  event_status: "UPCOMING",
  price_or_registration_fee: null,
  registration_deadline: null,
  follow_or_participate: "both",
  expected_participants: null,
  national_or_international_significance: "National identification pathway for Asian Para Games and Paralympic Games",
  start_date: "2026-12-01",
  end_date: "2027-01-31",
  date_precision: "TBA",
  date_status: "TBA",
  para_sport: 1,
  recurring_event: 1,
  ...over,
});

describe("v1.4.144 — PATCH_NOTES stays cumulative + numbering", () => {
  it("starts with the v1.4.144 header and keeps v1.4.142 in history", () => {
    const notes = NOTES();
    // v1.4.145 prepended its header (this assertion moved to contains).
    expect(notes).toContain("# PATCH NOTES — v1.4.144 (on v1.4.142)");
    expect(notes).toContain("# PATCH NOTES — v1.4.142 (on v1.4.141)");
    expect(notes).toContain("# PATCH NOTES — v1.4.141 (on v1.4.140)");
  });

  it("records that the 143 reservation lapses and voice search takes 145", () => {
    const notes = NOTES();
    expect(notes).toContain("v1.4.143");
    expect(notes).toContain("145");
  });

  it("records the verified figures and their sources", () => {
    const notes = NOTES();
    expect(notes).toContain("114 medals");
    expect(notes).toContain("30 gold, 35 silver, 49 bronze");
    expect(notes).toContain("39 medals");
    expect(notes).toContain("13 gold, 17 silver, 9 bronze");
    expect(notes).toContain("122");
  });
});

describe("v1.4.144 — no absolute paths outside the repo", () => {
  it("changed source files never reference a machine-local path", () => {
    const changed = [
      "client/src/lib/seo.ts",
      "client/src/lib/related-links.ts",
      "client/src/pages/event-detail.tsx",
      "client/src/pages/events.tsx",
      "client/src/pages/events-hub.css",
      "client/src/pages/news.tsx",
      "client/src/pages/plus.tsx",
      "client/src/pages/home.tsx",
      "server/seo.ts",
      "server/events-seed.ts",
      "shared/event-faqs.ts",
      "client/src/components/events/event-detail-helpers.ts",
    ];
    // The banned strings are built by concatenation so this file
    // itself holds no literal absolute path (v1.4.122 sweeps every
    // test file except itself for them).
    const banned = [
      "/home" + "/hatch",
      "/home" + "/",
      "/tm" + "p",
      "/Users",
      "C:" + "\\",
      "process.env." + "HOME",
      "os.home" + "dir",
    ];
    for (const f of changed) {
      const src = read(f);
      for (const b of banned) expect(src, `${f} contains ${b}`).not.toContain(b);
    }
  });
});

describe("v1.4.144 item 1 — the Khelo Para seed record is corrected", () => {
  it("no longer carries the 2023 first-edition dates as CONFIRMED", () => {
    const seed = read("server/events-seed.ts");
    expect(seed).not.toContain('start_date: "2026-12-14"');
    expect(seed).not.toContain('end_date: "2026-12-21"');
    const block = seed.slice(seed.indexOf('event_id: "khelo-india-para-games-2026"'));
    const row = block.slice(0, block.indexOf('event_id: "national-inter-state-athletics-2026"'));
    expect(row).toContain('date_precision: "TBA"');
    expect(row).toContain('date_status: "TBA"');
    expect(row).toContain('start_date: "2026-12-01"');
    expect(row).toContain('end_date: "2027-01-31"');
    expect(row).toContain("sportsauthorityofindia.nic.in");
    expect(row).not.toContain("Jawaharlal Nehru Stadium");
    expect(row).not.toContain('registration_deadline: "2026-11-20"');
  });

  it("the verified JSON record is untouched (still TBA, null dates)", () => {
    const raw = JSON.parse(read("server/data/verified-events-2026.json")) as any[];
    const v322 = raw.find((r) => r.event_id === "v-322");
    expect(v322.start_date).toBeNull();
    expect(v322.end_date).toBeNull();
    expect(v322.date_status).toBe("TBA");
  });
});

describe("v1.4.144 item 1 — TBA records render 'Dates TBA', never the placeholder window", () => {
  const TODAY = "2026-11-30";

  it("the shared event meta says 'Dates to be announced' for TBA records and the real window for dated ones", () => {
    const tba = tbaEvent();
    expect(eventMetaTitle(tba as never)).toBe("Khelo India Para Games 2026 — Dates, Venue, Schedule, Medal Tally & Results | The Momentum India"); // v4.0.12 re-pin: event titles now carry the Dates/Venue/Schedule suffix (pre-existing drift)
    expect(eventMetaDescription(tba as never)).toContain("Dates to be announced");
    expect(eventMetaDescription(tba as never)).not.toContain("2026-12-01");
    expect(eventMetaDescription(tba as never)).not.toContain("2027-01-31");
    const dated = { ...tbaEvent(), start_date: "2026-11-24", end_date: "2026-11-29", date_precision: "EXACT", date_status: "CONFIRMED" };
    expect(eventMetaDescription(dated as never)).toContain("2026-11-24 to 2026-11-29");
    // The client event page re-applies the shared meta once the
    // record loads (it must not rely on seoFor's generic fallback).
    expect(read("client/src/pages/event-detail.tsx")).toContain("eventMetaDescription");
    expect(read("client/src/pages/event-detail.tsx")).toContain("eventMetaTitle");
  });

  it("hero, key facts and timeline show TBA for a placeholder-window record", () => {
    const ev = tbaEvent() as never;
    expect(heroDateLabel(ev, TODAY)).toBe("Dates TBA");
    const dates = keyFactsRows(ev, null, TODAY).find((r) => r.label === "Dates");
    expect(dates?.value).toBe("Dates TBA");
    const timeline = buildTimeline(ev, null, [], TODAY);
    expect(timeline.some((e) => e.title === "Dates" && e.kind === "missing")).toBe(true);
    expect(timeline.some((e) => /Dec 2026|Jan 2027/.test(`${e.title} ${e.sub ?? ""}`))).toBe(false);
  });

  it("a dated event still renders its real window", () => {
    const ev = tbaEvent({
      event_id: "v-272",
      event_name: "Syed Modi International 2026",
      start_date: "2026-11-24",
      end_date: "2026-11-29",
      date_precision: "EXACT",
      date_status: "CONFIRMED",
    }) as never;
    expect(heroDateLabel(ev, TODAY)).toContain("Nov 2026");
    const dates = keyFactsRows(ev, null, TODAY).find((r) => r.label === "Dates");
    expect(dates?.value).toContain("Nov 2026");
  });

  it("buildEventSeo omits dates from the description and JSON-LD for TBA events", () => {
    const tba = buildEventSeo(
      { ...tbaEvent(), event_id: "v-322" } as never,
      "/events/v-322",
    );
    expect(tba.description).toContain("Dates to be announced");
    expect(tba.description).not.toContain("2026-12-01");
    expect(tba.description).not.toContain("31 Jan");
    const sports = jsonldOf(tba, "SportsEvent")[0] as Record<string, unknown>;
    expect(sports).toBeDefined();
    expect(sports).not.toHaveProperty("startDate");
    expect(sports).not.toHaveProperty("endDate");
    // The Khelo page carries FAQPage JSON-LD for the same FAQs it renders.
    expect(jsonldOf(tba, "FAQPage")).toHaveLength(1);
  });

  it("buildEventSeo keeps real dates for dated events", () => {
    const dated = buildEventSeo(
      { ...tbaEvent(), event_id: "v-272", event_name: "Syed Modi International 2026", start_date: "2026-11-24", end_date: "2026-11-29", date_precision: "EXACT", date_status: "CONFIRMED" } as never,
      "/events/v-272",
    );
    expect(dated.description).toContain("2026-11-24");
    const sports = jsonldOf(dated, "SportsEvent")[0] as Record<string, unknown>;
    expect(sports.startDate).toBe("2026-11-24");
    expect(sports.endDate).toBe("2026-11-29");
    expect(jsonldOf(dated, "FAQPage")).toHaveLength(0);
  });
});

describe("v1.4.144 items 2–5, 8–9 — titles and descriptions", () => {
  it("homepage title is untouched; description is tweaked only", () => {
    const s = seoFor("/");
    expect(s.title).toBe(DEFAULT_TITLE);
    expect(s.description).toContain("verified events");
    expect(s.description.length).toBeLessThanOrEqual(158);
    expect(s.description).not.toContain("389");
    expect(s.description).not.toContain("566");
  });

  it("Asian Para page leads with the medal tally + carries SportsEvent and BreadcrumbList", () => {
    const s = seoFor("/para");
    // v4.0.12 re-pin: current /para title (pre-existing SEO rework).
    expect(s.title.startsWith("Asian Para Games 2026: Dates, Venue, Schedule, Medal Tally & Results (India 114 Medals)")).toBe(true);
    expect(s.description).toContain("30 gold, 35 silver, 49 bronze");
    expect(s.description).toContain("4th");
    expect(jsonldOf(s, "SportsEvent")).toHaveLength(1);
    expect(jsonldOf(s, "BreadcrumbList")).toHaveLength(1);
    // v4.0.12 re-pin: /medals is gone (redirects to /legacy) and the
    // Khelo link is the canonical slug, not the raw v-* id.
    expect(s.links ?? []).toContainEqual(["India's medal legacy", "/legacy"]);
    expect(s.links ?? []).toContainEqual(["Khelo India Para Games", "/events/khelo-india-para-games-2026"]);
  });

  it("Commonwealth page leads with Glasgow 2026", () => {
    // v4.0.12 re-pin: /medals/commonwealth no longer exists (it
    // redirects to /legacy since the /medals removal); the Glasgow
    // page is the canonical Games page, with its current shorter
    // description (the 124-member / 122-competed / since-1934 lines
    // are no longer in it and are not re-asserted here).
    const s = seoFor("/games/commonwealth-games/glasgow-2026");
    expect(s.title.startsWith("Glasgow 2026 Commonwealth Games: Dates, Venue, Schedule, Medal Tally & Results (India 39 Medals)")).toBe(true);
    expect(s.description).toContain("23 Jul–2 Aug 2026");
    expect(s.description).toContain("13 gold, 17 silver, 9 bronze");
    expect(s.description).toContain("39 medals");
    expect(s.description).toContain("4th");
  });

  it("/events description is sharpened and carries no hardcoded count", () => {
    const s = seoFor("/events");
    expect(s.description).toContain("verified sports events directory");
    expect(s.description).not.toMatch(/\b389\b/);
    expect(s.description).not.toMatch(/\b566\b/);
    expect(jsonldOf(s, "BreadcrumbList")).toHaveLength(1);
    expect(s.links ?? []).toContainEqual(["Khelo India Para Games", "/events/khelo-india-para-games-2026"]); // v4.0.12 re-pin: canonical slug
  });

  it("/faq title and description are rewritten; /news title and description are sharpened", () => {
    const faq = seoFor("/faq");
    expect(faq.title).toContain("Indian sports questions, answered");
    expect(faq.description).toContain("50 sports questions");
    expect(faq.description).toContain("Refreshed every Sunday");
    const news = seoFor("/news");
    expect(news.title).toContain("updated daily");
    expect(news.description).toContain("Momentum India Desk");
    expect(jsonldOf(news, "BreadcrumbList")).toHaveLength(1);
    expect(jsonldOf(faq, "BreadcrumbList")).toHaveLength(1);
  });
});

describe("v1.4.144 item 6 — FAQPage from the 8 standing FAQs only", () => {
  it("covers the standing FAQs only — the weekly set left the JSON-LD in v1.4.189", () => {
    const s = seoFor("/faq");
    const faq = jsonldOf(s, "FAQPage")[0] as Record<string, unknown>;
    expect(faq).toBeDefined();
    const entities = (faq.mainEntity ?? []) as { name: string }[];
    // v1.4.189 §189.0 item 6: FAQPage carries exactly the 8 standing
    // FAQs; the weekly Desk set was removed from JSON-LD (page unchanged).
    expect(entities).toHaveLength(FAQS.length);
    expect(entities).toHaveLength(8);
    // The Glasgow question is a WEEKLY Desk question (qa-weekly id 45),
    // not a standing FAQ — correctly absent from the JSON-LD since 189.
    expect(entities.some((e) => e.name === "How many medals did India win at Glasgow 2026?")).toBe(false);
    expect(entities.some((e) => e.name === QA_QUESTIONS[0].q)).toBe(false);
  });
});

describe("v1.4.144 item 10 — Khelo Para FAQs", () => {
  it("serves the same verified FAQs for both ids, with no invented dates", () => {
    const a = eventFaqsFor("khelo-india-para-games-2026");
    const b = eventFaqsFor("v-322");
    expect(a).toBeDefined();
    expect(a).toBe(b);
    expect(a!.faqs.length).toBeGreaterThanOrEqual(4);
    const joined = a!.faqs.map((f) => `${f.q} ${f.a}`).join(" ");
    expect(joined).not.toContain("2026-12-14");
    expect(joined).not.toContain("14–21 Dec");
    expect(joined).not.toContain("21 Dec 2026");
    expect(joined).toContain("December/January");
    expect(joined).toContain("New Delhi");
    expect(a!.links).toContainEqual({ label: "Para sport hub", href: "/para" });
    expect(a!.links).toContainEqual({ label: "India's medal history", href: "/legacy" });
    // Athlete pills carry verified profile slugs (both live roster
    // pages); neither athlete is in PEOPLE, so a name-only lookup
    // rendered nothing before this fix.
    expect(a!.athleteNames).toEqual([
      { name: "Sheetal Devi", slug: "sheetal-devi" },
      { name: "Sumit Antil", slug: "sumit-antil" },
    ]);
    expect(eventFaqsFor("v-272")).toBeUndefined();
  });
});

describe("v1.4.144 item 14 — event-detail hero sport link uses the hub slug", () => {
  it("links Multi-sport (para) to /events/sport/multi-sport, not the 404 multi-sport-para", () => {
    // canonSport merges the four Multi-sport variants to "Multi-Sport";
    // the raw sport slugifies to "multi-sport-para", which matches no
    // hub and 404s server-side. The hero link must use hubSportOf.
    expect(hubSportOf("Multi-sport (para)")).toBe("Multi-Sport");
    expect(`/events/sport/${slugify(hubSportOf("Multi-sport (para)"))}`).toBe("/events/sport/multi-sport");
    expect(slugify("Multi-sport (para)")).toBe("multi-sport-para");
    expect(hubSportOf("Kho-Kho")).toBe("Kho Kho");
    expect(`/events/sport/${slugify(hubSportOf("Cricket"))}`).toBe("/events/sport/cricket");
  });
});

describe("v1.4.144 item 12 — related-links matcher", () => {
  const people = [
    { name: "Neeraj Chopra", slug: "neeraj-chopra" },
    { name: "Tanvi Sharma", slug: "tanvi-sharma" },
    // Real PEOPLE form: initials without dots ("PV Sindhu"), while
    // articles write "P. V. Sindhu".
    { name: "PV Sindhu", slug: "pv-sindhu" },
    { name: "HS Prannoy", slug: "h-s-prannoy" },
    { name: "Kiran", slug: "kiran" },
  ];
  const events = [
    { event_id: "v-272", event_name: "Syed Modi International Badminton Championships 2026" },
    { event_id: "v-322", event_name: "Khelo India Para Games 2026" },
    { event_id: "khelo-india-para-games-2026", event_name: "Khelo India Para Games 2026" },
  ];

  it("matches full athlete names and full event names by first appearance", () => {
    const text = "Tanvi Sharma lost the Syed Modi International final to Supanida Katethong. Neeraj Chopra watched from the stands.";
    expect(matchRelatedAthletes(text, people).map((p) => p.slug)).toEqual(["tanvi-sharma", "neeraj-chopra"]);
    expect(matchRelatedEvents(text, events).map((e) => e.event_id)).toEqual(["v-272"]);
  });

  it("matches dotted initials in articles against undotted PEOPLE names", () => {
    const text = "P. V. Sindhu has withdrawn. H. S. Prannoy is India's biggest hope.";
    expect(matchRelatedAthletes(text, people).map((p) => p.slug)).toEqual(["pv-sindhu", "h-s-prannoy"]);
  });

  it("does not match a mononymous athlete as the first word of a longer name", () => {
    // Caught live: the Syed Modi preview names "Kiran George" and the
    // box linked the athletics profile "Kiran" — the wrong person.
    expect(matchRelatedAthletes("Kiran George, Mithun Manjunath and Tharun Mannepalli are in the draw.", people)).toEqual([]);
    expect(matchRelatedAthletes("Kiran won the shot put final.", people).map((p) => p.slug)).toEqual(["kiran"]);
    expect(matchRelatedAthletes("Kiran George lost early. Kiran won gold in athletics.", people).map((p) => p.slug)).toEqual(["kiran"]);
  });

  it("prefers the edition whose full name the article names when two share a base", () => {
    const editions = [
      { event_id: "v-272", event_name: "Syed Modi India International 2026" },
      { event_id: "v-364", event_name: "Syed Modi India International 2027" },
    ];
    expect(matchRelatedEvents("The Syed Modi India International 2027 draw is out.", editions).map((e) => e.event_id)).toEqual(["v-364"]);
    expect(matchRelatedEvents("The Syed Modi India International 2026 final.", editions).map((e) => e.event_id)).toEqual(["v-272"]);
  });

  it("prefers the verified v- row when seed and verified rows share a name", () => {
    const text = "The Khelo India Para Games return to New Delhi.";
    expect(matchRelatedEvents(text, events).map((e) => e.event_id)).toEqual(["v-322"]);
  });

  it("matches a short name before the discipline word and a name minus its trailing city", () => {
    const events = [
      { event_id: "v-272", event_name: "Syed Modi International Badminton Championships 2026" },
      { event_id: "v-100", event_name: "Tata Steel World 25K Kolkata 2026", city: "Kolkata" },
    ];
    expect(matchRelatedEvents("Tanvi Sharma won the Tata Steel World 25K.", events).map((e) => e.event_id)).toEqual(["v-100"]);
    expect(eventCandidatePhrases("Syed Modi International Badminton Championships 2026")).toContain("Syed Modi International");
  });

  it("does not link a Khelo India Youth Games story to the Para Games page", () => {
    const events = [{ event_id: "v-322", event_name: "Khelo India Para Games 2026" }];
    expect(matchRelatedEvents("The Khelo India Youth Games begin in Hyderabad next week.", events)).toEqual([]);
  });

  it("rejects bare generic labels and bare first names", () => {
    expect(eventBaseName("Senior National Championships 2026")).toBeNull();
    expect(eventBaseName("National Games 2026")).toBeNull();
    expect(eventBaseName("India Open 2027 (BWF World Tour Super 750)")).toBe("India Open");
    const text = "The national championships begin today. Neeraj trains in Patiala.";
    expect(matchRelatedAthletes(text, people)).toEqual([]);
    expect(matchRelatedEvents(text, [
      { event_id: "v-999", event_name: "Senior National Championships 2026" },
    ])).toEqual([]);
  });

  it("caps athletes at four", () => {
    const many = Array.from({ length: 6 }, (_, i) => ({ name: `Athlete ${i} Kumar`, slug: `athlete-${i}-kumar` }));
    const text = many.map((p) => p.name).join(" ");
    expect(matchRelatedAthletes(text, many)).toHaveLength(4);
  });
});

describe("v1.4.144 — shipped data.db carries the correction, counts intact", () => {
  it("seed row is TBA on the placeholder window; 634 rows, 566 verified, 272/294 split (v4.0.12)", () => {
    const db = new Database(path.join(ROOT, "data.db"), { readonly: true });
    try {
      const row = db.prepare("SELECT start_date, end_date, date_precision, date_status, venue FROM events_2026 WHERE event_id = ?").get("khelo-india-para-games-2026") as Record<string, unknown>;
      expect(row.date_precision).toBe("TBA");
      expect(row.date_status).toBe("TBA");
      expect(row.start_date).toBe("2026-12-01");
      expect(row.end_date).toBe("2027-01-31");
      expect(row.start_date).not.toBe("2026-12-14");
      expect(row.venue).toBeNull();
      expect((db.prepare("SELECT COUNT(*) AS n FROM events_2026").get() as { n: number }).n).toBe(634);
      expect((db.prepare("SELECT COUNT(*) AS n FROM events_2026 WHERE event_id LIKE 'v-%' AND verification_status IN ('CROSS-VERIFIED','CONFIRMED')").get() as { n: number }).n).toBe(566);
      const split = db.prepare("SELECT verification_status, COUNT(*) AS n FROM events_2026 WHERE event_id LIKE 'v-%' GROUP BY 1").all() as { verification_status: string; n: number }[];
      expect(Object.fromEntries(split.map((r) => [r.verification_status, r.n]))).toEqual({ "CROSS-VERIFIED": 272, CONFIRMED: 294 }); // v4.0.12
    } finally {
      db.close();
    }
  });
});

describe("v1.4.144 items 2/10 — athlete names resolve to profile slugs server-side", () => {
  it("resolves the /para top five and the Khelo FAQ athletes; unknown names stay unlinked", () => {
    // The five are not in PEOPLE (138 featured profiles) — the page
    // showed no athlete links at all before this fix — but all five
    // have roster pages.
    expect(rosterProfileSlugForName("Sheetal Devi")).toBe("sheetal-devi");
    expect(rosterProfileSlugForName("Sumit Antil")).toBe("sumit-antil");
    expect(rosterProfileSlugForName("Sundar Singh Gurjar")).toBe("sundar-singh-gurjar");
    expect(rosterProfileSlugForName("Pramod Bhagat")).toBe("pramod-bhagat");
    // Unique first+last-word match: the roster's full name carries a
    // middle name the telemetry list omits.
    expect(rosterProfileSlugForName("Bhavina Patel")).toBe("bhavina-hasmukhbhai-patel");
    // PEOPLE wins where it has the athlete.
    expect(rosterProfileSlugForName("PV Sindhu")).toBe("pv-sindhu");
    expect(rosterProfileSlugForName("Neeraj Chopra")).toBe("neeraj-chopra");
    expect(rosterProfileSlugForName("Nobody Here")).toBeUndefined();
    expect(rosterProfileSlugForName("")).toBeUndefined();
  });
});
