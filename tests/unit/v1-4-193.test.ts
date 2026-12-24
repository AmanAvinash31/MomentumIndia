/**
 * v1.4.193 — correct the Indian F4 finale story (Aman, 8 Dec 2026
 * ~18:40 SGT: "Fix the F4 story now"). One story only, panel id 155,
 * slug mabunda-indian-f4-champion-narola-double-win-navi-mumbai-2026,
 * dated 2026-12-07. The 190 backfill carried the early pre-penalty
 * PTI filing verbatim (Mabunda 208 points; Chheda won the finale;
 * Sambudla runner-up); the settled facts below are verified against
 * the official championship results graphic (Instagram
 * @indianf4championship, 7 Dec 2026), Autocar Professional, IANS and
 * ANI/Tribune India, cross-checked against the championship's
 * race-by-race results and the points table
 * (en.wikipedia.org/wiki/2026_F4_Indian_Championship), whose
 * per-race finishes sum exactly to the final totals (Mabunda 211,
 * Narola 187, Sambudla 180).
 *
 * Corrected figures (old -> new):
 *  - Mabunda's title total: 208 -> 211 points.
 *  - Race 3 winner: Chheda -> Narola (Chheda crossed the line first
 *    but a 10-second penalty for overtaking under double yellow
 *    flags dropped him to fifth; Rujugiro second, Mabunda third).
 *  - Narola's day: first two races only -> all three races; overall
 *    second on 187 points (not a top-three finish).
 *  - Mabunda in race 3: fourth -> third.
 *  - Overall runner-up: Sambudla -> Narola; Sambudla third on 180.
 *  - Standings before race 3: 188 / 178 / 152 -> 196 / 180 / 162
 *    (the old numbers are the after-Race-1 figures, mislabelled by
 *    the Free Press Journal box the early filing relied on).
 *  - "Swarnay Das" -> "Swarnav Das" (spelling; drivers list + IANS).
 *  - Race 3 fastest lap added: Chheda 1 minute 31.024 seconds
 *    (official championship graphic).
 *
 * Kept because verified, not contradicted: pre-weekend 176 / 178
 * (Sambudla two points ahead after 15 races); R1 4th / R2 2nd for
 * Mabunda; Race 2 win was Narola's fifth of the season, level with
 * Sambudla's tally (points arithmetic: Narola's wins before the
 * Navi Mumbai Race 2 were Kari R2, Buddh R2, Buddh R3 and Navi
 * Mumbai R1; Sambudla's five wins are Kari R1, Kari R2 R1/R3 and
 * Madras R1/R2); Race 2 gaps and fastest lap; the Sambudla crash
 * with the steering cause explicitly unconfirmed; the IRL honours.
 *
 * Sourcing caveat: the penalty REASON (double yellow flags) rests
 * on the championship race record (Wikipedia note [b]) alone;
 * Autocar, IANS and ANI all confirm the 10-second penalty and the
 * drop to fifth but give no reason. The slug is UNCHANGED (URL
 * identifier) even though it still says "double-win" — same
 * precedent as the Hangzhou-107 slug kept in §158.2. The live panel
 * copy of id 155 still carries the wrong version until a deploy
 * re-seeds from content.json; no corrections-log DB row was written
 * here (that needs a data.db write — follow-up, see §193.4).
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");
const NOTES = () =>
  fs.readFileSync(path.join(ROOT, "PATCH_NOTES.md"), "utf8");
const CONTENT = JSON.parse(
  fs.readFileSync(path.join(ROOT, "client/src/data/content.json"), "utf8"),
);

const SLUG = "mabunda-indian-f4-champion-narola-double-win-navi-mumbai-2026";
const STORY = CONTENT.ARTICLES.find((a: any) => a.slug === SLUG);

describe("v1.4.193 — Indian F4 finale story corrected", () => {
  it("the story exists, slug/date/image untouched", () => {
    expect(STORY).toBeDefined();
    expect(STORY.date).toBe("2026-12-07");
    expect(STORY.img).toBe("/img/motorsport.webp");
    expect(STORY.g).toBe("asian");
    expect(STORY.body).toBe(STORY.paras[0]);
    expect(STORY.paras).toHaveLength(1);
  });

  it("title and dek carry the corrected result", () => {
    expect(STORY.title).toBe(
      "Mabunda crowned Indian F4 champion as Narola sweeps Navi Mumbai finale",
    );
    expect(STORY.dek).toContain("211 points");
    expect(STORY.dek).toContain("Narola won all three races");
    expect(STORY.dek).toContain("10-second penalty dropped him to fifth");
    expect(STORY.title).not.toContain("Chheda wins");
    expect(STORY.dek).not.toContain("208 points");
  });

  it("body carries the corrected figures", () => {
    expect(STORY.body).toContain("finishing the season with 211 points");
    expect(STORY.body).toContain(
      "Before the final race, Mabunda led the standings on 196 points, sixteen clear of Sambudla on 180, with Narola third on 162.",
    );
    expect(STORY.body).toContain(
      "a 10-second penalty for overtaking under double yellow flags dropped Chheda to fifth",
    );
    expect(STORY.body).toContain("promoting Narola to the win ahead of Enzo Rujugiro");
    expect(STORY.body).toContain("his third victory of the day");
    expect(STORY.body).toContain("Mabunda finished third in the final race");
    expect(STORY.body).toContain(
      "second in the overall standings on 187 points, with Sambudla third on 180",
    );
    expect(STORY.body).toContain("1 minute 31.024 seconds");
    expect(STORY.body).toContain("Swarnav Das");
  });

  it("no wrong figure survives anywhere in the story", () => {
    for (const field of [STORY.title, STORY.dek, STORY.body]) {
      expect(field).not.toContain("208 points");
      expect(field).not.toContain("Chheda wins");
      expect(field).not.toContain("188 points");
      expect(field).not.toContain("ten clear of Sambudla");
      expect(field).not.toContain("Narola third on 152");
      expect(field).not.toContain("settled for second in the finale");
      expect(field).not.toContain("finished fourth in the final race");
      expect(field).not.toContain("Sambudla finished runner-up");
      expect(field).not.toContain("Swarnay Das");
      expect(field).not.toContain("four laps remaining");
      expect(field).not.toContain("safety-car spell");
    }
  });

  it("verified lines the correction kept are still present", () => {
    expect(STORY.body).toContain("178 points to his 176 after 15 races");
    expect(STORY.body).toContain("Mabunda finished fourth in Race 1 and second in Race 2");
    expect(STORY.body).toContain("Narola's fifth of the 2026 season, drawing him level with Sambudla's tally");
    expect(STORY.body).toContain("13.740 seconds clear of Mabunda");
    expect(STORY.body).toContain("1 minute 31.054 seconds");
    expect(STORY.body).toContain("The exact cause of the steering issue was not officially confirmed");
  });

  it("no other story mentions the F4 finale", () => {
    const others = CONTENT.ARTICLES.filter(
      (a: any) =>
        a.slug !== SLUG &&
        /Mabunda|Narola|Sambudla|Indian F4/.test(`${a.title} ${a.body ?? ""}`),
    );
    expect(others).toHaveLength(0);
  });
});

describe("v1.4.193 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.193 header and keeps the history", () => {
    const notes = NOTES();
    expect(notes).toContain("# PATCH_NOTES — v1.4.193 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.192 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.191 (on v1.4.182)");
    expect(notes).toContain("## §193.0 What changed (summary)");
    expect(notes).toContain("## §193.1 What changed (files)");
    expect(notes).toContain("## §193.2 Tests");
    expect(notes).toContain("## §193.3 Verification");
    expect(notes).toContain("## §193.4 Follow-ups and held");
    expect(notes).toContain("211 points");
    expect(notes).toContain("double yellow flags");
  });
});
