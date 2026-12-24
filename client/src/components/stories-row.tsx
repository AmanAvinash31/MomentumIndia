/**
 * Stories row (preview §1, FIFA-1) — six circular bubbles above the
 * results strip, one tap to today's essentials. Reworked for v1.4.88
 * to the preview's v20 set:
 *
 *  TALLY    — medal tally            -> /legacy
 *  TODAY    — the events directory   -> /events (389 events, 2026–27)
 *  YDAY     — yesterday's highlights -> yesterday's Desk stories modal
 *  QUIZ     — quiz of the day        -> /fan-zone
 *  LIVE     — the latest result      -> latest-result story modal
 *  ATHLETES — athletes to watch      -> /athletes
 *
 * The inner label is two short lines (max ~8 chars each) inside the
 * 72px circle; the descriptive label sits BELOW the ring as a sibling
 * (the v20 fit fix: ring/face are aspect-ratio:1/1, display:grid,
 * flex-shrink:0, overflow:hidden — never inline spans, which stretched
 * the bubbles into ovals in the preview's first pass).
 *
 * Date-driven: the YDAY label is yesterday's date ("21 NOV") and the
 * modal lists yesterday's Desk stories. The LIVE bubble (v1.4.207)
 * is the latest result story in the merged Desk wire + shipped set
 * (latestResultCircle — the v1.4.206 board classifier, result
 * detector and shipped-date guard); it replaced the hardcoded
 * Wellington Test bubble, which sat static after 23 Nov 2026. No
 * event, slug or date is hardcoded: publishing a newer result
 * moves the circle, and it hides if no result qualifies.
 *
 * Membership personalisation (read-only): when a member identity is
 * passed in, the row greets them by name. A Badminton fan leads with
 * the YDAY bubble — it carries yesterday's Badminton highlight (the
 * Hong Kong Open story) — and the Badminton story is listed first
 * inside the YDAY modal; for any other sport the greeting names it
 * and links to the directory.
 *
 * The modals are FIFA-style overlays: backdrop click, Escape and the
 * Close button all dismiss them.
 */
import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { ARTICLES } from "@/data";
import { mergeYdayStories, wireYdayStories, type YdayStory } from "@/lib/yday-stories";
import { latestResultCircle } from "@/lib/latest-result-circle";
import type { DirectoryPageEvent } from "@/components/events/events-types";

export type FanIdentity = { name: string; email: string; favourite_sport: string };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-11-21" -> "21 NOV" (the YDAY bubble's first line). */
function shortDateCaps(iso: string): string {
  const p = iso.split("-");
  if (p.length !== 3) return iso;
  return `${+p[2]} ${MONTHS[+p[1] - 1].toUpperCase()}`;
}

