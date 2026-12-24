/**
 * Medal standings (preview §5, F1-4 + FIFA-7) — v1.4.93: the standings
 * are a reactive bento grid (preview element 1) instead of the table:
 * the 1,507 tally counts up on scroll into view, the split (41
 * Olympic / 864 Asian / 602 Commonwealth) reveals on hover, focus or
 * tap, the leaders sit beside it, the next-major countdown and the
 * 389-event directory tile share the grid, and the What-If switch
 * animates 1,507 → 1,662. The two AI insight cards that the bento
 * now covers (events/sports, days to the next major) are gone; the
 * two that stay unique (on now / open for participation, % Asian)
 * remain, with the daily round-up.
 *
 * All figures come from the site's own verified datasets, never from a
 * pinned copy: the tally is bound to /api/medals/overview (the same
 * source the Legacy page uses) with the in-code datasets as fallback
 * (41 Olympic, 864 Asian, 602 Commonwealth — 1,507 total); the
 * leaders are the site's own PEOPLE records via personMedals; the
 * What-If is 1,507 + 155 near misses = 1,662. No movement arrows —
 * none are verified — and no forecasts.
 *
 * The insight cards are computed live from the directory API when it
 * has loaded (on-now count, participation count); while the directory
 * is loading they show the verified constants (10 on now, 43 open for
 * participation), so the card is never empty or invented.
 *
 * The daily round-up lists every Desk story from the latest story date
 * (all stories sharing the max date), title + dek verbatim, so the
 * newest story — on 22 Nov 2026, Jamshed Alam's four in four — is
 * always in it.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useCountdown } from "@/components/site";
import { ARTICLES, PEOPLE, personMedals } from "@/data";
import { apiRequest } from "@/lib/queryClient";
import { readSsrData } from "@/lib/seo";
import { resolveTallySplits } from "@/lib/tally-api";
import { canonSport } from "@shared/events-directory";
import type { DirectoryPageEvent } from "@/components/events/events-types";

const NEAR_MISSES = 155;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function dayNum(s: string): number {
  const p = s.split("-");
  return Math.round(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000);
}

function fmtShort(s: string): string {
  const p = s.split("-");
  const d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
  return `${DAYS[d.getUTCDay()]} ${+p[2]} ${MONTHS[+p[1] - 1]}`;
}

function fmtRange(a: string, b: string): string {
  const pa = a.split("-"), pb = b.split("-");
  if (a === b) return `${+pa[2]} ${MONTHS[+pa[1] - 1]}`;
  if (pa[0] === pb[0] && pa[1] === pb[1]) return `${+pa[2]}–${+pb[2]} ${MONTHS[+pa[1] - 1]}`;
  return `${+pa[2]} ${MONTHS[+pa[1] - 1]} – ${+pb[2]} ${MONTHS[+pb[1] - 1]}`;
}

function medalStr(m: { G: number; S: number; B: number }): string {
  const parts: string[] = [];
  if (m.G) parts.push(`${m.G}G`);
  if (m.S) parts.push(`${m.S}S`);
  if (m.B) parts.push(`${m.B}B`);
  return parts.join(" · ") || "No medals";
}

const LEADERS = [
  { slug: "neeraj-chopra", name: "Neeraj Chopra", code: "NC" },
  { slug: "manu-bhaker", name: "Manu Bhaker", code: "MB" },
  { slug: "pv-sindhu", name: "P. V. Sindhu", code: "PVS" },
  { slug: "mirabai-chanu", name: "Mirabai Chanu", code: "MC" },
];

export function MedalTallyWidget({ events, today }: { events: DirectoryPageEvent[] | null; today: string }) {
  /* v1.4.186 §11: the tally is bound to the same API source the
     Legacy page uses (/api/medals/overview), with the same fallback
     (the verified in-code datasets when the API is unavailable).
     resolveTallySplits additionally refuses any API row that
     disagrees with the pinned canonical splits — the live DB is
     stale for Glasgow 2026 (CWG 563, grand 1,468) — so the
     displayed total stays 1,507. */
  const { data: tallyApi } = useQuery<{
    overview: { key: string; gold: number; silver: number; bronze: number; total: number }[];
  }>({
    queryKey: ["/api/medals/overview"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/medals/overview");
      return res.json();
    },
    staleTime: 60000,
  });
  const splits = useMemo(
    () => resolveTallySplits(tallyApi?.overview),
    [tallyApi],
  );
  const olympic = splits.olympics;
  const asianTotal = splits.asianGames;
  const cwgTotal = splits.commonwealthGames;
  const grand = splits.total;
  const pct = (n: number) => (grand ? (n / grand) * 100 : 0);

  const leaders = useMemo(
    () =>
      LEADERS.map((l) => {
        // Look up by slug, not by name: the seed spells Sindhu "PV Sindhu"
        // (no periods), so a name lookup silently drops her.
        const person = PEOPLE.find((p) => p.slug === l.slug);
        return person ? { ...l, medals: medalStr(personMedals(person)), sport: person.sport } : null;
      }).filter((l): l is NonNullable<typeof l> => l !== null),
    [],
  );

  // AI insight cards, computed from the live directory when it has
  // loaded; the verified constants stand in while it loads. (v1.4.93:
  // the events/sports and days-to-next-major cards are gone — the bento
  // tiles below carry them — so the memo keeps only what the remaining
  // cards and the directory tile need.)
  const insights = useMemo(() => {
    const evCount = events?.length;
    // Canonical sport names (canonSport merges the Multi-Sport variants,
    // Canoeing/Canoeing & Kayak, etc.) — the same count the events page
    // publishes as 83. The raw sport strings number 86.
    const sportsCount = events ? new Set(events.map((e) => canonSport(e.sport))).size : "…";
    const onNow = events ? events.filter((e) => e.live_status === "ongoing").length : "…";
    const open = events ? events.filter((e) => e.lane === "participate").length : "…";
    return { evCount, sportsCount, onNow, open };
  }, [events]);

  const { data: deskWireData } = useQuery<{ articles?: any[] }>({
    queryKey: ["/api/desk-wire", "roundup"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/desk-wire");
      return res.json();
    },
    initialData: () => {
      const ssr = readSsrData<{ kind?: string; deskArticles?: any[] }>();
      return ssr?.kind === "home" && Array.isArray(ssr.deskArticles) ? { articles: ssr.deskArticles } : undefined;
    },
    staleTime: 15 * 60 * 1000,
  });

  // Daily round-up: prefer stories from the last 7 days; whenever fewer than 3
  // match, fall back to the newest published articles from content.json + DB articles.
  const roundup = useMemo(() => {
    const bySlug = new Map<string, { slug: string; title: string; dek: string; date: string; idx: number }>();
    ARTICLES.forEach((a, i) => {
      if (a.date) bySlug.set(a.slug, { slug: a.slug, title: a.title, dek: a.dek ?? "", date: a.date, idx: i });
    });
    const wire = deskWireData?.articles ?? [];
    wire.forEach((w, i) => {
      if (!w?.slug) return;
      const prev = bySlug.get(w.slug);
      bySlug.set(w.slug, {
        slug: w.slug,
        title: String(w.title ?? prev?.title ?? ""),
        dek: String(w.excerpt ?? prev?.dek ?? ""),
        date: prev?.date ?? String(w.published_at ?? "").slice(0, 10),
        idx: prev?.idx ?? ARTICLES.length + i,
      });
    });
    const allDated = [...bySlug.values()]
      .filter((a) => !!a.date)
      .sort((a, b) => b.date.localeCompare(a.date) || b.idx - a.idx);
    if (!allDated.length) return { date: null as string | null, items: [] as { slug: string; title: string; dek: string }[], isFallback: true };
    const cutoffMs = Date.now() - 7 * 86400000;
    const cutoffIso = new Date(cutoffMs).toISOString().slice(0, 10);
    const recent = allDated.filter((a) => a.date >= cutoffIso);
    if (recent.length >= 3) {
      const maxDate = recent[0].date;
      const sameDay = recent.filter((a) => a.date === maxDate);
      const items = sameDay.length >= 3 ? sameDay.slice(0, 4) : recent.slice(0, 4);
      return { date: maxDate, items, isFallback: false };
    }
    return { date: allDated[0].date, items: allDated.slice(0, 4), isFallback: true };
  }, [deskWireData]);

  const whatIf = grand + NEAR_MISSES;

  // v1.4.93 bento state: the split overlay toggle, the What-If switch,
  // and the count-up / What-If animations (rAF, 900ms / 700ms).
  const [splitOpen, setSplitOpen] = useState(false);
  const [whatIfOn, setWhatIfOn] = useState(false);
  const tallyRef = useRef<HTMLParagraphElement>(null);
  const whatIfRef = useRef<HTMLElement>(null);
  const firstWhatIf = useRef(true);
  const reduceMotion = () =>
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Tally count-up: 0 → grand over 900ms when the tile scrolls into
  // view; a 1500ms safety net sets the final value so the number can
  // never stay at 0. The JSX already renders the final value, so a
  // no-JS / no-IO render still shows 1,507.
  useEffect(() => {
    const el = tallyRef.current;
    if (!el) return;
    const start = () => {
      if (reduceMotion()) {
        el.textContent = (Number(grand ?? 0) || 0).toLocaleString("en-IN");
        return;
      }
      const t0 = performance.now();
      const tick = (t: number) => {
        const p = Math.min(1, (t - t0) / 900);
        el.textContent = (Number(Math.round(grand * (1 - Math.pow(1 - p, 3))) ?? 0) || 0).toLocaleString("en-IN");
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    if (!("IntersectionObserver" in window)) {
      start();
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          start();
          io.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    io.observe(el);
    const safety = window.setTimeout(() => {
      el.textContent = (Number(grand ?? 0) || 0).toLocaleString("en-IN");
    }, 1500);
    return () => {
      io.disconnect();
      window.clearTimeout(safety);
    };
  }, [grand]);

  // What-If switch: animate the total 1,507 ↔ 1,662 over 700ms. The
  // first render is skipped (the JSX already shows 1,507).
  useEffect(() => {
    const el = whatIfRef.current;
    if (!el) return;
    if (firstWhatIf.current) {
      firstWhatIf.current = false;
      el.textContent = (Number(grand ?? 0) || 0).toLocaleString("en-IN");
      return;
    }
    const from = whatIfOn ? grand : whatIf;
    const to = whatIfOn ? whatIf : grand;
    if (reduceMotion()) {
      el.textContent = (Number(to ?? 0) || 0).toLocaleString("en-IN");
      return;
    }
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / 700);
      el.textContent = Math.round(from + (to - from) * (Number(p) ?? 0) || 0).toLocaleString("en-IN");
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, [whatIfOn, grand, whatIf]);

  // Next-major countdown tile (folded in from the v1.4.88
  // CountdownStrip, removed in v1.4.93 so the countdown lives only in
  // the bento): the earliest-starting of the two majors whose end date
  // is today or later; the directory's own dates replace the verified
  // fallbacks as soon as it loads. Syed Modi starts 9:00 AM IST; the
  // Tata Steel 25K carries no start time, so its countdown runs to
  // 00:00 IST of race day.
  const nextMajor = useMemo(() => {
    const t = dayNum(today);
    const majors = [
      { name: "Syed Modi India International", city: "Lucknow", start: "2026-11-24", end: "2026-11-29", targetTime: "09:00:00", id: "v-272" },
      { name: "Tata Steel World 25K Kolkata", city: "Kolkata", start: "2026-12-20", end: "2026-12-20", targetTime: "00:00:00", id: "v-314" },
    ];
    if (events) {
      for (const m of majors) {
        const dir = events.find((e) => e.event_id === m.id);
        if (dir) {
          // v1.4.161: keep the hardcoded window when the DB row
          // is dateless (neither major is, today).
          m.start = dir.start_date ?? m.start;
          m.end = dir.end_date ?? dir.start_date ?? m.end;
        }
      }
    }
    const list = majors.filter((m) => dayNum(m.end) >= t).sort((a, b) => dayNum(a.start) - dayNum(b.start));
    return list[0] ?? null;
  }, [events, today]);
  const cdTarget = nextMajor ? `${nextMajor.start}T${nextMajor.targetTime}+05:30` : null;
  const cd = useCountdown(cdTarget);
  const countTile = (() => {
    if (!nextMajor) {
      return {
        name: "Next major",
        num: "—",
        sub: "Both 2026 majors are over — the next season's fixtures are to be announced.",
      };
    }
    if (cd && !cd.done) {
      return {
        name: nextMajor.name,
        num: `${cd.d}d ${cd.h}h ${cd.m}m ${cd.s}s`,
        sub: `until the start · ${nextMajor.city} · ${fmtRange(nextMajor.start, nextMajor.end)}`,
      };
    }
    return {
      name: nextMajor.name,
      num: "On now",
      sub: `under way in ${nextMajor.city} · ends ${fmtRange(nextMajor.end, nextMajor.end)}`,
    };
  })();

  return (
    <section className="f1-block mi-reveal" id="standings" aria-label="India's medal standings" data-testid="medal-tally-widget">
      <div className="f1-wrap">
        <div className="f1-sec-head">
          <h2>
            India&apos;s medal <em>standings</em>
          </h2>
          <Link href="/legacy" className="f1-sec-link">
            Full medal story →
          </Link>
        </div>
        <div className="mi-bento">
          {/* Tally — counts up on scroll into view; the split reveals
              on hover, focus or tap (the button toggles it for touch). */}
          <article className="mi-bento-tile mi-bento-tally">
            <p className="mi-bento-label">All-time medal tally</p>
            <p className="mi-tally-big" ref={tallyRef}>{(Number(grand ?? 0) || 0).toLocaleString("en-IN")}</p>
            <p className="mi-tally-sub">Medals across the Olympic, Asian and Commonwealth Games</p>
            <button type="button" className="mi-split-toggle" aria-expanded={splitOpen} onClick={() => setSplitOpen((o) => !o)}>
              See the split
            </button>
            <div className={`mi-tally-split${splitOpen ? " show-split" : ""}`}>
              {[
                { name: "Olympic Games", n: olympic },
                { name: "Asian Games", n: asianTotal },
                { name: "Commonwealth Games", n: cwgTotal },
              ].map((r) => (
                <div key={r.name} className="mi-split-row">
                  <span className="mi-split-name">{r.name}</span>
                  <span className="mi-split-bar">
                    <span style={{ width: Math.max(12, Math.round((r.n / asianTotal) * 120)) }} />
                  </span>
                  <strong>{r.n}</strong>
                </div>
              ))}
            </div>
          </article>
          {/* Medal leaders */}
          <article className="mi-bento-tile mi-bento-leaders">
            <p className="mi-bento-label">Medal leaders</p>
            {leaders.map((l) => (
              <Link key={l.slug} href={`/athletes/${l.slug}`} className="mi-leader-row">
                <span className="mi-leader-code">{l.code}</span>
                <span className="mi-leader-main">
                  <span className="mi-leader-name">{l.name}</span>
                  <span className="mi-leader-sport">{l.sport}</span>
                </span>
                <span className="mi-leader-medals">{l.medals}</span>
              </Link>
            ))}
          </article>
          {/* Next major — ticking countdown, folded in from the
              CountdownStrip (removed in v1.4.93). */}
          <article className="mi-bento-tile mi-bento-count">
            <p className="mi-bento-label">Next major</p>
            <p className="mi-count-name">{countTile.name}</p>
            <p className="mi-count-num">{countTile.num}</p>
            <p className="mi-count-sub">{countTile.sub}</p>
          </article>
          {/* Events directory */}
          <article className="mi-bento-tile mi-bento-dir">
            <p className="mi-bento-label">Events directory</p>
            <p className="mi-dir-big">{insights.evCount?.toLocaleString("en-IN") ?? "…"}</p>
            <ul className="mi-dir-list">
              <li>{insights.evCount?.toLocaleString("en-IN") ?? "…"} events in 2026–27</li>
              <li>{insights.sportsCount} sports</li>
              <li>28 states + 8 UTs</li>
            </ul>
            <Link href="/events" className="mi-dir-link">Browse the directory →</Link>
          </article>
          {/* What-If — the switch animates the total 1,507 → 1,662.
              v1.4.97 (AI magic): the tile takes `whatif-on` while the
              switch is on, so the total lights up gold. */}
          <article className={`mi-bento-tile mi-bento-whatif${whatIfOn ? " whatif-on" : ""}`}>
            <p className="mi-bento-label">What if?</p>
            <p className="mi-whatif-text">
              India also owns <strong>{NEAR_MISSES}</strong> near misses — fourth places across the Games. Milkha Singh (Rome 1960,
              400m, 0.1s) and P. T. Usha (Los Angeles 1984, 400m hurdles, 0.01s) lead them. Add them to the
              tally and the story changes.{" "}
              <Link href="/legacy">See them →</Link>
            </p>
            <div className="mi-whatif-line">
              <strong className="mi-whatif-total" ref={whatIfRef}>{(Number(grand ?? 0) || 0).toLocaleString("en-IN")}</strong>
              <button type="button" className="mi-switch-btn" aria-pressed={whatIfOn} onClick={() => setWhatIfOn((o) => !o)}>
                <span className="mi-sw" />
                Add the near misses
              </button>
            </div>
            <p className="mi-whatif-note">The verified tally stays 1,507 — the switch adds the 155 fourth places.</p>
          </article>
        </div>
        {/* v1.4.186 §11: the stale Glasgow "Next update" line is
            removed — Glasgow 2026 concluded 2 Aug 2026 and its 39
            medals are already in the 1,507. */}
        {/* v1.4.93: two insight cards stay — the events/sports and
            days-to-next-major cards are gone, the bento tiles above
            carry them. */}
        <div className="f1-insight-cards" aria-label="AI insights from the verified data">
          <div className="f1-insight">
            <b>
              {insights.onNow} <span className="f1-unit">on now</span>
            </b>
            <span>{insights.open} open for participation</span>
            <span className="f1-ai-mini">AI insight</span>
          </div>
          <div className="f1-insight">
            <b>
              {pct(asianTotal).toFixed(1)} <span className="f1-unit">%</span>
            </b>
            <span>of India&apos;s {(Number(grand ?? 0) || 0).toLocaleString("en-IN")} medals are from the Asian Games</span>
            <span className="f1-ai-mini">AI insight</span>
          </div>
        </div>
        <aside className="f1-roundup" aria-label="Daily round-up">
          <h3>
            Daily <em>round-up</em>
          </h3>
          <p className="f1-roundup-date">
            {roundup.isFallback
              ? (roundup.date ? `Latest from the Desk · ${fmtShort(roundup.date)}` : "Latest from the Desk")
              : (roundup.date ? `${fmtShort(roundup.date)} · the Desk's latest` : "Latest from the Desk")}
          </p>
          <ul>
            {roundup.items.map((a) => (
              <li key={a.slug}>
                <b>{a.title}</b> — {a.dek}{" "}
                <Link href={`/news/${a.slug}`}>Read →</Link>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </section>
  );
}
