/**
 * Patch v1.4.149 (on v1.4.148) — thin-content profile enrichment
 * (Bing item 4). Aman decided 30 Nov 2026 ~07:20 SGT: enrich the thin
 * athlete profiles with what the site already has, and leave them
 * indexed. NO noindex anywhere in this patch.
 *
 * Two findings, both measured, not asserted:
 *
 * 1. THE 46 PHOTOS WERE ALREADY WIRED. The brief measured the RAW
 *    roster (`roster-extended.json`, pre-disambiguation) against
 *    `ATHLETE_PHOTOS` and found 46 `photo_verified` rows with no map
 *    entry. Those 46 are ambiguous-name duplicates (two Abhishek
 *    Vermas, two Rakesh Kumars, two Anwar Alis …): their RAW slugs
 *    (`abhishek-verma`, `rakesh-kumar`) do not exist as profile URLs.
 *    The shipped roster disambiguated them in v1.4.124 (sport / birth
 *    year suffixes: `abhishek-verma-shooting`,
 *    `abhishek-verma-archery` …), and v1.4.125 wired the manifest's
 *    1,042 photos — 1,039 converted + Pramod Bhagat — under exactly
 *    those disambiguated slugs. In the shipped tree all 1,097
 *    `photo_verified` rows have a map entry and the file exists, so
 *    this patch copies NO photo files and adds NO map entries: adding
 *    entries keyed by the raw ambiguous slugs would be dead entries
 *    no profile ever looks up, and a wrong-person risk if one ever
 *    did. The one manifest photo genuinely without a map entry is
 *    John Pradeep — deliberately unwired in v1.4.125 §125.5, because
 *    his staged photo is a non-sport TV-weatherman portrait; his
 *    roster row stays `photo_verified: false` and his profile keeps
 *    the generic sport illustration. Pinned below: the 46
 *    disambiguated slugs all resolve, John Pradeep resolves to null.
 *
 * 2. THE RELATED-LINKS SECTION. Every roster profile gains a "More on
 *    Momentum India" section (below the existing sections, above the
 *    "Details being verified" note where present): the athlete's sport
 *    → /events/sport/:sport, but ONLY when the directory holds events
 *    in that sport (a hub URL with no matching event is a 404 —
 *    resolveHubSlugs returns null — so the link is gated on
 *    HUB_SPORT_SLUGS, recomputed from the inventory and pinned
 *    below); each Games → its medals page (/medals/olympics,
 *    /medals/asian-games, /medals/commonwealth, /para for both para
 *    Games); /medals when the athlete has a verified medal record;
 *    and up to 4 same-sport peers (sameSportPeers: photo first, then
 *    verified roster medal total, then name). No invented labels, no
 *    new pages, no title/meta/roster change, no noindex. Measured
 *    over the roster: 3,425 of 3,619 profiles get a sport link, every
 *    profile gets at least one link or peer, and all 810 thin profiles
 *    get both a sport link and peers.
 */
import { describe, it, expect } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import fs from "node:fs";
import path from "node:path";
import { ATHLETE_PHOTOS, personalPhoto } from "../../client/src/data/index";
import { ROSTER, MERGED_ATHLETES } from "../../client/src/data/athletes-all";
import {
  findMergedAthleteIn,
  primarySport,
  verifiedMedalCount,
  sameSportPeers,
} from "../../client/src/data/athletes-all-core";
import {
  RosterAthleteProfile,
  HUB_SPORT_SLUGS,
} from "@/components/roster-athlete-profile";
import { hubSportOf, slugify } from "@shared/events-hubs";
import { canonSport } from "@shared/events-directory";

const ROOT = path.resolve(__dirname, "../..");
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const NOTES = () => read("PATCH_NOTES.md");

/** The 46 raw-roster photo rows, under their shipped disambiguated slugs. */
const DISAMBIGUATED_46 = [
  "abhishek-verma-shooting",
  "abhishek-verma-archery",
  "akashdeep-singh-hockey",
  "anil-kumar-1979",
  "arshdeep-singh-cricket",
  "ashok-kumar-hockey",
  "bhim-singh-athletics",
  "dinesh-kumar-bowls",
  "gurmeet-singh-athletics",
  "harpreet-singh-shooting",
  "harvinder-singh-para-archery",
  "inder-singh-hockey",
  "jagjit-singh-rowing",
  "jugraj-singh-1996",
  "mandeep-kaur-athletics",
  "mandeep-singh-hockey",
  "manisha-wrestling",
  "manjit-singh-football",
  "manpreet-singh-hockey",
  "meena-kumari-weightlifting",
  "mohinder-singh-hockey",
  "naveen-kumar-athletics",
  "praveen-kumar-2003",
  "harbhajan-singh-cricket",
  "raj-kumar-badminton",
  "rakesh-kumar-archery",
  "rakesh-kumar-equestrian",
  "ramesh-kumar-wrestling",
  "ramesh-kumar-kabaddi",
  "randhir-singh-shooting",
  "ravi-kumar-shooting",
  "ravi-kumar-football",
  "ritu-rani-hockey",
  "robin-singh-football",
  "robin-singh-1963",
  "sandeep-kumar-athletics",
  "sandeep-kumar-archery",
  "sandeep-singh-hockey",
  "sukhjeet-singh-hockey",
  "sunil-kumar-wrestling",
  "anwar-ali-1984",
  "anwar-ali-2000",
  "dinesh-kumar-basketball",
  "madan-lal-cricket",
  "mandeep-singh-cricket",
  "praveen-kumar-cricket",
];

