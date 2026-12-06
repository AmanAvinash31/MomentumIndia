/**
 * Patch v1.4.164 (on v1.4.163) — 2026 medallist-inventory data fold.
 *
 * The 2026 medallist inventory (124 medal events, 279 athlete-medal
 * slots, 235 distinct medallists) is folded into the roster:
 * 4 missing athletes added, 137 medallists activated (on_site), 229
 * medal counts backfilled from the inventory by script, and 46
 * missing 2026 career items added to the curated 138 profiles.
 * The 6 unverified items stay unlinked and uncounted (see below).
 *
 * The expected counts below are the inventory-computed values (new =
 * stored + inventory-2026 - already-counted, with the kabaddi Sunil
 * Kumar's two wrong-twin bronzes removed); they are pinned here as
 * literals so the test does not depend on the inventory file, which
 * lives outside the repo.
 */

import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  ROSTER,
  ROSTER_COUNTS,
  MERGED_ATHLETES,
  ON_SITE_ROSTER,
  findMergedAthlete,
} from "@/data/athletes-all";
import { PEOPLE, findPerson, personalPhoto, ATHLETE_PHOTOS } from "@/data";
import {
  AICHI,
  GLASGOW,
  AICHI_MEDAL_ROWS,
  GLASGOW_MEDAL_ROWS,
} from "@/data/games-2026-defining-days";
import { AICHI_MEDALS, GLASGOW_MEDALS, GOLD_TEAM_MEMBERS } from "@/data/games-2026-medals";
import { findMergedAthleteIn, ROSTER_FULL_NAMES } from "@/data/athletes-all-core";

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const NOTES = () => read("PATCH_NOTES.md");
const bySlug = (slug: string) => ROSTER.find((r) => r.slug === slug)!;
const counts = (slug: string): [number, number, number] => {
  const r = bySlug(slug);
  return [r.medals_g, r.medals_s, r.medals_b];
};

describe("v1.4.164 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.164 header and keeps the history", () => {
    const notes = NOTES();
    expect(notes).toContain("# PATCH_NOTES — v1.4.164 (on v1.4.163)");
    expect(notes).toContain("# PATCH NOTES — v1.4.163 (on v1.4.162)");
  });
});

describe("v1.4.164 — roster counts block", () => {
  it("3,619 rows; 260 on-site; 254 medallists with counts", () => {
    expect(ROSTER.length).toBe(3619);
    expect(ROSTER_COUNTS.total_rows).toBe(3619);
    expect(ROSTER_COUNTS.on_site).toBe(260);
    expect(ROSTER_COUNTS.verified).toBe(2245);
    expect(ROSTER_COUNTS.needs_check).toBe(1374);
    expect(ROSTER_COUNTS.photo_verified).toBe(1097);
    expect(ROSTER_COUNTS.medallists_with_counts).toBe(254);
    expect(ROSTER_COUNTS.per_games["Asian Games"]).toBe(1717);
    expect(ROSTER_COUNTS.per_games["Commonwealth Games"]).toBe(727);
    expect(MERGED_ATHLETES.length).toBe(3630);
  });
});

