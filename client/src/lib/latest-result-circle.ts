/**
 * Latest-result essentials circle (v1.4.207).
 *
 * The homepage circle that used to be hardcoded to the Wellington
 * Test (19–23 Nov 2026) now derives from the same merged story set
 * as the Match Centre board: live Desk wire first, shipped ARTICLES
 * as fallback. Selection reuses the v1.4.206 board classifier,
 * result detector and shipped-date guard, so elections, awards,
 * squads, previews and multi-sport wraps never qualify and a
 * re-published shipped story cannot outrank a genuinely newer
 * result. No event, slug or date is hardcoded here; when no result
 * qualifies the caller hides the circle.
 */
import type { Article } from "@/data";
import { latestResultStory, sportLabel } from "./match-centre-board";
import { mergeBoardArticles, type BoardWireRow } from "./match-centre-wire";
import { extractScoreline } from "./article-key-facts";

export interface LatestResultCircle {
  article: Article;
  sport: string;
  sportLabel: string;
  /** Result date (shipped date wins over a re-publish date). */
  date: string;
  /** Circle face, line 1: the sport, shortened to fit the ring. */
  line1: string;
  /** Circle face, line 2: the title's scoreline, else "RESULT". */
  line2: string;
  /** Brief story name shown under the ring. */
  sub: string;
}

/** Short ring labels for sports whose full label cannot fit the
 * 72px circle at the face's type size. Everything else renders its
 * board label uppercased. */
const SHORT_SPORT_LABEL: Record<string, string> = {
  "table-tennis": "TABLE TENNIS",
  weightlifting: "LIFTING",
  "modern-pentathlon": "PENTATHLON",
  "rugby-sevens": "RUGBY 7S",
  skateboarding: "SKATE",
  "sport-climbing": "CLIMBING",
  "mixed-martial-arts": "MMA",
  "wheelchair-rugby": "W RUGBY",
  powerlifting: "POWERLIFT",
  "sepak-takraw": "SEPAK",
};

/** A brief story name for under the ring: the title's opening words
 * (<= 34 chars, word-boundary cut, ellipsis when truncated). An
 * excerpt of the story's own title — never a paraphrase. */
function briefTitle(title: string): string {
  const clean = String(title ?? "").replace(/\s+/g, " ").trim();
  if (clean.length <= 34) return clean;
  const cut = clean.slice(0, 34);
  const boundary = cut.lastIndexOf(" ");
  const head = (boundary >= 16 ? cut.slice(0, boundary) : cut).replace(/[\s,;:—-]+$/, "");
  return `${head}…`;
}

/**
 * The circle for a wire + shipped story set, or null when no result
 * qualifies (caller hides the circle rather than showing stale
 * content). A missing/failed/empty wire leaves the shipped set
 * alone, so the circle still renders cold or offline.
 */
export function latestResultCircle(
  wireRows: readonly BoardWireRow[] | undefined | null,
  shipped: readonly Article[],
): LatestResultCircle | null {
  const latest = latestResultStory(mergeBoardArticles(wireRows, shipped));
  if (!latest) return null;
  const label = sportLabel(latest.sport);
  const score = extractScoreline(latest.article.title);
  return {
    article: latest.article,
    sport: latest.sport,
    sportLabel: label,
    date: latest.date,
    line1: SHORT_SPORT_LABEL[latest.sport] ?? label.toUpperCase(),
    // Only a scoreline printed in the title itself — never derived
    // from the dek/body, where a decimal (7.5–5.5) could misread.
    line2: score && score.length <= 7 ? score : "RESULT",
    sub: briefTitle(latest.article.title),
  };
}
