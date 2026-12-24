import { useMemo, useState, type ReactNode } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Trophy, Tv, Users } from "lucide-react";
import { Container, Kicker, SectionHead, PageHero, Tabs, MedalTriplet, useCountdown, StackBar } from "@/components/site";
import { CalButton, type CalEvent } from "@/components/action-buttons";
import { Src, STATES_UT } from "@/pages/nation";
import { LSRC, WATCH, LEAGUES, KIYG25, NG25, type LeagueKey, type StateRow } from "@/data/live";
import { PEOPLE } from "@/data";
import { usePollInterval } from "@/lib/live-stream";
import { cn } from "@/lib/utils";
import { apiRequest } from "@/lib/queryClient";
import { MomentsRail } from "@/components/moments-rail";
import { deriveBroadcastState, deriveFixtureState, freshnessLabel, guideStateFromString, LIVE_STATES, LIVE_STATE_META, type LiveState } from "@/lib/live-state";
import { EmptyState, PremiumCard, PremiumTabs, StatusTag } from "@/components/premium";
import { fmtCheckDate, isRecheckDue, watchConfidence, watchSourceName, watchSport, WATCH_CONFIDENCE_LABELS } from "@/lib/watch-guide";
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
  /* v1.4.186 §6: the digits roll — each digit remounts on change
     (key={v}) so the .mi-tick roll animation replays per tick.
     Reduced motion and Lite turn the roll off in CSS. */
  return <div className="flex gap-2 tnum">{([["days", cd.d], ["hrs", cd.h], ["min", cd.m], ["sec", cd.s]] as const).map(([l, v]) => (
    <span key={l} className={cn("min-w-[4.25rem] rounded-lg px-2 py-2 text-center", dark ? "bg-white/10" : "bg-muted")}><b key={v} className="mi-tick block font-display text-3xl leading-none">{String(v).padStart(2, "0")}</b><span className={cn("text-[0.65rem] font-bold uppercase tracking-[0.12em]", dark ? "text-paper/60" : "text-muted-foreground")}>{l}</span></span>))}</div>;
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
/* v1.4.184 §1: the labels come from the nine-state model
   (@/lib/live-state) — one source of truth, so the pills, the filter
   chips and the fixture rows can never disagree. */
