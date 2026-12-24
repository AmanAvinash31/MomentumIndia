/**
 * Sports Desk Q&A v1.4.142 — the 29 Nov 2026 weekly set + the panel route.
 *
 * Scope A: the 29 Nov set (refreshed 30 Nov ~02:05 SGT after the Syed
 * Modi finals and the Qatar GP) replaces the 22 Nov set in
 * client/src/data/qa-weekly.ts, ported exactly from
 * ~/workspace/sports-desk-qa-weekly/qa-2026-11-29-refreshed.json.
 *
 * Scope B: the panel route — new `qa_sets` DB table (one row per weekly
 * set, single active set), POST /api/admin/qa-submit behind
 * requireAdmin, public GET /api/qa-weekly, boot seed from the code set,
 * and the /faq page reading the DB set with the code set as fallback so
 * a wiped DB can never blank the page. No admin UI form in this patch.
 *
 * Flagged for Aman at handover (PATCH_NOTES §142.1): the Q28/Q30/Q31
 * corrections — championship points, the title, the constructors —
 * were NOT in the original approved set; the approved set carried the
 * wrong 2025 points, a McLaren constructors win, and a title question
 * written before the race.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { validateQaSet, countQaSentences } from "../../server/qa-sets";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");

const QA_DATA = () => read("client/src/data/qa-weekly.ts");
const SEED = () => JSON.parse(read("server/data/qa-weekly-seed.json"));
const STORAGE = () => read("server/storage.ts");
const ROUTES = () => read("server/routes-desk.ts"); // v1.4.185 B3: the Q&A routes moved from routes.ts into routes-desk.ts; routes.ts is now a thin orchestrator.
const VALIDATOR = () => read("server/qa-sets.ts");
const EXPLORE = () => read("client/src/pages/explore.tsx");
const NOTES = () => read("PATCH_NOTES.md");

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

describe("v1.4.142 — PATCH_NOTES stays cumulative", () => {
  it("starts with the v1.4.142 header and keeps v1.4.141 in history", () => {
    const notes = NOTES();
    // v1.4.144: the 144 section now prepends, so 142 is history, not the top.
    expect(notes).toContain("# PATCH NOTES — v1.4.142 (on v1.4.141)");
    expect(notes).toContain("# PATCH NOTES — v1.4.141 (on v1.4.140)");
    expect(notes).toContain("Base: `v1.4.141-full.zip`, md5 `bb3d11dab824e76368dc065cb4e32944`");
  });

  it("records the Q28/Q30/Q31 corrections as a flag for Aman", () => {
    const notes = NOTES();
    expect(notes).toContain("FLAG FOR AMAN AT HANDOVER");
    expect(notes).toContain("Antonelli leads\n  on 402, Verstappen 304, Norris 264");
    expect(notes).toContain("Norris did NOT win the title");
    expect(notes).toContain("Mercedes have already won (666 pts, leading Ferrari by 149)");
  });
});

describe("v1.4.142 — the 29 Nov set (Scope A)", () => {
  it("is the refreshed set: 50 questions, ids 1–50, weekOf 2026-11-29, next refresh 6 Dec", () => {
    const qs = parseQuestions();
    expect(qs).toHaveLength(50);
    expect(qs.map((q) => q.id)).toEqual(Array.from({ length: 50 }, (_, i) => i + 1));
    expect(QA_DATA()).toContain('QA_WEEK_OF = "2026-11-29"');
    expect(QA_DATA()).toContain('QA_WEEK_LABEL = "Week of Sunday 29 November 2026"');
    expect(QA_DATA()).toContain('QA_NEXT_REFRESH = "2026-12-06T06:00:00+05:30"');
    expect(QA_DATA()).toContain("QA_PER_PAGE = 10");
    // Chess and Boxing join the categories this week.
    expect(QA_DATA()).toContain('"Chess", "Boxing"');
  });

  it("has no links and no source lines in any question or answer", () => {
    const qs = parseQuestions();
    expect(qs.every((q) => !/https?:\/\//.test(q.q) && !/https?:\/\//.test(q.a))).toBe(true);
    expect(qs.every((q) => !/(^|\n)\s*source\s*:/i.test(q.a))).toBe(true);
  });

  it("carries the refreshed finals results (Q14–Q17)", () => {
    const byId = new Map(parseQuestions().map((q) => [q.id, q]));
    expect(byId.get(14)!.a).toContain("lost to Thailand's Supanida Katethong 11-21, 21-12, 21-15");
    expect(byId.get(16)!.a).toContain("bid for a third straight Syed Modi title");
    expect(byId.get(17)!.a).toContain("21-15, 21-17 in 59 minutes");
  });

  it("carries the corrected F1 standings (Q28/Q30/Q31), not the approved set's errors", () => {
    const byId = new Map(parseQuestions().map((q) => [q.id, q]));
    // The approved set carried real-2025 points (396/374/371) — gone.
    expect(byId.get(28)!.a).not.toContain("396");
    expect(byId.get(28)!.a).toContain("Antonelli leads the championship on 402 points");
    // The approved set said McLaren won the constructors — gone.
    expect(byId.get(31)!.a).not.toContain("McLaren have already won");
    expect(byId.get(31)!.a).toContain("Mercedes have already won the constructors' championship");
    expect(byId.get(30)!.a).toContain("Antonelli is the 2026 world champion");
  });
});

describe("v1.4.142 — validator (server/qa-sets.ts)", () => {
  const seedSet = () => {
    const s = SEED();
    return { weekOf: s.weekOf, weekLabel: s.weekLabel, nextRefresh: s.nextRefresh, perPage: s.perPage, questions: s.questions };
  };

  it("counts sentences without splitting on initials, 'No. 5' or '4.30'", () => {
    expect(countQaSentences("P. V. Sindhu won. She is ranked No. 5. The deadline is 4.30 in the evening. That is the story. One more line.")).toBe(5);
    expect(countQaSentences("One. Two. Three.")).toBe(3);
    expect(countQaSentences("One. Two. Three. Four. Five. Six.")).toBe(6);
  });

  it("accepts the 29 Nov seed set", () => {
    const parsed = validateQaSet(seedSet());
    expect(parsed.ok).toBe(true);
  });

  it("rejects 49 questions", () => {
    const bad = seedSet();
    bad.questions = bad.questions.slice(0, 49);
    const parsed = validateQaSet(bad);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.error).toContain("exactly 50 questions, not 49");
  });

  it("rejects duplicate ids", () => {
    const bad = seedSet();
    bad.questions = bad.questions.map((q: QaQuestion) => ({ ...q }));
    bad.questions[1].id = 1;
    const parsed = validateQaSet(bad);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.error).toContain("unique id");
  });

  it("rejects a 3-sentence answer", () => {
    const bad = seedSet();
    bad.questions = bad.questions.map((q: QaQuestion) => ({ ...q }));
    bad.questions[0].a = "One sentence. Two sentences. Three sentences.";
    const parsed = validateQaSet(bad);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.error).toContain("must be 4–5 sentences, not 3");
  });

  it("rejects a link in an answer", () => {
    const bad = seedSet();
    bad.questions = bad.questions.map((q: QaQuestion) => ({ ...q }));
    // Swap a word for a URL inside an existing sentence, so the
    // sentence count stays 5 and only the link rule fires.
    bad.questions[0].a = bad.questions[0].a.replace("Wellington", "https://example.com");
    const parsed = validateQaSet(bad);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.error).toContain("must not contain a link");
  });

  it("rejects a source line in an answer", () => {
    const bad = seedSet();
    bad.questions = bad.questions.map((q: QaQuestion) => ({ ...q }));
    // No trailing full stop, so the sentence count stays 5 and only
    // the source-line rule fires.
    bad.questions[0].a = `${bad.questions[0].a}\nSource: Somewhere`;
    const parsed = validateQaSet(bad);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.error).toContain("must not carry a source line");
  });

  it("rejects a bad weekOf", () => {
    const bad = seedSet();
    bad.weekOf = "29 Nov 2026";
    const parsed = validateQaSet(bad);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.error).toContain("weekOf must be a date");
  });
});

describe("v1.4.142 — seed file matches the code set", () => {
  it("server/data/qa-weekly-seed.json is the same 29 Nov set as qa-weekly.ts", () => {
    const seed = SEED();
    const qs = parseQuestions();
    expect(seed.weekOf).toBe("2026-11-29");
    expect(seed.weekLabel).toBe("Week of Sunday 29 November 2026");
    expect(seed.nextRefresh).toBe("2026-12-06T06:00:00+05:30");
    expect(seed.questions).toHaveLength(50);
    expect(seed.questions.map((q: QaQuestion) => q.id)).toEqual(qs.map((q) => q.id));
    expect(seed.questions.map((q: QaQuestion) => q.q)).toEqual(qs.map((q) => q.q));
    expect(seed.questions.map((q: QaQuestion) => q.a)).toEqual(qs.map((q) => q.a));
    expect(seed.questions.map((q: QaQuestion) => q.category)).toEqual(qs.map((q) => q.category));
  });
});

describe("v1.4.142 — DB table + seed (server/storage.ts)", () => {
  it("creates the qa_sets table and seeds it from the seed file only when empty", () => {
    const src = STORAGE();
    expect(src).toContain("CREATE TABLE IF NOT EXISTS qa_sets (");
    expect(src).toContain("week_of TEXT NOT NULL");
    expect(src).toContain("questions TEXT NOT NULL");
    expect(src).toContain('SELECT COUNT(*) n FROM qa_sets');
    expect(src).toContain("server/data/qa-weekly-seed.json");
    expect(src).toContain("Could not seed qa_sets:");
  });

  it("exposes qaSets with getActive (latest row, sorted by id) and replace (one transaction)", () => {
    const src = STORAGE();
    expect(src).toContain("export const qaSets = {");
    expect(src).toContain("ORDER BY id DESC LIMIT 1");
    expect(src).toContain("sort((x, y) => x.id - y.id)");
    expect(src).toContain("DELETE FROM qa_sets");
    expect(src).toContain("replace_qa_set");
  });

  it("does not touch the events or articles data", () => {
    const src = STORAGE();
    // The only new table is qa_sets; no events_2026 or articles DDL added.
    expect(src.match(/CREATE TABLE IF NOT EXISTS qa_sets/g)).toHaveLength(1);
  });
});

describe("v1.4.142 — routes (server/routes-desk.ts since the v1.4.185 B3 split)", () => {
  it("serves the active set publicly at GET /api/qa-weekly, 404 when empty", () => {
    const src = ROUTES();
    expect(src).toContain('app.get("/api/qa-weekly"');
    expect(src).toContain("qaSets.getActive()");
    expect(src).toContain('res.status(404).json({ message: "No Q&A set stored yet." })');
  });

  it("gates POST /api/admin/qa-submit behind requireAdmin and validates before replacing", () => {
    const src = ROUTES();
    expect(src).toContain('app.post("/api/admin/qa-submit", requireAdmin,');
    expect(src).toContain("validateQaSet(req.body)");
    expect(src).toContain("qaSets.replace(parsed.set");
    expect(src).toContain('res.status(201).json({ weekOf, count: parsed.set.questions.length })');
    expect(src).toContain("res.status(400).json({ message: parsed.error })");
  });

  it("imports the qaSets storage and the validator", () => {
    const src = ROUTES();
    expect(src).toContain("qaSets } from \"./storage\"");
    expect(src).toContain('import { validateQaSet } from "./qa-sets"');
  });
});

describe("v1.4.142 — /faq reads the DB set with the code fallback (client/src/pages/explore.tsx)", () => {
  it("fetches GET /api/qa-weekly and falls back to the code set when it is missing or invalid", () => {
    const src = EXPLORE();
    expect(src).toContain('queryKey: ["/api/qa-weekly"]');
    expect(src).toContain('apiRequest("GET", "/api/qa-weekly")');
    expect(src).toContain("isValidQaSet(json) ? json : null");
    expect(src).toContain("qaRemote?.questions ?? QA_QUESTIONS");
    expect(src).toContain("qaRemote?.weekLabel ?? QA_WEEK_LABEL");
    expect(src).toContain("qaRemote?.nextRefresh ?? QA_NEXT_REFRESH");
  });

  it("validates the fetched set (50 questions with id/category/q/a) before using it", () => {
    const src = EXPLORE();
    expect(src).toContain("function isValidQaSet");
    expect(src).toContain("s.questions.length === 50");
  });

  it("drives the chips and week label from the active set", () => {
    const src = EXPLORE();
    expect(src).toContain("activeQuestions");
    expect(src).toContain("activeCategories");
    expect(src).toContain("activeWeekLabel");
    // v1.4.145 removed the code-sample panel (qa-{activeWeekOf}.json)
    // with the mechanics section — no longer asserted here.
    expect(src).not.toContain("qa-{activeWeekOf}.json");
  });

  it("keeps the page-scoped navy body (white-stripe fix) and the code fallback", () => {
    const src = EXPLORE();
    expect(src).toContain('document.body.classList.add("faq-page")');
    // v1.4.145 removed the mechanics section that carried the
    // fallback copy; the fallback itself is unchanged and pinned by
    // the fetch test above — here we pin the surviving comment.
    expect(src).toContain("the code set in qa-weekly.ts is the fallback");
    expect(src).toContain("The page must never go blank");
  });
});

describe("v1.4.142 — validator module has no imports (test-safe)", () => {
  it("server/qa-sets.ts imports nothing", () => {
    const src = VALIDATOR();
    expect(src).not.toMatch(/^import /m);
    expect(src).toContain("export function countQaSentences");
    expect(src).toContain("export function validateQaSet");
  });
});
