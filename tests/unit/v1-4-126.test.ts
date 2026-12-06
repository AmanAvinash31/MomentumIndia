/**
 * v1.4.126 — Commons photos shrunk 1280px -> 800px longest side.
 * Same 1,040 photos re-converted from the staged originals at 800px
 * (q80, 500,000-byte cap); same filenames, same wiring, same counts.
 *
 * Covers: the conversion report (1,040 files, no over-cap / md5
 * mismatch, john-pradeep skipped, pramod-bhagat the one collision);
 * every wired converted file exists on disk, is valid WebP, is within
 * the 500,000-byte cap and the 800px longest-side cap, and matches
 * the report's md5; Pramod Bhagat wired to his pre-existing file;
 * Suruchi Singh's converted file NOT shipped (it duplicates her
 * already-wired photo); the roster flag corrections (Suruchi true,
 * footballer Manpreet Kaur false) and the 1,040 new flags (roster
 * photo_verified 1,097); no profile resolves another athlete's photo
 * (7 renamed roster slugs + both Manpreet Kaurs + john-pradeep);
 * Suruchi's roster profile renders her wired photo; the Sources-page
 * counts equal the credits data file; PATCH_NOTES stays cumulative
 * with v1.4.126 on top.
 *
 * The 445 files whose staged source is <= 800px on its longest side
 * are byte-identical to their v1.4.125 conversion (no scaling either
 * time, same q80 encode); the 594 wider sources are re-scaled to
 * exactly 800px longest side (600 report files land exactly on 800,
 * counting 5 native-800 sources and Suruchi's excluded duplicate).
 * Repo-local only: every path here is resolved from the repo root —
 * no absolute path outside the repo is ever referenced (the conversion
 * report lives inside the repo at client/src/data, so tests read it
 * from there; the manifest md5 check against the staging dir is a
 * build-time verification, not a repo test).
 */
import { describe, it, expect } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { ROSTER, ROSTER_COUNTS, MERGED_ATHLETES, findMergedAthlete } from "@/data/athletes-all";
import { ATHLETE_PHOTOS, personalPhoto } from "@/data/index";
import photoCredits from "@/data/athlete-photo-credits.json";
import conversion from "@/data/athlete-photo-conversion.json";
import { RosterAthleteProfile } from "@/components/roster-athlete-profile";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const md5 = (buf: Buffer) => createHash("md5").update(buf).digest("hex");
const imgPath = (file: string) => path.join(ROOT, "client/public/img", file);