const STATUS_LABEL: Record<string, string> = Object.fromEntries(
  LIVE_STATES.map((s) => [s, LIVE_STATE_META[s].label]),
) as Record<string, string>;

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
  /* v1.4.184 §12–§13: the pill is the nine-state model. A tbc card
     reads "Awaiting broadcaster confirmation" in the pill — the
     checked date (below) is what was verified; the broadcaster is
     what is still awaited. */
  const state: LiveState = guideStateFromString(w.status);
  const confidence = watchConfidence(w);
  const checked = fmtCheckDate(w.lastVerified);
  /* v1.4.189 §B2 (approved preview): the guide card's dl — TV /
     Streaming / Free / Last checked / Confidence — with a red
     recheck flag when the check is over 30 days old, and the
     free-to-watch note on cards with a free option. */
  const recheckDue = isRecheckDue(w.lastVerified);
  /* v1.4.186 §6: Where to watch sits on the premium card
     (PremiumCard / .mi-card), not a one-off bordered div. */
  return (
    <PremiumCard testid={`watch-${w.comp.slice(0, 12)}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-bold"><Tv className="h-4 w-4 text-primary" />{w.comp}</p>
        <StatusTag state={state} label={state === "tbc" ? "Awaiting broadcaster confirmation" : undefined} />
      </div>
      <p className="mt-1 text-sm text-muted-foreground">{w.when}</p>
      <dl className="mt-3 grid gap-1.5 text-sm">
        <div><dt className="inline font-bold">TV: </dt><dd className="inline">{w.tv}</dd></div>
        <div><dt className="inline font-bold">Streaming: </dt><dd className="inline">{w.stream}</dd></div>
        {w.free && <div><dt className="inline font-bold">Free: </dt><dd className="inline">{w.free}</dd></div>}
        <div><dt className="inline font-bold">Last checked: </dt><dd className="inline">{checked ?? "Not published"}</dd></div>
        <div><dt className="inline font-bold">Confidence: </dt><dd className="inline">{WATCH_CONFIDENCE_LABELS[confidence]}</dd></div>
      </dl>
      <p className="mt-3 text-xs text-muted-foreground">Source: {watchSourceName(w.src)}</p>
      {recheckDue && (
        <p className="mt-2 rounded-lg border border-[#fca5a5] bg-[#fee2e2] px-2.5 py-1.5 text-xs font-bold text-[#991b1b]" data-testid={`watch-recheck-${w.comp.toLowerCase().replace(/\W+/g, "-")}`}>
          Recheck due — last checked {checked} is over a month old.
        </p>
      )}
      {w.free && (
        <p className="mt-2 text-xs text-muted-foreground">Free-to-watch note: free availability changes — re-check before the event.</p>
      )}
      {w.href && <p className="mt-3"><Link href={w.href} className="inline-flex items-center gap-1 text-sm font-bold text-primary hover:underline">More on this competition<ArrowRight className="h-3.5 w-3.5" /></Link></p>}
    </PremiumCard>
  );
}

/* B57 (v1.4.75): the broadcast feed marks every row "soon" (is_live is 0
   for all of them), which mislabels the two concluded 2026 Games and the
   ISL season that started 10 October. The reconciliation lives in
   @/lib/live-state (deriveBroadcastState): both 2026 Games are done,
   the ISL is under way, everything else is to be confirmed until dates
   are announced. */

function DynamicWatchCard({ b }: { b: DynamicBroadcastItem }) {
  const state: LiveState = deriveBroadcastState(b);
  /* No invented fallback: if the feed publishes no streaming platform,
     the line is omitted rather than filled with a guessed service. */
  const streamPlatform = b.streaming_platform || (b as any).stream_app || "";
  const timeWindow = b.time_window_ist || (b as any).start_time_ist;

  return (
    <PremiumCard testid={`watch-${b.id}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-bold"><Tv className="h-4 w-4 text-primary" />{b.tournament || b.event_title}</p>
        <StatusTag state={state} label={state === "tbc" ? "Awaiting broadcaster confirmation" : undefined} />
      </div>
      {timeWindow && <p className="mt-1 text-sm text-muted-foreground">{timeWindow}</p>}
      <dl className="mt-3 grid gap-1.5 text-sm">
        <div><dt className="inline font-bold">TV: </dt><dd className="inline">{b.channel}</dd></div>
        {streamPlatform && <div><dt className="inline font-bold">Streaming: </dt><dd className="inline text-primary font-medium">{streamPlatform}</dd></div>}
        {b.free_tier && <div><dt className="inline font-bold">Free: </dt><dd className="inline">{b.free_tier}</dd></div>}
      </dl>
      {/* v1.4.189 §B: the source is a name, never an outbound link
          (H5). Feed rows carry no per-record check date and no
          confidence, so neither is shown — the page-level feed line
          carries the feed's freshness instead. */}
      <p className="mt-3 text-xs text-muted-foreground">Source: Broadcast feed · {b.channel}</p>
    </PremiumCard>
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
type GuideEntry = { id: string; comp: string; when: string; tv: string; stream: string; free?: string; status: string; src: string; href?: string; lastVerified?: string };
const STATIC_GUIDE: GuideEntry[] = WATCH.map(w => ({
  id: w.comp.toLowerCase().replace(/\W+/g, "-"),
  comp: w.comp, when: w.when, tv: w.tv, stream: w.stream, free: w.free,
  status: w.status, src: w.src, href: w.href, lastVerified: w.lastVerified,
}));
const coveredByStatic = (tournament: string) => {
  const t = tournament.toLowerCase();
  return t.includes("super league") || t.includes("asian games") || t.includes("asian para games") || t.includes("kabaddi") || t.includes("hockey india league");
};

export function WhereToWatch() {
  const [statusFilter, setStatusFilter] = useState<"all" | "underway" | "tbc" | "done">("all");
  const [q, setQ] = useState("");
  // v1.4.189 §B: guide filters (review) — sport, competition, TV,
  // streaming, free-to-watch, confirmed only. Options are derived from
  // the guide rows actually shown, never asserted.
  const [sportF, setSportF] = useState("all");
  const [compF, setCompF] = useState("all");
  const [tvF, setTvF] = useState("all");
  const [streamF, setStreamF] = useState("all");
  const [freeOnly, setFreeOnly] = useState(false);
  const [confirmedOnly, setConfirmedOnly] = useState(false);
  const { data: watchData, isLoading: watchLoading } = useQuery<{
    broadcasts: DynamicBroadcastItem[];
    source: string;
    updated_at: string;
    updatedAt?: string;
    freshness?: string;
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
  const sportOptions = [...new Set([...STATIC_GUIDE.map(g => watchSport(g.comp)), ...extraRaw.map(b => b.sport).filter(Boolean)])].sort();
  const compOptions = [...new Set([...STATIC_GUIDE.map(g => g.comp), ...extraRaw.map(b => b.tournament || b.event_title)])].sort();
  const tvOptions = [...new Set([...STATIC_GUIDE.map(g => g.tv), ...extraRaw.map(b => b.channel)])].sort();
  const streamOptions = [...new Set([...STATIC_GUIDE.map(g => g.stream), ...extraRaw.map(b => b.streaming_platform || (b as any).stream_app).filter(Boolean)])].sort();
  const shownStatic = STATIC_GUIDE.filter(g =>
    (statusFilter === "all" || g.status === statusFilter) && matches(`${g.comp} ${g.tv} ${g.stream}`)
    && (sportF === "all" || watchSport(g.comp) === sportF)
    && (compF === "all" || g.comp === compF)
    && (tvF === "all" || g.tv === tvF)
    && (streamF === "all" || g.stream === streamF)
    && (!freeOnly || !!g.free)
    && (!confirmedOnly || watchConfidence(g) === "confirmed"));
  const shownExtra = extraRaw.filter(b =>
    (statusFilter === "all" || deriveBroadcastState(b) === statusFilter) && matches(`${b.tournament} ${b.event_title} ${b.channel} ${b.streaming_platform}`)
    && (sportF === "all" || (b.sport || "") === sportF)
    && (compF === "all" || (b.tournament || b.event_title) === compF)
    && (tvF === "all" || b.channel === tvF)
    && (streamF === "all" || (b.streaming_platform || (b as any).stream_app) === streamF)
    && (!freeOnly || !!b.free_tier)
    /* Feed rows carry no confidence value, so "confirmed only"
       excludes them rather than guessing one. */
    && !confirmedOnly);

  /* v1.4.184 §2: the freshness label is the one the server computed
     for this feed (freshnessLabel, shared); the client-side
     computation is only the fallback when the server value is
     absent (older deploys). */
  const feedFreshness = watchData?.freshness ?? (watchData?.updatedAt ? freshnessLabel(watchData.updatedAt) : watchData?.updated_at ? freshnessLabel(watchData.updated_at) : null);

  return (
    <>
      <PageHero kicker="Where to watch · Times in IST" img="/img/crowd.webp" title="Never miss India in action" dek="TV channels, streaming apps and start times for every competition we cover, with one-tap calendar reminders." />
      <Container className="mi-wrap py-12 md:py-16">
        <SectionHead
          kicker="Broadcasters"
          title="Who shows what in India"
          dek="TV channels and streaming apps for every competition we cover, checked against the broadcasters' own announcements."
        />
        {/* B59 (v1.4.75): the page had zero controls. Status chips + search
            filter the guide that is actually shown. v1.4.184: the chips
            are the shared PremiumTabs (same labels as the model).
            v1.4.189 §B: sport / competition / TV / streaming selects,
            free-to-watch and confirmed-only toggles (review). */}
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <PremiumTabs
            tabs={([
              ["all", "All"],
              ["underway", STATUS_LABEL.underway],
              ["tbc", STATUS_LABEL.tbc],
              ["done", STATUS_LABEL.done],
            ] as const).map(([value, label]) => ({ value, label }))}
            value={statusFilter}
            onChange={setStatusFilter}
            ariaLabel="Filter broadcast guide"
            testid="watch-status-tabs"
          />
          <label className="relative ml-auto w-full sm:w-64"><span className="sr-only">Search competitions or channels</span>
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search a competition or channel" data-testid="input-watch-search" className="h-10 w-full rounded-full border border-input bg-background pl-4 pr-4 text-sm outline-none focus:ring-2 focus:ring-primary" /></label>
        </div>
        <div className="mb-4 flex flex-wrap items-center gap-2" data-testid="watch-filters">
          <label className="text-sm"><span className="sr-only">Sport</span>
            <select value={sportF} onChange={e => setSportF(e.target.value)} data-testid="watch-filter-sport" className="h-10 rounded-full border border-input bg-background px-3 text-sm font-semibold">
              <option value="all">Sport</option>
              {sportOptions.map(s => <option key={s} value={s}>{s}</option>)}
            </select></label>
          <label className="text-sm"><span className="sr-only">Competition</span>
            <select value={compF} onChange={e => setCompF(e.target.value)} data-testid="watch-filter-competition" className="h-10 rounded-full border border-input bg-background px-3 text-sm font-semibold">
              <option value="all">Competition</option>
              {compOptions.map(s => <option key={s} value={s}>{s}</option>)}
            </select></label>
          <label className="text-sm"><span className="sr-only">TV channel</span>
            <select value={tvF} onChange={e => setTvF(e.target.value)} data-testid="watch-filter-tv" className="h-10 rounded-full border border-input bg-background px-3 text-sm font-semibold">
              <option value="all">TV</option>
              {tvOptions.map(s => <option key={s} value={s}>{s}</option>)}
            </select></label>
          <label className="text-sm"><span className="sr-only">Streaming</span>
            <select value={streamF} onChange={e => setStreamF(e.target.value)} data-testid="watch-filter-streaming" className="h-10 rounded-full border border-input bg-background px-3 text-sm font-semibold">
              <option value="all">Streaming</option>
              {streamOptions.map(s => <option key={s} value={s}>{s}</option>)}
            </select></label>
          <button type="button" onClick={() => setFreeOnly(v => !v)} aria-pressed={freeOnly} data-testid="watch-filter-free" className={cn("rounded-full border px-3 py-2 text-sm font-bold", freeOnly ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-foreground")}>Free to watch</button>
          {/* v1.4.189 §B2 (approved preview): the Confirmed-only
              toggle is the dashed-border chip from the preview. */}
          <button type="button" onClick={() => setConfirmedOnly(v => !v)} aria-pressed={confirmedOnly} data-testid="watch-filter-confirmed" className={cn("rounded-full border px-3 py-2 text-sm font-bold", confirmedOnly ? "border-primary bg-primary text-primary-foreground" : "border-dashed border-foreground/60 hover:border-foreground")}>Confirmed only</button>
        </div>
        <p className="mb-4 text-xs text-muted-foreground">Broadcasters change between seasons — we re-check before each event. {watchData?.source ? `Feed: ${watchData.source}.` : ""}{feedFreshness ? ` ${feedFreshness}.` : ""}</p>

        {watchLoading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {[0, 1, 2].map(i => <div key={i} className="mi-skeleton h-44" aria-hidden="true">&nbsp;</div>)}
          </div>
        ) : shownStatic.length + shownExtra.length === 0 ? (
          <EmptyState title="No broadcast guide matches that filter." sub="Try another status or clear the search." testid="watch-empty" />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {shownStatic.map(g => <WatchCard key={g.id} w={g} />)}
            {shownExtra.map(b => <DynamicWatchCard key={b.id} b={b} />)}
          </div>
        )}
        <p className="mt-4 text-sm text-muted-foreground">Broadcasters change between seasons. We check these before each event; tell us about a change on the <Link href="/about/standards" className="font-bold text-primary hover:underline">corrections page</Link>. Where a competition's broadcast details have not been published, the card says so — we do not guess channels or times.</p>

        {/* v1.4.189 §B2 (approved preview): how a guide card earns
            its status — the three confidence levels, in the
            preview's words. */}
        <div className="mt-6 rounded-xl bg-[var(--mi-navy-deep)] p-5 text-paper" data-testid="watch-status-explainer">
          <p className="font-display text-lg font-bold">How a guide card earns its status</p>
          <ul className="mt-3 space-y-2 text-sm text-paper/80">
            <li><b className="text-paper">Confirmed</b> — the broadcaster has published the channel and streaming for this competition.</li>
            <li><b className="text-paper">Previous-season reference</b> — the competition's dates or broadcaster are not yet published, so the card carries the previous season's channels, labelled as such.</li>
            <li><b className="text-paper">Rights not awarded</b> — no broadcaster has been announced for this competition yet.</li>
          </ul>
          <p className="mt-3 text-sm text-paper/80">Reminder and calendar links appear only when the date and time are confirmed. One guide card per competition.</p>
        </div>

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
          /* v1.4.186 §5: the fresh-data sweep — keyed on the fixture
             set, so the wash plays when the feed first lands (and
             replays only if the set itself changes). */
          <div className="mi-sweep space-y-6" key={up.map(f => f.id).join(",")}>{days.map(d => (
            <div key={d}><p className="mb-2 text-sm font-bold uppercase tracking-[0.12em] text-muted-foreground">{istDate(d)}</p>
              <ul className="space-y-1 rounded-lg">{up.filter(f => f.date === d).map(f => <FixtureRow key={f.id} f={f} />)}</ul></div>
          ))}</div>
        )}
      </Container>
    </>
  );
}
function FixtureRow({ f, showLeague = true }: { f: Fixture; showLeague?: boolean }) {
  /* v1.4.184 §12: the row's display state comes from the nine-state
     model (deriveFixtureState). The two honest branches are kept:
     a final with scores reads "Full time"; a past fixture with no
     score published reads "Result not published" — never an invented
     result. A scheduled fixture keeps its "Remind me" calendar
     button (§14, already present). */
  const todayIst = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const state: LiveState = deriveFixtureState(f, todayIst);
  const done = state === "final" && f.home_score != null && f.away_score != null;
  /* v1.4.186 §5: the fixture card — the score is aria-live and bumps
     on change (the <b> remounts per score, so the .mi-score-bump
     animation replays); the status tag and the scheduled calendar
     button are the 184 wiring, unchanged. */
  return (
    <li className="grid grid-cols-[3.5rem_1fr_auto] items-center gap-3 p-3 sm:grid-cols-[4rem_1fr_auto_auto]" data-testid={`fixture-${f.id}`}>
      <span className="font-bold tnum">{f.time ?? "TBC"}</span>
      <div className="min-w-0"><p className="font-bold">{f.home} <span className="font-normal text-muted-foreground">{done ? <b key={`${f.home_score}-${f.away_score}`} aria-live="polite" className="mi-fixture-score mi-score-bump text-foreground tnum">{f.home_score}–{f.away_score}</b> : "vs"}</span> {f.away}</p>
        <p className="truncate text-xs text-muted-foreground">{showLeague && <>{LEAGUES[f.league as LeagueKey]?.name ?? f.league.toUpperCase()} · </>}{f.venue ?? "Venue to be confirmed"}{f.league === "isl" && " · Sony Sports, SonyLIV, YouTube"}</p></div>
      {/* v1.4.189 §B: the calendar reminder renders only when the
          date and time are confirmed — a fixture with no published
          start time says so instead of exporting a guessed 19:30. */}
      {state === "live" ? <StatusTag state="live" /> : done ? <span className="text-xs font-bold text-muted-foreground">Full time</span> : state === "final" ? <span className="text-xs font-bold text-muted-foreground">Result not published</span> : state === "postponed" ? <StatusTag state="postponed" /> : f.time ? <CalButton evs={[fixtureEvent(f)]} name={`fixture-${f.id}`} label="Remind me" className="hidden px-3 py-1.5 text-xs sm:inline-flex" /> : <span className="text-xs font-bold text-muted-foreground">Time to be confirmed</span>}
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
  const [showGap, setShowGap] = useState(false);
  const L = LEAGUES[k];
  const todayIst = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

  // 1. ISL Football Standings from TheSportsDB
  const { data: standingsData } = useQuery<{ standings: any[]; source: string; updated_at: string }>({
    queryKey: ["/api/standings/football"],
    enabled: k === "isl",
    staleTime: 60000,
  });

  // 2. League detail from the 188 leagues API (/api/leagues/:slug).
  // It normalises the two league spellings in the fixtures table
  // ("isl" and "Indian Super League" are one league), so — unlike
  // /api/fixtures?league=isl — it does not drop the 4 rows spelled
  // with the full name, including both finals with scores.
  const { data: leagueDetail } = useQuery<{
    slug: string; name: string; sport: string; fixture_count: number; upcoming_count: number;
    next_fixture: any | null; latest_result: any | null; source: string | null; updated_at: string | null;
    fixtures: any[]; note?: string;
  }>({
    queryKey: ["/api/leagues", k],
    queryFn: async () => (await apiRequest("GET", `/api/leagues/${k}`)).json(),
    staleTime: 60000,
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

  // 4. Match Centre fallback for the latest result: the newest
  // reported result for this sport that names the league. Used only
  // when the league feed itself carries no final.
  const { data: mcData } = useQuery<{ results: any[] }>({
    queryKey: ["/api/agent/results", sportName, "league-fallback"],
    queryFn: async () => (await apiRequest("GET", `/api/agent/results?sport=${encodeURIComponent(sportName)}&limit=5`)).json(),
    staleTime: 60000,
  });
  const leagueNeedle = k === "isl" ? ["indian super league", " isl "] : k === "pkl" ? ["pro kabaddi", " pkl "] : ["hockey india league", " hil "];
  const mcLatest = (mcData?.results ?? []).find((r: any) => {
    const hay = ` ${String(r.headline ?? "").toLowerCase()} `;
    return leagueNeedle.some(n => hay.includes(n));
  }) ?? null;

  const detailFixtures: any[] = leagueDetail?.fixtures ?? [];
  // v1.4.189 §B — data-gap state (review H21): past fixtures with no
  // published result are auto-hidden into the gap note below, never
  // shown as a stale fixture list and never given an invented score.
  // "Result not published" is the deliberate honest copy for them.
  const withScores = detailFixtures.filter(f => f.home_score != null && f.away_score != null);
  const upcomingFx = detailFixtures.filter(f => f.date >= todayIst && (f.status === "scheduled" || f.status === "live"));
  const gapFx = detailFixtures.filter(f => f.date < todayIst && (f.home_score == null || f.away_score == null));
  const latestResult = leagueDetail?.latest_result ?? null;
  const latestFromMc = !latestResult && mcLatest ? mcLatest : null;
  const lastSynced = leagueDetail?.updated_at ? fmtCheckDate(leagueDetail.updated_at) : null;

  const islStandings = standingsData?.standings ?? [];
  const leagueNews = newsData?.news ?? [];

  const officialLinks: Record<LeagueKey, { name: string; url: string; note: string }> = {
    isl: { name: "Indian Super League Official Portal", url: "https://www.indiansuperleague.com", note: "Official ISL live match centre & club roster" },
    pkl: { name: "Pro Kabaddi League Official Portal", url: "https://www.prokabaddi.com", note: "Official PKL schedule, live scorecards & player raids" },
    hil: { name: "Hockey India League Official Portal", url: "https://www.hockeyindialeague.com", note: "Official HIL tournament schedule & Hockey India releases" },
  };

  const portal = officialLinks[k];
  /* v1.4.189 §B2: the league's WATCH guide entry (for the box's
     "Where to watch" cell and the aside card). The lookup matches
     the league's first word — the same match the aside used. */
  const leagueWatch = WATCH.find(x => x.comp.toLowerCase().includes(L.name.split(" ")[0].toLowerCase().slice(0, 5))) ?? null;

  return (
    <>
      <PageHero kicker="Leagues · Week in, week out" img={L.img} title="India's leagues" dek="Football, kabaddi and hockey between the big Games: fixtures, results, tables and where to watch." />
      <Container className="mi-wrap py-10 md:py-14">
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

            {/* v1.4.189 §B2 (approved preview): the Official Portal
                Banner is gone — the official link is a cell in the
                league box below, linked by name. */}

            {/* v1.4.189 §B2 (approved preview): one league, one box —
                dark head, then the overview cells (latest result /
                next fixture / where to watch / official link /
                dispatches / standings), the data-gap box and the
                health check. Live values win over the preview's
                gap-state illustration: the feed carries a real
                latest result (18 Oct) and ISL standings. */}
            <div className="mt-6 overflow-hidden rounded-xl border border-border bg-card shadow-sm" data-testid="league-box">
              <div className="bg-[var(--mi-navy-deep)] px-5 py-4 text-paper">
                <h2 className="font-display text-xl font-bold leading-snug">{L.name}</h2>
                <p className="mt-0.5 text-sm text-paper/75">League overview · {L.sport} · India</p>
              </div>
              <div className="grid gap-px bg-border sm:grid-cols-2" data-testid="league-overview">
                <div className="bg-card p-5" data-testid="league-latest-result">
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Latest result</p>
                  {latestResult ? (
                    <>
                      <p className="mt-2 font-display text-xl font-bold leading-snug">{latestResult.home} {latestResult.home_score}–{latestResult.away_score} {latestResult.away}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{istDate(latestResult.date)}{latestResult.time ? ` · ${latestResult.time} IST` : ""}{latestResult.venue ? ` · ${latestResult.venue}` : ""}</p>
                      <p className="mt-2 text-xs text-muted-foreground">Source: {latestResult.source ?? "League fixtures feed"}</p>
                    </>
                  ) : latestFromMc ? (
                    <>
                      <p className="mt-2 font-display text-lg font-bold leading-snug">{latestFromMc.headline}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{latestFromMc.date_ist} · Source: {latestFromMc.source ?? "Sports news feeds"}</p>
                      <p className="mt-2"><Link href="/match-centre" className="text-sm font-bold text-primary hover:underline">More in the Match Centre →</Link></p>
                    </>
                  ) : (
                    <>
                      <p className="mt-2 text-[17px] font-bold text-muted-foreground">Result not published</p>
                      <p className="mt-1 text-sm text-muted-foreground">No result has been published for this league in the current feed yet.</p>
                    </>
                  )}
                </div>
                <div className="bg-card p-5" data-testid="league-next-fixture">
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Next fixture</p>
                  {leagueDetail?.next_fixture ? (
                    <>
                      <p className="mt-2 font-display text-xl font-bold leading-snug">{leagueDetail.next_fixture.home} vs {leagueDetail.next_fixture.away}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{istDate(leagueDetail.next_fixture.date)}{leagueDetail.next_fixture.time ? ` · ${leagueDetail.next_fixture.time} IST` : ""}{leagueDetail.next_fixture.venue ? ` · ${leagueDetail.next_fixture.venue}` : ""}</p>
                    </>
                  ) : (
                    <>
                      <p className="mt-2 text-[17px] font-bold text-muted-foreground">Not published</p>
                      <p className="mt-1 text-sm text-muted-foreground" data-testid="league-no-live">We are not carrying live {k === "isl" ? "ISL" : L.name} fixtures right now.</p>
                    </>
                  )}
                </div>
                <div className="bg-card p-5">
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Where to watch</p>
                  {leagueWatch ? (
                    <>
                      <p className="mt-2 text-sm"><b>TV:</b> {leagueWatch.tv}</p>
                      <p className="mt-1 text-sm"><b>Streaming:</b> {leagueWatch.stream}</p>
                      {leagueWatch.free && <p className="mt-1 text-sm"><b>Free:</b> {leagueWatch.free}</p>}
                      <p className="mt-2 text-xs text-muted-foreground">
                        Last checked {fmtCheckDate(leagueWatch.lastVerified) ?? "not published"}
                        {isRecheckDue(leagueWatch.lastVerified) ? <b className="text-[#b91c1c]"> — recheck due.</b> : "."}
                      </p>
                    </>
                  ) : (
                    <p className="mt-2 text-sm text-muted-foreground">No broadcast guide for this league yet.</p>
                  )}
                </div>
                <div className="bg-card p-5">
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Official link</p>
                  <p className="mt-2 text-sm">
                    <a href={portal.url} target="_blank" rel="noopener noreferrer" className="font-bold text-primary hover:underline">{portal.name}</a>
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">{portal.note}. We link directly to official channels rather than extrapolating fixtures.</p>
                </div>
                <div className="bg-card p-5">
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Dispatches</p>
                  <p className="mt-2 text-sm">
                    {leagueNews.length > 0 ? `${leagueNews.length} league ${leagueNews.length === 1 ? "dispatch" : "dispatches"} published` : "No league dispatches published yet."}
                  </p>
                  {leagueNews.length > 0 && <p className="mt-1 text-sm"><a href="#league-dispatches" className="font-bold text-primary hover:underline">Read the latest dispatches ↓</a></p>}
                </div>
                <div className="bg-card p-5">
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Standings</p>
                  <p className="mt-2 text-sm">
                    {k === "isl" ? (islStandings.length > 0 ? `Available — ${islStandings.length} teams listed (TheSportsDB)` : "Not available") : "Not published for this league"}
                  </p>
                </div>
              </div>
            </div>

            {/* Data gap: past fixtures with no published result. */}
            {gapFx.length > 0 && (
              <div className="mt-6 rounded-xl border border-[#fcd34d] bg-[#fffbeb] p-5" data-testid="league-data-gap">
                <p className="font-bold">Data gap — {gapFx.length} past {gapFx.length === 1 ? "fixture" : "fixtures"} without a published result</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  October fixtures for this league show "Result not published" even though the current date is December. Past fixtures without results are hidden from the main list and collected here as a data gap, with the latest result pulled from the Match Centre when the league feed has none.
                </p>
                <button type="button" onClick={() => setShowGap(v => !v)} aria-expanded={showGap} data-testid="league-gap-toggle" className="mt-3 text-sm font-bold text-primary hover:underline">
                  {showGap ? "Hide the fixtures" : `Show the ${gapFx.length} fixtures without published results`}
                </button>
                {showGap && (
                  <ul className="mt-3 divide-y divide-border rounded-lg border border-border bg-card">
                    {gapFx.map(f => (
                      <FixtureRow key={f.id} f={{ ...f, venue: `${istDate(f.date)} · ${f.venue ?? "Venue TBC"}` }} showLeague={false} />
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* Health check — the preview's format: ✓/✕/— per
                question, plus the per-league last-synced line. */}
            <div className="mt-6 rounded-xl border border-border bg-card p-5" data-testid="league-health">
              <h3 className="font-display text-lg font-bold">League health check</h3>
              <ul className="mt-3 space-y-1.5 text-sm">
                <li>{leagueDetail?.next_fixture ? "✓" : "✕"} Next fixture exists{leagueDetail?.next_fixture ? ` — ${leagueDetail.next_fixture.home} vs ${leagueDetail.next_fixture.away} · ${istDate(leagueDetail.next_fixture.date)}` : " — no"}</li>
                <li>{latestResult || latestFromMc ? "✓" : "✕"} Latest result exists{latestResult ? ` — ${latestResult.home} ${latestResult.home_score}–${latestResult.away_score} ${latestResult.away} · ${istDate(latestResult.date)}` : latestFromMc ? " — from the Match Centre" : " — no"}</li>
                <li>{k === "isl" ? (islStandings.length > 0 ? "✓" : "—") : "—"} Standings available{k === "isl" ? (islStandings.length > 0 ? ` — ${islStandings.length} teams (TheSportsDB)` : " — not available") : " — not published for this league"}</li>
              </ul>
              {lastSynced && <p className="mt-3 text-xs text-muted-foreground" data-testid="league-last-synced">Last synced {lastSynced}</p>}
            </div>

            {/* Results with scores. */}
            {withScores.length > 0 && (
              <>
                <p className="mt-8 text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Results in the feed ({withScores.length})</p>
                <ul className="mt-2 divide-y divide-border rounded-lg border border-border">
                  {withScores.map(f => (
                    <FixtureRow key={f.id} f={{ ...f, venue: `${istDate(f.date)} · ${f.venue ?? "Venue TBC"}` }} showLeague={false} />
                  ))}
                </ul>
              </>
            )}

            {/* Real News for this league sport — moved below the
                league box (the preview's Dispatches cell links here). */}
            <div className="mt-8" id="league-dispatches">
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

            <div className="mt-10">
              {detailFixtures.length === 0 && (
                <div className="mi-empty mt-4" role="status"><p>No verified {L.name} fixtures or results in the feed yet.</p><span className="mi-empty--sub">{k === "pkl" ? "Season 13 dates have not been announced." : "Season 3 starts in January 2027; fixtures have not been published."} See the official portal and the latest dispatches above.</span></div>
              )}
              {k === "isl" && <p className="mt-2 text-xs text-muted-foreground">First-phase fixtures as announced (78 matches to 17 January). Source: TheSportsDB · ISL League ID 4791</p>}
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

            {leagueWatch ? <WatchCard w={leagueWatch} /> : null}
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
      <Container className="mi-wrap py-10 md:py-14">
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
        <p className="mt-4 max-w-3xl text-muted-foreground">{which === "kiyg" ? <>Bihar hosted the seventh Khelo India Youth Games, 4 to 15 May 2025, across 27 sports. Ranked by gold medals. Primary source: the <Src href={LSRC.kiygOfficial}>official medal tally</Src> — <Src href={LSRC.kiyg}>Wikipedia</Src> carries the same table as a convenience mirror.</>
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
          {mine && <Link href={`/events/state/${mine.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")}`} className="inline-flex items-center gap-1.5 rounded-full border border-border px-5 py-2.5 font-bold hover:bg-muted">Events in {mine}</Link>}
        </div>

        {/* v1.4.189 (C9): local-star nomination workflow, and the
            minors' data rule, stated on the page. Nominations start as
            pending; the Desk checks results with the coach or
            association, then marks each one verified (published here)
            or rejected (never published). Only verified nominations
            appear. No minor's personal data is published without
            guardian consent — only a first name, sport, age band and
            district are ever shown, and full names appear only after
            the athlete, or a parent for under-18s, confirms. */}
        <div className="mt-12 rounded-xl border border-border bg-card p-5" data-testid="states-nomination-workflow">
          <p className="font-display text-xl font-semibold">How local-star nominations work</p>
          <ol className="mt-3 flex flex-wrap gap-2 text-sm">
            <li className="rounded-full bg-muted px-3 py-1 font-bold">1 · Pending — nomination received</li>
            <li className="rounded-full bg-muted px-3 py-1 font-bold">2 · Desk checks results with the coach or association</li>
            <li className="rounded-full bg-muted px-3 py-1 font-bold">3 · Verified — published here, or rejected and never published</li>
          </ol>
          <p className="mt-3 text-sm text-muted-foreground">We never publish a minor&apos;s personal data without guardian consent. Nominations for under-18s need a parent or guardian&apos;s agreement, and only a first name, sport, age band and district are ever shown. <Link href="/sporting-nation/stars" className="font-bold text-primary hover:underline">Nominate a local star →</Link></p>
        </div>
      </Container>
    </>
  );
}
