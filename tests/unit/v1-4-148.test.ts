/**
 * Patch v1.4.148 (on v1.4.147) — About Momentum India brand set.
 * Aman approved this set 30 Nov 2026 ~07:17 SGT, after rejecting the
 * first site-functional draft ("Can we use a different set of questions
 * and answers" + "Project us as a brand", 30 Nov ~07:14 SGT). The 8
 * standing FAQs in content.json FAQS are replaced, verbatim, by the
 * brand-led set below — same layout, same count of 8. The FAQPage
 * JSON-LD follows automatically (it reads FAQS), as do the /faq About
 * section, the games-page accordion and the unified search index.
 *
 * Why the old set went: Q2/Q4 framed Hangzhou 2022 / Birmingham 2022
 * as "the last Games" (Aichi-Nagoya 2026 and Glasgow 2026 have since
 * happened); Q4's answer said Birmingham 61, contradicting the site's
 * own 60 (after Sudhir's voiding; 60-vs-61 contested); Q5 asked
 * "When is the Glasgow 2026 Commonwealth Games?" in the present tense
 * about a past event. All three defects leave with the old set.
 *
 * Also in this patch: the stale demo newsletter text is gone from
 * content.json ("The signup form in this demo saves your address on
 * your own device only..."). It lived only in the old FAQS[6] answer,
 * so the replacement removes it; the runtime override in
 * client/src/data/index.ts that masked it is removed too (its target
 * question no longer exists), and FAQS is now a plain pass-through.
 * The /about page keeps its own hardcoded prose — out of scope here.
 *
 * Numbering: Aman tapped "build as v1.4.147", but the meta-descriptions
 * patch took 147 first (authorised 07:15 SGT, before this approval at
 * 07:17 SGT), so the brand set is 148. There is no v1.4.143.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { seoFor } from "../../client/src/lib/seo";
import { FAQS } from "@/data/index";
import { QA_QUESTIONS } from "@/data/qa-weekly";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const NOTES = () => read("PATCH_NOTES.md");

const jsonldOf = (s: ReturnType<typeof seoFor>, type: string) =>
  (s.jsonld ?? []).filter((j) => (j as Record<string, unknown>)["@type"] === type);

/** The approved brand set, verbatim — Aman, 30 Nov 2026 ~07:17 SGT. */
const BRAND: [string, string][] = [
  ["What is Momentum India?",
   "We are the Pulse of Indian Sport — an independent publication that puts Indian athletes, Indian events and Indian fans first. We cover the Olympics, the Asian Games, the Commonwealth Games and the national events calendar, with results, medal history and stories written by our own Desk."],
  ["What do we stand for?",
   "Three words: Cheer, Compete, Climb. We celebrate the sweat, the sacrifices and the grit. We believe sport is a lifestyle — pick it up, play with passion and respect, and build a sporting culture. And we follow the journey from grassroots to podium."],
  ["Why does Indian sport need Momentum India?",
   "Because Indian sport deserves a home of its own. Our athletes' stories too often get buried between other countries' headlines — here, India always leads. We cover the full calendar, not just the two weeks of a Games, so a state championship gets the same care as a world final."],
  ["What makes us different?",
   "We only publish what we can verify. Every result, medal count and event date is checked against official records before it appears, and anything not published is shown as \"Not published\" — never guessed, never invented. Our news is written by our own Desk, and we don't send you elsewhere to read it."],
  ["Who is Momentum India for?",
   "For the fan who checks the score first thing in the morning, the parent looking for the right tournament for their child, and the athlete chasing the next level. If you love Indian sport — or want to start — this is your place."],
  ["What do we cover?",
   "Everything Indian sport, in one place: the national events directory across every state and union territory, results and medal history from the three Games, athlete profiles, and Desk news through the week — plus a weekly Q&A answering the 50 questions India is asking."],
  ["What do we promise our readers?",
   "That every number on this site is checked, every story is written by our Desk, and nothing is invented to fill a gap. If we don't know it, we say so — \"Not published\" — until we do. And if we ever get something wrong, we correct it openly."],
  ["Where are we going?",
   "We are building toward a sporting nation — from the grassroots to LA 2028, Ahmedabad 2030 and India's 2036 Olympic bid. The goal is simple: make sport a way of life in India, and give every Indian athlete a stage."],
];

