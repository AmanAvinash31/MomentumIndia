/**
 * v1.4.124 batch 3 — "Update the athletes counts everywhere",
 * updated for v1.4.125 (Commons photo expansion).
 *
 * Covers: ROSTER_COUNTS matches the roster data file; the merged
 * directory is 3,630 entries (3,623 people + 7 teams); the photo
 * reconciliation computed from the files (1,100 library files = 1,097
 * athletes + 3 teams; ATHLETE_PHOTOS has 1,111 keys — the 1,100 files
 * plus 11 alias keys pointing at files already in the library; roster
 * photo_verified 1,097, every one wired by roster slug; union 1,097
 * people with a verified photo); the /about/sources photo-credits dek
 * numbers match the credits data file (1,100 photos, 993/107
 * attribution split, 2,530 without a library photo); and no stale
 * hardcoded athlete count remains in copy anywhere in client/src,
 * server/ or shared/.
 *
 * Genuine 138/140/141 figures that stay (allowlisted in the sweep test
 * below, with reasons): the /legacy "138 champions" meta and header
 * comment (a separate curated dataset — do NOT change; seo.ts is owned
 * by another agent), "141 Commonwealth medals" in games.tsx (medals,
 * not athletes), the 255,138,43 orange in site.tsx (a colour value),
 * and "140+185" in legacy-hub-runtime.ts (a weightlifting lift split
 * in kg: 325 kg = 140 + 185, not a count).
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { ROSTER, ROSTER_COUNTS, MERGED_ATHLETES } from "@/data/athletes-all";
import { ATHLETE_PHOTOS, personalPhoto } from "@/data/index";
import photoCredits from "@/data/athlete-photo-credits.json";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");

describe("v1.4.124 batch 3 — roster counts match the data file", () => {
  it("ROSTER_COUNTS matches the rows in athletes-all.json", () => {
    expect(ROSTER.length).toBe(3619);
    expect(ROSTER_COUNTS.total_rows).toBe(3619);
    expect(ROSTER_COUNTS.verified).toBe(2245);
    expect(ROSTER_COUNTS.needs_check).toBe(1374);
    // v1.4.125: 57 after the Suruchi / footballer-Manpreet corrections
    // (net zero) + 1,040 newly wired (1,039 converted + Pramod Bhagat's
    // pre-existing file; Suruchi's converted file duplicates her
    // already-wired photo and is not shipped, so she adds no new flag).
    expect(ROSTER_COUNTS.photo_verified).toBe(1097);
    expect(ROSTER_COUNTS.medallists_with_counts).toBe(254);
    // Recomputed from the rows, not trusted from the counts block.
    expect(ROSTER.filter((r) => r.verification_status === "verified").length).toBe(2245);
    expect(ROSTER.filter((r) => r.verification_status === "needs-check").length).toBe(1374);
    expect(ROSTER.filter((r) => r.photo_verified).length).toBe(1097);
  });

  it("the merged directory is 3,630 entries: 3,623 people + 7 teams", () => {
    expect(MERGED_ATHLETES.length).toBe(3630);
    expect(MERGED_ATHLETES.filter((m) => m.isTeam).length).toBe(7);
    expect(MERGED_ATHLETES.filter((m) => !m.isTeam).length).toBe(3623);
  });
});

describe("v1.4.124 batch 3 — photo reconciliation, computed from the files", () => {
  const libKeys = Object.keys(ATHLETE_PHOTOS);
  const libFiles = new Set(Object.values(ATHLETE_PHOTOS));
  const libTeams = libKeys.filter((k) => k.endsWith("-team"));
  const libPeople = libKeys.filter((k) => !k.endsWith("-team"));
  const photoVerified = ROSTER.filter((r) => r.photo_verified);

  it("the library holds 1,100 files: 1,097 athletes + 3 teams (1,111 keys)", () => {
    // 60 v1.4.82 files + 1,039 v1.4.125 converted files + Pramod Bhagat's
    // pre-existing file; the 11 alias keys (Suruchi's roster slug + the 7
    // renamed roster slugs + the 2 on-site athletes' site slugs + the
    // v1.4.164 Sunil Kumar site slug) share files already in the library,
    // so keys outnumber files by 11.
    // Suruchi's converted file is NOT shipped — it
    // duplicates her already-wired photo — so it adds no file or flag.
    expect(libFiles.size).toBe(1100);
    expect(libKeys.length).toBe(1111);
    expect(libTeams).toEqual([
      "women-s-cricket-t20-team",
      "women-s-hockey-team",
      "women-s-kabaddi-team",
    ]);
    expect(libPeople.length).toBe(1108);
    expect(new Set(libPeople.map((k) => ATHLETE_PHOTOS[k])).size).toBe(1097);
  });

  it("every roster-verified photo is wired by roster slug; none is unwired", () => {
    const unwired = photoVerified.filter((r) => !ATHLETE_PHOTOS[r.slug]);
    expect(photoVerified.length).toBe(1097);
    expect(unwired).toEqual([]);
  });

  it("the 11 roster slugs that differ from their site slug are all wired both ways", () => {
    const differing = photoVerified.filter(
      (r) => r.site_slug && r.site_slug !== r.slug,
    );
    // v1.4.125: the 7 renamed slugs plus 2 on-site athletes newly
    // photo-verified by the expansion (Diya Chitale, K. D. Jadhav)
    // — their site slugs are aliased to the roster-slug files so
    // their F1 profiles and index cards show the photo. (Nitesh
    // Kumar's site slug is his roster slug since the v1.4.164
    // fix-up, so he needs no alias and is no longer in this set.)
    // v1.4.164: Suruchi Singh and Sunil Kumar (wrestling) join the set
    // when their activations set a site slug different from the roster
    // slug; both site slugs are aliased to the roster-slug files.
    expect(
      differing.map((r) => `${r.slug} -> ${r.site_slug}`).sort(),
    ).toEqual([
      "antim-panghal -> antim",
      "diya-chitale -> diya-parag-chitale",
      "joshna-chinappa -> joshana-chinappa",
      "karanam-malleswari -> karnam-malleswari",
      "khashaba-dadasaheb-jadhav -> kd-jadhav",
      "m-r-poovamma -> poovamma-raju-machettira",
      "murali-sreeshankar -> sreeshankar",
      "pusarla-venkata-sindhu -> pv-sindhu",
      "rajyavardhan-rathore -> rajyavardhan-singh-rathore",
      "sunil-kumar-wrestling -> sunil-kumar",
      "suruchi-singh -> suruchi",
    ]);
    for (const r of differing) {
      expect(ATHLETE_PHOTOS[r.site_slug]).toBeDefined();
      // v1.4.125 alias: the roster slug resolves to the same file.
      expect(ATHLETE_PHOTOS[r.slug]).toBe(ATHLETE_PHOTOS[r.site_slug]);
    }
  });

  it("Suruchi is roster-verified now, on-site since v1.4.164, and her site key is an alias of her roster slug", () => {
    const suruchi = ROSTER.find((r) => r.slug === "suruchi-singh")!;
    expect(suruchi.photo_verified).toBe(true);
    expect(suruchi.on_site).toBe(true);
    expect(ATHLETE_PHOTOS["suruchi-singh"]).toBe("/img/real-suruchi.webp");
    expect(ATHLETE_PHOTOS["suruchi"]).toBe(ATHLETE_PHOTOS["suruchi-singh"]);
  });

  it("Manpreet Kaur the footballer is NOT photo-verified and never inherits the shot-putter's photo", () => {
    const footballer = ROSTER.find((r) => r.slug === "manpreet-kaur-football")!;
    expect(footballer.photo_verified).toBe(false);
    expect(footballer.name).toBe("Manpreet Kaur");
    expect(footballer.sport).toBe("Football");
    expect(personalPhoto("manpreet-kaur-football")).toBeNull();
    // The shot-putter keeps her own photo, untouched.
    expect(personalPhoto("manpreet-kaur")).toBe("/img/real-manpreet-kaur.webp");
  });

  it("the union of people with a verified photo is 1,097", () => {
    // Every roster-verified slug, and every library people key resolves
    // to one of them (the 11 alias keys share a file with a roster slug).
    const union = new Set(photoVerified.map((r) => r.slug));
    expect(union.size).toBe(1097);
    for (const k of libPeople) {
      expect(union.has(k) || ["suruchi", "antim", "joshana-chinappa", "karnam-malleswari", "poovamma-raju-machettira", "pv-sindhu", "rajyavardhan-singh-rathore", "sreeshankar", "diya-parag-chitale", "kd-jadhav", "sunil-kumar"].includes(k)).toBe(true);
    }
  });
});

describe("v1.4.124 batch 3 — sources dek numbers match the computed values", () => {
  const sources = read("client/src/pages/sources.tsx");
  const credits = photoCredits.credits;
  const fmt = (n: number) => n.toLocaleString("en-IN");
  const total = credits.length;
  const teams = credits.filter((c) => c.is_team).length;
  const athletes = total - teams;
  const needAttr = credits.filter((c) => c.needs_attribution).length;
  const noAttr = total - needAttr;
  const withoutPhoto = 3630 - total;
  const expectedDek =
    `${fmt(total)} verified photos in the library — ${fmt(athletes)} athletes and ${teams} teams — ` +
    `from Wikimedia Commons (Press Information Bureau and Government of India photographs, and individual photographers under free licences). ` +
    `${fmt(needAttr)} need attribution in principle (GODL-India: the issuing institution; CC BY / CC BY-SA: the photographer); ` +
    `${noAttr} need none (CC0 and public domain). ` +
    `The other ${fmt(withoutPhoto)} athletes and teams in the directory have no photo in the library yet and keep the generic sport illustration.`;

  it("the credits data file holds 1,100 entries with a 993/107 attribution split", () => {
    expect(total).toBe(1100);
    expect(athletes).toBe(1097);
    expect(teams).toBe(3);
    expect(needAttr).toBe(993);
    expect(noAttr).toBe(107);
    expect(photoCredits.counts.total).toBe(1100);
    expect(photoCredits.counts.needs_attribution).toBe(993);
    expect(photoCredits.counts.no_attribution).toBe(107);
    // One entry per library file: slugs and files are both unique.
    expect(new Set(credits.map((c) => c.slug)).size).toBe(1100);
    expect(new Set(credits.map((c) => c.file)).size).toBe(1100);
    // Every entry carries what the Sources page renders.
    for (const c of credits) {
      expect(c.name.length).toBeGreaterThan(0);
      // GODL-India credit lines ARE the attribution ("GODL-India — ...")
      // so the licence prefix is not doubled; every other line is
      // "licence · attribution".
      expect(c.credit_line === `${c.licence} · ${c.attribution}` || c.credit_line === c.attribution).toBe(true);
      expect(c.file_url.startsWith("https://commons.wikimedia.org/wiki/File:")).toBe(true);
      expect(c.file.startsWith("/img/real-")).toBe(true);
    }
    // The credits files are exactly the library files.
    expect(new Set(credits.map((c) => c.file))).toEqual(new Set(Object.values(ATHLETE_PHOTOS)));
  });

  it("the dek states the reconciled figures exactly", () => {
    expect(expectedDek).toBe(
      "1,100 verified photos in the library — 1,097 athletes and 3 teams — " +
        "from Wikimedia Commons (Press Information Bureau and Government of India photographs, and individual photographers under free licences). " +
        "993 need attribution in principle (GODL-India: the issuing institution; CC BY / CC BY-SA: the photographer); " +
        "107 need none (CC0 and public domain). " +
        "The other 2,530 athletes and teams in the directory have no photo in the library yet and keep the generic sport illustration.",
    );
  });

  it("the Sources page renders the list from the data file with a computed dek", () => {
    expect(sources).toContain('import photoCredits from "@/data/athlete-photo-credits.json"');
    expect(sources).toContain("credits.map((c) => (");
    expect(sources).toContain("dek={creditsDek}");
    expect(sources).toContain("verified photos in the library");
    expect(sources).toContain("need attribution in principle");
    expect(sources).toContain("need none (CC0 and public domain)");
    expect(sources).toContain("have no photo in the library yet");
    // Data-driven: exactly one <li> template per credits list (the map
    // body), not one hardcoded <li> per photo — two lists since v1.4.130
    // added the event-sport credits list beside the athlete list.
    expect((sources.match(/<li /g) ?? []).length).toBe(2);
    // No hardcoded photo counts in the dek — every figure is computed.
    expect(sources).not.toContain('dek="1,101');
    expect(sources).not.toContain('dek="60 verified');
  });

  it("2,530 without a library photo = merged directory − library files", () => {
    expect(MERGED_ATHLETES.length - new Set(Object.values(ATHLETE_PHOTOS)).size).toBe(2530);
    expect(withoutPhoto).toBe(2530);
  });
});

describe("v1.4.124 batch 3 — no stale hardcoded athlete count remains in copy", () => {
  const stale = ["60 of 141", "140 athletes and teams", "81 athletes have no verified", "3,575"];

  function sourceFiles(): string[] {
    const out: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
        const rel = `${dir}/${e.name}`;
        if (e.isDirectory()) {
          if (e.name !== "node_modules") walk(rel);
        } else if ((e.name.endsWith(".ts") || e.name.endsWith(".tsx")) && !e.name.endsWith(".test.ts")) {
          out.push(rel);
        }
      }
    };
    walk("client/src");
    walk("server");
    walk("shared");
    return out;
  }

  it("no source file carries a stale athlete-count string", () => {
    for (const f of sourceFiles()) {
      const text = read(f);
      for (const s of stale) {
        // v4.0.6: "US$3,575" in shared/event-profiles.ts is the
        // v-345 India Open doubles last-16 prize (BWF prospectus),
        // not the stale 3,575 athlete total. Every occurrence in
        // that file must carry the US$ prize context; the sweep
        // stays exact everywhere else.
        if (f === "shared/event-profiles.ts" && s === "3,575") {
          for (const line of text.split("\n")) {
            if (line.includes(s)) expect(line, f).toContain("US$3,575");
          }
          continue;
        }
        expect(text, f).not.toContain(s);
      }
    }
  });

  it("the updated comments state the reconciled figures", () => {
    expect(read("client/src/data/index.ts")).toContain("1,097 athletes and 3 teams");
    expect(read("client/src/data/index.ts")).toContain("3,630");
    expect(read("client/src/components/athlete-profile.tsx")).toContain("1,097 athletes + 3 teams");
    expect(read("client/src/components/site.tsx")).toContain("1,097 athletes + 3 teams");
    expect(read("client/src/pages/legacy-hub.tsx")).toContain("1,097 athletes + 3 teams");
    // sources.tsx states the figures only in its data-file comment.
    expect(read("client/src/pages/sources.tsx")).toContain("1,040 Commons-expansion photos");
  });

  it("the athletes page count is computed, not hardcoded", () => {
    const athletes = read("client/src/pages/athletes.tsx");
    // v1.4.188 (B): the count is gated on athletesLoading so the hero
    // shows a skeleton while loading — still computed, never hardcoded.
    expect(athletes).toContain("{athletesLoading ? heroLoadingValue : athletesList.length} athletes and teams");
    expect(athletes).not.toContain("140 athletes and teams");
  });

  it("every 138/140/141 in source is a genuine figure on the allowlist", () => {
    // Each entry: [file, substring that must be on the same line].
    const allowlist: [string, string][] = [
      // /legacy meta: the separate curated legacy dataset (138 champions);
      // seo.ts is owned by another agent — do NOT change.
      ["client/src/lib/seo.ts", "138 champions"],
      // Same curated legacy dataset, header comment of the page.
      ["client/src/pages/legacy-hub.tsx", "138 champions"],
      // Medals, not athletes: India's richest sport at the Commonwealth Games.
      ["client/src/pages/games.tsx", "141 Commonwealth medals"],
      // A colour value in a radial gradient, not a count.
      ["client/src/components/site.tsx", "255,138,43"],
      // A weightlifting lift split in kg (325 kg = 140 + 185), not a count.
      ["client/src/pages/legacy-hub-runtime.ts", "140+185"],
      // v1.4.167: the Aichi scroll story (games-scroll-story.ts) was
      // deleted with the Defining Days replacement, so its allowlist
      // entry goes with it — the "140" in its layout coordinate no
      // longer exists anywhere in source.
      // v1.4.168: the story is restored, so the "140" is back — a
      // layout y-coordinate (300, 140), not a count.
      // v1.4.171: the story is deleted again on Aman's call (LA28-style
      // hero takes its place), so the entry goes with it a second time.
      // Version references, not athlete counts (v1.4.138 top-pill patch):
      // the "138" in "v1.4.138" is a patch number, never a count.
      ["client/src/components/events/events-hub-model.ts", "v1.4.138"],
      ["client/src/pages/events.tsx", "v1.4.138"],
      // Version references, not athlete counts (v1.4.141 data foundation
      // + 404 fix): the "141" in "v1.4.141" / "pre-141" / "v1-4-141" is
      // a patch number, never a count.
      // Version reference, not a count (v1.4.140 glass + glossy theme,
      // named in the Games 2026 story pages' header comment).
      ["client/src/pages/games-2026.tsx", "v1.4.140"],
      ["client/src/components/events/events-hub-model.ts", "v1.4.141"],
      ["client/src/components/events/events-hub-model.ts", "pre-141"],
      ["client/src/components/events/events-types.ts", "v1.4.141"],
      ["client/src/lib/seo.ts", "v1.4.141"],
      ["client/src/pages/admin.tsx", "v1.4.141"],
      ["client/src/pages/news.tsx", "v1.4.141"],
      ["server/events-admin.ts", "v1.4.141"],
      ["server/events-storage.ts", "v1.4.141"],
      ["server/events-sync-check.ts", "v1.4.141"],
      ["server/index.ts", "v1.4.141"],
      ["server/routes-events.ts", "v1.4.141"],
      ["server/seo.ts", "v1.4.141"],
      ["shared/events-validator.ts", "v1.4.141"],
      ["shared/events-validator.ts", "v1-4-141"],
      ["shared/events-vocabulary.ts", "v1.4.141"],
      // v1.4.203 tab bar: a scroll threshold in px (preview value),
      // not an athlete count.
      ["client/src/lib/tab-bar-203.ts", "DOCK_SHRINK_Y_PX = 140"],
      // v4.0.6 Batch 1 profiles: a cricket score (England A 141,
      // v-291 1st T20) and a hotel rate (EUR 140–210, v-352) —
      // genuine researched figures, not athlete counts.
      ["shared/event-profiles.ts", "210/3 to 141"],
      ["shared/event-profiles.ts", "beat England A 141"],
      ["shared/event-profiles.ts", "EUR 140–210"],
      // v4.0.7 Batch 1 profiles: BWF Super 100 prize money
      // US$140,000 from 2027 (v-364) — a genuine researched figure.
      ["shared/event-profiles.ts", "US$140,000"],
      // v4.0.10 Batch 2 set-2 profiles: the Hero Indian Open 2026
      // field of 138 players (v-126) — a genuine researched figure.
      ["shared/event-profiles.ts", "138 players"],
      ["shared/event-profiles.ts", '"value": "138"'],
      // v4.0.11 Batch 2 set-3 profile v-262: genuine cricket scores
      // (141 chase, 140/5, 140/8) — not athlete counts.
      ["shared/event-profiles.ts", "chasing 141 to beat Uttar Pradesh"],
      ["shared/event-profiles.ts", "Uttar Pradesh in the Elite final"],
      ["shared/event-profiles.ts", "143/0 chasing 140/5"],
      ["shared/event-profiles.ts", "Elite final margin over Uttar Pradesh (140/8)"],
      ["shared/event-profiles.ts", "Maharashtra 143/7 beat Uttar Pradesh 140/8"],
      // v4.0.12 Batch 2 set-4 profile v-254 (Senior National Archery):
      // the women's compound final score is reported conflictedly as
      // 147-141 / 146-141 (Bridge passage vs its summary) and is not
      // republished as settled — a genuine researched score, not an
      // athlete count.
      ["shared/event-profiles.ts", "147–141"],
    ];
    const numRe = /\b(138|140|141)\b/g;
    const uncovered: string[] = [];
    for (const f of sourceFiles()) {
      read(f)
        .split("\n")
        .forEach((line, i) => {
          if (!numRe.test(line)) return;
          numRe.lastIndex = 0;
          const ok = allowlist.some(
            ([af, sub]) => af === f && line.includes(sub),
          );
          if (!ok) uncovered.push(`${f}:${i + 1}: ${line.trim().slice(0, 120)}`);
        });
    }
    expect(uncovered).toEqual([]);
    // The allowlist itself must stay live: every entry must still exist,
    // so a genuine figure silently disappearing also fails loudly here.
    for (const [f, sub] of allowlist) {
      expect(read(f), `${f} should still contain ${sub}`).toContain(sub);
    }
  });
});
