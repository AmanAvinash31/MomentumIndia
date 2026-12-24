/**
 * Article key facts (v1.4.189 §B — premium article template).
 *
 * The top summary card on a result story shows only what the story's
 * own text carries: a scoreline from the title, a competition name,
 * India's record in the competition, and the next fixture. Every row
 * is extracted from the article's title / standfirst / body — nothing
 * is invented, and a row that cannot be extracted is omitted, never
 * guessed. Pure: no imports, safe from client code and unit tests.
 */

const WORD_NUMBERS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
  eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
};

function numWord(s: string): number | null {
  if (/^\d+$/.test(s)) return Number(s);
  return WORD_NUMBERS[s.toLowerCase()] ?? null;
}

/**
 * A scoreline printed in the title, e.g. "8–4" from "Hong Kong beat
 * India 8-4 …". Two-digit numbers only, so years (2026) and
 * three-figure totals (306 runs) never match.
 */
export function extractScoreline(title: string): string | null {
  const m = /\b(\d{1,2})\s*[–-]\s*(\d{1,2})\b/.exec(String(title ?? ""));
  if (!m) return null;
  return `${m[1]}–${m[2]}`;
}

const COMP_SUFFIX = "(?:Cup|Championship|Championships|Open|League|Trophy|Games|Masters|Series|World Cup|Grand Prix|Classic|Challenge|Super League|Premier League)";
const COMP_RE = new RegExp(
  `(?:at|in|of|as) the ((?:[A-Z][A-Za-z0-9&'’.-]*\\s?){1,7}${COMP_SUFFIX})\\b`,
);

/**
 * A competition name from the title or the standfirst, e.g. "ITTF
 * Mixed Team World Cup" from "… at the ITTF Mixed Team World Cup".
 * Only a phrase ending in a known competition suffix counts; the
 * trailing word ("Finals", "season") is not part of the name.
 */
export function extractCompetition(title: string, dek?: string | null): string | null {
  let best: string | null = null;
  for (const text of [title, dek ?? ""]) {
    const m = COMP_RE.exec(String(text ?? ""));
    if (m) {
      const name = m[1].replace(/\s+$/, "");
      if (best === null || name.length > best.length) best = name;
    }
  }
  return best;
}

/**
 * India's record in the competition, from the standfirst or body:
 * "1 win, 3 defeats" (from "one win and three defeats") or
 * "1 win from 4 ties" (from "one win from four ties").
 */
export function extractIndiaRecord(text: string): string | null {
  const t = String(text ?? "");
  const wl = /(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+wins?\s+(?:and|,)\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+defeats?/i.exec(t);
  if (wl) {
    const w = numWord(wl[1]);
    const l = numWord(wl[2]);
    if (w !== null && l !== null) return `${w} win${w === 1 ? "" : "s"}, ${l} defeat${l === 1 ? "" : "s"}`;
  }
  const from = /(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+wins?\s+from\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(ties|matches|games)/i.exec(t);
  if (from) {
    const w = numWord(from[1]);
    const n = numWord(from[2]);
    if (w !== null && n !== null) return `${w} win${w === 1 ? "" : "s"} from ${n} ${from[3]}`;
  }
  return null;
}

/**
 * The next fixture, from the body: "Korea Republic · 19:30 SGT"
 * (from "India face Korea Republic in their next tie at 19:30 SGT").
 * The opponent and the time must both be in the text; a fixture with
 * no published time is not shown.
 */
export function extractNextFixture(text: string): string | null {
  const t = String(text ?? "");
  const opp = /face\s+([A-Z][A-Za-z .'\u2019-]{2,40}?)\s+in\s+(?:their|the|its)\s+next\s+(?:tie|match|fixture|game)/.exec(t);
  if (!opp) return null;
  const time = /(\d{1,2}:\d{2}\s*(?:SGT|IST|GMT|UTC))/i.exec(t);
  if (!time) return null;
  return `${opp[1].trim()} · ${time[1].toUpperCase()}`;
}

export interface ScoreTeams { first: string; second: string; score: string; }

/**
 * The two sides of a scoreline title, for the preview's big score
 * line ("Hong Kong 8–4 India"): "X beat Y N–M …" or "X N–M Y …".
 * Both sides are capped at 40 characters and must start with a
 * capital — a long clause (e.g. "Gukesh again in Game 6 to take a
 * commanding") never qualifies as a team. Null when the title does
 * not carry both sides and a scoreline.
 */
export function extractScoreTeams(title: string): ScoreTeams | null {
  const t = String(title ?? "");
  /* Wire headlines often carry a "Competition: " prefix ("Asian Games
     2026: India beat Japan 2-1 …") — the side is the team after the
     last colon, never the prefix. A team name never contains ": ". */
  const side = (s: string): string => s.split(": ").pop()!.trim();
  /* A side is a team name: 1–4 words, no comma. A clause ("RP Singh
     Sweeps to Top Job With", 7 words) or a fragment ("Win, Succeeds
     Dilip Tirkey", comma) never qualifies — the 48–2 Hockey India
     presidential vote is a vote, not a match, and must not render as
     a "team beats team" scoreline. */
  const okSide = (s: string): boolean =>
    s.length > 0 && s.length <= 40 && /^[A-Z]/.test(s) && !/,/.test(s) && s.split(/\s+/).length <= 4;
  const beat = /(.+?)\s+beats?\s+(.+?)\s+(\d{1,2})[–-](\d{1,2})\b/.exec(t);
  if (beat) {
    const first = side(beat[1]);
    const second = side(beat[2]);
    if (okSide(first) && okSide(second)) {
      return { first, second, score: `${beat[3]}–${beat[4]}` };
    }
    return null;
  }
  const scoreline = /^(.+?)\s+(\d{1,2})[–-](\d{1,2})\s+(.+?)(?:\s+(?:at|in|for|to|after|before|as|and)\s+|$)/.exec(t);
  if (scoreline) {
    const first = side(scoreline[1]);
    const second = side(scoreline[4]);
    if (okSide(first) && okSide(second)) {
      return { first, second, score: `${scoreline[2]}–${scoreline[3]}` };
    }
  }
  return null;
}

const RESULT_VERBS =
  /\b(beat|beats|beaten|win|wins|won|lose|loses|lost|draw|draws|drawn|claim|claims|clinches|clinch|seals|lift|lifts|edges|stuns|upset|upsets|thrash|thrashes|sweep|sweeps|retain|retains|reach|reaches|storm|triumph|triumphs|down|downs)\b/i;

/** A result story: the title carries a scoreline or a result verb. */
export function isResultStory(title: string): boolean {
  const t = String(title ?? "");
  return extractScoreline(t) !== null || RESULT_VERBS.test(t);
}

export interface ArticleKeyFacts {
  scoreline: string | null;
  competition: string | null;
  record: string | null;
  nextFixture: string | null;
  /** The two sides of the scoreline, for the big "A N–M B" line. */
  scoreTeams: ScoreTeams | null;
}

/**
 * The four summary-card rows for one article, each from the story's
 * own text. A row is null when the text does not carry it.
 */
export function articleKeyFacts(a: {
  title: string;
  dek?: string | null;
  body?: string | null;
  paras?: string[] | null;
}): ArticleKeyFacts {
  const text = [a.dek ?? "", a.body ?? "", ...(a.paras ?? [])].join(" ");
  return {
    scoreline: extractScoreline(a.title),
    competition: extractCompetition(a.title, a.dek ?? null),
    record: extractIndiaRecord(text),
    nextFixture: extractNextFixture(text),
    scoreTeams: extractScoreTeams(a.title),
  };
}
