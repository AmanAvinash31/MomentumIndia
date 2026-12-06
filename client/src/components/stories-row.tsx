/**
 * Stories row (preview §1, FIFA-1) — six circular bubbles above the
 * results strip, one tap to today's essentials. Reworked for v1.4.88
 * to the preview's v20 set:
 *
 *  TALLY    — medal tally            -> /medals
 *  TODAY    — the events directory   -> /events (389 events, 2026–27)
 *  YDAY     — yesterday's highlights -> yesterday's Desk stories modal
 *  QUIZ     — quiz of the day        -> /fan-zone
 *  LIVE     — the Wellington Test    -> Wellington story modal
 *  ATHLETES — athletes to watch      -> /athletes
 *
 * The inner label is two short lines (max ~8 chars each) inside the
 * 72px circle; the descriptive label sits BELOW the ring as a sibling
 * (the v20 fit fix: ring/face are aspect-ratio:1/1, display:grid,
 * flex-shrink:0, overflow:hidden — never inline spans, which stretched
 * the bubbles into ovals in the preview's first pass).
 *
 * Date-driven: the YDAY label is yesterday's date ("21 NOV") and the
 * modal lists yesterday's Desk stories; the LIVE bubble is live only
 * while the Wellington Test is actually in progress (19–23 Nov 2026)
 * — after the Test it becomes "TEST / RESULT" with no live dot, and
 * the modal shows the verified result instead of a live score.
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
import { ARTICLES } from "@/data";
import type { DirectoryPageEvent } from "@/components/events/events-types";

export type FanIdentity = { name: string; email: string; favourite_sport: string };

const WELLINGTON_SLUG = "india-declare-720-9-wellington-day-4-pant-sena-2026";

const TEST_START = "2026-11-19";
const TEST_END = "2026-11-23";
const TEST_SCORE_FROM = "2026-11-22"; // day-4 score is verified from 22 Nov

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

function testDay(today: string): number {
  const start = new Date(TEST_START + "T00:00:00+05:30").getTime();
  const now = new Date(today + "T00:00:00+05:30").getTime();
  return Math.floor((now - start) / 864e5) + 1;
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
  const inTest = today >= TEST_START && today <= TEST_END;
  const day = testDay(today);

  // Yesterday's Desk stories, newest first (array-index desc breaks a
  // same-date tie, so the newest story on the day leads).
  const ydayStories = useMemo(() => {
    const isBadminton = (a: (typeof ARTICLES)[number]) =>
      `${a.slug} ${a.title}`.toLowerCase().includes("badminton") ||
      `${a.slug} ${a.title}`.toLowerCase().includes("lakshya") ||
      `${a.slug} ${a.title}`.toLowerCase().includes("sindhu") ||
      `${a.slug} ${a.title}`.toLowerCase().includes("satwik") ||
      `${a.slug} ${a.title}`.toLowerCase().includes("chirag");
    const list = [...ARTICLES]
      .map((a, i) => ({ a, i }))
      .filter(({ a }) => a.date === yday)
      .sort((x, y) => y.i - x.i)
      .map(({ a }) => a);
    // A Badminton member sees the Badminton highlight first.
    if (identity?.favourite_sport.toLowerCase() === "badminton") {
      return [...list].sort((a, b) => Number(isBadminton(b)) - Number(isBadminton(a)));
    }
    return list;
  }, [yday, identity]);

  const wellington = useMemo(() => ARTICLES.find((a) => a.slug === WELLINGTON_SLUG) ?? null, []);

  const bubbles: Bubble[] = useMemo(() => {
    const list: Bubble[] = [
      { key: "tally", line1: "1,507", line2: "MEDALS", sub: "Medal tally" },
      // v1.4.93 (preview honesty fix): 566 is the 2026–27 directory
      // total, not a count for today — the bubble is the directory
      // entry point ("Events directory"), not a today-events modal.
      { key: "today", line1: String(events?.length ?? 566), line2: "EVENTS", sub: "Events directory" },
      { key: "yday", line1: shortDateCaps(yday), line2: "RECAP", sub: "Yesterday's highlights" },
      { key: "quiz", line1: "QUIZ", line2: "DAILY", sub: "Quiz of the day" },
      inTest
        ? { key: "live", line1: "LIVE", line2: "TEST", sub: "Live Wellington" }
        : { key: "live", line1: "TEST", line2: "RESULT", sub: "Wellington result" },
      { key: "athletes", line1: "ATHLETES", line2: "TO WATCH", sub: "Athletes" },
    ];
    // Membership: a Badminton fan leads with the YDAY bubble — it
    // carries yesterday's Badminton highlight (the Hong Kong Open).
    if (identity?.favourite_sport.toLowerCase() === "badminton") {
      const y = list.find((b) => b.key === "yday");
      if (y) return [y, ...list.filter((b) => b.key !== "yday")];
    }
    return list;
  }, [yday, inTest, identity, events]);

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
          {b.key === "live" && inTest && <span className="f1-story-live-dot" aria-hidden="true" />}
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
      if (!wellington) {
        return (
          <Link key={b.key} href="/news" className={cls} data-testid="story-bubble-live">
            {inner}
          </Link>
        );
      }
      return (
        <button key={b.key} type="button" className={cls} data-testid="story-bubble-live" aria-haspopup="dialog" onClick={() => setOpen("live")}>
          {inner}
        </button>
      );
    }
    const href = b.key === "tally" ? "/medals" : b.key === "quiz" ? "/fan-zone" : b.key === "today" ? "/events" : "/athletes";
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
            <p className="f1-story-kicker">Yesterday&apos;s highlights · {shortDateCaps(yday)}</p>
            {ydayStories.length === 0 ? (
              <p className="f1-story-empty">No Desk stories yesterday — the Desk covers it when it happens.</p>
            ) : (
              <>
                <p className="f1-story-count">
                  {ydayStories.length} {ydayStories.length === 1 ? "story" : "stories"} from the Desk
                </p>
                <ul className="f1-story-list">
                  {ydayStories.map((a) => (
                    <li key={a.slug}>
                      <Link href={`/news/${a.slug}`}>
                        <b>{a.title}</b>
                        <span>{a.dek}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <Link href="/news" className="f1-story-cta">
              All the latest news →
            </Link>
          </div>
        </div>
      )}

      {open === "live" && wellington && (
        <div className="f1-story-overlay" role="dialog" aria-modal="true" aria-label="Wellington Test" onClick={() => setOpen(null)}>
          <div className="f1-story-card" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="f1-story-close" aria-label="Close" onClick={() => setOpen(null)}>
              ×
            </button>
            <p className="f1-story-kicker">
              Wellington Test · {inTest ? `Live · Day ${day} of 5` : "Result"}
            </p>
            <h3 className="f1-story-title">{wellington.title}</h3>
            <p className="f1-story-dek">{wellington.dek}</p>
            <p className="f1-story-dek">
              {today >= TEST_SCORE_FROM
                ? "India 720/9 declared — Pant 128, Rahul 136, Gill 98. New Zealand 368 & 119/2, following on, trail by 233."
                : `Day ${day} of 5 at Basin Reserve, Wellington — India tour of New Zealand.`}
            </p>
            <Link href={`/news/${wellington.slug}`} className="f1-story-cta">
              Read our story →
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
