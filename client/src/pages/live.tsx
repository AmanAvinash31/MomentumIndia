import { useMemo, useState, type ReactNode } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Trophy, Tv, Users, ShieldCheck } from "lucide-react";
import { Container, Kicker, SectionHead, PageHero, Tabs, MedalTriplet, useCountdown, StackBar } from "@/components/site";
import { CalButton, type CalEvent } from "@/components/action-buttons";
import { Src, STATES_UT } from "@/pages/nation";
import { LSRC, WATCH, LEAGUES, KIYG25, NG25, type LeagueKey, type StateRow } from "@/data/live";
import { PEOPLE } from "@/data";
import { usePollInterval } from "@/lib/live-stream";
import { cn } from "@/lib/utils";
import { apiRequest } from "@/lib/queryClient";
import { MomentsRail } from "@/components/moments-rail";

/* ---------- shared ---------- */
type LiveMedal = { id: number; date: string; athlete: string; sport: string; event: string; medal: "G" | "S" | "B"; state: string | null; link: string | null };
type Fixture = { id: number; league: string; date: string; time: string | null; home: string; away: string; venue: string | null; home_score: number | null; away_score: number | null; status: string };
const slugOf = (name: string) => PEOPLE.find(p => p.name.toLowerCase() === name.toLowerCase())?.slug;
const istDate = (d: string) => new Date(d + "T00:00:00+05:30").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const fixtureEvent = (f: Fixture): CalEvent => {
  const start = `${f.date}T${f.time ?? "19:30"}:00+05:30`;
  const end = new Date(new Date(start).getTime() + (f.league === "pkl" ? 1 : 2) * 36e5).toISOString();
  return { id: `fx-${f.id}`, title: `${f.home} vs ${f.away}`, start, end, where: f.venue ?? "", note: `${LEAGUES[f.league as LeagueKey]?.name ?? f.league}. Watch: ${f.league === "isl" ? "Sony Sports Network, SonyLIV, YouTube" : "see Momentum India"}` };
};
function Countdown({ at, dark }: { at: string; dark?: boolean }) {
  const cd = useCountdown(at);
  if (!cd || cd.done) return null;
  return <div className="flex gap-2 tnum">{([["days", cd.d], ["hrs", cd.h], ["min", cd.m], ["sec", cd.s]] as const).map(([l, v]) => (
    <span key={l} className={cn("min-w-[4.25rem] rounded-lg px-2 py-2 text-center", dark ? "bg-white/10" : "bg-muted")}><b className="block font-display text-3xl leading-none">{String(v).padStart(2, "0")}</b><span className={cn("text-[0.65rem] font-bold uppercase tracking-[0.12em]", dark ? "text-paper/60" : "text-muted-foreground")}>{l}</span></span>))}</div>;
}
function timeAgo(dateStr?: string | null): string {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "";
  const diff = Math.max(0, Date.now() - d.getTime());
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins === 1) return "1 min ago";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs === 1) return "1 hr ago";
  if (hrs < 24) return `${hrs} hrs ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

/* ===================================================== where to watch */
/* B57 (v1.4.75): statuses are honest about the calendar. "underway" is a
   season that has started but has no match on right now — it is never
   labelled LIVE. Nothing on this page is ever labelled LIVE. */
const STATUS_LABEL: Record<string, string> = { live: "On now", soon: "Starts soon", underway: "Under way", upcoming: "Upcoming", tbc: "To be confirmed", done: "Replays" };

interface DynamicBroadcastItem {
  id: string;
  event_title: string;
  sport: string;
  tournament: string;
  channel: string;
  streaming_platform: string;
  free_tier: string | null;
  time_window_ist: string;
  official_link: string | null;
  status: string;
}

type GuideCard = { comp: string; when: string; tv: string; stream: string; free?: string; status: string; src: string; href?: string; lastVerified?: string };
function WatchCard({ w }: { w: GuideCard }) {
  if (!w) return null;
  return (
    <div className="rounded-lg border border-border bg-card p-5" data-testid={`watch-${w.comp.slice(0, 12)}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-bold"><Tv className="h-4 w-4 text-primary" />{w.comp}</p>
        <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold", w.status === "soon" || w.status === "underway" ? "bg-indgreen/15 text-indgreen" : w.status === "tbc" ? "bg-saffron/15 text-saffron" : "bg-muted text-muted-foreground")}>{STATUS_LABEL[w.status]}</span>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">{w.when}</p>
      <dl className="mt-3 grid gap-1.5 text-sm">
        <div><dt className="inline font-bold">TV: </dt><dd className="inline">{w.tv}</dd></div>
        <div><dt className="inline font-bold">Streaming: </dt><dd className="inline">{w.stream}</dd></div>
        {w.free && <div><dt className="inline font-bold">Free: </dt><dd className="inline">{w.free}</dd></div>}
      </dl>
      <p className="mt-3 text-xs text-muted-foreground">Source: <Src href={w.src}>{new URL(w.src).hostname.replace(/^www\./, "")}</Src>{w.lastVerified ? ` · Checked ${w.lastVerified}` : ""}</p>
      {w.href && <p className="mt-3"><Link href={w.href} className="inline-flex items-center gap-1 text-sm font-bold text-primary hover:underline">More on this competition<ArrowRight className="h-3.5 w-3.5" /></Link></p>}
    </div>
  );
}

