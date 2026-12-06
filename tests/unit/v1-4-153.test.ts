/**
 * Patch v1.4.153 (on v1.4.152) — news venue images (images-only).
 * Aman asked for Wikimedia images on the imageless news items
 * (30 Nov 2026 ~12:30 SGT). Three new files in client/public/img/,
 * converted to WebP at 800px wide from the staged Commons originals
 * in ~/workspace/news-images-153/ (md5s verified against the
 * manifest BEFORE converting). No code changes, no content changes.
 *
 * The three files and the panel stories they serve (after deploy,
 * the main agent deletes + re-pushes each story with its image —
 * that is main-agent panel work, not part of this patch):
 *   salt-lake-stadium.webp — id 150, Kolkata derby
 *   fatorda-stadium.webp   — id 151, Kerala Blasters 3-2 FC Goa
 *   bic-aerial.webp        — id 153, Indian Racing Festival 100th race
 *
 * Credits (§153.2): there is NO news-image credits list in code.
 * The Sources page renders credits from exactly two JSON lists —
 * athlete-photo-credits.json (athlete photos) and
 * event-sport-image-credits.json (event sport photos) — and neither
 * covers news images, so no new list was invented and neither
 * existing list was touched.
 */

import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import Database from "better-sqlite3";

const ROOT = process.cwd();
const IMG_DIR = path.join(ROOT, "client/public/img");
const NOTES = () => fs.readFileSync(path.join(ROOT, "PATCH_NOTES.md"), "utf8");

/** The three shipped files: expected dimensions, size cap, md5 pin. */
const IMAGES = [
  {
    file: "salt-lake-stadium.webp",
    width: 800,
    height: 474,
    bytes: 116950,
    md5: "3c33761fefd67123ecfba86b012b8741",
  },
  {
    file: "fatorda-stadium.webp",
    width: 800,
    height: 600,
    bytes: 84206,
    md5: "f2017565c0cfb71989369ae8e26a3a56",
  },
  {
    file: "bic-aerial.webp",
    width: 800,
    height: 496,
    bytes: 111398,
    md5: "282365566e879d9aa61d0157432fd111",
  },
] as const;

/**
 * Read a WebP file's dimensions from its header (pure JS, no native
 * deps). Handles all three chunk types: VP8 lossy ("VP8 "), VP8X
 * extended and VP8L lossless.
 */
function webpDimensions(buf: Buffer): { width: number; height: number } {
  expect(buf.subarray(0, 4).toString("ascii")).toBe("RIFF");
  expect(buf.subarray(8, 12).toString("ascii")).toBe("WEBP");
  const chunk = buf.subarray(12, 16).toString("ascii");
  if (chunk === "VP8 ") {
    // Lossy: 14-bit width at bytes 26-27, height at 28-29 (LE).
    return {
      width: buf.readUInt16LE(26) & 0x3fff,
      height: buf.readUInt16LE(28) & 0x3fff,
    };
  }
  if (chunk === "VP8X") {
    // Extended: 24-bit canvas width-1 at 24-26, height-1 at 27-29.
    return { width: buf.readUIntLE(24, 3) + 1, height: buf.readUIntLE(27, 3) + 1 };
  }
  if (chunk === "VP8L") {
    // Lossless: 32-bit packed value at 21-24, 14 bits each.
    const bits = buf.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  throw new Error(`unsupported WebP chunk ${chunk}`);
}

describe("v1.4.153 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.153 header and keeps the history", () => {
    const notes = NOTES();
    // v1.4.154: the 154 header is now on top, so this asserts history.
    expect(notes).toContain("# PATCH NOTES — v1.4.153 (on v1.4.152)");
    expect(notes).toContain("# PATCH NOTES — v1.4.152 (on v1.4.150)");
    expect(notes).toContain("# PATCH NOTES — v1.4.150 (on v1.4.149)");
  });

  it("records the three images, the panel stories and the credits finding", () => {
    const notes = NOTES();
    expect(notes).toContain("salt-lake-stadium.webp");
    expect(notes).toContain("fatorda-stadium.webp");
    expect(notes).toContain("bic-aerial.webp");
    expect(notes).toContain("id 150");
    expect(notes).toContain("id 151");
    expect(notes).toContain("id 153");
    expect(notes).toContain("no news-image credits list");
    expect(notes).toContain("v1.4.143");
  });
});

