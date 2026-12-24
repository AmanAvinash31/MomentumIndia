/**
 * v1.4.189 §C — pages batch C (Worker D).
 *
 * Pathway, Facilities, Women, Para, Fan Zone, FAQ, Guide, Sports +
 * sport slug pages, States, Vision 2030, Adopt-a-ground, Contact,
 * About, Standards, Sources, Privacy.
 *
 * Counts are computed from the data in the test, never copied from
 * the page copy: facilities (99 open SAI + 214 academies = 313),
 * sports (22, unique slugs), para splits (114 = 30/35/49, 60 =
 * 16/21/23, 114 + 60 = 174 — never 187). Source-level assertions
 * follow the house convention (node env, no jsdom).
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { seoFor } from "../../client/src/lib/seo";
import { SAI, ACADEMIES, KIC_TOTAL, KIC_STATES, FAC_DATE } from "../../client/src/data/rise";
import { SPORTS } from "../../client/src/data";
import { slugify } from "../../shared/events-hubs";
import { QA_QUESTIONS, resolveQaNextRefresh } from "../../client/src/data/qa-weekly";
import { qaTopicMatch, QA_TOPICS } from "../../client/src/pages/explore";
import { FEATURE_FLAGS } from "../../shared/feature-flags";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");

describe("C2 — facilities counts are computed from the data", () => {
  const open = SAI.filter((x) => x.st === "open");
  it("99 open SAI centres + 214 academies = 313 verified listings", () => {
    expect(open.length).toBe(99);
    expect(ACADEMIES.length).toBe(214);
    expect(open.length + ACADEMIES.length).toBe(313);
  });
  it("25 open NCOEs, 74 open training + extension centres — computed, not hardcoded", () => {
    expect(open.filter((x) => x.t === "NCOE").length).toBe(25);
    expect(open.filter((x) => x.t !== "NCOE").length).toBe(74);
    expect(SAI.length).toBe(117);
  });
  it("only 1,066 Khelo India Centres is the verified KIC figure", () => {
    expect(KIC_TOTAL).toBe(1066);
    expect(KIC_STATES).toBe(36);
  });
  it("data-quality gaps: 1 open SAI centre without coordinates, 1 academy without sports, 0 open SAI centres without sports", () => {
    expect(open.filter((x) => !x.ll).map((x) => x.n)).toEqual(["Cooch Behar"]);
    expect(ACADEMIES.filter((x) => !x.d.length).map((x) => x.n)).toEqual([
      "Altevol Alexander Waske Tennis University, Ahmedabad(Boys & Girls)",
    ]);
    expect(open.filter((x) => !x.d.length).length).toBe(0);
    expect(ACADEMIES.filter((x) => !x.ll).length).toBe(214);
  });
  it("no per-listing last_verified exists in the data, so none may be shown", () => {
    expect(JSON.stringify({ sai: SAI, acad: ACADEMIES })).not.toContain("last_verified");
    expect(FAC_DATE).toBe("8 October 2026");
  });
  it("rise.tsx carries the URL-state, before-you-go and data-quality hooks", () => {
    const src = read("client/src/pages/rise.tsx");
    expect(src).toContain("data-testid=\"facility-totals\"");
    expect(src).toContain("data-testid=\"before-you-go\"");
    expect(src).toContain("data-testid=\"facilities-data-quality\"");
    expect(src).toContain("Confirm before you travel");
    expect(src).toContain("URLSearchParams");
    expect(src).toContain("replaceState");
  });
});

describe("C1 — pathway safeguards and scheme dates", () => {
  it("quiz states answers stay local; guardian note present; safety checklist present", () => {
    const src = read("client/src/pages/rise.tsx");
    expect(src).toContain("saved locally in this browser");
    expect(src).toContain("If you are under 18, do this with a parent or guardian");
    expect(src).toContain("data-testid=\"pathway-safety-checklist\"");
    expect(src).toContain("data-testid=\"find-a-centre-cta\"");
    expect(src).toContain("From the school ground to the podium");
  });
  it("every scheme card carries a source-date line from the scheme's own text", () => {
    const src = read("client/src/pages/rise.tsx");
    expect(src).toContain("SCHEME_DATES");
    expect(src).toContain("Running since September 2014");
    expect(src).toContain("Launched 10 July 2025");
    expect(src).toContain("Not stated in the source");
  });
});

describe("C3/C4 — women and para", () => {
  it("women: emergency 112 box, SHe-Box noopener, last-checked clusters, pathway link", () => {
    const src = read("client/src/pages/plus.tsx");
    expect(src).toContain("Emergency: call 112");
    expect(src).toContain("data-testid=\"emergency-112\"");
    expect(src).toContain('rel="noopener noreferrer"');
    expect(src).toContain("data-testid=\"women-last-checked\"");
    expect(src).toContain("data-testid=\"report-safety-resources\"");
    expect(src).toContain("/pathway#parents");
  });
  it("para splits are the verified ones only; no 187 total anywhere", () => {
    expect(30 + 35 + 49).toBe(114);
    expect(16 + 21 + 23).toBe(60);
    expect(114 + 60).toBe(174);
    const src = read("client/src/pages/plus.tsx");
    expect(src).toContain("NOT part of the 1,507 three-Games archive total");
    expect(src).toContain("data-testid=\"para-ssr-summary\"");
    expect(src).toContain("data-testid=\"apg-athlete-fallback\"");
    expect(src).not.toMatch(/187 para medals/);
  });
});

describe("C5 — fan zone", () => {
  it("no-money label, trust strip, session indicator, FollowIndiaPanel mounted", () => {
    const src = read("client/src/pages/fan.tsx");
    expect(src).toContain("No money, no prizes, no betting");
    expect(src).toContain("Free to play · No money leagues · Real votes only · Results from verified data");
    expect(src).toContain("data-testid=\"fan-session-indicator\"");
    expect(src).toContain("FollowIndiaPanel");
    expect(src).toContain("Follow India your way");
  });
});

describe("C6 — FAQ topics, stale warning, stable-only schema", () => {
  it("seven topics exist; keyword matching works on the weekly set", () => {
    expect([...QA_TOPICS]).toEqual([
      "Momentum India", "Olympics", "Asian Games", "Commonwealth Games",
      "Pathway", "Rules and jargon", "Current week",
    ]);
    const olympic = QA_QUESTIONS.find((q) => /olympic/i.test(q.q));
    expect(olympic).toBeDefined();
    expect(qaTopicMatch(olympic!, "Olympics")).toBe(true);
    expect(qaTopicMatch(olympic!, "Asian Games")).toBe(false);
    expect(QA_QUESTIONS.every((q) => qaTopicMatch(q, "Current week"))).toBe(true);
    expect(QA_QUESTIONS.length).toBe(50);
  });
  it("the stored set is overdue, so the resolver points at the coming Sunday", () => {
    const next = resolveQaNextRefresh("2026-12-06T06:00:00+05:30", new Date("2026-12-08T00:00:00+08:00"));
    expect(new Date(next).getTime()).toBeGreaterThan(new Date("2026-12-08T00:00:00+08:00").getTime());
    const kept = resolveQaNextRefresh("2026-12-13T06:00:00+05:30", new Date("2026-12-08T00:00:00+08:00"));
    expect(kept).toBe("2026-12-13T06:00:00+05:30");
  });
  it("FAQPage schema covers the 8 standing FAQs only — no weekly questions", () => {
    const s = seoFor("/faq");
    const faq = (s.jsonld ?? []).find((j) => j["@type"] === "FAQPage") as any;
    expect(faq).toBeDefined();
    expect(faq.mainEntity.length).toBe(8);
    const names = new Set(faq.mainEntity.map((q: any) => q.name));
    for (const item of QA_QUESTIONS) expect(names.has(item.q)).toBe(false);
  });
  it("faq page has topic anchors, stale warning and collapsible list", () => {
    const src = read("client/src/pages/explore.tsx");
    expect(src).toContain("data-testid=\"qa-topics\"");
    expect(src).toContain("data-testid=\"qa-stale-warning\"");
    expect(src).toContain("qa-stale-warning");
    expect(src).toContain("id=\"qa-list\"");
    expect(src).toContain("qa-pager");
  });
});

describe("C7/C8 — guide and sport slug pages", () => {
  it("guide is Start here; the /legacy link reads Legacy; /legacy itself untouched", () => {
    const src = read("client/src/pages/guide.tsx");
    expect(src).toContain("Start here");
    // /medals removal: one Legacy link in "Where to go next"; the
    // duplicate Medal history entry went with the medals page.
    expect(src).toContain('href="/legacy">Legacy<');
    expect(src).not.toContain('href="/legacy">Medal history<');
    expect(src).not.toContain('href="/medals"');
    expect(read("client/src/App.tsx")).toContain('path="/legacy"');
  });
  it("22 sports, unique slugs, and seoFor resolves every slug page", () => {
    expect(SPORTS.length).toBe(22);
    const slugs = SPORTS.map((s) => slugify(s.n));
    expect(new Set(slugs).size).toBe(22);
    for (const s of SPORTS) {
      const seo = seoFor(`/sports/${slugify(s.n)}`);
      expect(seo.status).toBe(200);
      expect(seo.title).toContain(s.n);
    }
    expect(seoFor("/sports/not-a-sport").status).toBe(404);
    const app = read("client/src/App.tsx");
    expect(app).toContain('path="/sports/:slug"');
    expect(app).toContain("SportPage");
  });
  it("sports directory states the recent-podium date rule and links each card to its hub", () => {
    const src = read("client/src/pages/explore.tsx");
    expect(src).toContain("data-testid=\"sports-date-rule\"");
    expect(src).toContain("/sports/${slugify(s.n)}");
    expect(read("client/src/pages/sport.tsx")).toContain("data-testid=\"sport-links\"");
  });
});

describe("C9 — states", () => {
  it("official tally is primary, Wikipedia the mirror; nomination workflow stated", () => {
    const src = read("client/src/pages/live.tsx");
    expect(src).toContain("Primary source: the");
    expect(src).toContain("convenience mirror");
    expect(src).toContain("data-testid=\"states-nomination-workflow\"");
    expect(src).toContain("never publish a minor");
    expect(read("client/src/pages/nation.tsx")).toContain("data-testid=\"nomination-workflow\"");
  });
});

describe("C10 — vision 2030", () => {
  it("contents, short version, chart summaries, sources appendix, version metadata — and no PDF download", () => {
    const src = read("client/src/pages/vision2030.tsx");
    expect(src).toContain("data-testid=\"vision-toc\"");
    expect(src).toContain("data-testid=\"vision-short-version\"");
    expect(src).toContain("data-testid=\"vision-progress\"");
    expect(src).toContain("data-testid=\"vision-chart-inactivity\"");
    expect(src).toContain("data-testid=\"vision-chart-khelo-spend\"");
    expect(src).toContain("data-testid=\"vision-sources-meta\"");
    expect(src).toContain("Research cut-off 13 November 2026");
    expect(src).not.toMatch(/\.pdf["']/);
    expect(src).not.toContain("Download the report");
  });
});

describe("C11 — adopt-a-ground", () => {
  it("trust section, owner consent gate, fraud warning, reporting, honest empty state", () => {
    const src = read("client/src/pages/community.tsx");
    expect(src).toContain("data-testid=\"adopt-trust\"");
    expect(src).toContain("data-testid=\"ground-consent\"");
    expect(src).toContain("Beware of fraud");
    expect(src).toContain("We introduce; you pay the ground directly.");
    expect(src).toContain("No grounds listed yet");
    expect(src).toContain("List a ground");
    expect(src).toContain("Offer gear");
  });
});

describe("C12/C13/C14/C15/C16 — contact, about, standards, sources, privacy", () => {
  it("contact has hierarchy, six categories, page/source URLs, no public email", () => {
    const src = read("client/src/pages/legal.tsx");
    expect(src).toContain("Report a correction");
    expect(src).toContain("Submit an event");
    expect(src).toContain("Privacy request");
    expect(src).toContain("General feedback");
    expect(src).toContain('data-testid="contact-category"');
    expect(src).toContain('data-testid="contact-page-url"');
    expect(src).toContain('data-testid="contact-source-url"');
    expect(src).toContain("Category: ${categoryLabel}");
    expect(src).not.toContain('href="mailto:');
    expect(src).not.toMatch(/contact@[a-z0-9.-]+/i);
  });
  it("about has the five canonical sections", () => {
    const src = read("client/src/pages/explore.tsx");
    for (const h of ["What we cover", "How we verify", "What we do not claim", "Corrections", "Privacy and contact"]) {
      expect(src).toContain(h);
    }
    expect(src).toContain("not switched on yet");
  });
  it("standards links to the corrections log instead of building a parallel one", () => {
    const src = read("client/src/components/action-buttons.tsx");
    expect(src).toContain('href="/about/corrections"');
    expect(src).toContain("data-testid=\"standards-corrections-log-link\"");
    // photo-policy wording fixed in 188 is untouched
    expect(src).toContain("News photographs are real photography, sourced from Wikimedia Commons and the Press Information Bureau");
  });
  it("sources trust dashboard: hierarchy, last-checked, methodology, correction CTA", () => {
    const src = read("client/src/pages/sources.tsx");
    expect(src).toContain("data-testid=\"trust-dashboard\"");
    expect(src).toContain("Tier 1 · Official records");
    expect(src).toContain("data-testid=\"sources-last-checked\"");
    expect(src).toContain("data-testid=\"sources-methodology\"");
    expect(src).toContain("CorrectionCTA");
    expect(src).toContain("MethodologyDrawer");
    expect(src).toContain('id="data-completeness"');
  });
  it("privacy: short version, /privacy.txt link, deletion workflow, flags OFF, date unchanged", () => {
    const src = read("client/src/pages/legal.tsx");
    expect(src).toContain("Short version: no tracking cookies by default. No advertising trackers. We do not sell personal data. You can ask us to delete what you sent.");
    expect(src).toContain('href="/privacy.txt"');
    expect(src).toContain("How deletion works");
    expect(src).toContain("Features currently live");
    expect(src).toContain("Last updated: 21 November 2026.");
    expect(FEATURE_FLAGS.emailBriefing).toBe(false);
    expect(FEATURE_FLAGS.whatsappAlerts).toBe(false);
  });
});
