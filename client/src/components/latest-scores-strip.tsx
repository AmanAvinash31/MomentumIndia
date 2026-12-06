import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAfterFirstPaint } from "@/hooks/use-after-first-paint";
import { slugify } from "@shared/events-hubs";
import { cn } from "@/lib/utils";
import { useReducedMotion } from "@/lib/motion";

/* Slim latest-results strip (thin live results spine).
   - Wired to the live /api/agent/results wire, refetched every 15 minutes.
   - Scores appear ONLY where the source headline/description contains a
     literal score (score_text); otherwise the result shows without one.
   - Nothing here is ever labelled LIVE: the wire cannot tell from RSS
     headlines whether a match is actually ongoing.
   - If the wire is empty, only the labelled verified fallback shows. */
const STRIP_FILTERS = ["All", "Hockey", "Badminton", "Cricket", "Kabaddi"] as const;

const FALLBACK_RESULTS = [
  { sport: "Badminton", headline: "PV Sindhu beats Line Kjærsfeldt 21–12, 21–14 to win the Hylo Open", score_text: "21–12, 21–14" },
  { sport: "Badminton", headline: "Lakshya Sen beats Jonatan Christie 21–17, 21–10 to win the Hylo Open", score_text: "21–17, 21–10" },
  { sport: "Cricket", headline: "India win the T20I series against New Zealand 3–2", score_text: "Series 3–2" },
];

/* v1.4.75 (M53): the wire's score_text is often a margin ("by 306
   runs"), not a scoreline — labelling it "Score:" reads as a fragment.
   Same rule as the Match Centre results cards (agent.tsx). */
function scoreLabel(scoreText?: string | null): string {
  return String(scoreText ?? "").trim().toLowerCase().startsWith("by ") ? "Margin" : "Score";
}

export function LatestScoresStrip() {
  const [filter, setFilter] = useState<string>("All");
  const afterPaint = useAfterFirstPaint();
  const { data, isPending } = useQuery<{ results?: any[] }>({
    queryKey: ["/api/agent/results", "strip"],
    queryFn: async () => (await apiRequest("GET", "/api/agent/results?limit=20")).json(),
    refetchInterval: 15 * 60 * 1000,
    staleTime: 15 * 60 * 1000,
    // v1.4.8: the wire fetch starts after the first paint, never while the
    // browser is still painting the shell.
    enabled: afterPaint,
  });
  const wire = (data?.results ?? []).filter((r: any) => r?.headline);
  // v1.4.8: while the wire is still loading, nothing is "empty" yet — the
  // fallback (and its note) only shows once the fetch has resolved empty.
  const usingFallback = !isPending && wire.length === 0;
  const shown = (usingFallback ? FALLBACK_RESULTS : wire).filter(
    (r: any) => filter === "All" || (r.sport ?? "").toLowerCase().includes(filter.toLowerCase()),
  );
  const reduced = useReducedMotion();
  /* v1.4.175: the strip scrolls as a ticker (pauses on hover). A fresh
     result — a headline that was not in the previous wire fetch — flashes
     gold once. The flash is armed only after the first fetch, so mount
     never flashes; the ticker never invents a score change. Reduced
     motion keeps the static grid. */
  const wireSig = wire.map((r: any) => String(r.headline)).join("\n");
  const prevHeadlines = useRef<Set<string> | null>(null);
  const [flash, setFlash] = useState<Set<string>>(new Set());
  useEffect(() => {
    const current = new Set(wireSig === "" ? [] : wireSig.split("\n"));
    if (prevHeadlines.current === null) {
      prevHeadlines.current = current;
      return;
    }
    const fresh = new Set([...current].filter((h) => !prevHeadlines.current!.has(h)));
    prevHeadlines.current = current;
    if (fresh.size === 0) return;
    setFlash(fresh);
    const t = setTimeout(() => setFlash(new Set()), 3400);
    return () => clearTimeout(t);
  }, [wireSig]);

  return (
    <section aria-label="Latest scores" className="border-b border-border bg-[var(--surface)]">
      <div className="mx-auto max-w-7xl px-4 py-5">
        {/* v1.4.75 (M56): "All" is capped at the latest 6, not the union
            of the sport lists — labelled as such on the page, with a link
            to the full Match Centre list. */}
        <p className="text-xs font-black uppercase tracking-[0.12em] text-[var(--text-muted)]">Latest 6 scores</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {STRIP_FILTERS.map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={filter === f ? "rounded-full bg-ink px-4 py-2 text-sm font-bold text-paper" : "rounded-full border border-[var(--border)] px-4 py-2 text-sm font-bold text-[var(--text)]"}
            >
              {f}
            </button>
          ))}
        </div>
        {isPending ? (
          <p className="mt-4 text-sm font-bold text-[var(--text)]">Loading latest scores…</p>
        ) : shown.length === 0 ? (
          <p className="mt-4 text-sm font-bold text-[var(--text)]">No recent result</p>
        ) : reduced ? (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {shown.slice(0, 6).map((r: any) => (
              <li key={r.headline} className={cn("rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-4", flash.has(r.headline) && "mi-flash")}>
                {/* v1.4.75 (B47): every strip entry is a link to the
                    site's own pages — its sport's events hub. */}
                <Link href={`/events/sport/${slugify(r.sport ?? "cricket")}`} className="block">
                  <p className="text-xs font-black uppercase tracking-[0.12em] text-[var(--text-muted)]">{r.sport}</p>
                  <p className="mt-1 text-sm font-bold leading-snug text-[var(--text)] hover:underline">{r.headline}</p>
                  {r.score_text && <p className="mt-2 font-mono text-xs font-bold text-[var(--mi-green-text)]">{scoreLabel(r.score_text)}: {r.score_text}</p>}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mi-ticker mt-4" aria-label="Latest results ticker">
            <div className="mi-ticker-track">
              {[0, 1].map((copy) => (
                <div key={copy} className="flex" aria-hidden={copy === 1}>
                  {shown.slice(0, 6).map((r: any) => (
                    <span key={r.headline} className={cn("mi-tick-item", flash.has(r.headline) && "mi-flash")}>
                      <span className="text-xs font-black uppercase tracking-[0.12em] text-[var(--text-muted)]">{r.sport}</span>
                      {copy === 0 ? (
                        <Link href={`/events/sport/${slugify(r.sport ?? "cricket")}`} className="text-sm font-bold leading-snug text-[var(--text)] hover:underline">{r.headline}</Link>
                      ) : (
                        <span className="text-sm font-bold leading-snug text-[var(--text)]">{r.headline}</span>
                      )}
                      {r.score_text && <span className="font-mono text-xs font-bold text-[var(--mi-green-text)]">{scoreLabel(r.score_text)}: {r.score_text}</span>}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}
        {usingFallback && (
          <p className="mt-3 text-xs text-[var(--text-muted)]">Wire empty — showing last verified results (1 Nov 2026). These are not live.</p>
        )}
        <p className="mt-2 text-xs text-[var(--text-muted)]">Scores appear only when the source headline contains one. Nothing here is labelled live. Showing the latest 6 — <Link href="/match-centre" className="font-bold text-primary hover:underline">see all results in the Match Centre →</Link></p>
      </div>
    </section>
  );
}
