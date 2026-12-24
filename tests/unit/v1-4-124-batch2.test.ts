/**
 * v1.4.124 batch 2 — profile pages for every athlete.
 *
 * Covers: the static-asset loading split (public JSON byte-identical, no
 * JSON import in any app-bundled module), the resolved primary-sport rule
 * + allSports, the fuller-name map, the roster thin-profile renders (no
 * verified 0 anywhere, "Details being verified" for thin rows, photo only
 * where verified AND in the library), the ankush-panghal redirect, and
 * the loader's fetch + retry behaviour.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import {
  ROSTER,
  MERGED_ATHLETES,
  findMergedAthlete,
  primarySport,
  allSports,
  fullerRosterName,
  mergeRoster,
  verifiedMedalCount,
} from "@/data/athletes-all";
import { ROSTER_FULL_NAMES } from "@/data/athletes-all-core";
import { PEOPLE, findPerson, personalPhoto, type Person } from "@/data/index";
import { LEGACY } from "@/lib/seo";
import { RosterAthleteProfile } from "@/components/roster-athlete-profile";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const md5 = (buf: Buffer) => createHash("md5").update(buf).digest("hex");

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("v1.4.124 batch 2 — static asset loading", () => {
  it("the public roster copy is byte-identical to the source of truth", () => {
    const dataFile = fs.readFileSync(path.join(ROOT, "client/src/data/athletes-all.json"));
    const publicFile = fs.readFileSync(path.join(ROOT, "client/public/athletes-all.json"));
    expect(publicFile.length).toBe(2284209); // v1.4.182 §182.8: researched Games years merged into the roster (149 years across 148 rows; rows with any year 1,555 -> 1,769; was v1.4.164 fix-up 2,277,502)
    expect(md5(publicFile)).toBe(md5(dataFile));
    expect(md5(publicFile)).toBe("c10ea3b22869afbbd227f9fec5dcbc1b"); // v1.4.182 §182.8: roster years merge (was v1.4.164 fix-up 4f4851e6e1fb9e7c8282ea0d2b5ec742)
    const parsed = JSON.parse(publicFile.toString("utf8")) as { counts: unknown; rows: unknown[] };
    expect(parsed.rows.length).toBe(3619);
  });

  it("no app-bundled module imports the roster JSON", () => {
    // The 2.2 MB JSON must reach the browser as a fetched asset, never
    // inside a JS chunk. Only the tests-only wrapper may import it. Match
    // real import statements (a quoted module specifier), not mentions of
    // the filename in comments or the fetch URL string.
    const importJson =
      /from\s+["'][^"']*athletes-all\.json["']|import\(\s*["'][^"']*athletes-all\.json["']|import\s+["'][^"']*athletes-all\.json["']/;
    for (const f of [
      "client/src/data/athletes-all-core.ts",
      "client/src/data/athletes-all-loader.ts",
      "client/src/pages/athletes.tsx",
      "client/src/components/athlete-profile.tsx",
      "client/src/components/roster-athlete-profile.tsx",
    ]) {
      expect(read(f)).not.toMatch(importJson);
    }
    // athletes.tsx must not import the tests-only wrapper either (it
    // would drag the JSON in through the back door); the core module and
    // the loader are the only roster imports it may have.
    const athletesPage = read("client/src/pages/athletes.tsx");
    expect(athletesPage).not.toMatch(/from\s+["']@\/data\/athletes-all["']/);
    expect(athletesPage).toMatch(/from\s+["']@\/data\/athletes-all-loader["']/);
    expect(athletesPage).toMatch(/from\s+["']@\/data\/athletes-all-core["']/);
  });
});

describe("v1.4.124 batch 2 — merge split", () => {
  it("mergeRoster with the fetched rows reproduces MERGED_ATHLETES exactly", () => {
    const rebuilt = mergeRoster(ROSTER, PEOPLE, personalPhoto);
    expect(rebuilt.length).toBe(3630);
    expect(JSON.stringify(rebuilt)).toBe(JSON.stringify(MERGED_ATHLETES));
  });

  it("mergeRoster on synthetic input: site record wins, skeleton otherwise", () => {
    const person = PEOPLE.find((p) => p.slug === "neeraj-chopra")!;
    const rows = [
      { ...ROSTER.find((r) => r.slug === "neeraj-chopra")! },
      {
        name: "Test Rower",
        slug: "test-rower",
        wikidata_id: "Q999999999",
        sport: "Rowing; Canoe Sprint",
        games: ["Asian Games"],
        years: {},
        medals_g: 0,
        medals_s: 0,
        medals_b: 0,
        medals_source: "",
        chess_gm: false,
        gm_year: null,
        fide_id: "",
        on_site: false,
        site_slug: "",
        photo_verified: false,
        verification_status: "needs-check",
        verification_notes: "",
        senior_gender: "",
        senior_sports: "",
        senior_teams: "",
        sources: [],
      },
    ];
    const merged = mergeRoster(rows as never, [person], () => null);
    expect(merged.length).toBe(2);
    const neeraj = merged.find((m) => m.slug === "neeraj-chopra")!;
    expect(neeraj.name).toBe(person.name);
    expect(neeraj.career).toEqual(person.career);
    const rower = merged.find((m) => m.slug === "test-rower")!;
    expect(rower.career).toEqual([]);
    expect(rower.honours).toEqual([]);
    expect(rower.sport).toBe("Rowing");
  });

  it("mergeRoster unions verified roster Games labels into an on-site record", () => {
    // v1.4.124 batch 3 defect 1: the site record wins for everything
    // else, but verified roster Games participation is ADDITIVE — site
    // games first (in site order), then roster-only labels, deduped. A
    // shared label appears once. Taking the site games wholesale dropped
    // Kumar Nitesh's verified Paralympics / Asian Para Games labels and
    // Parveen's Asian Para Games label from the merged index.
    const person: Person = {
      slug: "test-para",
      name: "Test Para",
      sport: "Para Badminton",
      gender: "M",
      games: ["Asian Games"],
      career: [],
      honours: [],
      isTeam: false,
      featured: false,
      img: "",
    };
    const row = {
      name: "Test Para",
      slug: "test-para",
      wikidata_id: "Q999999998",
      sport: "Para Badminton",
      games: ["Asian Games", "Paralympics"],
      years: {},
      medals_g: 0,
      medals_s: 0,
      medals_b: 0,
      medals_source: "",
      chess_gm: false,
      gm_year: null,
      fide_id: "",
      on_site: true,
      site_slug: "test-para",
      photo_verified: false,
      verification_status: "needs-check",
      verification_notes: "",
      senior_gender: "M",
      senior_sports: "",
      senior_teams: "",
      sources: [],
    };
    const merged = mergeRoster([row] as never, [person], () => null);
    expect(merged.length).toBe(1);
    const m = merged[0];
    expect(m.games).toEqual(["Asian Games", "Paralympics"]);
    // Site wins for everything else.
    expect(m.name).toBe("Test Para");
    expect(m.sport).toBe("Para Badminton");
    expect(m.career).toEqual([]);
    expect(m.roster?.slug).toBe("test-para");
  });
});

describe("v1.4.124 batch 2 — primary sport + all sports", () => {
  it("allSports dedupes case-insensitively, primary first", () => {
    const wrestler = ROSTER.find((r) => r.slug === "sushil-kumar")!;
    expect(allSports(wrestler, "Wrestling")).toEqual(["Wrestling", "Freestyle Wrestling"]);
    expect(allSports(wrestler)).toEqual(["Freestyle Wrestling", "Wrestling"]);
    const single = ROSTER.find((r) => r.slug === "neeraj-chopra")!;
    expect(allSports(single)).toEqual(["Athletics"]);
    const empty = ROSTER.find((r) => r.sport === "")!;
    expect(allSports(empty)).toEqual([]);
    expect(primarySport(empty)).toBe("");
  });
});

describe("v1.4.124 batch 2 — fuller roster names", () => {
  it("exactly the 11 fuller forms surface, the other 19 diffs do not", () => {
    const expected: Record<string, string> = {
      ankush: "Ankush Panghal",
      antim: "Antim Panghal",
      "kd-jadhav": "Khashaba Dadasaheb Jadhav",
      kiran: "Kiran Pahal", // v1.4.164: Kiran Pahal linked (was on_site=false)
      sreeshankar: "Murali Sreeshankar",
      pooja: "Pooja Singh",
      prachi: "Prachi Choudhary",
      priya: "Priya Ghanghas",
      "pv-sindhu": "Pusarla Venkata Sindhu",
      sujeet: "Sujeet Kalkal", // v1.4.164: Sujeet Kalkal linked (was on_site=false)
      suruchi: "Suruchi Singh", // v1.4.164: Suruchi Singh linked (was on_site=false)
    };
    expect(ROSTER_FULL_NAMES).toEqual(expected);
    const diffs = ROSTER.filter((r) => r.on_site && r.site_slug).filter((r) => {
      const site = findPerson(r.site_slug)!;
      return site && site.name !== r.name;
    });
    expect(diffs.length).toBe(30); // v1.4.164 fix-up: 24 + 6 newly linked Persons
    // (the kumar-nitesh row no longer claims site_slug 'nitesh', so it is
    // no longer a diff — the wrestler's Person record stands alone now)
    // (Suruchi, Kiran, Sujeet, Rudrankksh, Narender, Ganesh Mani Ratnam —
    // all shorter/reordered names, so fullerRosterName returns null for them)
    for (const r of diffs) {
      const site = findPerson(r.site_slug)!;
      expect(fullerRosterName(site.name, r.name)).toBe(expected[r.site_slug] ?? null);
    }
    // Spelling variants and shorter roster names never surface.
    expect(fullerRosterName("Joshana Chinappa", "Joshna Chinappa")).toBeNull();
    expect(fullerRosterName("Karnam Malleswari", "Karanam Malleswari")).toBeNull();
    expect(fullerRosterName("Diya Parag Chitale", "Diya Chitale")).toBeNull();
    expect(fullerRosterName("Ankush", "Ankush")).toBeNull();
  });
});

describe("v1.4.124 batch 2 — thin profile renders", () => {
  const htmlFor = (slug: string) => {
    const m = findMergedAthlete(slug)!;
    expect(m).toBeDefined();
    expect(m.roster).not.toBeNull();
    // renderToString separates adjacent text nodes with <!-- --> comments;
    // strip them so assertions read the visible text.
    return renderToString(React.createElement(RosterAthleteProfile, { m })).replace(/<!-- -->/g, "");
  };

  it("a senior-only cricketer shows no verified 0 and says details are being verified", () => {
    const r = ROSTER.find((x) => x.slug === "aakash-chopra")!;
    expect(r.games).toEqual([]);
    expect(r.medals_source).toBe("");
    expect(verifiedMedalCount(r)).toBeNull();
    const html = htmlFor("aakash-chopra");
    expect(html).toContain("Aakash Chopra");
    expect(html).toContain("Cricket Test (cap 2003–2004)");
    expect(html).not.toMatch(/0 medals/i);
    expect(html).not.toMatch(/0 gold/i);
    expect(html).not.toContain("needs-check");
    expect(html).toContain("Details being verified");
  });

  it("a thin needs-check row shows Games with no years and no invented year", () => {
    const r = ROSTER.find((x) => x.slug === "a-b-subbaiah")!;
    expect(r.games).toEqual(["Asian Games", "Olympics"]);
    expect(r.years).toEqual({});
    expect(r.medals_source).toBe("");
    const html = htmlFor("a-b-subbaiah");
    expect(html).toContain("Asian Games");
    expect(html).toContain("Olympics");
    expect(html).not.toMatch(/\b(18|19|20)\d{2}\b/);
    expect(html).not.toMatch(/0 medals/i);
    expect(html).not.toContain("needs-check");
    expect(html).toContain("Details being verified");
  });

  it("an empty-sport thin row says 'Sport being verified', never a guessed sport", () => {
    const r = ROSTER.find((x) => x.slug === "ajay-kumar")!;
    expect(r.sport).toBe("");
    const html = htmlFor("ajay-kumar");
    expect(html).toContain("Sport being verified");
    expect(html).not.toMatch(/0 medals/i);
  });

  it("a verified roster-only medallist shows the verified count and no zero", () => {
    const r = ROSTER.find((x) => x.slug === "vipraj-nigam")!;
    expect(verifiedMedalCount(r)).toEqual({ g: 1, s: 0, b: 0 });
    const html = htmlFor("vipraj-nigam");
    expect(html).toContain("Verified medal record");
    expect(html).toContain("Gold 1");
    expect(html).toContain("Total 1");
    expect(html).toContain("Aichi-Nagoya 2026 men&#x27;s cricket gold");
    expect(html).not.toMatch(/0 medals/i);
    expect(html).not.toContain("Silver");
    expect(html).not.toContain("Bronze");
  });

  it("Manpreet Kaur the footballer has no photo — flag cleared, never a namesake's", () => {
    // v1.4.125: her photo_verified flag was cleared (no verified photo
    // exists for her); the profile must still show no photo and must
    // never inherit the shot-putter Manpreet Kaur's photo.
    const r = ROSTER.find((x) => x.slug === "manpreet-kaur-football")!;
    expect(r.photo_verified).toBe(false);
    expect(personalPhoto("manpreet-kaur-football")).toBeNull();
    const html = htmlFor("manpreet-kaur-football");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("real-manpreet-kaur.webp");
    expect(html).toContain("Football");
  });

  it("an on-site athlete without a People record still shows their verified photo", () => {
    const html = htmlFor("sheetal-devi");
    expect(html).toContain("real-sheetal-devi.webp");
    expect(html).toContain("Archery");
  });
});

describe("v1.4.124 batch 2 — ankush-panghal redirect", () => {
  it("the retired roster slug redirects to the canonical slug", () => {
    expect(LEGACY).toContainEqual(["/athletes/ankush-panghal", "/athletes/ankush"]);
    expect(findMergedAthlete("ankush-panghal")).toBeUndefined();
    expect(MERGED_ATHLETES.some((m) => m.slug === "ankush-panghal")).toBe(false);
    expect(findMergedAthlete("ankush")?.roster?.wikidata_id).toBe("Q140916868");
  });
});

describe("v1.4.124 batch 2 — roster loader", () => {
  it("fetches the static asset and merges it", async () => {
    const file = JSON.parse(read("client/public/athletes-all.json")) as {
      counts: unknown;
      rows: unknown[];
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, json: async () => file })),
    );
    const loader = await import("@/data/athletes-all-loader");
    const roster = await loader.loadRoster();
    expect(roster.rows.length).toBe(3619);
    const athlete = await loader.findRosterAthlete("aakash-chopra");
    expect(athlete?.name).toBe("Aakash Chopra");
    expect(athlete?.roster?.slug).toBe("aakash-chopra");
    expect(loader.ROSTER_ASSET_URL).toBe("/athletes-all.json");
  });

  it("a failed fetch rejects and the retry refetches instead of replaying the failure", async () => {
    const file = JSON.parse(read("client/public/athletes-all.json")) as {
      counts: unknown;
      rows: unknown[];
    };
    const fetchMock = vi.fn(async () => ({ ok: false, status: 503 }));
    vi.stubGlobal("fetch", fetchMock);
    const loader = await import("@/data/athletes-all-loader");
    await expect(loader.loadRoster()).rejects.toThrow("503");
    fetchMock.mockImplementation(async () => ({ ok: true, json: async () => file }));
    const roster = await loader.loadRoster();
    expect(roster.rows.length).toBe(3619);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