/** "2026-11-22" -> the previous day, "2026-11-21" (IST). */
function yesterdayIso(today: string): string {
  const d = new Date(today + "T00:00:00+05:30");
  if (Number.isNaN(d.getTime())) return today;
  d.setDate(d.getDate() - 1);
  return d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

type Bubble = {
  key: "tally" | "today" | "yday" | "quiz" | "live" | "athletes";
  line1: string;
  line2: string;
  sub: string;
};

export function StoriesRow({
  events,
  identity,
  today,
}: {
  events: DirectoryPageEvent[] | null;
  identity: FanIdentity | null;
  today: string;
}) {
  const [open, setOpen] = useState<"yday" | "live" | null>(null);

  const yday = useMemo(() => yesterdayIso(today), [today]);

  // v1.4.190 Part B — the YDAY recap reads the live Desk wire too.
  // The static ARTICLES list alone would show the empty state for
  // any yesterday it does not cover even when the Desk had
  // published. v1.4.207: the fetch now starts on mount (same fetch
  // pattern as news.tsx's desk-wire query, its own cache key)
  // because the latest-result circle derives from the same wire;
  // while it is loading the shipped set still shows, and a
  // failed/empty wire leaves the shipped set alone.
  const { data: wireData } = useQuery<{ articles?: any[] }>({
    queryKey: ["/api/desk-wire", "stories-row"],
    queryFn: async () => {
      const res = await fetch("/api/desk-wire");
      if (!res.ok) throw new Error("Failed to fetch Desk wire");
      return res.json();
    },
    staleTime: 15 * 60 * 1000,
  });

  // Yesterday's Desk stories from the STATIC list, newest first
  // (array-index desc breaks a same-date tie, so the newest story on
  // the day leads). The fallback when the wire is down or empty.
  const staticYdayStories = useMemo((): YdayStory[] => {
    const list = [...ARTICLES]
      .map((a, i) => ({ a, i }))
      .filter(({ a }) => a.date === yday)
      .sort((x, y) => y.i - x.i)
      .map(({ a }) => ({ slug: a.slug, title: a.title, dek: a.dek ?? "" }));
    return list;
  }, [yday]);

  // Yesterday's Desk stories, wire first then static, deduped by
  // slug. A Badminton member sees the Badminton highlight first.
  const ydayStories = useMemo(() => {
    const isBadminton = (a: YdayStory) =>
      `${a.slug} ${a.title}`.toLowerCase().includes("badminton") ||
      `${a.slug} ${a.title}`.toLowerCase().includes("lakshya") ||
      `${a.slug} ${a.title}`.toLowerCase().includes("sindhu") ||
      `${a.slug} ${a.title}`.toLowerCase().includes("satwik") ||
      `${a.slug} ${a.title}`.toLowerCase().includes("chirag");
    const merged = mergeYdayStories(wireYdayStories(wireData?.articles, yday), staticYdayStories);
    if (identity?.favourite_sport.toLowerCase() === "badminton") {
      return [...merged].sort((a, b) => Number(isBadminton(b)) - Number(isBadminton(a)));
    }
    return merged;
  }, [wireData, staticYdayStories, yday, identity]);

  // Smart fallback: if fewer than 3 stories match yesterday, surface the newest
  // published articles from content.json + DB articles ("Latest from the Desk").
  const { modalStories, ydayIsFallback } = useMemo(() => {
    if (ydayStories.length >= 3) return { modalStories: ydayStories, ydayIsFallback: false };
    const bySlug = new Map<string, { slug: string; title: string; dek: string; date: string; idx: number }>();
    ARTICLES.forEach((a, i) => {
      if (a.date) bySlug.set(a.slug, { slug: a.slug, title: a.title, dek: a.dek ?? "", date: a.date, idx: i });
    });
    const wire = wireData?.articles ?? [];
    wire.forEach((w, i) => {
      if (!w?.slug) return;
      const prev = bySlug.get(w.slug);
      bySlug.set(w.slug, {
        slug: w.slug,
        title: w.title ?? prev?.title ?? "",
        dek: w.excerpt ?? prev?.dek ?? "",
        date: prev?.date ?? String(w.published_at ?? "").slice(0, 10),
        idx: prev?.idx ?? ARTICLES.length + i,
      });
    });
    const newest = [...bySlug.values()]
      .sort((a, b) => b.date.localeCompare(a.date) || b.idx - a.idx)
      .map(({ slug, title, dek }) => ({ slug, title, dek }));
    const seen = new Set(ydayStories.map((s) => s.slug));
    const combined = [...ydayStories, ...newest.filter((s) => !seen.has(s.slug))].slice(0, 5);
    return { modalStories: combined, ydayIsFallback: true };
  }, [ydayStories, wireData]);

  // v1.4.207 — the latest-result circle: newest qualifying result
  // in the merged wire + shipped set (shipped fallback while the
  // wire loads or if it fails). Null hides the circle.
  const latestCircle = useMemo(
    () => latestResultCircle(wireData?.articles, ARTICLES),
    [wireData],
  );

  const bubbles: Bubble[] = useMemo(() => {
    const list: Bubble[] = [
      { key: "tally", line1: "1,507", line2: "MEDALS", sub: "Medal tally" },
      // v1.4.93 (preview honesty fix): 566 is the 2026–27 directory
      // total, not a count for today — the bubble is the directory
      // entry point ("Events directory"), not a today-events modal.
      { key: "today", line1: String(events?.length ?? "…"), line2: "EVENTS", sub: "Events directory" },
      { key: "yday", line1: shortDateCaps(yday), line2: "RECAP", sub: "Yesterday's highlights" },
      { key: "quiz", line1: "QUIZ", line2: "DAILY", sub: "Quiz of the day" },
      ...(latestCircle
        ? [{ key: "live" as const, line1: latestCircle.line1, line2: latestCircle.line2, sub: latestCircle.sub }]
        : []),
      { key: "athletes", line1: "ATHLETES", line2: "TO WATCH", sub: "Athletes" },
    ];
    // Membership: a Badminton fan leads with the YDAY bubble — it
    // carries yesterday's Badminton highlight (the Hong Kong Open).
    if (identity?.favourite_sport.toLowerCase() === "badminton") {
      const y = list.find((b) => b.key === "yday");
      if (y) return [y, ...list.filter((b) => b.key !== "yday")];
    }
    return list;
  }, [yday, latestCircle, identity, events]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open ]);

  const bubble = (b: Bubble) => {
    const inner = (
      <>
        <span className="f1-story-ring" aria-hidden="true">
          <span className="f1-story-face">
            <span>{b.line1}</span>
            <span>{b.line2}</span>
          </span>
        </span>
        <span className="f1-story-sub">{b.sub}</span>
      </>
    );
    const cls = "f1-story-bubble";
    if (b.key === "yday") {
      return (
        <button key={b.key} type="button" className={cls} data-testid="story-bubble-yday" aria-haspopup="dialog" onClick={() => setOpen("yday")}>
          {inner}
        </button>
      );
    }
    if (b.key === "live") {
      return (
        <button key={b.key} type="button" className={cls} data-testid="story-bubble-live" aria-haspopup="dialog" onClick={() => setOpen("live")}>
          {inner}
        </button>
      );
    }
    const href = b.key === "tally" ? "/legacy" : b.key === "quiz" ? "/fan-zone" : b.key === "today" ? "/events" : "/athletes";
    return (
      <Link key={b.key} href={href} className={cls} data-testid={`story-bubble-${b.key}`}>
        {inner}
      </Link>
    );
  };

  return (
    <section className="f1-stories" aria-label="Today's essentials" data-testid="stories-row">
      <div className="f1-wrap">
        <div className="f1-stories-head">
          <h2>Today&apos;s essentials</h2>
        </div>
        {identity && (
          <p className="f1-story-greeting" data-testid="stories-greeting">
            Welcome back, {identity.name} — leading with {identity.favourite_sport}.{" "}
            <Link href="/events">See {identity.favourite_sport} events →</Link>
          </p>
        )}
        <div className="f1-story-bubbles" role="list">
          {bubbles.map((b) => (
            <div role="listitem" key={b.key}>
              {bubble(b)}
            </div>
          ))}
        </div>
      </div>

      {open === "yday" && (
        <div className="f1-story-overlay" role="dialog" aria-modal="true" aria-label="Yesterday's highlights" onClick={() => setOpen(null)}>
          <div className="f1-story-card" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="f1-story-close" aria-label="Close" onClick={() => setOpen(null)}>
              ×
            </button>
            <p className="f1-story-kicker">
              {ydayIsFallback ? `Latest from the Desk · ${shortDateCaps(yday)}` : `Yesterday's highlights · ${shortDateCaps(yday)}`}
            </p>
            <p className="f1-story-count">
              {ydayIsFallback
                ? `${modalStories.length} latest stories from the Desk`
                : `${modalStories.length} ${modalStories.length === 1 ? "story" : "stories"} from the Desk`}
            </p>
            <ul className="f1-story-list">
              {modalStories.map((a) => (
                <li key={a.slug}>
                  <Link href={`/news/${a.slug}`}>
                    <b>{a.title}</b>
                    <span>{a.dek}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/news" className="f1-story-cta">
              All the latest news →
            </Link>
          </div>
        </div>
      )}

      {open === "live" && latestCircle && (
        <div className="f1-story-overlay" role="dialog" aria-modal="true" aria-label="Latest result" onClick={() => setOpen(null)}>
          <div className="f1-story-card" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="f1-story-close" aria-label="Close" onClick={() => setOpen(null)}>
              ×
            </button>
            <p className="f1-story-kicker">
              {latestCircle.sportLabel} · Latest result · {shortDateCaps(latestCircle.date)}
            </p>
            <h3 className="f1-story-title">{latestCircle.article.title}</h3>
            {latestCircle.article.dek ? (
              <p className="f1-story-dek">{latestCircle.article.dek}</p>
            ) : null}
            <Link href={`/news/${latestCircle.article.slug}`} className="f1-story-cta">
              Read our story →
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
