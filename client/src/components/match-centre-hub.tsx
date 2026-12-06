import { Search } from "lucide-react";
import { PEOPLE } from "@/data";
import { cn } from "@/lib/utils";
import { DeskArticleCard, formatIstDay, isRoundupTitle, useDeskArticles } from "./desk-slots";

/* Match centre hub (FIFA-3, FIFA-6): a Men/Women toggle and a full-width
   search box over the Match Centre's existing verified results, grouped
   under day headings, most recent day first. The hub filters the results
   the page already fetches from /api/agent/results — it never invents a
   result, and nothing here is live: this is a results archive. */

/* ---------- gender: mapped to the site's existing data, never invented ----------
   The results wire carries no gender column, so gender is derived from
   the result itself, in this order:
   1. The headline's own words: "women's" / "women" / "girls" -> Women,
      "men's" / "men" / "boys" -> Men, "mixed" -> mixed (All only).
   2. A named athlete from PEOPLE (the site's verified athlete list,
      gender normalised M/F/X): full name, first name, a 6-letter stem
      of a long first name ("Satwik" from "Satwiksairaj"), or a
      distinctive surname (5+ letters, not a common surname such as
      Singh — a bare common surname alone proves nothing about who
      played). A result naming athletes of both genders, or saying
      "men and women", shows under both toggles. Anything with no
      gender signal appears under All sports only. */
type GenderSignal = "M" | "F" | "B" | "X" | "";

const COMMON_SURNAMES = new Set([
  "singh", "kaur", "kumar", "sharma", "verma", "yadav", "patel", "gupta",
  "mehta", "das", "nath", "chand", "lal", "devi", "bai", "ram", "ali", "khan",
]);

const norm = (s: string) =>
  ` ${s.toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim()} `;

const NAME_GENDERS: { token: string; gender: "M" | "F" }[] = (() => {
  const out: { token: string; gender: "M" | "F" }[] = [];
  const seen = new Set<string>();
  for (const p of PEOPLE) {
    if (p.gender !== "M" && p.gender !== "F") continue;
    const parts = p.name.toLowerCase().replace(/[^a-z\s]+/g, " ").split(/\s+/).filter(Boolean);
    if (parts.length === 0) continue;
    const tokens = new Set<string>();
    tokens.add(parts.join(" "));
    const first = parts[0];
    if (first.length >= 4) tokens.add(first);
    if (first.length > 6) tokens.add(first.slice(0, 6));
    const last = parts[parts.length - 1];
    if (last.length >= 5 && !COMMON_SURNAMES.has(last)) tokens.add(last);
    for (const t of tokens) {
      const key = `${t}|${p.gender}`;
      if (!seen.has(key)) {
        seen.add(key);
        out.push({ token: ` ${t} `, gender: p.gender });
      }
    }
  }
  return out;
})();

export function classifyResultGender(item: { headline?: string; score_text?: string }): GenderSignal {
  const text = `${item.headline ?? ""} ${item.score_text ?? ""}`;
  const hay = norm(text);
  let signal: GenderSignal = "";
  if (/\bwomen'?s\b|\bwomen\b|\bgirls?\b/i.test(text)) signal = "F";
  if (/\bmen'?s\b|\bmen\b|\bboys?\b/i.test(text)) signal = signal === "F" ? "B" : "M";
  if (/\bmixed\b/i.test(text)) return "X";
  if (signal === "B") return "B";
  let named: GenderSignal = "";
  for (const { token, gender } of NAME_GENDERS) {
    if (!hay.includes(token)) continue;
    if (named === "") named = gender;
    else if (named !== gender) {
      named = "B";
      break;
    }
  }
  if (signal) return signal;
  return named;
}

export type HubGender = "all" | "men" | "women";

export function resultMatchesGender(
  item: { headline?: string; score_text?: string },
  gender: HubGender,
): boolean {
  if (gender === "all") return true;
  const g = classifyResultGender(item);
  return gender === "men" ? g === "M" || g === "B" : g === "F" || g === "B";
}

/* Live search: every word must appear in the sport, headline or score
   text. Typing filters the list as you type; an empty query matches all. */
export function resultMatchesQuery(
  item: { sport?: string; headline?: string; score_text?: string },
  query: string,
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const hay = `${item.sport ?? ""} ${item.headline ?? ""} ${item.score_text ?? ""}`.toLowerCase();
  return q.split(/\s+/).every((w) => hay.includes(w));
}

/* Group a page of results under their IST date, most recent day first
   (FIFA-6: scores & fixtures grouped by day). */
export function groupResultsByDay(items: any[]): [string, any[]][] {
  const map = new Map<string, any[]>();
  for (const it of items) {
    const d = String(it.date_ist ?? "");
    if (!d) continue;
    if (!map.has(d)) map.set(d, []);
    map.get(d)!.push(it);
  }
  return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
}

export { formatIstDay };

/* ---------- hub controls: gender toggle + full-width search ---------- */
export function MatchCentreHubControls({
  gender,
  onGender,
  query,
  onQuery,
}: {
  gender: HubGender;
  onGender: (g: HubGender) => void;
  query: string;
  onQuery: (q: string) => void;
}) {
  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-center">
      <div
        role="group"
        aria-label="Filter results by men or women"
        className="flex shrink-0 items-center gap-1 rounded-full border border-border bg-card p-1"
      >
        {(
          [
            ["all", "All sports"],
            ["men", "Men"],
            ["women", "Women"],
          ] as [HubGender, string][]
        ).map(([g, label]) => (
          <button
            key={g}
            onClick={() => onGender(g)}
            aria-pressed={gender === g}
            data-testid={`hub-gender-${g}`}
            className={cn(
              "rounded-full px-4 py-1.5 text-xs font-bold transition",
              gender === g
                ? "bg-primary text-primary-foreground shadow"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <label className="relative block flex-1">
        <span className="sr-only">Search a sport or athlete</span>
        <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder="Search a sport or athlete"
          data-testid="hub-search"
          className="h-11 w-full rounded-full border border-border bg-card pl-11 pr-4 text-sm outline-none transition focus:border-primary focus:ring-1 focus:ring-primary placeholder:text-muted-foreground"
        />
      </label>
    </div>
  );
}

/* ---------- daily round-up slot (FIFA-5) ----------
   Renders the latest Desk round-up article — one article a day grouping
   the day's verified scores and tomorrow's fixtures — when one exists
   in the Desk feed. No round-up article exists yet, so this renders
   nothing until the Desk publishes one. */
export function MatchCentreRoundup() {
  const articles = useDeskArticles();
  const roundup = articles.find((a) => isRoundupTitle(a.title));
  if (!roundup) return null;
  return (
    <section aria-label="Daily round-up" className="mb-8">
      <DeskArticleCard
        kicker="Daily round-up"
        article={roundup}
        dek="One Desk article groups the day's verified scores and tomorrow's fixtures — the shareable version of the match centre."
      />
    </section>
  );
}