describe("v1.4.164 — the 4 missing athletes are roster rows", () => {
  it("each exists with its 2026 medals, games and years", () => {
    const expected: Array<{
      slug: string; name: string; sport: string;
      games: string[]; years: Record<string, number[]>;
      medals: [number, number, number]; status: string;
      onSite: boolean; siteSlug: string;
    }> = [
      { slug: "abinaya-rajarajan", name: "Abinaya Rajarajan", sport: "Athletics",
        games: ["Asian Games"], years: {"Asian Games": [2026]},
        medals: [0, 0, 1], status: "verified",
        onSite: true, siteSlug: "abinaya-rajarajan" },
      { slug: "selva-prabhu-thirumaran", name: "Selva Prabhu Thirumaran", sport: "Athletics",
        games: ["Commonwealth Games"], years: {"Commonwealth Games": [2026]},
        medals: [0, 0, 1], status: "verified",
        onSite: false, siteSlug: "" },
      { slug: "tilottama-sen", name: "Tilottama Sen", sport: "Shooting",
        games: ["Asian Games"], years: {"Asian Games": [2026]},
        medals: [0, 1, 0], status: "needs-check",
        onSite: true, siteSlug: "tilottama-sen" },
      { slug: "yashvir-singh", name: "Yashvir Singh", sport: "Athletics",
        games: ["Asian Games", "Commonwealth Games"], years: {"Asian Games": [2026], "Commonwealth Games": [2026]},
        medals: [0, 1, 1], status: "verified",
        onSite: true, siteSlug: "yashvir-singh" },
    ];
    for (const e of expected) {
      const r = bySlug(e.slug);
      expect(r.name).toBe(e.name);
      expect(r.sport).toBe(e.sport);
      expect(r.games).toEqual(e.games);
      expect(r.years).toEqual(e.years);
      expect([r.medals_g, r.medals_s, r.medals_b]).toEqual(e.medals);
      expect(r.verification_status).toBe(e.status);
      expect(r.on_site).toBe(e.onSite);
      expect(r.site_slug).toBe(e.siteSlug);
      expect(r.wikidata_id).toBe("");
      expect(r.photo_verified).toBe(false);
    }
  });
});

describe("v1.4.164 — 137 activations", () => {
  it("260 on-site rows, every one with a site_slug, no collisions", () => {
    expect(ON_SITE_ROSTER.length).toBe(260);
    for (const r of ON_SITE_ROSTER) expect(r.site_slug).not.toBe("");
    const siteSlugs = ON_SITE_ROSTER.map((r) => r.site_slug);
    expect(new Set(siteSlugs).size).toBe(siteSlugs.length);
    // Every site_slug is either the row's own slug or a real Person slug.
    for (const r of ON_SITE_ROSTER) {
      expect(r.site_slug === r.slug || findPerson(r.site_slug) !== undefined).toBe(true);
    }
  });

  it("the 7 Person-linked activations point at the verified Person", () => {
    const expected: Array<[string, string]> = [
      ["kiran-pahal", "kiran"],
      ["narinder-berwal", "narender"],
      ["patil-rudrankksh-balasaheb", "rudrankksh-balasaheb-patil"],
      ["sujeet-kalkal", "sujeet"],
      ["sunil-kumar-wrestling", "sunil-kumar"],
      ["suruchi-singh", "suruchi"],
      ["t-g-mani-ratnam", "ganesh-mani-ratnam-thirumuru"],
    ];
    expect(expected.length).toBe(7);
    for (const [slug, siteSlug] of expected) {
      const r = bySlug(slug);
      expect(r.on_site).toBe(true);
      expect(r.site_slug).toBe(siteSlug);
      expect(findPerson(siteSlug)).toBeDefined();
    }
  });

  it("own-slug activations stay separate by sport (Jyoti x2, Pushpa, Seema, Nitesh, Sneha)", () => {
    for (const slug of ["jyoti-kabaddi", "jyoti-hockey", "pushpa", "seema-kaliramna", "nitesh-siwach", "sneha-gowda"]) {
      const r = bySlug(slug);
      expect(r.on_site).toBe(true);
      expect(r.site_slug).toBe(slug);
    }
    // The two Jyotis are different athletes; the nitesh Person is the
    // wrestler — the kumar-nitesh row no longer claims his slug (the
    // v1.4.164 fix-up gave the shuttler his own slug), and
    // nitesh-siwach keeps his own slug and does NOT point at it.
    expect(bySlug("jyoti-kabaddi").name).toBe("Jyoti");
    expect(bySlug("jyoti-hockey").name).toBe("Jyoti");
    expect(bySlug("jyoti-kabaddi").sport).toBe("Kabaddi");
    expect(bySlug("jyoti-hockey").sport).toBe("Hockey");
    expect(bySlug("pushpa").name).toBe("Pushpa");
    expect(findPerson("nitesh")?.name).toBe("Nitesh");
  });
});

