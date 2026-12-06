/**
 * v1.4.38 — one-sentence factual correction to the approved U17 draft
 * (run-15 draft, seeded verbatim in v1.4.34):
 *
 * The draft said India would confirm their place at the finals "if
 * Malaysia do not beat Guam in Tuesday's second Group E fixture".
 * Malaysia beat Guam 10-0 on Tuesday night (AFC MD4 results page;
 * New Straits Times), so that condition is spent: Malaysia now have
 * six points and India nine, and the final group game is India vs
 * hosts Malaysia on Friday — a draw confirms India. The sentence is
 * corrected to say so. The sentence occurs twice in the draft (the
 * `body` and the last `paras` entry, v1.4.11 pattern), and both
 * occurrences are corrected.
 *
 * Rebased onto v1.4.37 as v1.4.38: this correction was first built on
 * v1.4.34 as a v1.4.35, but that version number was already taken by
 * the main line's /legacy rebuild, so the correction is re-applied
 * here on the latest line (v1.4.37) with nothing else changed.
 *
 * What is pinned:
 * - The U17 draft carries the corrected sentence in `body` and in
 *   `paras`, and the old sentence appears nowhere in the draft.
 * - The rest of the draft is unchanged: same slug/title/dek/date/
 *   group, same 4-1 scoreline, nine points, Doungel's early goal,
 *   the red card, the rain delay, the three second-half scorers,
 *   and the finals in Uzbekistan in 2027; paras still reproduce
 *   the body sentence-for-sentence.
 * - The Dhoni and archery drafts seeded alongside it in v1.4.34
 *   are untouched: same title/dek/date, and neither carries the
 *   correction language.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");
const CONTENT = JSON.parse(
  fs.readFileSync(path.resolve(ROOT, "client/src/data/content.json"), "utf8"),
);

const U17_SLUG = "india-beat-palestine-4-1-afc-u17-asian-cup-qualifiers-2026";
const OLD_SENTENCE =
  "India will confirm their place at the finals if Malaysia do not beat Guam in Tuesday's second Group E fixture.";
const NEW_SENTENCE =
  "India will confirm their place at the finals with a draw against hosts Malaysia in Friday's final group game.";

describe("v1.4.38 — U17 qualification sentence corrected", () => {
  it("the U17 draft carries the corrected sentence in body and paras; the old sentence is gone", () => {
    const a = CONTENT.ARTICLES.find((x: any) => x.slug === U17_SLUG);
    expect(a, `U17 draft missing: ${U17_SLUG}`).toBeDefined();
    expect(a.body).toContain(NEW_SENTENCE);
    expect(a.paras[a.paras.length - 1]).toContain(NEW_SENTENCE);
    const text = JSON.stringify(a);
    expect(text).not.toContain(OLD_SENTENCE);
    expect(text).not.toContain("Malaysia do not beat Guam");
    // v1.4.11 pattern still holds: paras reproduce the body exactly.
    expect(a.paras.join(" ")).toBe(a.body);
  });

  it("the rest of the U17 draft is unchanged", () => {
    const a = CONTENT.ARTICLES.find((x: any) => x.slug === U17_SLUG);
    expect(a.date).toBe("2026-11-17");
    expect(a.g).toBe("asian");
    expect(a.title).toBe(
      "India beat 10-man Palestine 4-1 to move within reach of the AFC U-17 Asian Cup",
    );
    expect(a.dek).toBe(
      "India beat Palestine 4-1 in Kuala Lumpur on Tuesday to make it three wins from three in their AFC U-17 Asian Cup qualifying group and move within touching distance of the finals in Uzbekistan.",
    );
    // The facts the task verified as checking out against the same sources.
    for (const fact of [
      "India beat Palestine 4-1",
      "nine points",
      "Kamgouhao Doungel put India ahead inside the first seven minutes",
      "Mohammed Jamhour was sent off",
      "suspended for an hour at the break because of torrential rain",
      "Mukundo Ningthoujam",
      "Dallalmuon Gangte",
      "Zoramdinthara",
      "The finals will be played in Uzbekistan in 2027.",
    ]) {
      expect(a.body).toContain(fact);
    }
    expect(a.paras).toHaveLength(4);
  });

  it("the Dhoni and archery drafts seeded alongside it are untouched", () => {
    const dhoni = CONTENT.ARTICLES.find(
      (x: any) => x.slug === "ms-dhoni-retires-ipl-csk-team-mentor-2026",
    );
    const bagga = CONTENT.ARTICLES.find(
      (x: any) =>
        x.slug === "dhruv-bagga-beats-dhiraj-national-archery-finals-shillong-2026",
    );
    expect(dhoni).toBeDefined();
    expect(bagga).toBeDefined();
    expect(dhoni.date).toBe("2026-11-17");
    expect(dhoni.title).toBe(
      "Dhoni ends his IPL playing career as CSK appoint him team mentor",
    );
    expect(dhoni.dek).toBe(
      "Mahendra Singh Dhoni has retired from the Indian Premier League on the retention deadline day, bringing the curtain down on his playing career and taking over as Chennai Super Kings' team mentor.",
    );
    expect(bagga.date).toBe("2026-11-17");
    expect(bagga.title).toBe(
      "Bagga stuns Dhiraj in a shoot-off as Ankita, Priyansh and Chikitha take National archery golds",
    );
    expect(bagga.dek).toBe(
      "Dhruv Bagga upset Olympian B. Dhiraj in a shoot-off to win the men's recurve title on the concluding day of the Senior National Archery Championships in Shillong, as Ankita Bhakat, Priyansh and Chikitha Taniparthi also took individual golds.",
    );
    for (const d of [dhoni, bagga]) {
      const text = JSON.stringify(d);
      expect(text).not.toContain(OLD_SENTENCE);
      expect(text).not.toContain(NEW_SENTENCE);
      expect(text).not.toContain("Malaysia do not beat Guam");
    }
  });
});
