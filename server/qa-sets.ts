/**
 * Sports Desk Q&A weekly sets (v1.4.142) — validation only, no imports.
 *
 * A weekly set is one JSON object: weekOf / weekLabel / nextRefresh /
 * perPage (10) and exactly 50 questions, ids 1–50, each answer original
 * Desk writing of 4–5 sentences with no links and no source lines.
 * The same rules gate POST /api/admin/qa-submit (server/routes.ts) and
 * the seed file (server/data/qa-weekly-seed.json); the client never
 * validates, it only falls back to the code set when the DB set is
 * missing or malformed.
 *
 * Sentence counter: does NOT split on initials ("P. V. Sindhu",
 * "P. T. Usha"), "No. 5", or decimal times ("4.30") — the naive
 * split on ". " miscounts exactly those answers, and they are NOT
 * fixed by cutting sentences (same counter as tests/unit/v1-4-98).
 */

export interface QaSetQuestion {
  id: number;
  category: string;
  q: string;
  a: string;
}

export interface QaSetInput {
  weekOf: string;
  weekLabel: string;
  nextRefresh: string;
  perPage: number;
  questions: QaSetQuestion[];
}

export function countQaSentences(a: string): number {
  const cleaned = a
    .replace(/\b(?:[A-Z]\.\s*){2,}/g, (m) => m.replace(/[. ]/g, ""))
    .replace(/\bNo\.\s*(?=\d)/g, "No ")
    .replace(/\b(\d)\.(\d)/g, "$1$2");
  return (cleaned.match(/[.!?](?=\s|$)/g) ?? []).length;
}

export function validateQaSet(
  body: unknown,
): { ok: true; set: QaSetInput } | { ok: false; error: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "A Q&A set needs weekOf, weekLabel, nextRefresh and 50 questions." };
  }
  const b = body as Record<string, unknown>;
  if (typeof b.weekOf !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(b.weekOf)) {
    return { ok: false, error: "weekOf must be a date like 2026-11-29." };
  }
  if (typeof b.weekLabel !== "string" || !b.weekLabel.trim() || b.weekLabel.length > 200) {
    return { ok: false, error: "weekLabel must be a short label like 'Week of Sunday 29 November 2026'." };
  }
  if (typeof b.nextRefresh !== "string" || !b.nextRefresh.trim() || b.nextRefresh.length > 40) {
    return { ok: false, error: "nextRefresh must be an ISO timestamp." };
  }
  if (b.perPage !== undefined && b.perPage !== 10) {
    return { ok: false, error: "perPage must be 10." };
  }
  if (!Array.isArray(b.questions)) {
    return { ok: false, error: "questions must be a list of 50." };
  }
  if (b.questions.length !== 50) {
    return { ok: false, error: `A weekly set has exactly 50 questions, not ${b.questions.length}.` };
  }
  const ids = new Set<number>();
  for (let i = 0; i < b.questions.length; i++) {
    const n = i + 1;
    const raw = b.questions[i];
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return { ok: false, error: `Question ${n} is not an object.` };
    }
    const qq = raw as Record<string, unknown>;
    if (typeof qq.id !== "number" || !Number.isInteger(qq.id) || qq.id < 1 || qq.id > 50 || ids.has(qq.id)) {
      return { ok: false, error: `Question ${n} must carry a unique id from 1 to 50.` };
    }
    ids.add(qq.id);
    if (typeof qq.category !== "string" || !qq.category.trim() || qq.category.length > 40) {
      return { ok: false, error: `Question ${n} needs a category.` };
    }
    if (typeof qq.q !== "string" || !qq.q.trim() || qq.q.length > 300) {
      return { ok: false, error: `Question ${n} needs a question of at most 300 characters.` };
    }
    if (typeof qq.a !== "string" || !qq.a.trim()) {
      return { ok: false, error: `Question ${n} needs an answer.` };
    }
    const sentences = countQaSentences(qq.a);
    if (sentences < 4 || sentences > 5) {
      return { ok: false, error: `Question ${n}'s answer must be 4–5 sentences, not ${sentences}.` };
    }
    if (/https?:\/\//.test(qq.q) || /https?:\/\//.test(qq.a)) {
      return { ok: false, error: `Question ${n} must not contain a link — Desk answers never link out.` };
    }
    if (/(^|\n)\s*source\s*:/i.test(qq.a)) {
      return { ok: false, error: `Question ${n} must not carry a source line — Desk answers have none.` };
    }
  }
  return {
    ok: true,
    set: {
      weekOf: b.weekOf as string,
      weekLabel: (b.weekLabel as string).trim(),
      nextRefresh: (b.nextRefresh as string).trim(),
      perPage: 10,
      questions: b.questions as QaSetQuestion[],
    },
  };
}
