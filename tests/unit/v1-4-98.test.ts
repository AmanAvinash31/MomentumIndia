/**
 * Sports Desk Q&A weekly port tests (v1.4.98) — the approved
 * sports-desk-q-a-weekly-preview (rewritten ~01:58 SGT 23 Nov 2026)
 * ported onto the /faq page.
 *
 * Port rule (binding): port exactly what the preview shows — the 50
 * trending questions with original 4–5 sentence Desk answers (no
 * external source lines), paginated 10/page, live search + category
 * chips, the 8 standing site FAQs in "About Momentum India", and the
 * footer attribution. The preview's "Preview" tag and "not the live
 * site" wording are NOT ported. (v1.4.145 removed the preview's
 * weekly-set mechanics section at Aman's instruction — see below.)
 *
 * v1.4.142 swapped the set: the pins below now track the 29 Nov 2026
 * set (refreshed 30 Nov ~02:05 SGT after the Syed Modi finals and the
 * Qatar GP — see PATCH_NOTES.md §142.1). The 22 Nov set is superseded;
 * the FIFA-final and T20-final questions are gone from this week's
 * rotation, so those two pins were dropped, not fudged.
 *
 * Standing facts pinned here:
 * - 50 questions, ids 1–50, categories Cricket 13 / Badminton 9 /
 *   Hockey 3 / Football 2 / Formula 1 4 / Chess 4 / Boxing 2 /
 *   Olympics 7 / Games & History 6; every answer exactly 5 sentences
 *   (counted with a counter that does NOT split on initials like
 *   "P. V. Sindhu" / "P. T. Usha", "No. 5" or "4.30" — a naive
 *   splitter miscounts exactly the 11 answers 5, 15, 17, 18, 20, 21,
 *   41, 42, 43, 44, 48, and those are NOT fixed by cutting sentences).
 * - Flagged answers are kept as written (Q14–Q17 Syed Modi finals;
 *   Q28 corrected 2026 championship points; Q30 rewritten — Norris
 *   did NOT win the title; Q31 finale + Mercedes constructors;
 *   Q39/Q40 state the open 864-vs-863 / 602-vs-603 discrepancies;
 *   Q41 uses the site's 155 near misses → 1,662; Q49 keeps the
 *   Pritchard nuance).
 * - The Sunday 6am job is DRAFT-for-approval: it prepares each week's
 *   set and pings Aman; it does NOT auto-publish. (v1.4.142) an
 *   approved set is pushed through the admin panel and the page falls
 *   back to the code set if the database is ever wiped. The
 *   mechanics section that said so on the page was removed in
 *   v1.4.145 (Aman, 30 Nov 2026); the facts stay pinned in
 *   PATCH_NOTES.md §98 and §142.
 * - The 8 About FAQs are the approved brand set (v1.4.148, Aman
 *   30 Nov 2026) in content.json FAQS, verbatim; the FAQPage JSON-LD
 *   stays on those 8. The old set's Birmingham 61 answer is gone
 *   with it — the 60-vs-61 question no longer appears on the page.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");

const QA_DATA = () => read("client/src/data/qa-weekly.ts");
const EXPLORE = () => read("client/src/pages/explore.tsx");
const QA_CSS = () => read("client/src/pages/qa-weekly.css");
const SEO = () => read("client/src/lib/seo.ts");
const NOTES = () => read("PATCH_NOTES.md");

/** Sentence counter that does not split on initials ("P. V. Sindhu",
 *  "P. T. Usha") or "No. 5" or decimal times ("4.30") — a naive split
 *  on ". " miscounts 11 answers. */
function countSentences(a: string): number {
  const cleaned = a
    .replace(/\b(?:[A-Z]\.\s*){2,}/g, (m) => m.replace(/[. ]/g, ""))
    .replace(/\bNo\.\s*(?=\d)/g, "No ")
    .replace(/\b(\d)\.(\d)/g, "$1$2");
  return (cleaned.match(/[.!?](?=\s|$)/g) ?? []).length;
}

function naiveCount(a: string): number {
  return a.split(/(?<=[.!?])\s+/).filter(Boolean).length;
}

interface QaQuestion { id: number; category: string; q: string; a: string }