describe("v1.4.164 fix-up — nitesh slug collision + medals-section heading", () => {
  it("kumar-nitesh uses his own slug; the wrestler's Person stands alone", () => {
    const row = bySlug("kumar-nitesh");
    expect(row.name).toBe("Kumar Nitesh");
    expect(row.on_site).toBe(true);
    expect(row.site_slug).toBe("kumar-nitesh");
    // The wrestler's Person record is untouched, and no fuller-form
    // entry points at it any more.
    expect(findPerson("nitesh")?.name).toBe("Nitesh");
    expect(ROSTER_FULL_NAMES["nitesh"]).toBeUndefined();
    expect(ROSTER_FULL_NAMES["kumar-nitesh"]).toBeUndefined();
    // The merged records split: the wrestler is Person-only, the
    // shuttler is roster-only under his own slug.
    expect(findMergedAthlete("nitesh")?.roster).toBeNull();
    expect(findMergedAthlete("nitesh")?.name).toBe("Nitesh");
    expect(findMergedAthlete("kumar-nitesh")?.roster?.slug).toBe("kumar-nitesh");
    expect(findMergedAthlete("kumar-nitesh")?.name).toBe("Kumar Nitesh");
    // The photo follows the shuttler's own slug now — the wrestler
    // has no verified photo.
    expect(personalPhoto("kumar-nitesh")).toBe("/img/real-kumar-nitesh.webp");
    expect(personalPhoto("nitesh")).toBeNull();
    expect(ATHLETE_PHOTOS["nitesh"]).toBeUndefined();
  });

  it("the medals section counts all medals, not just golds", () => {
    expect(AICHI.medalsCount).toBe(85);
    expect(AICHI.medalsIntro).toBe("India’s medal winners and teams.");
    expect(GLASGOW.medalsCount).toBe(39);
    expect(GLASGOW.medalsIntro).toBe("India’s medal winners and teams.");
  });
});

describe("v1.4.164 — backfilled medal counts", () => {
  it("named athletes carry their inventory-computed counts", () => {
    const expected: Array<[string, [number, number, number]]> = [
      ["kumkum-mohod", [2, 1, 0]], // Kumkum Mohod
      ["aman-sehrawat", [1, 0, 2]], // Aman Sehrawat
      ["neeraj-chopra", [4, 2, 0]], // Neeraj Chopra
      ["mirabai-chanu", [3, 3, 0]], // Mirabai Chanu
      ["gulveer-singh", [0, 3, 3]], // Gulveer Singh
      ["vithya-ramraj", [1, 3, 2]], // Vithya Ramraj
      ["vipraj-nigam", [1, 0, 0]], // Vipraj Nigam
      ["ankush", [2, 0, 0]], // Ankush Panghal
      ["sunil-kumar-kabaddi", [1, 0, 0]], // Sunil Kumar (kabaddi)
      ["sunil-kumar-wrestling", [0, 0, 2]], // Sunil Kumar (wrestling)
      ["harmanpreet-kaur", [1, 0, 0]], // Harmanpreet Kaur
      ["shafali-verma", [2, 1, 0]], // Shafali Verma
      ["smriti-mandhana", [1, 0, 0]], // Smriti Mandhana
      ["anahat-singh", [0, 1, 3]], // Anahat Singh
    ];
    for (const [slug, medals] of expected) {
      expect(counts(slug)).toEqual(medals);
    }
  });

  it("roster-wide medal totals and the inventory-source count reconcile", () => {
    // Roster-wide G/S/B sums after the backfill.
    const totals: [number, number, number] = [0, 0, 0];
    for (const r of ROSTER) {
      totals[0] += r.medals_g;
      totals[1] += r.medals_s;
      totals[2] += r.medals_b;
    }
    expect(totals).toEqual([205, 113, 139]);
    // 161 backfilled rows with changed counts + the 4 new rows carry
    // the 2026 inventory source string; the 68 already-counted rows
    // keep their earlier source.
    expect(ROSTER.filter((r) => r.medals_source.includes("medallist inventory")).length).toBe(165);
  });
});