/** WebP dimensions from the file header (VP8 / VP8L / VP8X). */
function webpDimensions(buf: Buffer): { width: number; height: number } {
  expect(buf.subarray(0, 4).toString("ascii")).toBe("RIFF");
  expect(buf.subarray(8, 12).toString("ascii")).toBe("WEBP");
  const chunk = buf.subarray(12, 16).toString("ascii");
  if (chunk === "VP8 ") {
    // Lossy: 14-bit width/height at offsets 26 / 28.
    return {
      width: buf.readUInt16LE(26) & 0x3fff,
      height: buf.readUInt16LE(28) & 0x3fff,
    };
  }
  if (chunk === "VP8L") {
    const bits = buf.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (chunk === "VP8X") {
    return {
      width: buf.readUIntLE(24, 3) + 1,
      height: buf.readUIntLE(27, 3) + 1,
    };
  }
  throw new Error(`unexpected WebP chunk ${chunk}`);
}

describe("v1.4.126 — PATCH_NOTES stays cumulative", () => {
  const notes = fs.readFileSync(path.join(ROOT, "PATCH_NOTES.md"), "utf8");

  it("stays in the cumulative notes below the v1.4.127 header", () => {
    // v1.4.127: the top-header assertion lives in the newest
    // version's test; this one pins that the v1.4.126 section and
    // the full history survive below it.
    expect(notes).toContain("# PATCH NOTES — v1.4.126 (on v1.4.125)");
    expect(notes).toContain("# PATCH NOTES — v1.4.125 (on v1.4.124)");
    expect(notes.split("\n").length).toBeGreaterThan(6796);
    expect(notes).toContain("800px");
    expect(notes).toContain("35,136,782");
    expect(notes).toContain("pramod-bhagat");
    expect(notes).toContain("john-pradeep");
    expect(notes).toContain("1,097");
  });
});

describe("v1.4.126 — conversion report", () => {
  const files = conversion.files as Array<{
    roster_slug: string;
    file_slug: string;
    output_file: string;
    source_md5: string;
    webp_md5: string;
    webp_bytes: number;
    width: number;
    height: number;
    quality: number;
    licence: string;
    attribution: string;
    commons_url: string;
    photo_type: string;
  }>;
  const summary = conversion.summary as {
    total_files: number;
    total_bytes: number;
    cap_bytes: number;
    skipped: string[];
    over_cap: string[];
    md5_mismatches: string[];
    collisions: string[];
    errors: string[];
  };

  it("the report converted 1,040 files with nothing over cap or mismatched", () => {
    expect(files.length).toBe(1040);
    expect(summary.total_files).toBe(1040);
    expect(summary.cap_bytes).toBe(500000);
    expect(summary.over_cap).toEqual([]);
    expect(summary.md5_mismatches).toEqual([]);
    expect(summary.errors).toEqual([]);
    expect(summary.skipped).toEqual(["john-pradeep"]);
    expect(summary.total_bytes).toBe(files.reduce((a, f) => a + f.webp_bytes, 0));
    expect(summary.total_bytes).toBe(35181064);
    expect(summary.max_bytes).toBe(129996);
    expect(summary.max_file).toBe("real-sonam-malik.webp");
    expect(files.every((f) => Math.max(f.width, f.height) <= 800)).toBe(true);
    // 600 files land exactly on 800px longest side (594 re-scaled from
    // wider sources + 5 native-800 sources + Suruchi's excluded
    // duplicate); the other 440 keep native dims below 800.
    expect(files.filter((f) => Math.max(f.width, f.height) === 800).length).toBe(600);
    expect(Math.max(...files.map((f) => f.webp_bytes))).toBeLessThanOrEqual(500000);
    expect(files.every((f) => f.quality === 80)).toBe(true);
    expect(files.every((f) => f.file_slug === f.roster_slug)).toBe(true);
  });

  it("john-pradeep was skipped and pramod-bhagat is the one collision", () => {
    expect(files.some((f) => f.roster_slug === "john-pradeep")).toBe(false);
    expect(summary.collisions).toEqual(["pramod-bhagat"]);
    expect(files.some((f) => f.roster_slug === "pramod-bhagat")).toBe(false);
  });

  it("every report slug is a roster row", () => {
    const slugs = new Set(ROSTER.map((r) => r.slug));
    for (const f of files) expect(slugs.has(f.roster_slug), f.roster_slug).toBe(true);
  });
});

describe("v1.4.126 — every wired converted file is on disk and matches the report", () => {
  const files = (conversion.files as Array<{ roster_slug: string; output_file: string; webp_md5: string; webp_bytes: number; width: number; height: number }>).filter(
    (f) => f.roster_slug !== "suruchi-singh",
  );

  it("wires 1,039 converted files (Suruchi's duplicate excluded)", () => {
    expect(files.length).toBe(1039);
  });

  it("each wired file exists, is valid WebP, is within cap, and matches the report md5 + dimensions", () => {
    for (const f of files) {
      const buf = fs.readFileSync(imgPath(f.output_file));
      expect(buf.subarray(0, 4).toString("ascii"), f.output_file).toBe("RIFF");
      expect(buf.subarray(8, 12).toString("ascii"), f.output_file).toBe("WEBP");
      expect(buf.length, f.output_file).toBe(f.webp_bytes);
      expect(buf.length, f.output_file).toBeLessThanOrEqual(500000);
      expect(md5(buf), f.output_file).toBe(f.webp_md5);
      const dims = webpDimensions(buf);
      expect(dims.width, f.output_file).toBe(f.width);
      expect(dims.height, f.output_file).toBe(f.height);
      expect(Math.max(dims.width, dims.height), f.output_file).toBeLessThanOrEqual(800);
      expect(ATHLETE_PHOTOS[f.roster_slug], f.roster_slug).toBe(`/img/${f.output_file}`);
    }
  });

  it("the largest wired file is within cap", () => {
    const biggest = files.reduce((a, f) => (f.webp_bytes > a.webp_bytes ? f : a));
    expect(biggest.output_file).toBe("real-sonam-malik.webp");
    expect(biggest.webp_bytes).toBe(129996);
  });
});

describe("v1.4.126 — Suruchi duplicate and Pramod pre-existing file", () => {
  it("Suruchi's converted file is NOT shipped; her roster slug aliases the already-wired photo", () => {
    expect(fs.existsSync(imgPath("real-suruchi-singh.webp"))).toBe(false);
    expect(ATHLETE_PHOTOS["suruchi-singh"]).toBe("/img/real-suruchi.webp");
    expect(ATHLETE_PHOTOS["suruchi"]).toBe("/img/real-suruchi.webp");
    const buf = fs.readFileSync(imgPath("real-suruchi.webp"));
    expect(buf.subarray(0, 4).toString("ascii")).toBe("RIFF");
  });

  it("Pramod Bhagat is wired to his pre-existing verified file, never converted", () => {
    expect(ATHLETE_PHOTOS["pramod-bhagat"]).toBe("/img/real-pramod-bhagat.webp");
    const buf = fs.readFileSync(imgPath("real-pramod-bhagat.webp"));
    expect(buf.subarray(0, 4).toString("ascii")).toBe("RIFF");
    expect(buf.subarray(8, 12).toString("ascii")).toBe("WEBP");
    expect(buf.length).toBe(7300);
    const dims = webpDimensions(buf);
    expect(dims.width).toBe(192);
    expect(dims.height).toBe(287);
    const pramod = ROSTER.find((r) => r.slug === "pramod-bhagat")!;
    expect(pramod.photo_verified).toBe(true);
  });

  it("john-pradeep stays unwired and photoless", () => {
    expect(personalPhoto("john-pradeep")).toBeNull();
    const john = ROSTER.find((r) => r.slug === "john-pradeep")!;
    expect(john.photo_verified).toBe(false);
  });
});

describe("v1.4.126 — roster photo flags", () => {
  it("Suruchi is photo-verified and the footballer Manpreet Kaur is not", () => {
    expect(ROSTER.find((r) => r.slug === "suruchi-singh")!.photo_verified).toBe(true);
    expect(ROSTER.find((r) => r.slug === "manpreet-kaur-football")!.photo_verified).toBe(false);
    // The shot-putter keeps her own verified flag.
    expect(ROSTER.find((r) => r.slug === "manpreet-kaur")!.photo_verified).toBe(true);
  });

  it("roster photo_verified is 1,097, recomputed from the rows", () => {
    expect(ROSTER_COUNTS.photo_verified).toBe(1097);
    expect(ROSTER.filter((r) => r.photo_verified).length).toBe(1097);
    // 57 after the two flag corrections + 1,039 converted + Pramod.
    const wired = ROSTER.filter((r) => r.photo_verified && ATHLETE_PHOTOS[r.slug]);
    expect(wired.length).toBe(1097);
    expect(ROSTER.filter((r) => r.photo_verified && !ATHLETE_PHOTOS[r.slug])).toEqual([]);
  });

  it("the library holds 1,100 files for 1,097 athletes + 3 teams", () => {
    expect(new Set(Object.values(ATHLETE_PHOTOS)).size).toBe(1100);
    expect(Object.keys(ATHLETE_PHOTOS).length).toBe(1111);
    expect(MERGED_ATHLETES.length - new Set(Object.values(ATHLETE_PHOTOS)).size).toBe(2530);
  });
});

describe("v1.4.126 — no profile resolves another athlete's photo", () => {
  it("the 7 renamed roster slugs resolve to their own already-wired files", () => {
    expect(personalPhoto("antim-panghal")).toBe("/img/real-antim.webp");
    expect(personalPhoto("joshna-chinappa")).toBe("/img/real-joshana-chinappa.webp");
    expect(personalPhoto("karanam-malleswari")).toBe("/img/real-karnam-malleswari.webp");
    expect(personalPhoto("m-r-poovamma")).toBe("/img/real-poovamma-raju-machettira.webp");
    expect(personalPhoto("pusarla-venkata-sindhu")).toBe("/img/real-pv-sindhu.webp");
    expect(personalPhoto("rajyavardhan-rathore")).toBe("/img/real-rajyavardhan-singh-rathore.webp");
    expect(personalPhoto("murali-sreeshankar")).toBe("/img/real-sreeshankar.webp");
  });

  it("the 2 on-site athletes' site slugs alias to their roster-slug files", () => {
    // Diya Chitale and K. D. Jadhav are on-site with a roster-slug
    // photo; their merged records and F1 profiles resolve by site slug,
    // so these aliases make the photo display. (Nitesh Kumar's site
    // slug is his roster slug since the v1.4.164 fix-up, so his photo
    // resolves by that slug with no alias.)
    expect(personalPhoto("diya-parag-chitale")).toBe("/img/real-diya-chitale.webp");
    expect(personalPhoto("kd-jadhav")).toBe("/img/real-khashaba-dadasaheb-jadhav.webp");
    expect(personalPhoto("kumar-nitesh")).toBe("/img/real-kumar-nitesh.webp");
    expect(personalPhoto("nitesh")).toBeNull();
  });

  it("the two Manpreet Kaurs stay distinct", () => {
    expect(personalPhoto("manpreet-kaur")).toBe("/img/real-manpreet-kaur.webp");
    expect(personalPhoto("manpreet-kaur-football")).toBeNull();
  });

  it("Suruchi's roster profile renders her wired photo, never the duplicate", () => {
    // v1.4.164: Suruchi is now on-site with site_slug 'suruchi', so the
    // merged slug is 'suruchi' and the displayed name is the site's short
    // form "Suruchi"; the roster row still carries "Suruchi Singh" and the
    // photo still resolves via the roster-slug alias.
    const m = findMergedAthlete("suruchi")!;
    expect(m.roster).not.toBeNull();
    const html = renderToString(React.createElement(RosterAthleteProfile, { m })).replace(/<!-- -->/g, "");
    expect(html).toContain("real-suruchi.webp");
    expect(html).not.toContain("real-suruchi-singh.webp");
    expect(html).toContain("Suruchi");
  });

  it("a newly wired roster profile renders its converted photo", () => {
    // Aadil Bedi (Golf, CC BY-SA 4.0) — first report entry, portrait/action.
    const m = findMergedAthlete("aadil-bedi")!;
    expect(m.roster).not.toBeNull();
    const html = renderToString(React.createElement(RosterAthleteProfile, { m })).replace(/<!-- -->/g, "");
    expect(html).toContain("real-aadil-bedi.webp");
    expect(html).toContain("Aadil Bedi");
  });

  it("a still-photoless roster profile renders no photo", () => {
    // Aakash Chopra (senior-only cricketer, no Commons photo) keeps the
    // generic treatment: no <img> at all on the roster profile.
    const m = findMergedAthlete("aakash-chopra")!;
    expect(m.roster).not.toBeNull();
    expect(m.roster!.photo_verified).toBe(false);
    const html = renderToString(React.createElement(RosterAthleteProfile, { m })).replace(/<!-- -->/g, "");
    expect(html).not.toContain("<img");
  });
});

describe("v1.4.126 — Sources-page counts equal the credits data", () => {
  const credits = photoCredits.credits;
  const fmt = (n: number) => n.toLocaleString("en-IN");

  it("the credits file holds 1,100 entries with a 993/107 attribution split", () => {
    expect(credits.length).toBe(1100);
    expect(photoCredits.counts.total).toBe(1100);
    expect(photoCredits.counts.athletes).toBe(1097);
    expect(photoCredits.counts.teams).toBe(3);
    expect(photoCredits.counts.needs_attribution).toBe(993);
    expect(photoCredits.counts.no_attribution).toBe(107);
    expect(credits.filter((c) => !c.is_team).length).toBe(1097);
    expect(credits.filter((c) => c.is_team).length).toBe(3);
    expect(credits.filter((c) => c.needs_attribution).length).toBe(993);
    expect(new Set(credits.map((c) => c.slug)).size).toBe(1100);
    expect(new Set(credits.map((c) => c.file)).size).toBe(1100);
    // One credit entry per library file, and vice versa.
    expect(new Set(credits.map((c) => c.file))).toEqual(new Set(Object.values(ATHLETE_PHOTOS)));
  });

  it("the dek recomputed from the data states the final figures", () => {
    const total = credits.length;
    const teams = credits.filter((c) => c.is_team).length;
    const athletes = total - teams;
    const need = credits.filter((c) => c.needs_attribution).length;
    const none = total - need;
    const without = 3630 - total;
    const dek =
      `${fmt(total)} verified photos in the library — ${fmt(athletes)} athletes and ${teams} teams — ` +
      `from Wikimedia Commons (Press Information Bureau and Government of India photographs, and individual photographers under free licences). ` +
      `${fmt(need)} need attribution in principle (GODL-India: the issuing institution; CC BY / CC BY-SA: the photographer); ` +
      `${none} need none (CC0 and public domain). ` +
      `The other ${fmt(without)} athletes and teams in the directory have no photo in the library yet and keep the generic sport illustration.`;
    expect(dek).toBe(
      "1,100 verified photos in the library — 1,097 athletes and 3 teams — " +
        "from Wikimedia Commons (Press Information Bureau and Government of India photographs, and individual photographers under free licences). " +
        "993 need attribution in principle (GODL-India: the issuing institution; CC BY / CC BY-SA: the photographer); " +
        "107 need none (CC0 and public domain). " +
        "The other 2,530 athletes and teams in the directory have no photo in the library yet and keep the generic sport illustration.",
    );
  });

  it("every credited file exists on disk and is valid WebP", () => {
    for (const c of credits) {
      const buf = fs.readFileSync(imgPath(c.file.replace("/img/", "")));
      expect(buf.subarray(0, 4).toString("ascii"), c.file).toBe("RIFF");
      expect(buf.subarray(8, 12).toString("ascii"), c.file).toBe("WEBP");
    }
  });

  it("the Sources page renders from the data file with a computed dek", () => {
    const sources = read("client/src/pages/sources.tsx");
    expect(sources).toContain('import photoCredits from "@/data/athlete-photo-credits.json"');
    expect(sources).toContain("credits.map((c) => (");
    expect(sources).toContain("dek={creditsDek}");
    expect(sources).not.toContain('dek="1,100');
  });
});
