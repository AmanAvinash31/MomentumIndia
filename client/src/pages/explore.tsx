import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useParams } from "wouter";
import { Search, MapPin, ChevronDown } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { formatDateRangeIST } from "@shared/lifecycle";
import { slugify } from "@shared/events-hubs";
import { FAQS, CAL, COUNTDOWNS, SPORTS, COMMONWEALTH_ALL, NOC, TALLY26, TALLYALL, GLASGOW_TOP, flag, sportImage } from "@/data";
import { QA_QUESTIONS, QA_CATEGORIES, QA_PER_PAGE, QA_WEEK_OF, QA_WEEK_LABEL, QA_NEXT_REFRESH, resolveQaNextRefresh, type QaQuestion } from "@/data/qa-weekly";
import { Container, Kicker, SectionHead, Img, Tabs, useCountdown } from "@/components/site";
import { cn } from "@/lib/utils";
import { StandardsBody, CalButton, KEY_EVENTS } from "@/components/action-buttons";
import { PaginationControl } from "@/components/pagination-control";
import "./qa-weekly.css";

const Title = ({ k, t, d }: { k: string; t: string; d?: string }) => (
  <div className="mb-10"><Kicker className="text-gold-ink">{k}</Kicker><h1 className="mt-3 font-display text-[clamp(2.4rem,1.2rem+4vw,4.5rem)] font-semibold leading-[0.95]">{t}</h1>{d && <p className="mt-3 max-w-2xl text-lg text-muted-foreground">{d}</p>}</div>
);

type CountdownLifecycle = "upcoming" | "ongoing" | "completed" | "tba";

interface CountdownRow {
  t: string;
  where: string;
  d: string;
  img: string;
  at: string | null;
  lifecycle: CountdownLifecycle;
  endDate: string | null;
}

function Row({ c }: { c: CountdownRow }) {
  const cd = useCountdown(c.at);
  return (
    <li className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-[8rem_1fr_auto] sm:items-center">
      <div className="h-28 overflow-hidden rounded-md sm:h-20"><Img src={c.img} alt="" /></div>
      <div><p className="font-display text-2xl font-semibold">{c.t}</p><p className="text-sm text-muted-foreground">{c.where} · {c.d}</p></div>
      {/* v1.4.189 (#22): the lifecycle comes from
          GET /api/schedule/countdowns (server-computed from the
          published dates). A completed event shows as completed —
          never as upcoming at zero days — and an ongoing one as
          "Under way" (never LIVE, 27 Nov rule). Only an upcoming
          event gets countdown digits. */}
      {c.lifecycle === "completed" ? (
        <span className="rounded-full bg-muted px-3 py-1.5 text-sm text-muted-foreground">Completed{c.endDate ? ` · ended ${c.endDate}` : ""}</span>
      ) : c.lifecycle === "ongoing" ? (
        <span className="rounded-full bg-muted px-3 py-1.5 text-sm text-muted-foreground">Under way</span>
      ) : cd ? <div className="flex gap-2 tnum">{[["d", cd.d], ["h", cd.h], ["m", cd.m], ["s", cd.s]].map(([l, v]) => <span key={l as string} className="min-w-14 rounded-md bg-muted px-2 py-1.5 text-center"><b className="font-display text-xl">{String(v).padStart(2, "0")}</b><span className="ml-0.5 text-xs text-muted-foreground">{l as string}</span></span>)}</div>
        : <span className="rounded-full bg-muted px-3 py-1.5 text-sm text-muted-foreground">Dates to be announced</span>}
    </li>
  );
}

interface ComingUpEvent {
  id: string;
  name: string;
  shortName: string;
  location: string;
  startDate: string;
  endDate: string;
  status: "Live" | "Ended" | "Upcoming";
  label: string;
  daysToStart: number;
}

// B56 fix (v1.4.74): the countdown hook lives in this child card, exactly
// as the sibling Row does — never inside comingEvents.map(...). Calling
// useCountdown in the map meant zero hook calls on first render (the
// /api/calendar/coming-up query had not returned, so comingEvents was [])
// and five once it responded, a hook-count mismatch that unmounted the
// whole page (React error #310, blank /schedule).
function ComingUpCard({ ev }: { ev: ComingUpEvent }) {
  const cd = useCountdown(`${ev.startDate}T00:00:00+05:30`);
  const dates = formatDateRangeIST(ev.startDate, ev.endDate);
  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-sm flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-primary">{ev.shortName}</span>
          <span className="rounded-full bg-muted px-2.5 py-0.5 text-[10px] font-bold text-muted-foreground uppercase">{ev.status}</span>
        </div>
        <p className="mt-2 font-display text-xl font-bold leading-tight">{ev.name}</p>
        <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
          <MapPin className="h-3 w-3 shrink-0" />
          {ev.location} · {dates}
        </p>
      </div>
      <div className="mt-4 pt-3 border-t border-border">
        {cd && !cd.done ? (
          <div className="flex gap-2 tnum">
            {[["d", cd.d], ["h", cd.h], ["m", cd.m], ["s", cd.s]].map(([l, v]) => (
              <span key={l as string} className="min-w-10 rounded bg-muted py-1 text-center">
                <b className="font-display text-base">{String(v).padStart(2, "0")}</b>
                <span className="ml-0.5 text-[10px] text-muted-foreground">{l as string}</span>
              </span>
            ))}
          </div>
        ) : (
          <span className="text-xs font-semibold text-muted-foreground">{ev.label}</span>
        )}
      </div>
    </div>
  );
}

/* v1.4.189 §B — Schedule, Option A (review): the page leads with a
   real day-by-day fixture schedule (Today | Tomorrow | This week | All,
   date groups, calendar export), and the major-Games countdowns move
   below it. Nothing is deleted: Coming up, the countdown cards and
   Key dates all stay, lower on the page. */
