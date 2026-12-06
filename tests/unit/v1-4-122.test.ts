/**
 * v1.4.122 — test-only patch (25 Nov 2026): the v1-4-23 ice-hockey
 * photo test read the original JPEG at an absolute path under this
 * VM's workspace, so the suite was green here and failed with ENOENT
 * in Aman's Codespace (1116/1117). The test now reads the shipped
 * WebP's own dimensions from its VP8 header instead. No site code,
 * no data, no new features, no other behaviour changes.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");

describe("v1.4.122 — PATCH_NOTES stays cumulative", () => {
  const notes = fs.readFileSync(path.join(ROOT, "PATCH_NOTES.md"), "utf8");

  it("starts with the v1.4.122 header and holds the full history", () => {
    // v1.4.123 prepends its own header, so the v1.4.122 header no
    // longer sits at the top of the file — it must still be present
    // (the top-header assertion lives in the newest version's test).
    expect(notes).toContain("# PATCH NOTES — v1.4.122 (on v1.4.121)");
    expect(notes.split("\n").length).toBeGreaterThan(6051);
    expect(notes).toContain("# PATCH NOTES — v1.4.121 (on v1.4.120)");
    expect(notes).toContain("v1.4.120");
    expect(notes).toContain("v1.4.98");
    // §98 assertions (v1-4-98): the Sunday 6am cron doc survives.
    expect(notes).toContain("sports-desk-qa-weekly");
    expect(notes).toContain("Sunday 6am IST");
    expect(notes).toContain("Asia/Kolkata");
    expect(notes).toContain("Sun 2026-11-29 06:00:00 IST");
    expect(notes).toContain("does NOT auto-publish");
  });
});

describe("v1.4.122 — no test reads outside the repo", () => {
  it("the v1-4-23 test no longer references any absolute home path", () => {
    const src = fs.readFileSync(path.join(ROOT, "tests/unit/v1-4-23.test.ts"), "utf8");
    expect(src).not.toContain("/home/hatch");
    expect(src).not.toContain("/home/");
    // The replacement check is still in place: the shipped WebP's
    // own VP8 dimensions (1280x853) are asserted, not an outside file.
    expect(src).toContain("readUInt16LE(26)");
    expect(src).toContain("toBe(1280)");
    expect(src).toContain("toBe(853)");
  });

  it("no test file references an absolute home path", () => {
    // This file itself names the forbidden string in the assertions
    // above, so it is excluded from the sweep.
    const walk = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const p = path.join(dir, e.name);
        return e.isDirectory() ? walk(p) : [p];
      });
    const files = walk(path.join(ROOT, "tests")).filter(
      (f) => f.endsWith(".test.ts") && !f.endsWith("v1-4-122.test.ts"),
    );
    expect(files.length).toBeGreaterThan(100);
    for (const f of files) {
      const src = fs.readFileSync(f, "utf8");
      expect(src, f).not.toContain("/home/hatch");
      expect(src, f).not.toContain("/home/");
    }
  });
});