describe("v1.4.153 — the three venue images are in the shipped tree", () => {
  it("all three files exist, are 800px wide, under 500 KB, and byte-pinned", () => {
    for (const img of IMAGES) {
      const p = path.join(IMG_DIR, img.file);
      expect(fs.existsSync(p), img.file).toBe(true);
      const buf = fs.readFileSync(p);
      // Site convention: 800px wide, ≤500 KB.
      const dims = webpDimensions(buf);
      expect(dims.width, img.file).toBe(img.width);
      expect(dims.width, img.file).toBeLessThanOrEqual(800);
      expect(dims.height, img.file).toBe(img.height);
      expect(buf.length, img.file).toBe(img.bytes);
      expect(buf.length, img.file).toBeLessThanOrEqual(500 * 1024);
      // Byte pin guards against silent truncation (write-throttle lesson).
      expect(crypto.createHash("md5").update(buf).digest("hex"), img.file).toBe(img.md5);
    }
  });
});

describe("v1.4.153 — credits: no news-image list exists, none invented", () => {
  it("the three files appear in neither existing credits JSON", () => {
    const athlete = JSON.parse(
      fs.readFileSync(path.join(ROOT, "client/src/data/athlete-photo-credits.json"), "utf8"),
    ) as { credits: { file: string }[] };
    const eventSport = JSON.parse(
      fs.readFileSync(path.join(ROOT, "client/src/data/event-sport-image-credits.json"), "utf8"),
    ) as { credits: { file: string }[] };
    const athleteFiles = new Set(athlete.credits.map((c) => c.file));
    const eventFiles = new Set(eventSport.credits.map((c) => c.file));
    for (const img of IMAGES) {
      expect(athleteFiles.has(`/img/${img.file}`), img.file).toBe(false);
      expect(eventFiles.has(`/img/${img.file}`), img.file).toBe(false);
    }
  });

  it("the Sources page has no news-image credits section", () => {
    const page = fs.readFileSync(path.join(ROOT, "client/src/pages/sources.tsx"), "utf8");
    expect(page).toContain("Athlete Photo Credits");
    expect(page).toContain("Event Sport Photo Credits");
    expect(page).not.toContain("News Photo Credits");
    expect(page).not.toContain("news-image-credits");
  });
});

describe("v1.4.153 — images only: no code or data changed", () => {
  it("no source file references the three new images", () => {
    // The panel stories are wired to these files by the main agent's
    // delete + re-push AFTER deploy — nothing in code points at them.
    const walk = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) return walk(p);
        return p.endsWith(".ts") || p.endsWith(".tsx") ? [p] : [];
      });
    for (const file of [...walk(path.join(ROOT, "client/src")), ...walk(path.join(ROOT, "server"))]) {
      const src = fs.readFileSync(file, "utf8");
      for (const img of IMAGES) {
        expect(src, `${file} ${img.file}`).not.toContain(img.file);
      }
    }
  });

  it("the shipped data.db is the untouched 152 ship (634 rows)", () => {
    // Read-only, same pattern as the v1.4.146 fold test. The feed job
    // and other tests never touch the events_2026 table, so the count
    // is stable while the suite runs. (An md5 pin would be wrong here:
    // data.db md5 is not stable across import runs — see §141.)
    const db = new Database(path.join(ROOT, "data.db"), { readonly: true });
    try {
      expect((db.prepare("SELECT COUNT(*) AS n FROM events_2026").get() as { n: number }).n).toBe(634);
    } finally {
      db.close();
    }
  });
});