describe("v1.4.164 — curated 2026 career items", () => {
  it("all 46 missing 2026 medals are career items on the right Person", () => {
    const expected: Array<[string, string, string, string]> = [
      // [personSlug, games, medal, event]
      ["abhay-singh", "Asian Games", "B", "Men's team"],
      ["aman-sehrawat", "Asian Games", "G", "Men's freestyle 57 kg"],
      ["anahat-singh", "Asian Games", "B", "Women's team"],
      ["anant-jeet-singh-naruka", "Asian Games", "B", "Men's skeet team"],
      ["ankush", "Commonwealth Games", "G", "Men's 80 kg"],
      ["chikitha-taniparthi", "Asian Games", "G", "Mixed team compound"],
      ["dhiraj-bommadevara", "Asian Games", "S", "Men's team recurve"],
      ["elavenil-valarivan", "Asian Games", "S", "Women's 10 m air rifle team"],
      ["ganesh-mani-ratnam-thirumuru", "Asian Games", "B", "Men's individual compound"],
      ["gulveer-singh", "Asian Games", "B", "Men's 5000 m"],
      ["gulveer-singh", "Asian Games", "S", "Men's 10,000 m"],
      ["gulveer-singh", "Commonwealth Games", "B", "Men's 5,000 metres"],
      ["gulveer-singh", "Commonwealth Games", "S", "Men's 10,000 metres"],
      ["harita-bhadra", "Asian Games", "B", "Women's 200 m"],
      ["himanshu-dhillon", "Asian Games", "S", "Men's 10 m air rifle team"],
      ["jay-kumar", "Asian Games", "B", "Men's 4 × 400 m relay"],
      ["joshana-chinappa", "Asian Games", "B", "Women's team"],
      ["kiran", "Asian Games", "S", "Mixed 4 × 400 m relay"],
      ["kumkum-anil-mohod", "Asian Games", "G", "Women's individual recurve"],
      ["kumkum-anil-mohod", "Asian Games", "S", "Mixed team recurve"],
      ["lovlina-borgohain", "Commonwealth Games", "S", "Women's 75 kg"],
      ["manu-thekkinalil-saji", "Asian Games", "B", "Men's 4 × 400 m relay"],
      ["narender", "Commonwealth Games", "S", "Men's +90 kg"],
      ["neeraj-chauhan", "Asian Games", "B", "Men's individual recurve"],
      ["neeraj-chopra", "Commonwealth Games", "S", "Men's javelin throw"],
      ["neeru-dhanda", "Asian Games", "G", "Women's trap"],
      ["neeru-dhanda", "Asian Games", "S", "Women's trap team"],
      ["parinaaz-dhaliwal", "Asian Games", "B", "Women's skeet team"],
      ["parul-chaudhary", "Asian Games", "B", "Women's 3000 m steeplechase"],
      ["poovamma-raju-machettira", "Asian Games", "S", "Mixed 4 × 400 m relay"],
      ["prachi", "Asian Games", "B", "Women's 400 m"],
      ["pranavi-sharath-urs", "Asian Games", "S", "Women's team"],
      ["priya", "Commonwealth Games", "G", "Women's 60 kg"],
      ["rudrankksh-balasaheb-patil", "Asian Games", "B", "Men's 10 m air rifle"],
      ["rudrankksh-balasaheb-patil", "Asian Games", "S", "Men's 10 m air rifle team"],
      ["sahil-rajesh-jadhav", "Asian Games", "G", "Mixed team compound"],
      ["sarvesh-anil-kushare", "Commonwealth Games", "S", "Men's high jump"],
      ["shafali-verma", "Asian Games", "G", "Women's tournament"],
      ["sreeshankar", "Commonwealth Games", "S", "Men's long jump"],
      ["tejaswin-shankar", "Commonwealth Games", "B", "Men's decathlon"],
      ["velavan-senthilkumar", "Asian Games", "B", "Men's team"],
      ["vidarsa-kochalumkal-vinod", "Asian Games", "S", "Women's 10 m air rifle team"],
      ["vishal-thennarasu-kayalvizhi", "Asian Games", "B", "Men's 4 × 400 m relay"],
      ["vithya-ramraj", "Asian Games", "B", "Women's 400 m hurdles"],
      ["vithya-ramraj", "Asian Games", "S", "Mixed 4 × 400 m relay"],
      ["yashvir-singh", "Commonwealth Games", "B", "Men's javelin throw"],
    ];
    expect(expected.length).toBe(46);
    for (const [slug, games, medal, event] of expected) {
      const p = PEOPLE.find((x) => x.slug === slug)!;
      expect(p, slug).toBeDefined();
      expect(
        p.career.some((c) => c.games === games && c.year === 2026 && c.medal === medal && c.event === event),
        `${slug} ${games} ${medal} ${event}`,
      ).toBe(true);
    }
  });

  it("2026 Asian/Commonwealth career items total 160 across the 138 profiles", () => {
    expect(PEOPLE.length).toBe(138);
    let n2026 = 0;
    for (const p of PEOPLE) {
      for (const c of p.career) {
        if (c.year === 2026 && (c.games === "Asian Games" || c.games === "Commonwealth Games")) n2026++;
      }
    }
    expect(n2026).toBe(160);
  });
});

