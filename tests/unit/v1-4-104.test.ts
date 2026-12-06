/**
 * v1.4.104 — athletes PB + Honours & felicitation port, from the
 * approved athlete-pb-honours-preview (Aman: "Yes port").
 *
 * The profile page gains a Personal best row directly under the hero /
 * stats strip, then an Honours & felicitation section split Results
 * (site honours, verbatim) vs National awards (Khel Ratna / Arjuna /
 * Padma with years) — for the 14 profiled athletes only. The F1
 * profile identity is unchanged; the medal record display is untouched.
 *
 * Guardrails from the verified research (athlete-pb-awards.json,
 * 23 Nov 2026) — these are the facts the port must not get wrong:
 * - 4 athletes have NO national award verified (Shafali Verma,
 *   Srihari Nataraj, Neeru Dhanda, Suchika Tariyal) — their awards
 *   list is empty and the page says "Not verified — none found".
 * - Mirabai Chanu has NO Arjuna Award — do not list one.
 * - Suchika Tariyal pro MMA record is 2–1–0 (not BRAVE CF's 3–1).
 * - Srihari Nataraj 100m backstroke PB is 53.77s (not the 53.17 typo).
 * - Shafali Verma PB is 205, Test vs South Africa (Chennai, Jul 2024).
 * - Manu Bhaker Khel Ratna year is 2024 (announced/conferred Jan 2025).
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  awardSubtitle,
  getAthleteExtras,
  honourMedal,
  type AthleteAward,
} from "@/data/athlete-profile-extras";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");

const PROFILE = () => read("client/src/components/athlete-profile.tsx");

const FOURTEEN = [
  "neeraj-chopra",
  "mirabai-chanu",
  "pv-sindhu",
  "manu-bhaker",
  "lovlina-borgohain",
  "bajrang-punia",
  "neeru-dhanda",
  "elavenil-valarivan",
  "suchika-tariyal",
  "shafali-verma",
  "parul-chaudhary",
  "srihari-nataraj",
  "p-t-usha",
  "milkha-singh",
] as const;

const NOT_VERIFIED = ["neeru-dhanda", "suchika-tariyal", "shafali-verma", "srihari-nataraj"] as const;

describe("v1.4.104 — all 14 profiled athletes carry a PB + honours", () => {
  it("every one of the 14 has a PB row (label, value, note)", () => {
    for (const slug of FOURTEEN) {
      const ex = getAthleteExtras(slug);
      expect(ex?.pbHonours, slug).toBeDefined();
      expect(ex!.pbHonours!.pb.label.length, slug).toBeGreaterThan(0);
      expect(ex!.pbHonours!.pb.value.length, slug).toBeGreaterThan(0);
      expect(ex!.pbHonours!.pb.note.length, slug).toBeGreaterThan(0);
    }
  });

  it("the verified PB values are the researched ones", () => {
    const pb = (slug: string) => getAthleteExtras(slug)!.pbHonours!.pb;
    expect(pb("neeraj-chopra").value).toBe("90.23 m");
    expect(pb("mirabai-chanu").value).toBe("202 kg total");
    expect(pb("pv-sindhu").value).toBe("World No. 2");
    expect(pb("manu-bhaker").value).toBe("588");
    expect(pb("lovlina-borgohain").value).toBe("World Champion");
    expect(pb("bajrang-punia").value).toBe("World No. 1");
    expect(pb("neeru-dhanda").value).toBe("28/30");
    expect(pb("elavenil-valarivan").value).toBe("635.9");
    expect(pb("suchika-tariyal").value).toBe("2–1–0");
    expect(pb("shafali-verma").value).toBe("205");
    expect(pb("parul-chaudhary").value).toBe("9:15.31");
    expect(pb("srihari-nataraj").value).toBe("53.77s");
    expect(pb("p-t-usha").value).toBe("55.42s");
    expect(pb("milkha-singh").value).toBe("45.73s");
  });

  it("no PB value carries the known wrong figures", () => {
    const all = FOURTEEN.map((s) => getAthleteExtras(s)!.pbHonours!.pb.value).join(" ");
    expect(all).not.toContain("89.94");
    expect(all).not.toContain("53.17");
    expect(all).not.toContain("3–1");
  });
});

describe("v1.4.104 — national awards guardrails", () => {
  it("the four not-verified athletes have an empty awards list", () => {
    for (const slug of NOT_VERIFIED) {
      const ex = getAthleteExtras(slug)!;
      expect(ex.pbHonours!.awards, slug).toEqual([]);
      expect(ex.pbHonours!.awardsNote, slug).toMatch(/not verified|No .* found|No Arjuna/i);
    }
  });

  it("the other ten athletes have at least one national award", () => {
    for (const slug of FOURTEEN) {
      if ((NOT_VERIFIED as readonly string[]).includes(slug)) continue;
      expect(getAthleteExtras(slug)!.pbHonours!.awards.length, slug).toBeGreaterThan(0);
    }
  });

  it("Mirabai Chanu has no Arjuna Award listed", () => {
    const awards = getAthleteExtras("mirabai-chanu")!.pbHonours!.awards;
    expect(awards.map((a) => a.award)).toEqual(["Major Dhyan Chand Khel Ratna", "Padma Shri"]);
    expect(awards.some((a) => /Arjuna/.test(a.award))).toBe(false);
  });

  it("Manu Bhaker Khel Ratna is the 2024 award, not 2025", () => {
    const khel = getAthleteExtras("manu-bhaker")!.pbHonours!.awards.find((a) => a.award.includes("Khel Ratna"));
    expect(khel?.year).toBe(2024);
  });

  it("national awards are Khel Ratna / Arjuna / Padma only — service and state honours live in `other`", () => {
    for (const slug of FOURTEEN) {
      const { awards, other } = getAthleteExtras(slug)!.pbHonours!;
      for (const a of awards) {
        expect(/Khel Ratna|Arjuna|Padma/.test(a.award), `${slug}: ${a.award}`).toBe(true);
        expect(a.kind, `${slug}: ${a.award}`).toMatch(/sports|civilian/);
      }
      for (const a of other) {
        expect(a.kind, `${slug}: ${a.award}`).toMatch(/service|state|other/);
      }
    }
  });

  it("Neeraj keeps his service medals as other felicitations", () => {
    const other = getAthleteExtras("neeraj-chopra")!.pbHonours!.other;
    expect(other.map((a) => a.award)).toEqual(["Vishisht Seva Medal", "Param Vishisht Seva Medal"]);
  });
});

describe("v1.4.104 — award subtitles and honour dots", () => {
  const award = (award: string, kind: AthleteAward["kind"]): AthleteAward => ({ award, year: 2020, kind });

  it("awardSubtitle maps kinds and names like the preview", () => {
    expect(awardSubtitle(award("Arjuna Award", "sports"))).toBe("National sports award");
    expect(awardSubtitle(award("Major Dhyan Chand Khel Ratna", "sports"))).toBe("India's highest sporting honour");
    expect(awardSubtitle(award("Padma Shri", "civilian"))).toBe("Civilian award");
    expect(awardSubtitle(award("Padma Bhushan", "civilian"))).toBe("Third-highest civilian award");
    expect(awardSubtitle(award("Vishisht Seva Medal", "service"))).toBe("Service medal — other felicitation");
    expect(awardSubtitle(award("Haryana Gaurav Award", "state"))).toBe("State honour — other felicitation");
    expect(awardSubtitle(award("Helms Award", "other"))).toBe("Other felicitation");
  });

  it("honourMedal reads the medal from the honours text", () => {
    expect(honourMedal("Olympic gold, Tokyo 2020")).toBe("G");
    expect(honourMedal("Olympic silver, Rio 2016")).toBe("S");
    expect(honourMedal("Olympic bronze, Tokyo 2020")).toBe("B");
    expect(honourMedal("4th, Los Angeles 1984 Olympic 400m hurdles — missed bronze by 0.01s")).toBe("4th");
    expect(honourMedal("Asian Games 2026: finalist")).toBe(null);
    expect(honourMedal("Asian Games 2026: medallist in shooting")).toBe(null);
  });
});

describe("v1.4.104 — the profile page renders the new sections", () => {
  it("PB row + Honours section exist, gated on pbHonours", () => {
    const src = PROFILE();
    expect(src).toContain('data-testid="athlete-pb"');
    expect(src).toContain('data-testid="athlete-honours"');
    expect(src).toContain("extra?.pbHonours");
    expect(src).toContain("Not verified — none found");
    expect(src).toContain("Honours &amp; felicitation");
  });

  it("the new sections sit after the hero and before the story", () => {
    // Order inside the AthleteRedesign render (not the first
    // occurrence in the file — the PbHonours component is defined
    // above the template, so a file-wide indexOf is meaningless).
    const body = PROFILE().slice(PROFILE().indexOf("export function AthleteRedesign"));
    const heroAt = body.indexOf('data-testid="athlete-hero"');
    const pbAt = body.indexOf("<PbHonours");
    const storyAt = body.indexOf('data-testid="athlete-story"');
    expect(heroAt).toBeGreaterThan(-1);
    expect(pbAt).toBeGreaterThan(heroAt);
    expect(storyAt).toBeGreaterThan(pbAt);
  });

  it("the medal record display is untouched", () => {
    const src = PROFILE();
    expect(src).toContain("<MedalTriplet");
    expect(src).toContain("<StackBar");
    expect(src).toContain("<AthleteIdCard");
    expect(src).toContain('data-testid="athlete-id-card"');
  });

  it("no preview monogram placeholder is carried into the page", () => {
    const src = PROFILE();
    expect(src).not.toContain("monogram");
    expect(src).not.toContain("big-avatar");
    expect(src).toContain('data-testid="athlete-photo"');
  });

  it("the preview's per-block source lines do not render", () => {
    // Strip block comments first — the decision is documented in a
    // comment; what must not reach the page is the rendered copy.
    const jsx = PROFILE().replace(/\/\*[\s\S]*?\*\//g, "");
    expect(jsx).not.toContain("Copied verbatim from the site");
    expect(jsx).not.toContain("Sources: Britannica");
  });
});