/* B57 (v1.4.75): the broadcast feed marks every row "soon" (is_live is 0
   for all of them), which mislabels the two concluded 2026 Games and the
   ISL season that started 10 October. Reconcile against the verified
   calendar: both 2026 Games are done, the ISL is under way, everything
   else is to be confirmed until dates are announced. */
function apiStatus(b: DynamicBroadcastItem): string {
  if (b.status === "live") return "live";
  const t = `${b.tournament} ${b.event_title}`.toLowerCase();
  if (t.includes("asian games") || t.includes("asian para games")) return "done";
  if (t.includes("indian super league")) return "underway";
  return "tbc";
}

function DynamicWatchCard({ b }: { b: DynamicBroadcastItem }) {
  const status = apiStatus(b);
  const isSoon = status === "soon" || status === "live" || status === "underway";
  /* No invented fallback: if the feed publishes no streaming platform,
     the line is omitted rather than filled with a guessed service. */
  const streamPlatform = b.streaming_platform || (b as any).stream_app || "";
  const streamLink = b.official_link || (b as any).stream_url;
  const timeWindow = b.time_window_ist || (b as any).start_time_ist;

  return (
    <div className="rounded-lg border border-border bg-card p-5" data-testid={`watch-${b.id}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-bold"><Tv className="h-4 w-4 text-primary" />{b.tournament || b.event_title}</p>
        <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold", isSoon ? "bg-indgreen/15 text-indgreen" : status === "tbc" ? "bg-saffron/15 text-saffron" : "bg-muted text-muted-foreground")}>
          {STATUS_LABEL[status] ?? status}
        </span>
      </div>
      {timeWindow && <p className="mt-1 text-sm text-muted-foreground">{timeWindow}</p>}
      <dl className="mt-3 grid gap-1.5 text-sm">
        <div><dt className="inline font-bold">TV: </dt><dd className="inline">{b.channel}</dd></div>
        {streamPlatform && <div><dt className="inline font-bold">Streaming: </dt><dd className="inline text-primary font-medium">{streamPlatform}</dd></div>}
        {b.free_tier && <div><dt className="inline font-bold">Free: </dt><dd className="inline">{b.free_tier}</dd></div>}
      </dl>
      {streamLink && (
        <p className="mt-3 text-xs text-muted-foreground">
          Official Provider: <a href={streamLink} target="_blank" rel="noopener noreferrer" className="underline hover:text-primary">{(() => { try { return new URL(streamLink).hostname.replace(/^www\./, ""); } catch { return "Stream Portal"; } })()}</a>
        </p>
      )}
    </div>
  );
}

/* B57 (v1.4.75): the broadcast guide is the dated, source-linked WATCH
   list (checked 8 October 2026). The /api/watch/schedule feed is a
   hard-coded sync whose rows contradict it where they overlap — it lists
   Star Sports / Disney+ Hotstar at 20:00 daily for Pro Kabaddi Season 13,
   whose dates have not yet been announced, and it marks the concluded
   2026 Games "soon". So the feed only supplements
   the guide where the guide has no entry (bilateral cricket); it never
   overrides a verified guide entry. */
type GuideEntry = { id: string; comp: string; when: string; tv: string; stream: string; free?: string; status: string; src: string; href?: string };
const STATIC_GUIDE: GuideEntry[] = WATCH.map(w => ({
  id: w.comp.toLowerCase().replace(/\W+/g, "-"),
  comp: w.comp, when: w.when, tv: w.tv, stream: w.stream, free: w.free,
  status: w.status, src: w.src, href: w.href,
}));
const coveredByStatic = (tournament: string) => {
  const t = tournament.toLowerCase();
  return t.includes("super league") || t.includes("asian games") || t.includes("asian para games") || t.includes("kabaddi") || t.includes("hockey india league");
};

export function WhereToWatch() {
  const [statusFilter, setStatusFilter] = useState<"all" | "underway" | "tbc" | "done">("all");
  const [q, setQ] = useState("");
  const { data: watchData, isLoading: watchLoading } = useQuery<{
    broadcasts: DynamicBroadcastItem[];
    source: string;
    updated_at: string;
  }>({
    queryKey: ["/api/watch/schedule"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/watch/schedule");
      return res.json();
    },
    staleTime: 60000,
  });

  const { data } = useQuery<{ fixtures: Fixture[] }>({ queryKey: ["/api/fixtures"] });
  const up = (data?.fixtures ?? []).filter(f => f.status !== "final").slice(0, 14);
  const days = [...new Set(up.map(f => f.date))];

  /* Feed rows the static guide does not already cover, reconciled to
     honest statuses (see apiStatus). */
  const extraRaw = (watchData?.broadcasts ?? []).filter(b => !coveredByStatic(b.tournament || b.event_title));
  const ql = q.toLowerCase();
  const matches = (text: string) => !ql || text.toLowerCase().includes(ql);
  const shownStatic = STATIC_GUIDE.filter(g =>
    (statusFilter === "all" || g.status === statusFilter) && matches(`${g.comp} ${g.tv} ${g.stream}`));
  const shownExtra = extraRaw.filter(b =>
    (statusFilter === "all" || apiStatus(b) === statusFilter) && matches(`${b.tournament} ${b.event_title} ${b.channel} ${b.streaming_platform}`));

  return (
    <>
      <PageHero kicker="Where to watch · Times in IST" img="/img/crowd.webp" title="Never miss India in action" dek="TV channels, streaming apps and start times for every competition we cover, with one-tap calendar reminders." />
      <Container className="py-12 md:py-16">
        <SectionHead
          kicker="Broadcasters"
          title="Who shows what in India"
          dek="TV channels and streaming apps for every competition we cover, checked against the broadcasters' own announcements."
        />
        {/* B59 (v1.4.75): the page had zero controls. Status chips + search
            filter the guide that is actually shown. */}
        <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Filter broadcast guide">
          {(["all", "underway", "tbc", "done"] as const).map(s => (
            <button key={s} type="button" onClick={() => setStatusFilter(s)} aria-pressed={statusFilter === s}
              className={cn("rounded-full border px-3 py-1.5 text-sm font-bold", statusFilter === s ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-foreground")}>
              {s === "all" ? "All" : STATUS_LABEL[s]}</button>))}
          <label className="relative ml-auto w-full sm:w-64"><span className="sr-only">Search competitions or channels</span>
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search a competition or channel" data-testid="input-watch-search" className="h-10 w-full rounded-full border border-input bg-background pl-4 pr-4 text-sm outline-none focus:ring-2 focus:ring-primary" /></label>
        </div>
        <p className="mb-4 text-xs text-muted-foreground">Broadcast guide checked 8 October 2026. Broadcasters change between seasons — we re-check before each event. {watchData?.source ? `Feed: ${watchData.source}.` : ""}</p>

        {watchLoading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {[0, 1, 2].map(i => <div key={i} className="mi-skeleton h-44" aria-hidden="true">&nbsp;</div>)}
          </div>
        ) : shownStatic.length + shownExtra.length === 0 ? (
          <div className="mi-empty" role="status"><p>No broadcast guide matches that filter.</p><span className="mi-empty--sub">Try another status or clear the search.</span></div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {shownStatic.map(g => <WatchCard key={g.id} w={g} />)}
            {shownExtra.map(b => <DynamicWatchCard key={b.id} b={b} />)}
          </div>
        )}
        <p className="mt-4 text-sm text-muted-foreground">Broadcasters change between seasons. We check these before each event; tell us about a change on the <Link href="/about/standards" className="font-bold text-primary hover:underline">corrections page</Link>. Where a competition's broadcast details have not been published, the card says so — we do not guess channels or times.</p>

        {/* Moments rail (F1-12, FIFA-10, FIFA-15): on-now items mixed
            with year-labelled archive moments from the site's own
            records. No duration is shown unless the data holds one —
            none does, so every card says so. */}
        <MomentsRail />

        {up.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-8 text-center text-muted-foreground">
            <p className="font-display text-lg font-semibold text-foreground">No live data yet, check back soon</p>
            <p className="mt-1 text-sm">Upcoming league fixtures will appear here once announced.</p>
            <div className="mt-3">
              <Link href="/schedule" className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:brightness-105">
                Check schedule & countdowns<ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">{days.map(d => (
            <div key={d}><p className="mb-2 text-sm font-bold uppercase tracking-[0.12em] text-muted-foreground">{istDate(d)}</p>
              <ul className="space-y-1 rounded-lg">{up.filter(f => f.date === d).map(f => <FixtureRow key={f.id} f={f} />)}</ul></div>
          ))}</div>
        )}
      </Container>
    </>
  );
}
function FixtureRow({ f, showLeague = true }: { f: Fixture; showLeague?: boolean }) {
  const done = f.home_score != null && f.away_score != null;
  /* A fixture whose date has passed with no score published is not an
     upcoming fixture: no "Remind me" for a match that already happened,
     and no invented result — say the result has not been published. */
  const todayIst = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const pastUnplayed = !done && f.date < todayIst;
  return (
    <li className="grid grid-cols-[3.5rem_1fr_auto] items-center gap-3 p-3 sm:grid-cols-[4rem_1fr_auto_auto]" data-testid={`fixture-${f.id}`}>
      <span className="font-bold tnum">{f.time ?? "TBC"}</span>
      <div className="min-w-0"><p className="font-bold">{f.home} <span className="font-normal text-muted-foreground">{done ? <b className="text-foreground tnum">{f.home_score}–{f.away_score}</b> : "vs"}</span> {f.away}</p>
        <p className="truncate text-xs text-muted-foreground">{showLeague && <>{LEAGUES[f.league as LeagueKey]?.name ?? f.league.toUpperCase()} · </>}{f.venue ?? "Venue to be confirmed"}{f.league === "isl" && " · Sony Sports, SonyLIV, YouTube"}</p></div>
      {f.status === "live" ? <span className="rounded-full bg-indgreen/15 px-2 py-0.5 text-xs font-bold text-indgreen">On now</span> : done ? <span className="text-xs font-bold text-muted-foreground">Full time</span> : pastUnplayed ? <span className="text-xs font-bold text-muted-foreground">Result not published</span> : <CalButton evs={[fixtureEvent(f)]} name={`fixture-${f.id}`} label="Remind me" className="hidden px-3 py-1.5 text-xs sm:inline-flex" />}
      <span className="hidden sm:block" />
    </li>
  );
}

/* ===================================================== leagues */
type Standing = { team: string; p: number; w: number; d: number; l: number; f: number; a: number; pts: number };
function standings(teams: string[], fx: Fixture[], pts: [number, number, number]): Standing[] {
  const m = new Map<string, Standing>(teams.map(t => [t, { team: t, p: 0, w: 0, d: 0, l: 0, f: 0, a: 0, pts: 0 }]));
  for (const x of fx) {
    if (x.home_score == null || x.away_score == null) continue;
    const h = m.get(x.home) ?? (m.set(x.home, { team: x.home, p: 0, w: 0, d: 0, l: 0, f: 0, a: 0, pts: 0 }), m.get(x.home)!);
    const a = m.get(x.away) ?? (m.set(x.away, { team: x.away, p: 0, w: 0, d: 0, l: 0, f: 0, a: 0, pts: 0 }), m.get(x.away)!);
    h.p++; a.p++; h.f += x.home_score; h.a += x.away_score; a.f += x.away_score; a.a += x.home_score;
    if (x.home_score > x.away_score) { h.w++; a.l++; h.pts += pts[0]; a.pts += pts[2]; } else if (x.home_score < x.away_score) { a.w++; h.l++; a.pts += pts[0]; h.pts += pts[2]; } else { h.d++; a.d++; h.pts += pts[1]; a.pts += pts[1]; }
  }
  return [...m.values()].sort((x, y) => y.pts - x.pts || (y.f - y.a) - (x.f - x.a) || y.f - x.f || x.team.localeCompare(y.team));
}
export function Leagues() {
  const [k, setK] = useState<LeagueKey>("isl");
  /* B59 (v1.4.75): the tabs were the page's only control. Fixture filter
     chips (results vs upcoming) filter the verified fixture list below. */
  const [fxFilter, setFxFilter] = useState<"all" | "results" | "upcoming">("all");
  const L = LEAGUES[k];

  // 1. ISL Football Standings from TheSportsDB
  const { data: standingsData } = useQuery<{ standings: any[]; source: string; updated_at: string }>({
    queryKey: ["/api/standings/football"],
    enabled: k === "isl",
    staleTime: 60000,
  });

  // 2. League fixtures
  const { data: fixturesData } = useQuery<{ fixtures: Fixture[] }>({
    queryKey: [`/api/fixtures?league=${k}`],
  });

  // 3. News headlines for PKL / HIL
  const sportName = k === "pkl" ? "Kabaddi" : k === "hil" ? "Hockey" : "Football";
  const { data: newsData } = useQuery<{ news: any[] }>({
    queryKey: ["/api/agent/news", sportName],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/agent/news?sport=${encodeURIComponent(sportName)}&limit=6`);
      return res.json();
    },
    staleTime: 60000,
  });

  const fx = fixturesData?.fixtures ?? [];
  const islStandings = standingsData?.standings ?? [];
  const leagueNews = newsData?.news ?? [];

  const officialLinks: Record<LeagueKey, { name: string; url: string; note: string }> = {
    isl: { name: "Indian Super League Official Portal", url: "https://www.indiansuperleague.com", note: "Official ISL live match centre & club roster" },
    pkl: { name: "Pro Kabaddi League Official Portal", url: "https://www.prokabaddi.com", note: "Official PKL schedule, live scorecards & player raids" },
    hil: { name: "Hockey India League Official Portal", url: "https://www.hockeyindialeague.com", note: "Official HIL tournament schedule & Hockey India releases" },
  };

  const portal = officialLinks[k];

  return (
    <>
      <PageHero kicker="Leagues · Week in, week out" img={L.img} title="India's leagues" dek="Football, kabaddi and hockey between the big Games: fixtures, results, tables and where to watch." />
      <Container className="py-10 md:py-14">
        <Tabs tabs={[["isl", "Indian Super League"], ["pkl", "Pro Kabaddi"], ["hil", "Hockey India League"]]} value={k} onChange={setK} />
        <div className="mt-8 grid gap-10 lg:grid-cols-[1.4fr_1fr]">
          <div className="min-w-0">
            <Kicker className="text-gold-ink">{L.sport} · {L.season}</Kicker>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-balance break-words font-display text-[clamp(1.9rem,1.3rem+2vw,2.6rem)] font-bold leading-tight">{L.name}</h2>
              <span className="rounded-full bg-primary/10 border border-primary/20 px-3 py-1 text-xs font-bold text-primary">
                Official Coverage
              </span>
            </div>
            <p className="mt-3 max-w-2xl text-lg text-muted-foreground">{L.status}</p>

            {/* Official Portal Banner (No invented fixtures policy) */}
            <div className="mt-6 rounded-xl border border-border bg-card p-5 shadow-sm">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-sm flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-emerald-500" />
                    {portal.name}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{portal.note}. We link directly to official channels rather than extrapolating fixtures.</p>
                </div>
                <a
                  href={portal.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:brightness-105"
                >
                  <span>Visit Official Site</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>

            {/* Real News for this league sport */}
            <div className="mt-8">
              <SectionHead
                kicker="Dispatches"
                title={`Latest ${L.sport} Wire & Reports`}
                dek="Real news headlines ingested from official publisher feeds and Google News."
              />
              <div className="mt-4 space-y-3">
                {leagueNews.length === 0 ? (
                  <div className="mi-empty" role="status"><p>No dispatches for {L.sport} yet.</p><span className="mi-empty--sub">New wire stories appear here when the feed ingests them.</span></div>
                ) : leagueNews.slice(0, 5).map((n, i) => (
                  <div key={i} className="rounded-lg border border-border bg-card p-4">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span className="font-bold text-primary">{n.source || "Sports Wire"}</span>
                      <span>{timeAgo(n.published_at)}</span>
                    </div>
                    <h4 className="mt-1 font-bold text-base leading-snug">
                      {n.url ? (
                        <a href={n.url} target="_blank" rel="noopener noreferrer" className="hover:text-primary hover:underline">
                          {n.title}
                        </a>
                      ) : (
                        n.title
                      )}
                    </h4>
                  </div>
                ))}
              </div>
            </div>

            {/* B58 (v1.4.75): fixtures and results from the verified fixture
                feed, with filter chips. PKL and HIL have no verified
                fixtures in the feed, so they say so instead of showing an
                invented table. */}
            <div className="mt-10">
              <SectionHead kicker="Fixtures" title={`${L.name} fixtures & results`} />
              <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filter fixtures">
                {(["all", "results", "upcoming"] as const).map(s => (
                  <button key={s} type="button" onClick={() => setFxFilter(s)} aria-pressed={fxFilter === s}
                    className={cn("rounded-full border px-3 py-1.5 text-sm font-bold", fxFilter === s ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-foreground")}>
                    {s === "all" ? "All fixtures" : s === "results" ? "Results" : "Upcoming"}</button>))}
              </div>
              {k === "isl" ? (
                fx.length === 0 ? (
                  <div className="mi-empty mt-4" role="status"><p>No verified ISL fixtures in the feed yet.</p><span className="mi-empty--sub">Fixtures appear here once the league announces them.</span></div>
                ) : (
                  <>
                    <ul className="mt-4 divide-y divide-border rounded-lg border border-border">
                      {fx.filter(f => fxFilter === "all" || (fxFilter === "results" ? f.home_score != null && f.away_score != null : f.home_score == null || f.away_score == null)).slice(0, 8).map(f => (
                        <FixtureRow key={f.id} f={{ ...f, venue: `${istDate(f.date)} · ${f.venue ?? "Venue TBC"}` }} showLeague={false} />
                      ))}
                    </ul>
                    <p className="mt-2 text-xs text-muted-foreground">First-phase fixtures as announced (78 matches to 17 January). Results appear here when the feed publishes them; the latest results are in the dispatches above. Source: TheSportsDB · ISL League ID 4791</p>
                  </>
                )
              ) : (
                <div className="mi-empty mt-4" role="status"><p>No verified {L.name} fixtures or results in the feed yet.</p><span className="mi-empty--sub">{k === "pkl" ? "Season 13 dates have not been announced." : "Season 3 starts in January 2027; fixtures have not been published."} See the official portal and the latest dispatches above.</span></div>
              )}
            </div>
          </div>

          <aside className="min-w-0 space-y-6">
            {/* Standings Table (for ISL from TheSportsDB, or league teams overview) */}
            {k === "isl" && islStandings.length > 0 ? (
              <div className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
                <p className="flex items-center justify-between border-b border-border p-4 font-bold">
                  <span className="flex items-center gap-2"><Trophy className="h-4 w-4 text-primary" />ISL Standings</span>
                  <span className="text-xs font-normal text-muted-foreground">TheSportsDB Free API</span>
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm tnum">
                    <thead className="text-xs text-muted-foreground bg-muted/50">
                      <tr>
                        <th className="p-2 text-left">#</th>
                        <th className="p-2 text-left">Team</th>
                        <th className="p-2 text-center">P</th>
                        <th className="p-2 text-center">W</th>
                        <th className="p-2 text-center">D</th>
                        <th className="p-2 text-center">L</th>
                        <th className="p-2 text-center">GD</th>
                        <th className="p-2 text-center font-bold">Pts</th>
                      </tr>
                    </thead>
                    <tbody className="border-none">
                      {islStandings.map((r) => (
                        <tr key={r.team} className="hover:bg-muted/40 transition-colors">
                          <td className="p-2 text-muted-foreground">{r.rank}</td>
                          <td className="whitespace-nowrap p-2 font-bold">{r.team}</td>
                          <td className="p-2 text-center">{r.played}</td>
                          <td className="p-2 text-center">{r.won}</td>
                          <td className="p-2 text-center">{r.draw}</td>
                          <td className="p-2 text-center">{r.loss}</td>
                          <td className="p-2 text-center">{r.goalDiff > 0 ? `+${r.goalDiff}` : r.goalDiff}</td>
                          <td className="p-2 text-center font-bold">{r.points}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="border-t border-border p-3 text-xs text-muted-foreground">
                  Source: TheSportsDB · Updated every 30m on match days
                </p>
              </div>
            ) : (
              <div className="rounded-lg border border-border bg-card p-5">
                <p className="font-bold flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-primary" />
                  {L.name} Clubs
                </p>
                {/* M80 (v1.4.75): the "13 clubs" figure is only as good as the
                    list behind it, so the count is derived from the listed
                    clubs rather than asserted. HIL lists no teams yet, so it
                    says so instead of rendering an empty chip row. */}
                {L.teams.length > 0 ? (
                  <>
                    <p className="mt-1 text-xs text-muted-foreground">{L.teams.length} clubs competing across India</p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {L.teams.map(t => (
                        <span key={t} className="rounded-md bg-muted px-2.5 py-1 text-xs font-semibold">
                          {t}
                        </span>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="mt-1 text-xs text-muted-foreground">Teams for the 2027 season have not been announced yet.</p>
                )}
              </div>
            )}

            {(() => { const w = WATCH.find(x => x.comp.toLowerCase().includes(L.name.split(" ")[0].toLowerCase().slice(0, 5))); return w ? <WatchCard w={w} /> : null; })()}
            <span className="text-xs text-muted-foreground">Discipline: {L.sport}</span>
            <p className="text-xs text-muted-foreground">Sources: {L.src.map(([l, h], i) => <span key={h}>{i > 0 && ", "}<Src href={h}>{l}</Src></span>)}.</p>
          </aside>
        </div>
      </Container>
    </>
  );
}

/* ===================================================== state leaderboards */
type District = { state: string; district: string; n: number; sports: string };
export function StateLeaderboards() {
  const [which, setWhich] = useState<"kiyg" | "ng">("kiyg");
  const [mine, setMine] = useState("");
  const rows: StateRow[] = which === "kiyg" ? KIYG25 : NG25;
  const max = Math.max(...rows.map(r => r[4]));
  const { data } = useQuery<{ districts: District[] }>({ queryKey: ["/api/community"] });
  const districts = data?.districts ?? [];
  const pos = rows.findIndex(r => r[0] === mine);
  return (
    <>
      <PageHero kicker="State leaderboards · Back your state" img="/img/youth-training.webp" title="Which state makes champions?" dek="Medal tables from the Khelo India Youth Games and the National Games, and the districts producing local stars on this site." />
      <Container className="py-10 md:py-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <Tabs tabs={[["kiyg", "Khelo India Youth Games 2025"], ["ng", "National Games 2025"]]} value={which} onChange={setWhich} />
          <div className="flex flex-wrap items-center gap-3">
            {/* M75 (v1.4.75): these are final tables of Games that are over,
                so the old "Verified 8 Oct / May be outdated" badge misled —
                final standings do not go stale. The check date stays, as a
                plain note below. */}
            <span className="inline-flex items-center gap-1 rounded-full bg-muted/80 px-2.5 py-0.5 text-xs font-medium text-muted-foreground border border-border/50">Final table</span>
            <label className="text-sm"><span className="mb-1 block font-bold">Highlight my state</span><select className="h-10 rounded-md border border-input bg-background px-3" value={mine} onChange={e => setMine(e.target.value)} data-testid="select-my-state"><option value="">Choose a state</option>{STATES_UT.map(s => <option key={s}>{s}</option>)}</select></label>
          </div>
        </div>
        <p className="mt-4 max-w-3xl text-muted-foreground">{which === "kiyg" ? <>Bihar hosted the seventh Khelo India Youth Games, 4 to 15 May 2025, across 27 sports. Ranked by gold medals. Source: <Src href={LSRC.kiyg}>Wikipedia</Src>, matching the <Src href={LSRC.kiygOfficial}>official medal tally</Src>.</>
          : <>The 38th National Games in Uttarakhand, January to February 2025. Ranked by gold medals; Services is the armed forces team. Source: <Src href={LSRC.ng}>Olympics.com</Src>.</>}</p>
        <p className="mt-2 text-sm text-muted-foreground">Final medal table — the Games are over, so these standings do not change. Checked 8 October 2026.</p>
        {mine && <p className="mt-3 rounded-md bg-primary/10 p-3 text-sm font-bold" role="status">{pos >= 0 ? `${mine} finished ${pos + 1}${["st", "nd", "rd"][pos] ?? "th"} with ${rows[pos][1]} gold and ${rows[pos][4]} medals in total.` : `${mine} finished outside the top 12. Find a club near you or nominate a local star to help it climb.`}</p>}
        <p className="mb-2 mt-6 text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Top 12 — ranked by gold medals</p>
        <ol className="space-y-2">{rows.map((r, i) => (
          <li key={r[0]} className={cn("grid grid-cols-[2rem_8.5rem_1fr_auto] items-center gap-3 rounded-lg border p-3 sm:grid-cols-[2rem_11rem_1fr_auto]", r[0] === mine ? "border-primary bg-primary/5" : "border-border bg-card")} data-testid={`state-row-${i}`}>
            <span className="font-display text-xl font-semibold tnum text-muted-foreground">{i + 1}</span>
            <span className="truncate font-bold">{r[0]}</span>
            <StackBar g={r[1]} s={r[2]} b={r[3]} max={max} />
            <span className="flex items-center gap-3"><MedalTriplet g={r[1]} s={r[2]} b={r[3]} size="sm" className="hidden gap-2 sm:flex" /><b className="w-10 text-right tnum">{r[4]}</b></span>
          </li>))}</ol>

        <SectionHead className="mt-16" kicker="From this site" title="Districts producing local stars" dek="Counts of verified local-star nominations by district. Every approved nomination moves a district up." />
        {districts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-8 text-center"><Users className="mx-auto h-7 w-7 text-saffron" /><p className="mt-2 font-display text-xl font-semibold">No verified local stars yet</p>
            {/* M76 (v1.4.75): the section was an empty heading with no
                explanation. Say what a local star is and that none has been
                approved yet — the empty state is the honest content. */}
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">Local stars are athletes nominated by readers and verified by the desk. No nomination has been approved yet, so no district has a count.</p>
            <Link href="/sporting-nation/stars" className="mt-3 inline-flex items-center gap-1.5 font-bold text-primary hover:underline">Nominate the first one<ArrowRight className="h-4 w-4" /></Link></div>
        ) : <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{districts.map(d => <li key={d.state + d.district} className="flex items-center justify-between rounded-lg border border-border bg-card p-3"><span><b>{d.district}</b><span className="block text-xs text-muted-foreground">{d.state} · {d.sports.split(",").slice(0, 3).join(", ")}</span></span><b className="font-display text-2xl tnum">{d.n}</b></li>)}</ul>}

        <div className="mt-12 flex flex-wrap gap-3">
          <Link href="/facilities" className="inline-flex items-center gap-1.5 rounded-full border border-border px-5 py-2.5 font-bold hover:bg-muted">Facilities by state</Link>
        </div>
      </Container>
    </>
  );
}