describe("v1.4.164 — the 6 unverified items stay unlinked and uncounted", () => {
  it("Sumit Kumar / Sumit Walmiki and Ishika are activated but carry no 2026 medal", () => {
    for (const slug of ["sumit-walmiki", "ishika-sambharwal"]) {
      const r = bySlug(slug);
      expect(r.on_site).toBe(true);
      expect(r.site_slug).toBe(slug);
      expect([r.medals_g, r.medals_s, r.medals_b]).toEqual([0, 0, 0]);
      expect(r.medals_source).toBe("");
      expect(Object.values(r.years).flat()).not.toContain(2026);
      expect(findPerson(slug)).toBeUndefined();
    }
    // No Person carries a 2026 career item for either name.
    for (const p of PEOPLE) {
      for (const c of p.career) {
        if (c.year === 2026) {
          expect(c.event).not.toMatch(/Sumit Kumar|Ishika/);
        }
      }
    }
  });

  it("hockey reserves Deepika Soreng / Rutuja Pisal are untouched", () => {
    for (const slug of ["deepika-soreng", "rutuja-pisal"]) {
      const r = ROSTER.find((x) => x.slug === slug);
      expect(r).toBeDefined();
      expect(r!.on_site).toBe(false);
      expect([r!.medals_g, r!.medals_s, r!.medals_b]).toEqual([0, 0, 0]);
      expect(Object.values(r!.years).flat()).not.toContain(2026);
    }
  });
});