function parseQuestions(): QaQuestion[] {
  const src = QA_DATA();
  const objs = [...src.matchAll(/\{ id: (\d+), category: ("(?:[^"\\]|\\.)*"), q: ("(?:[^"\\]|\\.)*"), a: ("(?:[^"\\]|\\.)*") \}/g)];
  return objs.map((m) => ({
    id: Number(m[1]),
    category: JSON.parse(m[2]),
    q: JSON.parse(m[3]),
    a: JSON.parse(m[4]),
  }));
}

describe("v1.4.98 — Q&A weekly data (qa-weekly.ts)", () => {
  it("has 50 questions, ids 1–50, with the 29 Nov set's category counts", () => {
    const qs = parseQuestions();
    expect(qs).toHaveLength(50);
    expect(qs.map((q) => q.id)).toEqual(Array.from({ length: 50 }, (_, i) => i + 1));
    const counts = new Map<string, number>();
    for (const q of qs) counts.set(q.category, (counts.get(q.category) ?? 0) + 1);
    expect(Object.fromEntries(counts)).toEqual({
      Cricket: 13,
      Badminton: 9,
      Hockey: 3,
      Football: 2,
      "Formula 1": 4,
      Chess: 4,
      Boxing: 2,
      Olympics: 7,
      "Games & History": 6,
    });
  });

  it("carries the week metadata: weekOf 2026-11-29, next update Sun 6 Dec 2026 6am IST, perPage 10", () => {
    const src = QA_DATA();
    expect(src).toContain('QA_WEEK_OF = "2026-11-29"');
    expect(src).toContain('QA_WEEK_LABEL = "Week of Sunday 29 November 2026"');
    expect(src).toContain('QA_NEXT_REFRESH = "2026-12-06T06:00:00+05:30"');
    expect(src).toContain("QA_PER_PAGE = 10");
  });

  it("has no source fields anywhere in the data", () => {
    const qs = parseQuestions();
    expect(qs.every((q) => Object.keys(q).sort().join(",") === "a,category,id,q")).toBe(true);
    expect(QA_DATA()).not.toMatch(/^\s*source:/m);
  });

  it("every answer is exactly 5 sentences (proper counter, not the naive splitter)", () => {
    const qs = parseQuestions();
    const bad = qs.filter((q) => countSentences(q.a) !== 5);
    expect(bad.map((q) => q.id)).toEqual([]);
    // The naive splitter miscounts exactly the 11 answers with initials
    // / "No. 5" / "4.30" — proof the answers were NOT cut to satisfy a
    // bad count.
    const naiveBad = qs.filter((q) => naiveCount(q.a) !== 5).map((q) => q.id);
    expect(naiveBad).toEqual([5, 15, 17, 18, 20, 21, 41, 42, 43, 44, 48]);
  });

  it("keeps the flagged answers as written", () => {
    const qs = parseQuestions();
    const byId = new Map(qs.map((q) => [q.id, q]));
    // Q14–Q17 Syed Modi finals — refreshed 30 Nov after the finals.
    expect(byId.get(14)!.a).toContain("In Sunday's final she lost to Thailand's Supanida Katethong 11-21, 21-12, 21-15");
    expect(byId.get(15)!.a).toContain("Tanvi Sharma played Thailand's Supanida Katethong in the women's singles final of the Syed Modi International on Sunday 29 November, and lost 11-21, 21-12, 21-15");
    expect(byId.get(16)!.a).toContain("lost 24-22, 12-21, 19-21");
    expect(byId.get(16)!.a).toContain("end the Indians' bid for a third straight Syed Modi title");
    expect(byId.get(17)!.a).toContain("Arnaud Merklé won the men's singles final of the Syed Modi International on Sunday, beating Indonesia's Richie Duta Richardo 21-15, 21-17 in 59 minutes");
    // Q28 sprint — result kept, championship points CORRECTED to the
    // verified 2026 standings (the approved set carried real-2025 numbers).
    expect(byId.get(28)!.a).toContain("Oscar Piastri won the Qatar Grand Prix sprint race in Doha on Saturday");
    expect(byId.get(28)!.a).toContain("Kimi Antonelli leads the championship on 402 points, with Verstappen on 304 and Norris on 264");
    // Q30 title — FULLY REWRITTEN: Norris did NOT win the title in Qatar.
    expect(byId.get(30)!.a).toContain("No, Lando Norris did not win the Formula 1 title in Qatar");
    expect(byId.get(30)!.a).toContain("Antonelli is the 2026 world champion");
    expect(byId.get(30)!.a).toContain("Norris ends the Qatar weekend fifth in the standings on 274 points");
    // Q31 finale — title decided, constructors Mercedes not McLaren.
    expect(byId.get(31)!.a).toContain("The drivers' title is already decided, with Kimi Antonelli the 2026 world champion");
    expect(byId.get(31)!.a).toContain("Mercedes have already won the constructors' championship, leading Ferrari by 149 points");
    // Q39/Q40 state the open one-medal discrepancies honestly.
    expect(byId.get(39)!.a).toContain("some other tables list 863");
    expect(byId.get(40)!.a).toContain("some post-Glasgow Indian sources list 603");
    // Q41 uses the site's 155 near misses → 1,662.
    expect(byId.get(41)!.a).toContain("155 fourth-place finishes");
    expect(byId.get(41)!.a).toContain("1,662");
    // Q49 keeps the Pritchard nationality nuance.
    expect(byId.get(49)!.a).toContain("His nationality is contested");
  });
});

describe("v1.4.98 — /faq page (explore.tsx Faq)", () => {
  it("renders the preview hero copy exactly", () => {
    const src = EXPLORE();
    expect(src).toContain("Momentum India · Sports Desk");
    expect(src).toContain("Sports Desk Q");
    expect(src).toContain("Your questions, answered by the Desk — the 50 sports questions India is asking this week.");
    expect(src).toContain("Updated every Sunday at 6am IST");
    expect(src).toContain("{activeWeekLabel}");
    // v1.4.188 (A): "Next update" is computed from the visitor's date
    // so it can never go stale — resolveQaNextRefresh rolls the stored
    // date forward to the next Sunday 6am IST once it has passed.
    expect(src).toContain("formatQaNextUpdate(resolveQaNextRefresh(activeNextRefresh))");
  });

  it("has the exact search placeholder and a clear button that resets everything", () => {
    const src = EXPLORE();
    expect(src).toContain("Search the 50 questions — try “Dhoni”, “medals”, “auction”…");
    expect(src).toContain('aria-label="Search questions"');
    expect(src).toContain('aria-label="Clear search"');
    expect(src).toContain("resetAll(); searchRef.current?.focus()");
  });

  it("has all 10 category chips with live counts, and search/category reset to page 1 and close the open item", () => {
    const src = EXPLORE();
    expect(src).toContain('QA_CATEGORIES');
    expect(src).toContain('aria-label="Filter by category"');
    expect(src).toContain('aria-pressed={category === c}');
    expect(src).toContain("setPage(1); setOpenId(null)");
    expect(src).toContain('data-testid={`qa-chip-${qaChipSlug(c)}`}');
    expect(src).toContain('Chess: "chess"');
    expect(src).toContain('Boxing: "boxing"');
  });

  it("paginates 10 per page with a pager that hides on a single page", () => {
    const src = EXPLORE();
    expect(src).toContain("QA_PER_PAGE");
    expect(src).toContain('aria-label="Question pages"');
    expect(src).toContain("totalPages > 1");
    expect(src).toContain("‹ Prev");
    expect(src).toContain("Next ›");
    expect(src).toContain('aria-current={p === safePage ? "page" : undefined}');
  });

  it("shows the list head and showing line, switching to 'Matching questions' when filtered", () => {
    const src = EXPLORE();
    expect(src).toContain('"Matching questions"');
    expect(src).toContain('"This week\'s 50"');
    expect(src).toContain("Showing ${start + 1}–${showingEnd} of ${filtered.length}");
    expect(src).toContain("Showing 0 of 0");
  });

  it("has the empty state with the exact copy and reset button", () => {
    const src = EXPLORE();
    expect(src).toContain("No questions match that search.");
    expect(src).toContain("Try a shorter keyword, or clear the search and filters to see the full set of 50.");
    expect(src).toContain("Show all 50 questions");
  });

  it("keeps the weekly accordion single-open and the About accordion multi-open", () => {
    const src = EXPLORE();
    expect(src).toContain("setOpenId(open ? null : item.id)");
    expect(src).toContain("toggleAbout");
    expect(src).toContain("new Set([0])");
    expect(src).toContain("data-testid={`qa-about-${i}`}");
  });

  it("renders the About section from the existing FAQS (verbatim) with the link rendering kept", () => {
    const src = EXPLORE();
    expect(src).toContain("About Momentum India");
    expect(src).toContain("The standing questions about the site itself — these don’t change with the weekly set.");
    expect(src).toContain("FAQS.map(([q, a], i)");
    expect(src).toContain("<FaqAnswer a={a} />");
  });

  it("no longer has the weekly-set mechanics section (removed in v1.4.145)", () => {
    const src = EXPLORE();
    expect(src).not.toContain("How this works");
    expect(src).not.toContain("qa-how");
    expect(src).not.toContain("codeSample");
    expect(src).not.toContain("qa-code");
    expect(src).not.toContain("The whole page runs off one weekly set");
    expect(src).not.toContain("Nothing is edited in place");
    // The rest of the page is untouched: questions, pager, About.
    expect(src).toContain("This week's 50");
    expect(src).toContain("qa-pager");
    expect(src).toContain("About Momentum India");
  });

  it("has the live footer attribution and NO preview-only wording", () => {
    const src = EXPLORE();
    expect(src).toContain("All answers are written by the");
    expect(src).toContain("Momentum India Desk");
    expect(src).not.toContain("Preview only");
    expect(src).not.toContain("not the live site");
  });

  it("imports the Q&A stylesheet and data", () => {
    const src = EXPLORE();
    expect(src).toContain('import "./qa-weekly.css"');
    expect(src).toContain('from "@/data/qa-weekly"');
  });
});

describe("v1.4.98 — Q&A stylesheet (qa-weekly.css)", () => {
  it("carries the preview palette, slanted chips/pills, and the sticky toolbar below the site header", () => {
    const css = QA_CSS();
    expect(css).toContain("--qa-navy: #081226");
    expect(css).toContain("--qa-saffron: #f26a1b");
    expect(css).toContain("--qa-gold: #e9a13b");
    expect(css).toContain("--qa-bg: #f4efe7");
    expect(css).toContain("clip-path: polygon(8px 0, 100% 0");
    expect(css).toContain("position: sticky");
    // Measured header heights: 63px desktop, 103px mobile (≤700px,
    // header wraps to two rows). A smaller top slides the toolbar
    // under the header; a larger one leaves scrolling content showing.
    expect(css).toContain("top: 63px");
    expect(css).toContain("top: 103px");
    expect(css).toContain("grid-template-rows: 0fr");
    expect(css).toContain("grid-template-rows: 1fr");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
  });

  it("gives the page a page-scoped navy body (white-stripe fix) for the page-to-footer gap", () => {
    const css = QA_CSS();
    expect(css).toContain("body.faq-page");
    expect(css).toContain("background-color: #081226");
    const src = EXPLORE();
    expect(src).toContain('document.body.classList.add("faq-page")');
    expect(src).toContain('document.body.classList.remove("faq-page")');
  });
});

describe("v1.4.98 — SEO and weekly job", () => {
  it("updates the /faq meta to the Sports Desk Q&A and keeps the FAQPage JSON-LD on the 8 site FAQs", () => {
    const seo = SEO();
    // v1.4.144 rewrote the /faq title and description (approved,
    // 30 Nov 2026) and extended the FAQPage to the 8 standing FAQs
    // AND the 50 weekly Desk questions — the 1.4.98 title is
    // superseded, the Sunday refresh and the standing set stay.
    // v1.4.189: the weekly Desk set left the FAQPage JSON-LD — exactly
    // the 8 standing FAQs remain.
    expect(seo).toContain('"/faq": { t: "Indian sports questions, answered: cricket, badminton, hockey, F1, chess and the Olympics"');
    expect(seo).toContain("Refreshed every Sunday at 6am IST");
    expect(seo).toContain("...FAQS.map(([q, ans])");
    expect(seo).not.toContain("...QA_QUESTIONS.map((item)");
  });

  it("documents the Sunday 6am cron job (draft-for-approval, no auto-publish) in PATCH_NOTES §98", () => {
    const notes = NOTES();
    expect(notes).toContain("98");
    expect(notes).toContain("sports-desk-qa-weekly");
    expect(notes).toContain("Sunday 6am IST");
    expect(notes).toContain("Asia/Kolkata");
    expect(notes).toContain("Sun 2026-11-29 06:00:00 IST");
    expect(notes).toContain("draft");
    expect(notes).toContain("does NOT auto-publish");
  });
});
