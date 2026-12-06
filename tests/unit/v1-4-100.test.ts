/**
 * v1.4.100 — the eight Ahmedabad sport cards get the same uncropped
 * treatment the venue cards got in v1.4.99, at Aman's instruction
 * ("Images are cropped on Ahmedabad page", from a photo of the venue
 * cards; approved follow-up for the sport cards). The sport-card
 * image box was a fixed-height `h-32` frame with `object-cover`,
 * which cropped the photos; it is now `aspect-[3/2]` with
 * `object-contain` on a dark matte (`bg-ink`), so the full photo
 * shows without cropping or distortion. The hover zoom stays.
 *
 * One place only: client/src/pages/games.tsx, the sport-card image
 * div. The photos, the card text, the venue cards and the no-photo
 * text panel (Bowls, Artistic gymnastics, Netball — no photo in the
 * library) are unchanged.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");

const GAMES = () => read("client/src/pages/games.tsx");

describe("v1.4.100 — Ahmedabad sport-card photos are no longer cropped", () => {
  it("the sport-card image box matches the photos (3:2) and shows them whole", () => {
    const games = GAMES();
    // The old fixed-height cover box cropped the photos.
    expect(games).not.toContain('<div className="h-32 overflow-hidden"><img src={w.img}');
    expect(games).not.toContain("object-cover");
    // Same treatment as the venue cards (v1.4.99): 3:2 box, whole
    // photo, dark matte.
    expect(games).toContain('<div className="aspect-[3/2] overflow-hidden bg-ink"><img src={w.img}');
    expect(games).toContain("object-contain");
    // The hover zoom stays.
    expect(games).toContain("group-hover:scale-105");
  });

  it("the venue cards keep their v1.4.99 uncropped treatment", () => {
    const games = GAMES();
    expect(games).toContain('<div className="aspect-[3/2] overflow-hidden bg-ink"><img src={img}');
    expect(games).toContain("ahm-venue");
  });

  it("the photos, the card text and the eight sports are unchanged", () => {
    const games = GAMES();
    for (const s of ["Athletics", "Swimming", "Table tennis", "Bowls", "Weightlifting", "Artistic gymnastics", "Netball", "Boxing"]) {
      expect(games).toContain(`sport: "${s}"`);
    }
    expect(games).toContain("IMG.hero");
    expect(games).toContain("IMG.swimming");
    expect(games).toContain("IMG.badminton");
    expect(games).toContain("IMG.weightlifting");
    expect(games).toContain("IMG.boxing");
    expect(games).toContain("52 Commonwealth medals (9 gold, 21 silver, 22 bronze)");
    expect(games).toContain("141 Commonwealth medals (47 gold, 57 silver, 37 bronze)");
    expect(games).toContain("Five of the eight confirmed sports have para versions");
  });

  it("the no-photo text panel is untouched", () => {
    const games = GAMES();
    // Bowls, Artistic gymnastics and Netball have no photo in the
    // library, so they render the dark text panel instead of an image.
    expect(games).toContain("Confirmed sport");
    expect(games).toContain("No bowler has a profile page yet");
    expect(games).toContain("No gymnast has a profile page yet");
    expect(games).toContain("No netball profile yet");
  });
});
