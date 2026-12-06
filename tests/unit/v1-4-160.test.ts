/**
 * v1.4.160 — Remove the FOLLOW / PARTICIPATE lane tags from the
 * /events directory list cards (Aman, 1 Dec ~12:35 SGT: "Remove the
 * FOLLOW / PARTICIPATE tags, keep the edge and buttons").
 *
 * Why: on a 159 card the lane appeared twice — the FOLLOW/PARTICIPATE
 * pill up top (the label) and the + Follow / Register button at the
 * bottom (the action). The pill was the redundant half: the coloured
 * left edge already marks the lane and the button already says what
 * you can do. So the tags go; everything else stays:
 * - the 5px lane edges (gold / green / both / grey),
 * - the buttons (+ Follow / Following / Register / View results /
 *   Event details), the Follow toggle and the counters,
 * - the lane filter chips (All / Follow / Participate) and ?lane=,
 * - the neutral status pill, the level pill, the Completed tag on a
 *   finished event (it labels status, not a lane — and the top pill
 *   already says it, so it stays as 159 left it),
 * - the lane rule itself (hubEventLane / hubEventEnterable) — untouched.
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "../..");
const read = (rel: string) => fs.readFileSync(path.resolve(ROOT, rel), "utf8");

describe("v1.4.160 — PATCH_NOTES stays cumulative", () => {
  const notes = fs.readFileSync(path.join(ROOT, "PATCH_NOTES.md"), "utf8");

  it("prepends the v1.4.160 header and keeps the history below it", () => {
    expect(notes).toContain("# PATCH NOTES — v1.4.160 (on v1.4.159)");
    expect(notes).toContain("# PATCH NOTES — v1.4.159 (on v1.4.158)");
    expect(notes).toContain("# PATCH NOTES — v1.4.158 (on v1.4.157)");
    expect(notes.split("\n").length).toBeGreaterThan(13679);
  });
});

describe("v1.4.160 — the lane tags are gone, the lane stays", () => {
  it("renders no Follow/Participate tag on directory cards", () => {
    const page = read("client/src/pages/events.tsx");
    expect(page).not.toContain("eh-tag-follow");
    expect(page).not.toContain("eh-tag-participate");
    expect(page).not.toContain(">Follow</span>");
    expect(page).not.toContain(">Participate</span>");
    const css = read("client/src/pages/events-hub.css");
    expect(css).not.toContain(".eh-tag-follow");
    expect(css).not.toContain(".eh-tag-participate");
  });

  it("keeps the lane edges, the level pill and the Completed tag", () => {
    const css = read("client/src/pages/events-hub.css");
    expect(css).toContain("--eh-lane-gold: #e8a33d");
    expect(css).toContain("--eh-lane-green: #22c55e");
    expect(css).toContain(".eh-event.eh-lane-follow");
    expect(css).toContain(".eh-event.eh-lane-participate");
    expect(css).toContain(".eh-event.eh-lane-both");
    expect(css).toContain(".eh-event.eh-lane-none");
    expect(css).toContain("inset 0 -5px 0 var(--eh-lane-green)");
    expect(css).toContain(".eh-page .eh-tag-neutral");
    const page = read("client/src/pages/events.tsx");
    expect(page).toContain("data-lane={lane}");
    expect(page).toContain("eh-pill-level");
    expect(page).toContain("eh-tag-neutral");
    expect(page).toContain("eh-status-neutral");
    expect(page).toContain("fields.statusPlain");
  });

  it("keeps the buttons, the Follow toggle and the lane filter", () => {
    const page = read("client/src/pages/events.tsx");
    expect(page).toContain("eh-follow");
    expect(page).toContain("+ Follow");
    expect(page).toContain("✓ Following");
    expect(page).toContain("onToggleFollow");
    expect(page).toContain("eh-register");
    expect(page).toContain("Register →");
    expect(page).toContain("eh-details");
    expect(page).toContain('data-testid="hub-lane-all"');
    expect(page).toContain('data-testid="hub-lane-follow"');
    expect(page).toContain('data-testid="hub-lane-participate"');
    expect(page).toContain("hubLaneFacetCounts");
  });

  it("leaves the lane rule and every medal total exactly as in 159", () => {
    const model = read("client/src/components/events/events-hub-model.ts");
    expect(model).toContain("export function hubEventLane");
    expect(model).toContain("export function hubEventEnterable");
    for (const rel of [
      "client/src/components/events/events-hub-model.ts",
      "client/src/pages/events.tsx",
      "client/src/pages/events-hub.css",
    ]) {
      const src = read(rel);
      expect(src).not.toContain("1,506");
      expect(src).not.toContain("1,661");
    }
  });
});