describe("v1.4.164 — no test reads outside the repo", () => {
  it("this test file references no absolute path outside the repo", () => {
    // Regex form, not string literals: the v1.4.122 sweep forbids the
    // absolute-path literal in any test file, and this file must pass it.
    const src = read("tests/unit/v1-4-164.test.ts");
    expect(src).not.toMatch(/\/home\//);
    expect(src).not.toMatch(/\/tmp\//);
  });
});

describe("v1.4.164 — Games pages list all 85 / 39 medals", () => {
  it("Aichi 85 = 21/27/37, Glasgow 39 = 13/17/9; totals unchanged", () => {
    // v1.4.167: the old AICHI/GLASGOW page objects (golds/silvers/
    // bronzes arrays) are gone with the 162–165 system; the Defining
    // Days data file carries the same 85 / 39 as medal rows.
    expect(AICHI.total).toBe(85);
    expect([AICHI.gold, AICHI.silver, AICHI.bronze]).toEqual([21, 27, 37]);
    expect(GLASGOW.total).toBe(39);
    expect([GLASGOW.gold, GLASGOW.silver, GLASGOW.bronze]).toEqual([13, 17, 9]);
    expect(AICHI_MEDAL_ROWS.length).toBe(85);
    expect(GLASGOW_MEDAL_ROWS.length).toBe(39);
    const count = (rows: typeof AICHI_MEDAL_ROWS, kind: string) =>
      rows.filter((r) => r.kind === kind).length;
    expect([count(AICHI_MEDAL_ROWS, "g"), count(AICHI_MEDAL_ROWS, "s"), count(AICHI_MEDAL_ROWS, "b")]).toEqual([21, 27, 37]);
    expect([count(GLASGOW_MEDAL_ROWS, "g"), count(GLASGOW_MEDAL_ROWS, "s"), count(GLASGOW_MEDAL_ROWS, "b")]).toEqual([13, 17, 9]);
    // The pages render the generated data, not a copy of it.
    expect(AICHI.medals).toBe(AICHI_MEDAL_ROWS);
    expect(GLASGOW.medals).toBe(GLASGOW_MEDAL_ROWS);
    // Row keys (event + kind + day) are unique inside each list, so
    // the same event name twice (men's 10m air rifle silver + bronze,
    // men's javelin silver + bronze) still renders as two rows.
    for (const rows of [AICHI_MEDAL_ROWS, GLASGOW_MEDAL_ROWS]) {
      // Key includes sport: cricket and hockey both won a "Men's
      // tournament" gold on 3 Oct — same event name, different sport.
      const keys = rows.map((r) => `${r.sport}‖${r.event}‖${r.kind}‖${r.day}`);
      expect(new Set(keys).size).toBe(keys.length);
    }
    // No pasted-table artefact survives in any row.
    for (const rows of [AICHI_MEDAL_ROWS, GLASGOW_MEDAL_ROWS]) {
      for (const r of rows) {
        expect(`${r.event} ${r.sport}`).not.toMatch(/align=|&nbsp;|&amp;/);
      }
    }
  });

  it("every linked slug resolves to a merged athlete profile (no dead links)", () => {
    for (const rows of [AICHI_MEDAL_ROWS, GLASGOW_MEDAL_ROWS]) {
      for (const r of rows) {
        for (const a of r.athletes) {
          if (!a.slug) continue;
          const m = findMergedAthleteIn(MERGED_ATHLETES, a.slug);
          expect(m, `${a.name} -> ${a.slug}`).toBeDefined();
          // Every link is a roster athlete, not a Person-only record.
          expect(m!.roster, a.slug).not.toBeNull();
          expect(bySlug(m!.roster!.slug)).toBeDefined();
        }
      }
    }
  });

  it("namesake resolutions point at the right roster row", () => {
    const find = (rows: typeof AICHI_MEDAL_ROWS, name: string, tag?: string) =>
      rows.flatMap((r) => r.athletes).find((a) => a.name === name && a.tag === tag);
    // The two Sunil Kumars stay apart: the wrestling bronze links to
    // /athletes/sunil-kumar, the kabaddi gold team lists its Sunil
    // Kumar linked to /athletes/sunil-kumar-kabaddi — no key can steal
    // either link.
    expect(find(AICHI_MEDAL_ROWS, "Sunil Kumar", "wrestling")!.slug).toBe("sunil-kumar");
    expect(findMergedAthleteIn(MERGED_ATHLETES, "sunil-kumar")!.roster!.slug).toBe("sunil-kumar-wrestling");
    expect(find(AICHI_MEDAL_ROWS, "Sunil Kumar", "kabaddi")!.slug).toBe("sunil-kumar-kabaddi");
    expect(findMergedAthleteIn(MERGED_ATHLETES, "sunil-kumar-kabaddi")!.roster!.slug).toBe("sunil-kumar-kabaddi");
    expect(find(AICHI_MEDAL_ROWS, "Jyoti Thakur")!.slug).toBe("jyoti-kabaddi");
    expect(find(AICHI_MEDAL_ROWS, "Jyoti Rumavat")!.slug).toBe("jyoti-hockey");
  });

  it("Ishika, Sumit Kumar and Kumar Nitesh have no link", () => {
    for (const rows of [AICHI_MEDAL_ROWS, GLASGOW_MEDAL_ROWS]) {
      const slugs = rows.flatMap((r) => r.athletes.map((a) => a.slug));
      const names = rows.flatMap((r) => r.athletes.map((a) => a.name));
      expect(names).not.toContain("Kumar Nitesh");
      expect(slugs).not.toContain("ishika-sambharwal");
      expect(slugs).not.toContain("sumit-walmiki");
      expect(slugs).not.toContain("nitesh");
      expect(slugs).not.toContain("kumar-nitesh");
    }
    const ishika = AICHI_MEDAL_ROWS.flatMap((r) => r.athletes).find((a) => a.name === "Ishika");
    expect(ishika!.slug).toBeNull();
    const sumit = AICHI_MEDAL_ROWS.flatMap((r) => r.athletes).find((a) => a.name === "Sumit Kumar");
    expect(sumit!.slug).toBeNull();
    // Contrast: the names that look alike but ARE verified do link.
    expect(AICHI_MEDAL_ROWS.flatMap((r) => r.athletes).find((a) => a.name === "Nitesh Siwach")!.slug).toBe("nitesh-siwach");
    // (Sumit Sangwan is a kabaddi gold-team member: his name is
    // printed in the member line and linked there by its own
    // explicit pair.)
    expect(AICHI_MEDAL_ROWS.flatMap((r) => r.athletes).find((a) => a.name === "Sumit Sangwan")!.slug).toBe("sumit-sangwan-kabaddi");
  });
});

describe("v1.4.164 — gold tournament teams list their members", () => {
  it("the 6 Aichi gold team rows print their rosters (15/14/18/20/12/12 = 91)", () => {
    // Totals still 85/39 with 21/27/37 and 13/17/9.
    expect(AICHI.total).toBe(85);
    expect([AICHI.gold, AICHI.silver, AICHI.bronze]).toEqual([21, 27, 37]);
    expect(GLASGOW.total).toBe(39);
    expect([GLASGOW.gold, GLASGOW.silver, GLASGOW.bronze]).toEqual([13, 17, 9]);
    // v1.4.167: the page renders the squads from the medal rows, not
    // from GOLD_TEAM_MEMBERS — but the rows must still carry exactly
    // the generated rosters (same members, same order).
    const squad = (sport: string, event: string) =>
      AICHI_MEDAL_ROWS.find((r) => r.sport === sport && r.event === event)!.athletes;
    const expected: Record<string, number> = {
      "Women’s cricket": 15,
      "Men’s cricket": 14,
      "Women’s hockey": 18,
      "Men’s hockey": 20,
      "Women’s kabaddi": 12,
      "Men’s kabaddi": 12,
    };
    const sportOf: Record<string, string> = {
      "Women’s cricket": "Cricket",
      "Men’s cricket": "Cricket",
      "Women’s hockey": "Hockey",
      "Men’s hockey": "Hockey",
      "Women’s kabaddi": "Kabaddi",
      "Men’s kabaddi": "Kabaddi",
    };
    expect(Object.keys(GOLD_TEAM_MEMBERS).sort()).toEqual(Object.keys(expected).sort());
    let total = 0;
    for (const [title, n] of Object.entries(expected)) {
      const members = squad(sportOf[title], `${title.split(" ")[0]} tournament`);
      expect(members.length, title).toBe(n);
      total += n;
      // No member display repeats inside one team.
      expect(new Set(members.map((a) => a.name)).size, title).toBe(n);
      // Same members, same order as the generated rosters (display
      // names use the inventory's fuller forms where they differ).
      const gen = GOLD_TEAM_MEMBERS[title];
      for (let i = 0; i < n; i++) {
        expect(members[i].slug, `${title}[${i}]`).toBe(gen[i][1]);
      }
    }
    expect(total).toBe(91);
    // First/last member of each roster, in inventory order.
    expect(squad("Cricket", "Women’s tournament")[0].name).toBe("Harmanpreet Kaur");
    expect(squad("Cricket", "Women’s tournament")[14].name).toBe("Shreyanka Patil");
    expect(squad("Cricket", "Men’s tournament")[0].name).toBe("Shreyas Iyer");
    expect(squad("Cricket", "Men’s tournament")[13].name).toBe("Yash Thakur");
    expect(squad("Hockey", "Women’s tournament")[0].name).toBe("Salima Tete");
    expect(squad("Hockey", "Women’s tournament")[17].name).toBe("Bichu Devi Kharibam");
    expect(squad("Hockey", "Men’s tournament")[0].name).toBe("Harmanpreet Singh");
    expect(squad("Hockey", "Men’s tournament")[19].name).toBe("Suraj Karkera");
    expect(squad("Kabaddi", "Women’s tournament")[0].name).toBe("Pushpa Rana");
    expect(squad("Kabaddi", "Women’s tournament")[11].name).toBe("Sonali Shingate");
    expect(squad("Kabaddi", "Men’s tournament")[0].name).toBe("Sunil Kumar");
    expect(squad("Kabaddi", "Men’s tournament")[11].name).toBe("Sumit Sangwan");
  });

  it("89 of the 91 members link to a roster row; Ishika and Sumit Kumar stay plain text", () => {
    let linked = 0;
    const plain: string[] = [];
    for (const members of Object.values(GOLD_TEAM_MEMBERS)) {
      for (const [display, slug] of members) {
        if (slug === null) {
          plain.push(display);
          continue;
        }
        linked++;
        const m = findMergedAthleteIn(MERGED_ATHLETES, slug);
        expect(m, `${display} -> ${slug}`).toBeDefined();
        // Every link is a roster athlete, not a Person-only record.
        expect(m!.roster, slug).not.toBeNull();
        expect(bySlug(m!.roster!.slug)).toBeDefined();
      }
    }
    expect(linked).toBe(89);
    expect(plain.sort()).toEqual(["Ishika", "Sumit Kumar"]);
    // Neither plain-text member carries a link anywhere on the pages.
    const slugs = AICHI_MEDAL_ROWS.flatMap((r) => r.athletes.map((a) => a.slug));
    expect(slugs).not.toContain("ishika-sambharwal");
    expect(slugs).not.toContain("sumit-walmiki");
  });

  it("namesakes stay apart inside the rosters", () => {
    const kabaddi = AICHI_MEDAL_ROWS.find((r) => r.sport === "Kabaddi" && r.event === "Men’s tournament")!.athletes;
    expect(kabaddi.find((a) => a.name === "Sunil Kumar")!.slug).toBe("sunil-kumar-kabaddi");
    // The wrestler's link is untouched by the kabaddi roster.
    const wrestling = AICHI_MEDAL_ROWS.find((r) => r.sport === "Wrestling")!.athletes;
    expect(wrestling.find((a) => a.name === "Sunil Kumar")!.slug).toBe("sunil-kumar");
    const wKabaddi = AICHI_MEDAL_ROWS.find((r) => r.sport === "Kabaddi" && r.event === "Women’s tournament")!.athletes;
    expect(wKabaddi.find((a) => a.name === "Jyoti Thakur")!.slug).toBe("jyoti-kabaddi");
    const wHockey = AICHI_MEDAL_ROWS.find((r) => r.sport === "Hockey" && r.event === "Women’s tournament")!.athletes;
    expect(wHockey.find((a) => a.name === "Jyoti Rumavat")!.slug).toBe("jyoti-hockey");
    expect(wKabaddi.find((a) => a.name === "Pushpa Rana")!.slug).toBe("pushpa");
  });
});