describe("v1.4.148 — PATCH_NOTES stays cumulative", () => {
  it("keeps the v1.4.148 header in history", () => {
    const notes = NOTES();
    expect(notes).toContain("# PATCH NOTES — v1.4.148 (on v1.4.147)");
    expect(notes).toContain("# PATCH NOTES — v1.4.147 (on v1.4.146)");
    expect(notes).toContain("# PATCH NOTES — v1.4.146 (on v1.4.145)");
  });

  it("records the brand set, the newsletter cleanup, and that there is no v1.4.143", () => {
    const notes = NOTES();
    expect(notes).toContain("brand set");
    expect(notes).toContain("demo newsletter");
    expect(notes).toContain("v1.4.143");
  });
});

describe("v1.4.148 — the 8 brand questions, verbatim", () => {
  it("replaces FAQS with exactly the approved brand set", () => {
    expect(FAQS).toHaveLength(8);
    expect(FAQS).toEqual(BRAND);
  });

  it("carries the same 8 questions in content.json, not just the export", () => {
    const raw = JSON.parse(read("client/src/data/content.json")) as { FAQS: [string, string][] };
    expect(raw.FAQS).toHaveLength(8);
    expect(raw.FAQS).toEqual(BRAND);
  });

  it("drops every stale question from the old set", () => {
    const qs = FAQS.map(([q]) => q);
    expect(qs).not.toContain("How many medals did India win at the last Asian Games (Hangzhou 2022)?");
    expect(qs).not.toContain("How many medals did India win at the last Commonwealth Games (Birmingham 2022)?");
    expect(qs).not.toContain("When is the Glasgow 2026 Commonwealth Games?");
    expect(qs).not.toContain("Is the newsletter live?");
    expect(qs).not.toContain("When is the next Asian Games?");
    expect(qs).not.toContain("Where do the numbers come from?");
    expect(qs).not.toContain("Can I use the site in Hindi or Gujarati?");
    const answers = FAQS.map(([, a]) => a).join(" ");
    expect(answers).not.toContain("61 medals");
    expect(answers).not.toContain("Hangzhou 2022");
  });
});

describe("v1.4.148 — stale demo newsletter text is gone", () => {
  it("no demo newsletter copy remains in the data layer", () => {
    const content = read("client/src/data/content.json");
    expect(content).not.toContain("demo saves");
    expect(content).not.toContain("on your own device only");
    const index = read("client/src/data/index.ts");
    expect(index).not.toContain("demo saves");
    expect(index).not.toContain("Is the newsletter live?");
    expect(index).not.toContain("stored on our server and used only for the Momentum briefing");
  });
});

describe("v1.4.148 — FAQPage JSON-LD and the weekly set", () => {
  it("serves the 8 brand questions in the /faq FAQPage JSON-LD", () => {
    const s = seoFor("/faq");
    const faq = jsonldOf(s, "FAQPage")[0] as Record<string, unknown>;
    expect(faq).toBeDefined();
    const entities = (faq.mainEntity ?? []) as { name: string; acceptedAnswer: { text: string } }[];
    // v1.4.189 §189.0 item 6: the weekly Desk set left the JSON-LD —
    // exactly the 8 standing FAQs remain.
    expect(entities).toHaveLength(FAQS.length);
    expect(entities).toHaveLength(8);
    for (const [q, a] of BRAND) {
      const hit = entities.find((e) => e.name === q);
      expect(hit).toBeDefined();
      expect(hit!.acceptedAnswer.text).toBe(a);
    }
  });

  it("leaves the weekly 50-question Desk set untouched", () => {
    expect(QA_QUESTIONS).toHaveLength(50);
    expect(QA_QUESTIONS.some((item) => item.q === "How many medals did India win at Glasgow 2026?")).toBe(true);
  });

  it("keeps the /faq About section rendering FAQS verbatim", () => {
    const src = read("client/src/pages/explore.tsx");
    expect(src).toContain("About Momentum India");
    expect(src).toContain("FAQS.map(([q, a], i)");
    expect(src).toContain("<FaqAnswer a={a} />");
  });
});
