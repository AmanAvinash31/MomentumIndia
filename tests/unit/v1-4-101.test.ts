/**
 * v1.4.101 — the eight Ahmedabad sport cards are the same height, at
 * Aman's instruction ("Images are cropped on Ahmedabad page" follow-up:
 * "Even out the Ahmedabad sport-card heights", approved). v1.4.100
 * gave the five photo cards a 3:2 image box, but the three no-photo
 * sports (Bowls, Artistic gymnastics, Netball) still rendered a fixed
 * `h-32` (128px) text panel, so the cards did not line up. The panel
 * now uses the same `aspect-[3/2]` height as the photo branch, so all
 * eight cards are the same height.
 *
 * One place only: client/src/pages/games.tsx, the no-photo branch of
 * the sport cards. The flex layout, the "Confirmed sport" chip and the
 * sport name inside the panel are kept. The photos, the photo branch,
 * the card text and the venue cards are unchanged.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");

const GAMES = () => read("client/src/pages/games.tsx");

describe("v1.4.101 — Ahmedabad sport cards are all the same height", () => {
  it("the no-photo panel uses the same 3:2 height as the photo branch", () => {
    const games = GAMES();
    // The old fixed-height panel (128px) made the three text cards
    // shorter than the five photo cards.
    expect(games).not.toContain('className="flex h-32 flex-col justify-between bg-ink p-4 text-paper"');
    expect(games).not.toContain("h-32");
    // Same aspect as the photo branch (line 102) and the venue cards.
    expect(games).toContain('<div className="flex aspect-[3/2] flex-col justify-between bg-ink p-4 text-paper">');
  });

  it("the photo branch is unchanged (3:2, whole photo, hover zoom)", () => {
    const games = GAMES();
    expect(games).toContain('<div className="aspect-[3/2] overflow-hidden bg-ink"><img src={w.img}');
    expect(games).toContain("object-contain");
    expect(games).toContain("group-hover:scale-105");
  });

  it("the panel keeps its flex layout, chip and sport name", () => {
    const games = GAMES();
    expect(games).toContain("Confirmed sport");
    expect(games).toContain("{w.sport}</span></div>");
    // The three no-photo sports still render the panel.
    expect(games).toContain("No bowler has a profile page yet");
    expect(games).toContain("No gymnast has a profile page yet");
    expect(games).toContain("No netball profile yet");
  });

  it("the eight sports, the card text and the venue cards are unchanged", () => {
    const games = GAMES();
    for (const s of ["Athletics", "Swimming", "Table tennis", "Bowls", "Weightlifting", "Artistic gymnastics", "Netball", "Boxing"]) {
      expect(games).toContain(`sport: "${s}"`);
    }
    expect(games).toContain("52 Commonwealth medals (9 gold, 21 silver, 22 bronze)");
    expect(games).toContain("141 Commonwealth medals (47 gold, 57 silver, 37 bronze)");
    expect(games).toContain("Five of the eight confirmed sports have para versions");
    expect(games).toContain('<div className="aspect-[3/2] overflow-hidden bg-ink"><img src={img}');
    expect(games).toContain("ahm-venue");
  });
});