const htmlFor = (slug: string, peers = false) => {
  const m = findMergedAthleteIn(MERGED_ATHLETES, slug)!;
  expect(m).toBeDefined();
  expect(m.roster).not.toBeNull();
  const props = peers
    ? { m, peers: sameSportPeers(MERGED_ATHLETES, m) }
    : { m };
  // renderToString separates adjacent text nodes with <!-- --> comments;
  // strip them so assertions read the visible text.
  return renderToString(
    React.createElement(RosterAthleteProfile, props),
  ).replace(/<!-- -->/g, "");
};

describe("v1.4.149 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.149 header and keeps the history", () => {
    const notes = NOTES();
    expect(notes).toContain("# PATCH NOTES — v1.4.149 (on v1.4.148)");
    expect(notes).toContain("# PATCH NOTES — v1.4.148 (on v1.4.147)");
    expect(notes).toContain("# PATCH NOTES — v1.4.147 (on v1.4.146)");
  });

  it("records the photo finding and that there is no v1.4.143", () => {
    const notes = NOTES();
    expect(notes).toContain("46");
    expect(notes).toContain("John Pradeep");
    expect(notes).toContain("noindex");
    expect(notes).toContain("v1.4.143");
  });
});

describe("v1.4.149 — the 46 photos are wired under disambiguated slugs", () => {
  it("every photo_verified roster row has a map entry and the file exists", () => {
    const verified = ROSTER.filter((r) => r.photo_verified);
    expect(verified.length).toBe(1097);
    for (const r of verified) {
      const file = ATHLETE_PHOTOS[r.slug];
      expect(file, r.slug).toBeDefined();
      expect(
        fs.existsSync(path.join(ROOT, "client/public", file!.replace(/^\//, ""))),
        r.slug,
      ).toBe(true);
    }
  });

  it("the 46 disambiguated slugs resolve to real files", () => {
    expect(DISAMBIGUATED_46.length).toBe(46);
    for (const slug of DISAMBIGUATED_46) {
      const file = ATHLETE_PHOTOS[slug];
      expect(file, slug).toBeDefined();
      expect(
        fs.existsSync(path.join(ROOT, "client/public", file!.replace(/^\//, ""))),
        slug,
      ).toBe(true);
      const row = ROSTER.find((r) => r.slug === slug)!;
      expect(row, slug).toBeDefined();
      expect(row.photo_verified).toBe(true);
    }
  });

  it("John Pradeep stays unwired and photoless, by the recorded decision", () => {
    expect(personalPhoto("john-pradeep")).toBeNull();
    expect(ATHLETE_PHOTOS["john-pradeep"]).toBeUndefined();
    const row = ROSTER.find((r) => r.slug === "john-pradeep")!;
    expect(row).toBeDefined();
    expect(row.photo_verified).toBe(false);
    const html = htmlFor("john-pradeep");
    expect(html).not.toContain("roster-athlete-photo");
  });
});

describe("v1.4.149 — hub sport allowlist is the live inventory", () => {
  it("matches the slugs resolved from the 566-event inventory", () => {
    const events: { sport?: string }[] = [];
    for (const f of [
      "server/data/verified-events-2026.json",
      "server/data/verified-events-2027.json",
    ]) {
      // The inventory files are bare arrays (479 + 87 rows).
      const d = JSON.parse(read(f)) as
        | { sport?: string }[]
        | { rows: { sport?: string }[] };
      events.push(...(Array.isArray(d) ? d : d.rows));
    }
    expect(events.length).toBe(566);
    const expected = new Set(
      events.map((e) => slugify(hubSportOf(e.sport ?? ""))),
    );
    expect([...HUB_SPORT_SLUGS].sort()).toEqual([...expected].sort());
    // canonSport is the merge behind hubSportOf — spot-check the merges.
    expect(canonSport("Canoeing")).toBe("Canoeing & Kayak");
    expect(hubSportOf("Kho-Kho")).toBe("Kho Kho");
  });
});

describe("v1.4.149 — sameSportPeers", () => {
  it("returns up to 4 same-primary-sport peers, never the athlete", () => {
    const annu = findMergedAthleteIn(MERGED_ATHLETES, "annu")!;
    const peers = sameSportPeers(MERGED_ATHLETES, annu);
    expect(peers.length).toBeLessThanOrEqual(4);
    expect(peers.length).toBeGreaterThan(0);
    for (const p of peers) {
      expect(p.slug).not.toBe("annu");
      expect(p.roster).not.toBeNull();
      expect(primarySport(p.roster!)).toBe("Hockey");
    }
    // Photo first, then verified medal total, then name.
    const rank = (p: (typeof peers)[number]) => ({
      photo: p.img ? 1 : 0,
      medals: (() => {
        const v = p.roster ? verifiedMedalCount(p.roster) : null;
        return v ? v.g + v.s + v.b : 0;
      })(),
    });
    for (let i = 1; i < peers.length; i++) {
      const a = rank(peers[i - 1]);
      const b = rank(peers[i]);
      expect(a.photo > b.photo || (a.photo === b.photo && a.medals >= b.medals)).toBe(
        true,
      );
    }
  });

  it("returns [] for an athlete with no primary sport", () => {
    const noSport = MERGED_ATHLETES.find(
      (m) => m.roster && primarySport(m.roster) === "",
    )!;
    expect(noSport).toBeDefined();
    expect(sameSportPeers(MERGED_ATHLETES, noSport)).toEqual([]);
  });

  it("returns [] for a site-only row with no roster row", () => {
    const siteOnly = MERGED_ATHLETES.find((m) => m.roster === null)!;
    expect(siteOnly).toBeDefined();
    expect(sameSportPeers(MERGED_ATHLETES, siteOnly)).toEqual([]);
  });
});

describe("v1.4.149 — related links render from verified fields", () => {
  it("a thin Hockey profile links its sport hub and peers, note intact", () => {
    const html = htmlFor("annu", true);
    expect(html).toContain("More on Momentum India");
    expect(html).toContain('href="/events/sport/hockey"');
    expect(html).toContain("Hockey events");
    expect(html).toContain("More Hockey athletes");
    expect(html).toContain("Details being verified");
    // Annu has no Games and no verified medals: no Games or medal links.
    expect(html).not.toContain("/medals/");
    expect(html).not.toContain('href="/medals"');
    expect(html).not.toContain("roster-athlete-photo");
  });

  it("a thin GM profile links Chess and peers, note intact", () => {
    const html = htmlFor("aarav-dengla", true);
    expect(html).toContain('href="/events/sport/chess"');
    expect(html).toContain("Chess events");
    expect(html).toContain("More Chess athletes");
    expect(html).toContain("Details being verified");
  });

  it("a medallist links their Games medals to /legacy, deduped to one entry", () => {
    const html = htmlFor("pranab-bardhan", true);
    // /medals is removed: the Asian Games link and the medal-history
    // link both target /legacy, so dedupe-by-href keeps a single entry.
    expect(html).toContain('href="/legacy"');
    // React escapes the apostrophe in server-rendered text.
    expect(html).toContain("India&#x27;s Asian Games medals");
    expect(html).not.toContain('href="/medals"');
    expect(html).not.toContain("/medals/");
    expect(html).not.toContain("India&#x27;s medal history");
    expect(html.split('href="/legacy"')).toHaveLength(2);
    expect(html).toContain('href="/events/sport/bridge"');
  });

  it("a para athlete links /para once for both para Games (deduped by href)", () => {
    const html = htmlFor("abhishek-chamoli", true);
    // Both para Games target /para; dedupe-by-href keeps the first
    // label only, as a single entry.
    expect(html).toContain('href="/para"');
    expect(html).toContain("Asian Para Games medals");
    expect(html).not.toContain("India&#x27;s Paralympic medals");
    expect(html.split('href="/para"')).toHaveLength(2);
    expect(html).toContain("More Athletics athletes");
  });

  it("a sport with no events in the directory gets no sport link", () => {
    // Freestyle Wrestling has verified athletes but zero directory events.
    const row = ROSTER.find((r) => primarySport(r) === "Freestyle Wrestling")!;
    expect(row).toBeDefined();
    const html = htmlFor(row.slug, true);
    expect(html).not.toContain("/events/sport/freestyle-wrestling");
    // …but the section still renders through peers / Games links.
    expect(html).toContain("More on Momentum India");
  });

  it("no profile renders an empty related section", { timeout: 60000 }, () => {
    let withSport = 0;
    let withAny = 0;
    for (const m of MERGED_ATHLETES) {
      if (!m.roster) continue;
      const primary = primarySport(m.roster);
      const sportLink =
        !!primary && HUB_SPORT_SLUGS.has(slugify(hubSportOf(primary)));
      const peers = sameSportPeers(MERGED_ATHLETES, m);
      const any =
        sportLink ||
        m.roster.games.length > 0 ||
        verifiedMedalCount(m.roster) !== null ||
        peers.length > 0;
      if (sportLink) withSport++;
      if (any) withAny++;
    }
    expect(withSport).toBe(3425); // v1.4.164: 3,387 + 35 sport fills + 4 new rows − 1 (Suchika Tariyal, "Mixed martial arts", has no hub slug in HUB_SPORT_SLUGS; Soft Tennis does)
    expect(withAny).toBe(3619);
  });

  it("renders no noindex anywhere and keeps the verifying note verbatim", () => {
    const src = read("client/src/components/roster-athlete-profile.tsx");
    expect(src).not.toContain("noindex");
    const html = htmlFor("annu", true);
    expect(html).toContain(
      "Details being verified — this profile shows only what has been verified so far.",
    );
  });
});