const SCHEDULE_WINDOWS = [
  { value: "today", label: "Today" },
  { value: "tomorrow", label: "Tomorrow" },
  { value: "week", label: "This week" },
  { value: "all", label: "All" },
] as const;
type ScheduleWindow = (typeof SCHEDULE_WINDOWS)[number]["value"];
const fmtScheduleDay = (d: string) =>
  new Date(`${d}T00:00:00+05:30`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const fmtScheduleUpdated = (ts?: string | null): string | null => {
  if (!ts) return null;
  const d = new Date(ts);
  if (isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
};

export function Schedule() {
  /* v1.4.189 §B2 (approved preview): the day tabs open on Today —
     the preview shows Today active. */
  const [windowF, setWindowF] = useState<ScheduleWindow>("today");
  const [leagueF, setLeagueF] = useState("all");
  /* v1.4.189 §B2 (approved preview): Sport and Status filters
     beside the league select, wired to the schedule API's sport
     and status params. */
  const [sportF, setSportF] = useState("all");
  const [statusF, setStatusF] = useState("all");
  const todayIst = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

  // Day-by-day fixture schedule from the 188 schedule API.
  const { data: schedData, isLoading: schedLoading } = useQuery<{
    window: string; from: string; to: string;
    dates: { date: string; fixtures: any[] }[];
    count: number; updated_at: string | null; note?: string;
  }>({
    queryKey: ["/api/schedule", windowF, leagueF, sportF, statusF],
    queryFn: async () => {
      const params = new URLSearchParams({ window: windowF });
      if (leagueF !== "all") params.set("league", leagueF);
      if (sportF !== "all") params.set("sport", sportF);
      if (statusF !== "all") params.set("status", statusF);
      const res = await apiRequest("GET", `/api/schedule?${params.toString()}`);
      return res.json();
    },
    staleTime: 60000,
  });
  const schedDates = schedData?.dates ?? [];
  const schedCount = schedData?.count ?? 0;
  /* Sport options are derived from the fixtures actually shown —
     the schedule API carries each fixture's sport (derived from its
     league: isl → football, pkl → kabaddi, hil → hockey). */
  const sportOptions = useMemo(
    () => [...new Set(schedDates.flatMap(g => g.fixtures).map((f: any) => String(f.sport ?? "")).filter(Boolean))].sort(),
    [schedDates],
  );
  const capSport = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  /* v1.4.189 §B2 (approved preview): the first upcoming fixture in
     the view carries the green "Next fixture" tag. */
  const nextFixtureId = useMemo(() => {
    for (const g of schedDates) {
      for (const f of g.fixtures) {
        if (f.date >= todayIst && (f.status === "scheduled" || f.status === "live")) return f.id;
      }
    }
    return null;
  }, [schedDates, todayIst]);
  // Calendar export: fixtures with a confirmed date and time only —
  // a fixture with no published start time is listed, never exported
  // with a guessed time.
  const exportEvents = useMemo(
    () =>
      schedDates
        .flatMap(g => g.fixtures)
        .filter(f => f.time)
        .map(f => ({
          id: `sch-${f.id}`,
          title: `${f.home} vs ${f.away}`,
          start: `${f.date}T${f.time}:00+05:30`,
          end: new Date(new Date(`${f.date}T${f.time}:00+05:30`).getTime() + 2 * 36e5).toISOString(),
          where: f.venue ?? "",
          note: `${f.league_name ?? f.league}.`,
        })),
    [schedDates],
  );

  const { data: calData } = useQuery<{ events: ComingUpEvent[]; source: string }>({
    queryKey: ["/api/calendar/coming-up"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/calendar/coming-up?limit=6");
      return res.json();
    },
    staleTime: 60000,
  });

  // v1.4.189 (#22): the Multi-Sport Editions countdowns read their
  // lifecycle from GET /api/schedule/countdowns (server-computed
  // from the published dates), merged onto the local COUNTDOWNS
  // list, which still supplies the title, display dates and image.
  // While the fetch is in flight (or if it fails) the local list
  // renders with its previous behaviour — dated entries as upcoming
  // — so the page never blanks; the API state replaces it as soon
  // as it arrives. Order is upcoming first, then ongoing, then TBA,
  // completed last, so a finished Games never sits first.
  const { data: countdownsData } = useQuery<{
    today: string;
    countdowns: {
      title: string;
      where: string;
      dates_display: string;
      start_date: string | null;
      end_date: string | null;
      lifecycle: CountdownLifecycle;
      days_to_start: number | null;
      days_since_end: number | null;
      note?: string;
    }[];
    upcoming: string[];
    completed: string[];
  }>({
    queryKey: ["/api/schedule/countdowns"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/schedule/countdowns");
      return res.json();
    },
    staleTime: 60000,
  });
  const countdownRows: CountdownRow[] = useMemo(() => {
    const byTitle = new Map((countdownsData?.countdowns ?? []).map((c) => [c.title, c]));
    const rows: CountdownRow[] = COUNTDOWNS.map((c) => {
      const api = byTitle.get(c.t);
      return {
        t: c.t,
        where: c.where,
        d: c.d,
        img: c.img,
        at: c.at,
        lifecycle: api?.lifecycle ?? (c.at ? "upcoming" : "tba"),
        endDate: api?.end_date ?? null,
      };
    });
    const rank: Record<CountdownLifecycle, number> = { upcoming: 0, ongoing: 1, tba: 2, completed: 3 };
    return [...rows].sort((a, b) => rank[a.lifecycle] - rank[b.lifecycle]);
  }, [countdownsData]);

  const comingEvents = calData?.events?.length ? calData.events.slice(0, 6) : [];

  return (
    <Container className="py-12 md:py-16">
      <Title k="Schedule" t="Schedule" d="India in action, in IST." />

      {/* Section: day-by-day fixture schedule */}
      <div className="mb-12" data-testid="schedule-fixtures">
        <SectionHead
          kicker="Fixtures"
          title="Day by day"
          dek="League fixtures from the schedule feed, grouped by IST date."
        />
        {/* v1.4.189 §B2 (approved preview): the day tabs are a
            tablist with aria-selected; the active day tab stays
            saffron (the preview's active day tab IS saffron). */}
        <div className="mt-6 flex flex-wrap items-center gap-2" role="tablist" aria-label="Schedule day" data-testid="schedule-window-filters">
          {SCHEDULE_WINDOWS.map(w => (
            <button
              key={w.value}
              type="button"
              role="tab"
              onClick={() => setWindowF(w.value)}
              aria-selected={windowF === w.value}
              data-testid={`schedule-window-${w.value}`}
              className={cn("rounded-full border px-3 py-1.5 text-sm font-bold", windowF === w.value ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-foreground")}
            >
              {w.label}
            </button>
          ))}
          <label className="text-sm"><span className="sr-only">Sport</span>
            <select value={sportF} onChange={e => setSportF(e.target.value)} data-testid="schedule-filter-sport" className="h-10 rounded-full border border-input bg-background px-3 text-sm font-semibold">
              <option value="all">Sport</option>
              {sportOptions.map(s => <option key={s} value={s}>{capSport(s)}</option>)}
            </select></label>
          <label className="text-sm"><span className="sr-only">Status</span>
            <select value={statusF} onChange={e => setStatusF(e.target.value)} data-testid="schedule-filter-status" className="h-10 rounded-full border border-input bg-background px-3 text-sm font-semibold">
              <option value="all">Status</option>
              <option value="scheduled">Scheduled</option>
              <option value="live">Live</option>
              <option value="final">Final</option>
            </select></label>
          <label className="text-sm"><span className="sr-only">League</span>
            <select value={leagueF} onChange={e => setLeagueF(e.target.value)} data-testid="schedule-filter-league" className="h-10 rounded-full border border-input bg-background px-3 text-sm font-semibold">
              <option value="all">All leagues</option>
              <option value="isl">Indian Super League</option>
              <option value="pkl">Pro Kabaddi League</option>
              <option value="hil">Hockey India League</option>
            </select></label>
          {/* v1.4.189 §B2 (approved preview): the export row — a
              dark "Export calendar (.ics)" button and a ghost "Add to
              calendar" button, both over the same confirmed fixtures.
              Calendar export covers confirmed fixtures only. */}
          {exportEvents.length > 0 && (
            <span className="ml-auto flex flex-wrap items-center gap-2">
              <CalButton evs={exportEvents} name="momentum-india-schedule" label="Export calendar (.ics)" className="bg-foreground text-background border-foreground hover:bg-foreground/90" />
              <CalButton evs={exportEvents} name="momentum-india-schedule-add" label="Add to calendar" />
            </span>
          )}
        </div>
        {exportEvents.length > 0 && (
          <p className="mt-2 text-xs text-muted-foreground">Calendar export covers confirmed fixtures only.</p>
        )}
        <p className="mt-3 text-xs text-muted-foreground">
          {schedLoading ? "Loading fixtures…" : `${schedCount} ${schedCount === 1 ? "fixture" : "fixtures"} in this view`}
          {schedData?.updated_at && fmtScheduleUpdated(schedData.updated_at) ? ` · Last updated ${fmtScheduleUpdated(schedData.updated_at)}` : ""}
        </p>
        {schedLoading ? (
          <div className="mt-4 grid gap-4" aria-busy="true">
            {[0, 1, 2].map(i => <div key={i} className="mi-skeleton h-16" aria-hidden="true">&nbsp;</div>)}
          </div>
        ) : schedDates.length === 0 ? (
          <div className="mi-empty mt-4" role="status">
            {/* v1.4.189 §B2 (approved preview): the empty state —
                "No confirmed fixtures published for {today/tomorrow/
                this week}." — fixtures appear only once a date and
                time are published. */}
            <p>
              {windowF === "today" ? "No confirmed fixtures published for today."
                : windowF === "tomorrow" ? "No confirmed fixtures published for tomorrow yet."
                : windowF === "week" ? "No confirmed fixtures published for this week."
                : "No confirmed fixtures published."}
            </p>
            <span className="mi-empty--sub">Fixtures appear here only once a date and time are published.</span>
            {windowF !== "all" && (
              <button type="button" onClick={() => setWindowF("all")} className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:brightness-105">
                Show all fixtures
              </button>
            )}
          </div>
        ) : (
          <div className="mt-4 space-y-8">
            {schedDates.map(g => (
              <section key={g.date} aria-label={fmtScheduleDay(g.date)}>
                <h3 className="font-display text-lg font-bold">{fmtScheduleDay(g.date)} <span className="text-sm font-semibold text-muted-foreground">· {g.fixtures.length} {g.fixtures.length === 1 ? "fixture" : "fixtures"}</span></h3>
                <ul className="mt-3 divide-y divide-border rounded-lg border border-border">
                  {g.fixtures.map(f => {
                    const done = f.status === "final" && f.score_display;
                    const noResult = !done && f.date < todayIst;
                    return (
                      <li key={f.id} className="grid grid-cols-[3.5rem_1fr_auto] items-center gap-3 p-3 sm:grid-cols-[4rem_1fr_auto_auto]" data-testid={`schedule-fixture-${f.id}`}>
                        <span className="font-bold tnum">{f.time ?? "TBC"}</span>
                        <div className="min-w-0">
                          <p className="font-bold">{f.home} <span className="font-normal text-muted-foreground">{done ? <b className="text-foreground tnum">{f.score_display}</b> : "vs"}</span> {f.away}</p>
                          <p className="truncate text-xs text-muted-foreground">{f.league_name ?? f.league} · {f.venue ?? "Venue to be confirmed"}</p>
                        </div>
                        {/* v1.4.189 §B2 (approved preview): the first
                            upcoming fixture in the view carries the
                            green "Next fixture" tag, beside its
                            action (Remind me / Full time / ...). */}
                        <span className="flex items-center gap-2">
                          {f.id === nextFixtureId && (
                            <span className="whitespace-nowrap rounded-full bg-[var(--mi-green-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--mi-green-text)]">Next fixture</span>
                          )}
                          {done ? (
                            <span className="text-xs font-bold text-muted-foreground">Full time</span>
                          ) : noResult ? (
                            <span className="text-xs font-bold text-muted-foreground">Result not published</span>
                          ) : f.time ? (
                            <CalButton evs={[{ id: `sch-${f.id}`, title: `${f.home} vs ${f.away}`, start: `${f.date}T${f.time}:00+05:30`, end: new Date(new Date(`${f.date}T${f.time}:00+05:30`).getTime() + 2 * 36e5).toISOString(), where: f.venue ?? "", note: `${f.league_name ?? f.league}.` }]} name={`schedule-fixture-${f.id}`} label="Remind me" className="hidden px-3 py-1.5 text-xs sm:inline-flex" />
                          ) : (
                            <span className="text-xs font-bold text-muted-foreground">Time to be confirmed</span>
                          )}
                        </span>
                        <span className="hidden sm:block" />
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>

      {/* Section: Coming up (Next events from Calendar Data) — moved
          below the fixture schedule (v1.4.189 §B, Option A). */}
      <div className="mb-12">
        <SectionHead
          kicker="Coming up"
          /* M78 (v1.4.75): the heading promised 6 Games while the feed
             returns 5 (LA 2028, LA 2028 Paralympics, Ahmedabad 2030, Doha
             2030, Brisbane 2032 — the three 2026 Games have ended). The
             count is now derived from what the feed actually returns. */
          title={calData ? `Next ${comingEvents.length} Major Games on the Horizon` : "Major Games on the Horizon"}
          dek="Data-driven calendar tracking upcoming multi-sport editions with IST start windows."
        />
        {!calData ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {[0, 1, 2].map(i => <div key={i} className="mi-skeleton h-40" aria-hidden="true">&nbsp;</div>)}
          </div>
        ) : comingEvents.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {comingEvents.map(ev => <ComingUpCard key={ev.id} ev={ev} />)}
          </div>
        ) : (
          <div className="mi-empty" role="status"><p>No upcoming Games in the calendar feed right now.</p><span className="mi-empty--sub">The feed updates daily at 04:00 IST.</span></div>
        )}
        <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5 font-medium">
            <span className="h-2 w-2 rounded-full bg-indgreen animate-pulse" />
            <Link className="underline" href="/about/sources">Calendar data sources</Link>
          </span>
          <span>Updated daily at 04:00 IST</span>
        </div>
      </div>

      <SectionHead kicker="Countdown Cards" title="Multi-Sport Editions" />
      <ul className="space-y-3">{countdownRows.map(c => <Row key={c.t} c={c} />)}</ul>
      <p className="mt-4 text-sm"><Link href="/watch" className="font-bold text-primary hover:underline">Where to watch: channels, apps and match times in IST</Link> · <Link href="/leagues" className="font-bold text-primary hover:underline">League fixtures</Link></p>
      <SectionHead className="mt-16" kicker="Calendar" title="Key dates" action={<CalButton evs={KEY_EVENTS} name="momentum-india-key-dates" />} />
      <ul className="divide-y divide-border rounded-lg border border-border">{CAL.map(([d, t]) => <li key={t} className="flex flex-col gap-1 p-4 sm:flex-row sm:gap-6"><span className="w-40 shrink-0 font-bold tnum">{d}</span><span className="text-muted-foreground">{t}</span></li>)}</ul>
    </Container>
  );
}

export function Sports() {
  const [f, setF] = useState<"all" | "Olympics" | "Asian Games" | "Commonwealth Games">("all");
  const [page, setPage] = useState(1);
  const SPORTS_PAGE_SIZE = 12;
  const list = SPORTS.filter(s => f === "all" || s.gm.includes(f));
  const paginatedSports = list.slice((page - 1) * SPORTS_PAGE_SIZE, page * SPORTS_PAGE_SIZE);
  return (
    <Container className="py-12 md:py-16">
      <Title k="Sports" t="Where India wins" d="Every sport where India has made a recent podium, and which Games it featured at." />
      {/* M77: the four tabs clipped "Commonwealth" at rest at 390px — the
          shared Tabs row scrolls, so shrink its buttons on phones until
          all four fit without swiping. */}
      <Tabs tabs={[["all", "All"], ["Olympics", "Olympics"], ["Asian Games", "Asian Games"], ["Commonwealth Games", "Commonwealth"]]} value={f} onChange={(v: typeof f) => { setF(v); setPage(1); }} className="[&>button]:max-[560px]:px-2.5 [&>button]:max-[560px]:text-[13px]" />
      <p className="mt-4 text-sm text-[var(--mi-muted)]">
        {list.length} {list.length === 1 ? "sport" : "sports"} · <Link href="/events" className="font-bold text-[var(--mi-saffron-text)] hover:underline">Browse them in the events directory →</Link>
      </p>
      {/* v1.4.189 (C8): the "recent podium" date rule, stated on the
          page — a recent podium means a medal at the latest completed
          edition of the Games listed for the sport (Paris 2024,
          Aichi-Nagoya 2026 or Glasgow 2026). */}
      <p className="mt-2 text-sm text-[var(--mi-muted)]" data-testid="sports-date-rule">“Recent podium” means a medal at the latest completed edition of the Games listed for the sport — Paris 2024, Aichi-Nagoya 2026 or Glasgow 2026.</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{paginatedSports.map(s => (
        <Link key={s.n} href={`/sports/${slugify(s.n)}`} data-testid={`sport-card-${slugify(s.n)}`} className="group block overflow-hidden rounded-[var(--mi-radius-card)] border border-[var(--mi-line)] bg-[var(--mi-card)] transition-colors hover:border-[var(--mi-saffron-ui)]">
          <div className="h-36 overflow-hidden"><img src={sportImage(s.n)} alt={s.n} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" loading="lazy" /></div>
          <div className="p-5"><p className="font-display text-2xl font-semibold">{s.n}</p><div className="mt-2 flex flex-wrap gap-1.5">{s.gm.map(g => <span key={g} className="rounded-full bg-[var(--mi-surface-2)] px-2 py-0.5 text-xs font-bold text-[var(--mi-muted)]">{g}</span>)}</div><p className="mt-3 text-sm text-[var(--mi-muted)]">{s.t}</p><p className="mt-3 text-sm font-bold text-[var(--mi-saffron-text)]">View sport hub →</p></div>
        </Link>))}</div>
      <PaginationControl
        page={page}
        setPage={setPage}
        pageSize={SPORTS_PAGE_SIZE}
        totalItems={list.length}
        label="sports"
      />
    </Container>
  );
}

/* ---------- nations: flags + comparison data (B55, M74 — v1.4.75) ----------
   M74: Commonwealth nations had no flags while Asian Games nations did.
   Asian nations resolve through NOC (name → code → flag emoji). The rest
   resolve through this name → ISO alpha-2 map; the four Home Nations use
   their subdivision flag sequences, since they compete separately. */
/* Subdivision flag (England/Scotland/Wales/Northern Ireland): waving flag
   + tag letters + cancel tag, built from code points so the source file
   never has to carry invisible tag characters. */
const subFlag = (tag: string) =>
  String.fromCodePoint(0x1f3f4, ...[...tag].map(c => 0xe0000 + c.charCodeAt(0)), 0xe007f);
const CW_FLAG: Record<string, string> = {
  Botswana: "BW", Cameroon: "CM", Eswatini: "SZ", Gambia: "GM", Ghana: "GH", Kenya: "KE", Lesotho: "LS", Malawi: "MW", Mauritius: "MU", Mozambique: "MZ",
  Namibia: "NA", Nigeria: "NG", Rwanda: "RW", Seychelles: "SC", "Sierra Leone": "SL", "South Africa": "ZA", "St Helena": "SH", Tanzania: "TZ", Uganda: "UG", Zambia: "ZM",
  Anguilla: "AI", "Antigua and Barbuda": "AG", Bahamas: "BS", Barbados: "BB", Belize: "BZ", Bermuda: "BM", "British Virgin Islands": "VG", Canada: "CA",
  "Cayman Islands": "KY", Dominica: "DM", "Falkland Islands": "FK", Grenada: "GD", Guyana: "GY", Jamaica: "JM", Montserrat: "MS", "St Kitts and Nevis": "KN",
  "St Lucia": "LC", "St Vincent and the Grenadines": "VC", "Trinidad and Tobago": "TT", "Turks and Caicos Islands": "TC",
  Cyprus: "CY", England: subFlag("gbeng"), Gibraltar: "GI", Guernsey: "GG", "Isle of Man": "IM", Jersey: "JE", Malta: "MT",
  "Northern Ireland": subFlag("gbnir"), Scotland: subFlag("gbsct"), Wales: subFlag("gbwls"),
  Australia: "AU", "Cook Islands": "CK", Fiji: "FJ", Kiribati: "KI", Nauru: "NR", "New Zealand": "NZ", Niue: "NU", "Norfolk Island": "NF",
  "Papua New Guinea": "PG", Samoa: "WS", "Solomon Islands": "SB", Tonga: "TO", Tuvalu: "TV", Vanuatu: "VU",
};
const flagForName = (name: string): string => {
  const code = Object.entries(NOC).find(([, v]) => v[0] === name)?.[0];
  if (code) return flag(code);
  const iso = CW_FLAG[name];
  if (!iso) return "🏳️";
  if (iso.length !== 2) return iso;
  return String.fromCodePoint(...[...iso].map(c => 127397 + c.charCodeAt(0)));
};
const codeForName = (name: string): string | undefined => Object.entries(NOC).find(([, v]) => v[0] === name)?.[0];

/* B55 (v1.4.75): the page was two inert name lists with zero numbers.
   It now leads with verified comparison tables — Aichi-Nagoya 2026,
   the all-time Asian Games table, and Glasgow 2026 — and every nation
   entry links to an in-page nation detail view (its verified rows in
   those tables, on this site's own page). */
type NationRow = { rank: number; name: string; code?: string; g: number; s: number; b: number; total: number };
const tallyRows = (rows: [number, string, number, number, number, number][]): NationRow[] =>
  rows.map(([rank, code, g, s, b, total]) => ({ rank, name: NOC[code]?.[0] ?? code, code, g, s, b, total }));
const glasgowRows: NationRow[] = GLASGOW_TOP.map(([rank, name, g, s, b]) => ({ rank, name, g, s, b, total: g + s + b }));

function MedalTable({ rows, maxGold, highlight }: { rows: NationRow[]; maxGold: number; highlight?: string }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-card">
      <table className="w-full text-sm tnum">
        <thead className="bg-muted/50 text-xs text-muted-foreground">
          <tr><th className="p-2 text-left">#</th><th className="p-2 text-left">Nation</th><th className="p-2 text-center">Gold</th><th className="p-2 text-center">Silver</th><th className="p-2 text-center">Bronze</th><th className="p-2 text-center font-bold">Total</th><th className="hidden p-2 text-left sm:table-cell">Gold share</th></tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.name} className={cn("hover:bg-muted/40", r.name === highlight && "bg-primary/5 font-bold")}>
              <td className="p-2 text-muted-foreground">{r.rank}</td>
              <td className="whitespace-nowrap p-2 font-bold"><span aria-hidden="true" className="mr-1.5">{flagForName(r.name)}</span>{r.name}</td>
              <td className="p-2 text-center">{r.g}</td>
              <td className="p-2 text-center">{r.s}</td>
              <td className="p-2 text-center">{r.b}</td>
              <td className="p-2 text-center font-bold">{r.total}</td>
              <td className="hidden p-2 sm:table-cell"><span className="block h-2 w-24 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-[var(--mi-gold)]" style={{ width: `${Math.max(2, (r.g / maxGold) * 100)}%` }} /></span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Nations() {
  const [tab, setTab] = useState<"asia" | "cw">("asia");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<{ name: string; region: string } | null>(null);
  const asia = TALLY26.map(r => r[1]).filter(c => NOC[c]);
  const ql = q.toLowerCase();
  const asia26 = tallyRows(TALLY26);
  const asiaAll = tallyRows(TALLYALL);
  const india26 = asia26.find(r => r.code === "IND");
  const asiaMatches = [...new Set(asia.map(c => NOC[c][1]))].sort()
    .map(region => ({ region, items: asia.filter(c => NOC[c][1] === region && NOC[c][0].toLowerCase().includes(ql)) }))
    .filter(g => g.items.length > 0);
  const cwMatches = Object.entries(COMMONWEALTH_ALL)
    .map(([region, list]) => ({ region, items: list.filter(n => n.toLowerCase().includes(ql)) }))
    .filter(g => g.items.length > 0);
  const matchCount = tab === "asia" ? asiaMatches.reduce((t, g) => t + g.items.length, 0) : cwMatches.reduce((t, g) => t + g.items.length, 0);
  const selCode = sel ? codeForName(sel.name) : undefined;
  const sel26 = selCode ? asia26.find(r => r.code === selCode) : undefined;
  const selAll = selCode ? asiaAll.find(r => r.code === selCode) : undefined;
  const selGlasgow = sel ? glasgowRows.find(r => r.name === sel.name) : undefined;
  const selIsCw = sel ? Object.values(COMMONWEALTH_ALL).flat().includes(sel.name) : false;
  /* The detail panel only exists once a nation is selected, so the
     #nation-detail anchor cannot scroll to it on its own — scroll after
     it renders. */
  const detailRef = useRef<HTMLElement | null>(null);
  useEffect(() => { if (sel) detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }, [sel]);
  return (
    <Container className="py-12 md:py-16">
      <Title k="Nations" t="India's rivals and neighbours" d="Every nation at the Asian Games and in the Commonwealth — compared on the medal tables, not just listed." />

      <SectionHead kicker="Asian Games 2026 · Aichi-Nagoya" title="The table India finished 4th in" dek={india26 ? `India took ${india26.g} gold, ${india26.s} silver and ${india26.b} bronze — ${india26.total} medals, 4th behind China, Japan and South Korea.` : undefined} />
      <MedalTable rows={asia26.slice(0, 10)} maxGold={asia26[0].g} highlight="India" />
      <p className="mt-2 text-xs text-muted-foreground">Top 10 of 46 nations. India's full medal record is on the <Link href="/legacy" className="font-bold text-primary hover:underline">Legacy page →</Link></p>

      <SectionHead className="mt-14" kicker="All time · Asian Games" title="A century of Asian Games medals" dek="India sits 5th all time, behind China, Japan, South Korea and Iran." />
      <MedalTable rows={asiaAll.slice(0, 10)} maxGold={asiaAll[0].g} highlight="India" />
      <p className="mt-2 text-xs text-muted-foreground">Top 10 of 46 nations, all Asian Games to Aichi-Nagoya 2026. India's all-time total is 864 medals.</p>

      <SectionHead className="mt-14" kicker="Commonwealth Games 2026 · Glasgow" title="The Glasgow 2026 top six" dek="India finished 4th with 13 gold, 17 silver and 9 bronze — 39 medals." />
      <MedalTable rows={glasgowRows} maxGold={glasgowRows[0].g} highlight="India" />
      <p className="mt-2 text-xs text-muted-foreground">India's full medal record is on the <Link href="/legacy" className="font-bold text-primary hover:underline">Legacy page →</Link></p>

      <SectionHead className="mt-14" kicker="Browse nations" title="Every nation, by region" dek="Tap a nation to see its verified record in the tables above." />
      <Tabs tabs={[["asia", `Asian Games (${asia.length})`], ["cw", `Commonwealth (${Object.values(COMMONWEALTH_ALL).flat().length})`]]} value={tab} onChange={v => { setTab(v); setSel(null); }} />
      <label className="relative mt-6 block max-w-md"><span className="sr-only">Search nations</span><Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search a nation" data-testid="input-nations-search" className="h-11 w-full rounded-full border border-input bg-background pl-11 pr-4 outline-none focus:ring-2 focus:ring-primary" /></label>
      {/* M73 (v1.4.75): a search with no matches used to render a blank
          page below the search box. */}
      {matchCount === 0 ? (
        <div className="mi-empty mt-8" role="status"><p>No nation matches “{q}”.</p><span className="mi-empty--sub">Try another spelling, or clear the search to see all {tab === "asia" ? 46 : 72} nations.</span></div>
      ) : tab === "asia" ? (
        <div className="mt-8 space-y-10">{asiaMatches.map(({ region, items }) => (
          <div key={region}><p className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">{region}</p>
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">{items.map(c => (
              <li key={c}><a href="#nation-detail" onClick={() => setSel({ name: NOC[c][0], region })} aria-current={sel?.name === NOC[c][0] ? true : undefined}
                className={cn("flex items-center gap-2 rounded-md border p-3 text-sm font-bold transition hover:border-primary", c === "IND" ? "border-primary bg-primary/10" : "border-border bg-card", sel?.name === NOC[c][0] && "border-primary ring-1 ring-primary")}>
                <span aria-hidden="true" className="text-lg">{flag(c)}</span>{NOC[c][0]}</a></li>))}</ul></div>))}</div>
      ) : (
        <div className="mt-8 space-y-10">{cwMatches.map(({ region, items }) => (
          <div key={region}><p className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">{region}</p>
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">{items.map(n => (
              <li key={n}><a href="#nation-detail" onClick={() => setSel({ name: n, region })} aria-current={sel?.name === n ? true : undefined}
                className={cn("flex items-center gap-2 rounded-md border p-3 text-sm font-bold transition hover:border-primary", n === "India" ? "border-primary bg-primary/10" : "border-border bg-card", sel?.name === n && "border-primary ring-1 ring-primary")}>
                <span aria-hidden="true" className="text-lg">{flagForName(n)}</span>{n}</a></li>))}</ul></div>))}</div>
      )}

      {sel && (
        <section ref={detailRef} id="nation-detail" className="mt-12 scroll-mt-24 rounded-xl border border-border bg-card p-5 md:p-6" aria-label={`Detail for ${sel.name}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 font-display text-2xl font-semibold"><span aria-hidden="true" className="text-3xl">{flagForName(sel.name)}</span>{sel.name}</p>
              <p className="mt-1 text-sm text-muted-foreground">{sel.region} · {selCode ? "Asian Games nation" : ""}{selCode && selIsCw ? " · " : ""}{selIsCw ? "Commonwealth nation" : ""}</p>
            </div>
            <button type="button" onClick={() => setSel(null)} className="mi-btn mi-btn--ghost">Close</button>
          </div>
          <dl className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg bg-muted/50 p-4">
              <dt className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Asian Games 2026 · Aichi-Nagoya</dt>
              <dd className="mt-1 font-bold">{sel26 ? `#${sel26.rank} — ${sel26.g} gold, ${sel26.s} silver, ${sel26.b} bronze (${sel26.total} medals)` : selCode ? "No medals at Aichi-Nagoya 2026" : "Not an Asian Games nation"}</dd>
            </div>
            <div className="rounded-lg bg-muted/50 p-4">
              <dt className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Asian Games · all time</dt>
              <dd className="mt-1 font-bold">{selAll ? `#${selAll.rank} — ${selAll.g} gold, ${selAll.s} silver, ${selAll.b} bronze (${selAll.total} medals)` : selCode ? "No Asian Games medals" : "Not an Asian Games nation"}</dd>
            </div>
            <div className="rounded-lg bg-muted/50 p-4">
              <dt className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Commonwealth Games 2026 · Glasgow</dt>
              <dd className="mt-1 font-bold">{selGlasgow ? `#${selGlasgow.rank} — ${selGlasgow.g} gold, ${selGlasgow.s} silver, ${selGlasgow.b} bronze (${selGlasgow.total} medals)` : selIsCw ? "Outside the Glasgow 2026 top six" : "Not a Commonwealth nation"}</dd>
            </div>
          </dl>
          <p className="mt-4 text-sm">
            {selCode && <Link href="/legacy" className="font-bold text-primary hover:underline">India's medal legacy →</Link>}
            {selCode && selIsCw && <span className="mx-2 text-muted-foreground">·</span>}
            {selIsCw && <Link href="/legacy" className="font-bold text-primary hover:underline">India's medal legacy →</Link>}
          </p>
        </section>
      )}
    </Container>
  );
}

// M83 / B62: answers name two pages in plain text — render them as
// links on the page. The FAQPage JSON-LD (lib/seo.ts) keeps the plain
// text from FAQS, so search engines still get the full answer.
const FAQ_LINKS: [string, string][] = [["See Data sources", "/about/sources"], ["India's medal legacy", "/legacy"]];
function FaqAnswer({ a }: { a: string }) {
  let out: ReactNode[] = [a];
  for (const [text, href] of FAQ_LINKS) {
    const next: ReactNode[] = [];
    out.forEach((n, ni) => {
      if (typeof n !== "string") { next.push(n); return; }
      const parts = n.split(text);
      parts.forEach((s, i) => {
        if (s) next.push(s);
        if (i < parts.length - 1) next.push(<Link key={`${href}-${ni}-${i}`} href={href} className="font-bold text-primary hover:underline">{text}</Link>);
      });
    });
    out = next;
  }
  return <>{out}</>;
}

// v1.4.98 — Sports Desk Q&A weekly page. Port of the
// sports-desk-q-a-weekly-preview (rewritten ~01:58 SGT 23 Nov 2026):
// 50 trending questions, paginated 10/page, live search + category
// chips, and the 8 standing site FAQs in "About Momentum India".
// Answers are original Desk writing; the Sunday 6am job drafts each
// week's set for Aman's approval — it does NOT auto-publish (see
// PATCH_NOTES.md §98). v1.4.145 removed the weekly-set mechanics
// section (Aman, 30 Nov 2026) — the mechanics no longer show on the
// page; the set, pagination, search and About section are unchanged.
const QA_CHIP_SLUGS: Record<string, string> = {
  All: "all",
  Cricket: "cricket",
  Badminton: "badminton",
  Hockey: "hockey",
  Football: "football",
  "Formula 1": "formula-1",
  Chess: "chess",
  Boxing: "boxing",
  Olympics: "olympics",
  "Games & History": "games-history",
};

// v1.4.142 — the active weekly set comes from GET /api/qa-weekly (the
// panel-pushed set); the code set in qa-weekly.ts is the fallback when
// the DB table is empty (a Render free-tier restart wipes it) or the
// fetch fails. The page must never go blank.
interface QaSetResponse {
  weekOf: string;
  weekLabel: string;
  nextRefresh: string;
  perPage: number;
  categories: string[];
  questions: QaQuestion[];
}

function isValidQaSet(d: unknown): d is QaSetResponse {
  if (!d || typeof d !== "object") return false;
  const s = d as Partial<QaSetResponse>;
  return typeof s.weekOf === "string" && typeof s.weekLabel === "string"
    && typeof s.nextRefresh === "string"
    && Array.isArray(s.questions) && s.questions.length === 50
    && s.questions.every((q) => q && typeof q.id === "number" && typeof q.category === "string" && typeof q.q === "string" && typeof q.a === "string");
}

// A future set may add a category the map does not know yet — slugify
// it instead of rendering an "undefined" testid.
const qaChipSlug = (c: string) => QA_CHIP_SLUGS[c] ?? (c.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "other");

// v1.4.189 (C6): topic filters for the Q&A cards — the review's
// seven topics. "Momentum India" is the 8 standing FAQs in the About
// section below (an anchor, not a filter on the weekly set);
// "Current week" is the whole 50-question set; the other five match
// the question and answer text, and the page says so.
export const QA_TOPICS = ["Momentum India", "Olympics", "Asian Games", "Commonwealth Games", "Pathway", "Rules and jargon", "Current week"] as const;
export type QaTopic = (typeof QA_TOPICS)[number];
const QA_TOPIC_MATCH: Record<Exclude<QaTopic, "Momentum India" | "Current week">, RegExp> = {
  Olympics: /olympic|paris 2024|tokyo 2020|la 2028|los angeles 2028/i,
  "Asian Games": /asian games|aichi|hangzhou|nagoya/i,
  "Commonwealth Games": /commonwealth|glasgow|birmingham/i,
  Pathway: /khelo|tops|pathway|trial|academ|junior|youth game|under-1[678]|u-1[678]/i,
  "Rules and jargon": /rule|repechage|quota|format|scor|offside|tie-break|seed/i,
};
export const qaTopicMatch = (item: QaQuestion, topic: QaTopic) => {
  if (topic === "Current week" || topic === "Momentum India") return true;
  return QA_TOPIC_MATCH[topic].test(`${item.q} ${item.a}`);
};
const qaTopicSlug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

function formatQaNextUpdate(iso: string): string {
  const d = new Date(iso);
  const weekday = d.toLocaleDateString("en-GB", { timeZone: "Asia/Kolkata", weekday: "long" });
  const day = d.toLocaleDateString("en-GB", { timeZone: "Asia/Kolkata", day: "numeric" });
  const month = d.toLocaleDateString("en-GB", { timeZone: "Asia/Kolkata", month: "long" });
  const year = d.toLocaleDateString("en-GB", { timeZone: "Asia/Kolkata", year: "numeric" });
  return `${weekday} ${day} ${month} ${year}, 6am IST`;
}

export function Faq() {
  // White-stripe fix (v1.4.98): the page ends in the navy footer strip,
  // so the body behind the page-to-footer gap is the page's own navy
  // (#081226) while /faq is mounted. Removed on unmount.
  useEffect(() => {
    document.body.classList.add("faq-page");
    return () => document.body.classList.remove("faq-page");
  }, []);

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("All");
  const [topic, setTopic] = useState<QaTopic>("Current week");
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<number | null>(null);
  const [aboutOpen, setAboutOpen] = useState<ReadonlySet<number>>(new Set([0]));
  const searchRef = useRef<HTMLInputElement>(null);
  const listHeadRef = useRef<HTMLDivElement>(null);

  // v1.4.142: the active set is fetched from the panel-pushed DB row;
  // while it loads (or when it is missing) the code set is the
  // fallback, so the page renders 50 questions from the first paint.
  const { data: qaRemote } = useQuery<QaSetResponse | null>({
    queryKey: ["/api/qa-weekly"],
    queryFn: async () => {
      try {
        const res = await apiRequest("GET", "/api/qa-weekly");
        const json = await res.json();
        return isValidQaSet(json) ? json : null;
      } catch {
        return null;
      }
    },
    staleTime: 60000,
  });
  const activeQuestions = qaRemote?.questions ?? QA_QUESTIONS;
  const activeCategories = qaRemote?.categories ?? [...QA_CATEGORIES];
  const activeWeekOf = qaRemote?.weekOf ?? QA_WEEK_OF;
  const activeWeekLabel = qaRemote?.weekLabel ?? QA_WEEK_LABEL;
  const activeNextRefresh = qaRemote?.nextRefresh ?? QA_NEXT_REFRESH;
  const activePerPage = qaRemote?.perPage ?? QA_PER_PAGE;

  const q = query.trim().toLowerCase();
  const filtered = activeQuestions.filter((item) => {
    if (category !== "All" && item.category !== category) return false;
    if (!qaTopicMatch(item, topic)) return false;
    if (!q) return true;
    return `${item.q} ${item.a} ${item.category}`.toLowerCase().includes(q);
  });
  const totalPages = Math.max(1, Math.ceil(filtered.length / activePerPage));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * activePerPage;
  const pageItems = filtered.slice(start, start + activePerPage);
  const isFiltered = q !== "" || category !== "All" || topic !== "Current week";
  const showingEnd = Math.min(start + activePerPage, filtered.length);
  // v1.4.189 (C6): stale warning if the current set is overdue — the
  // stored refresh date has passed without a new set landing. Uses
  // the existing next-Sunday resolver from 188; the Sunday 06:00 IST
  // schedule itself is unchanged.
  const storedNext = new Date(activeNextRefresh);
  const overdue = !Number.isNaN(storedNext.getTime()) && storedNext.getTime() < Date.now();
  const nextRefreshLabel = formatQaNextUpdate(resolveQaNextRefresh(activeNextRefresh));

  const resetAll = () => { setQuery(""); setCategory("All"); setTopic("Current week"); setPage(1); setOpenId(null); };
  const goPage = (p: number) => {
    setPage(p);
    setOpenId(null);
    listHeadRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const toggleAbout = (i: number) => {
    setAboutOpen((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i); else next.add(i);
      return next;
    });
  };

  const counts = new Map<string, number>();
  for (const item of activeQuestions) counts.set(item.category, (counts.get(item.category) ?? 0) + 1);

  return (
    <div className="qa-page">
      <div className="qa-hero">
        <div className="qa-hero-inner">
          <span className="qa-eyebrow">Momentum India · Sports Desk</span>
          <h1 className="qa-h1">Sports Desk Q<span className="qa-amp">&amp;</span>A</h1>
          <p className="qa-dek">Your questions, answered by the Desk — the 50 sports questions India is asking this week.</p>
          <dl className="qa-meta">
            <div><dt>Refresh</dt><dd>Updated every Sunday at 6am IST</dd></div>
            <div><dt>Current set</dt><dd>{activeWeekLabel}</dd></div>
            <div><dt>Next update</dt><dd>{formatQaNextUpdate(resolveQaNextRefresh(activeNextRefresh))}</dd></div>
          </dl>
        </div>
      </div>

      <Container className="max-w-[1060px] pb-12 md:pb-16">
        {overdue && (
          <p className="qa-stale" role="status" data-testid="qa-stale-warning">
            This set is overdue — it was due for refresh on {formatQaNextUpdate(activeNextRefresh)}. The next update is {nextRefreshLabel}. The questions below are the latest set we have.
          </p>
        )}
        {/* v1.4.189 (C6): category anchors — the seven topics. The five
            Games/pathway/rules topics filter the weekly set by question
            text; "Momentum India" jumps to the standing FAQs below;
            "Current week" shows the whole set. */}
        <nav className="qa-topics" aria-label="Browse by topic" data-testid="qa-topics">
          {QA_TOPICS.map((t) => t === "Momentum India" ? (
            <a key={t} href="#qa-about" className="qa-topic" data-testid={`qa-topic-${qaTopicSlug(t)}`}>{t}</a>
          ) : (
            <button key={t} type="button" className="qa-topic" data-testid={`qa-topic-${qaTopicSlug(t)}`} aria-pressed={topic === t}
              onClick={() => { setTopic(t); setPage(1); setOpenId(null); listHeadRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>
              {t}{t !== "Current week" ? ` ${activeQuestions.filter((item) => qaTopicMatch(item, t)).length}` : ` ${activeQuestions.length}`}
            </button>
          ))}
        </nav>
        <p className="qa-topics-note">Topics match the question and answer text. “Momentum India” is the standing set about the site itself, below.</p>
        <div className="qa-toolbar">
          <div className="qa-search">
            <Search className="h-5 w-5 shrink-0" aria-hidden="true" />
            <input
              ref={searchRef}
              type="search"
              aria-label="Search questions"
              data-testid="qa-search"
              value={query}
              placeholder="Search the 50 questions — try “Dhoni”, “medals”, “auction”…"
              onChange={(e) => { setQuery(e.target.value); setPage(1); setOpenId(null); }}
            />
            {query !== "" && (
              <button type="button" className="qa-clear" aria-label="Clear search" onClick={() => { resetAll(); searchRef.current?.focus(); }}>×</button>
            )}
          </div>
          <div className="qa-chips" role="group" aria-label="Filter by category">
            {(["All", ...activeCategories] as string[]).map((c) => {
              const count = c === "All" ? activeQuestions.length : counts.get(c) ?? 0;
              return (
                <button key={c} type="button" className="qa-chip" data-testid={`qa-chip-${qaChipSlug(c)}`} aria-pressed={category === c}
                  onClick={() => { setCategory(c); setPage(1); setOpenId(null); }}>
                  {c} {count}
                </button>
              );
            })}
          </div>
        </div>

        <div className="qa-list-head" ref={listHeadRef} id="qa-list">
          <h2>{isFiltered ? "Matching questions" : "This week's 50"}</h2>
          <p className="qa-showing" aria-live="polite" data-testid="qa-showing">
            {filtered.length === 0 ? "Showing 0 of 0" : `Showing ${start + 1}–${showingEnd} of ${filtered.length}`}
          </p>
        </div>

        {filtered.length === 0 ? (
          <div className="qa-empty" data-testid="qa-empty">
            <b>No questions match that search.</b>
            <p>Try a shorter keyword, or clear the search and filters to see the full set of 50.</p>
            <button type="button" className="qa-empty-btn" onClick={resetAll}>Show all 50 questions</button>
          </div>
        ) : (
          <div className="qa-list">
            {pageItems.map((item) => {
              const open = openId === item.id;
              return (
                <div key={item.id} className={`qa-item${open ? " open" : ""}`}>
                  <button type="button" className="qa-btn" data-testid={`qa-item-${item.id}`} aria-expanded={open}
                    onClick={() => setOpenId(open ? null : item.id)}>
                    <span className="qa-num" aria-hidden="true">{item.id}</span>
                    <span className="qa-btn-body">
                      <span className="qa-pill">{item.category}</span>
                      <span className="qa-q">{item.q}</span>
                    </span>
                    <span className="qa-chev" aria-hidden="true"><ChevronDown className="h-5 w-5" /></span>
                  </button>
                  <div className="qa-ans-wrap" aria-hidden={!open}>
                    <div className="qa-ans-inner">
                      <p className="qa-ans">{item.a}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {totalPages > 1 && (
          <nav className="qa-pager" aria-label="Question pages" data-testid="qa-pager">
            <button type="button" className="qa-page-btn" disabled={safePage <= 1} onClick={() => goPage(safePage - 1)}>‹ Prev</button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
              <button key={p} type="button" className="qa-page-btn" data-testid={`qa-page-${p}`} aria-current={p === safePage ? "page" : undefined} onClick={() => goPage(p)}>{p}</button>
            ))}
            <button type="button" className="qa-page-btn" disabled={safePage >= totalPages} onClick={() => goPage(safePage + 1)}>Next ›</button>
          </nav>
        )}

        <section className="qa-section" aria-labelledby="qa-about">
          <div className="qa-section-head"><h2 id="qa-about">About Momentum India</h2></div>
          <p className="qa-about-sub">The standing questions about the site itself — these don’t change with the weekly set.</p>
          <div className="qa-list qa-about-list">
            {FAQS.map(([q, a], i) => {
              const open = aboutOpen.has(i);
              return (
                <div key={i} className={`qa-item${open ? " open" : ""}`}>
                  <button type="button" className="qa-btn" data-testid={`qa-about-${i}`} aria-expanded={open} onClick={() => toggleAbout(i)}>
                    <span className="qa-num" aria-hidden="true">{i + 1}</span>
                    <span className="qa-btn-body"><span className="qa-q">{q}</span></span>
                    <span className="qa-chev" aria-hidden="true"><ChevronDown className="h-5 w-5" /></span>
                  </button>
                  <div className="qa-ans-wrap" aria-hidden={!open}>
                    <div className="qa-ans-inner">
                      <p className="qa-ans"><FaqAnswer a={a} /></p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </Container>

      <div className="qa-foot">
        <p>All answers are written by the <strong>Momentum India Desk</strong>.</p>
      </div>
    </div>
  );
}

export function About() {
  const { tab } = useParams<{ tab?: string }>();
  const [t, setT] = useState<"about" | "standards" | "legal">(tab === "legal" || tab === "standards" ? tab : "about");
  return (
    <Container className="max-w-4xl py-12 md:py-16">
      <Title k="About" t="About Momentum India" />
      <Tabs tabs={[["about", "About"], ["standards", "Standards and corrections"], ["legal", "Privacy and terms"]]} value={t} onChange={setT} />
      <div className="mt-8 space-y-5 text-lg leading-relaxed">
        {t === "about" && <>
          {/* v1.4.189 (C13): About is the canonical source for
              independence, non-affiliation, language status,
              photography policy and the corrections route — the five
              sections below. Every statement matches the Standards tab
              and the privacy policy; nothing here claims a feature
              that is not live. */}
          <section><h2 className="font-display text-2xl font-semibold">What we cover</h2>
            <p className="mt-2 text-base">Momentum India is an independent fan publication covering India at the Olympic Games, the Asian Games and the Commonwealth Games. We bring results, medal history and athlete stories together in one place — plus the national events directory, athlete profiles and Desk news through the week.</p></section>
          <section><h2 className="font-display text-2xl font-semibold">How we verify</h2>
            <p className="mt-2 text-base">Every number links to its source. We prefer official records: SAI, the Ministry of Youth Affairs and Sports, PIB, Parliament answers, and the IOC, OCA and Commonwealth Sport. Where official data is missing, we use two independent reports and say so. We say what we don&apos;t know — anything not published is shown as &ldquo;Not published&rdquo;, never guessed. The full method is on the <button type="button" onClick={() => setT("standards")} className="font-bold text-primary hover:underline">Standards and corrections tab</button>.</p></section>
          <section><h2 className="font-display text-2xl font-semibold">What we do not claim</h2>
            <ul className="mt-2 list-disc space-y-2 pl-6 text-base">
              <li>We are not affiliated with the Indian Olympic Association, the Olympic Council of Asia, Commonwealth Sport or the International Olympic Committee.</li>
              <li>The site is currently published in English; Hindi and Gujarati editions are planned but not yet switched on, so we do not claim them as live.</li>
              <li>We do not currently publish a contact email address — the <Link href="/contact" className="font-bold text-primary hover:underline">contact form</Link> is the way to reach us.</li>
              <li>News photography on this site is real photography, sourced from Wikimedia Commons and the Press Information Bureau — not AI-generated illustration. Artwork elsewhere that is illustrative is labelled as such.</li>
              <li>The email briefing and WhatsApp alerts are not switched on yet, so we do not claim them as live features. When they are, the <Link href="/privacy" className="font-bold text-primary hover:underline">privacy policy</Link> will say so.</li>
            </ul></section>
          <section><h2 className="font-display text-2xl font-semibold">Corrections</h2>
            <p className="mt-2 text-base">Corrections and feedback: use the Report button on any news or feed card, or the correction form linked from the Standards tab. Every published correction is listed with its date, category and changed page in the <Link href="/about/corrections" className="font-bold text-primary hover:underline">corrections log</Link>. If we get something wrong, we fix it and say so.</p></section>
          <section><h2 className="font-display text-2xl font-semibold">Privacy and contact</h2>
            <p className="mt-2 text-base">What we collect, why, and how to ask us to delete what you sent is in the <Link href="/privacy" className="font-bold text-primary hover:underline">privacy policy</Link> (plain-text version: <a href="/privacy.txt" className="font-bold text-primary hover:underline">/privacy.txt</a>). To reach us, use the <Link href="/contact" className="font-bold text-primary hover:underline">contact form</Link>.</p></section>
        </>}
        {t === "standards" && <StandardsBody />}
        {t === "legal" && <>
          <p><b>Privacy.</b> The email briefing and WhatsApp alerts are not switched on yet. When they are: if you subscribe to the briefing, we store your email address, chosen topics and language on our server, only to send the newsletter. If you follow athletes or sports, we store your email, what you follow and, if you choose WhatsApp alerts, your mobile number, only to send those alerts. We do not sell or share it. To stop following something, or to ask us to delete everything, use the <Link href="/contact" className="font-bold text-primary hover:underline">contact form</Link>.</p>
          <p><b>Terms.</b> Content is provided for information. Medal data may contain errors; official sources take precedence. Team and event names belong to their respective owners.</p>
        </>}
      </div>
    </Container>
  );
}
