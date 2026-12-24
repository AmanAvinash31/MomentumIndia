import { useMemo, useState } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, MapPin, ArrowRight, Trophy, Clock, ChevronUp, Radio } from "lucide-react";
import type { DirectoryPageEvent } from "@/components/events/events-types";
import { dedupePlaceParts, todayIstIso, liveStatus, eventCanonicalPath } from "@shared/events-directory";
import { hubSportOf, slugify } from "@shared/events-hubs";
import { INDIA_STATES_AND_UTS } from "@shared/india-cities";
import { useCountdown } from "@/components/site";
import { readSsrData } from "@/lib/seo";
import {CardPhoto,Spotlight} from "@/components/events/coverage";
import {tier,diffDays} from "@shared/coverage";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function fmtDateRange(start?: string | null, end?: string | null): string {
  if (!start) return "Dates TBA";
  const fmt = (iso: string) => {
    const [y, m, d] = iso.split("-");
    if (!y || !m || !d) return iso;
    return Number(d) + " " + MONTHS[Number(m) - 1] + " " + y;
  };
  if (!end || start === end) return fmt(start);
  const a = start.split("-");
  const b = end.split("-");
  if (a[0] === b[0] && a[1] === b[1]) {
    return Number(a[2]) + "–" + Number(b[2]) + " " + MONTHS[Number(a[1]) - 1] + " " + a[0];
  }
  return fmt(start) + " – " + fmt(end);
}

function cleanPlace(city?: string | null, state?: string | null): string {
  const parts = dedupePlaceParts(city, state);
  return parts.length ? parts.join(", ") : "Multiple venues / TBA";
}

const NON_SPECTATOR_GRASSROOTS_RE =
  /\b(school games|sgfi|asmita|sub-?junior|inter-?university|university games|cbse|district|regional|zonal|inter-?college|college|open marathon|half marathon|10k|5k|cyclothon|walkathon|open state|state championship|junior national|federation cup qualifier|trials)\b/i;

const TIER1_SPECTATOR_RE =
  /\b(olympic|paralympic|la28|asian games|asian para|commonwealth|world cup|world championship|world championships|national games|khelo india (?:youth|winter|para|beach|tribal) games|indian premier league|ipl|women'?s premier league|wpl|indian super league|isl|indian women'?s league|iwl|pro kabaddi|pkl|hockey india league|hil|india open|bwf|issf|fide|wtt|psa|grand slam|wimbledon|australian open|french open|us open|davis cup|billie jean king|icc|india vs|india women vs|ranji trophy|syed mushtaq ali|vijay hazare|duleep|irani cup)\b/i;

export function isSpectatorMarqueeMajor(e: DirectoryPageEvent): boolean {
  const combined = `${e.event_name ?? ""} ${e.sport ?? ""} ${e.event_type ?? ""} ${e.competition_level ?? ""}`;
  if (NON_SPECTATOR_GRASSROOTS_RE.test(combined)) return false;
  if (/\bkhelo india\b/i.test(e.event_name ?? "") && !/(youth|winter|para|beach|tribal) games/i.test(e.event_name ?? "")) {
    return false;
  }
  if (e.going_allowed && !TIER1_SPECTATOR_RE.test(combined)) return false;
  const t = tier(e);
  if (t >= 2) return true;
  return t >= 1 && TIER1_SPECTATOR_RE.test(combined);
}
const FLAGSHIP_GAMES = [
  {
    id: "la28",
    eyebrow: "OLYMPICS & PARALYMPICS",
    title: "Los Angeles 2028",
    dates: "14 – 30 Jul 2028 · Paralympics 15–27 Aug",
    location: "Los Angeles, USA",
    desc: "Qualification tracker, Indian quotas won so far, cricket's Olympic return, and full schedule.",
    href: "/next-major",
    cta: "Open LA28 tracker",
    accent: "from-amber-500/20 to-orange-500/5",
    countdown: "2028-07-14T17:00:00-07:00",
  },
  {
    id: "national-games-2027",
    eyebrow: "INDIA'S FLAGSHIP MULTI-SPORT",
    title: "39th National Games 2027",
    dates: "Proposed Mar 2027",
    location: "Meghalaya, India",
    desc: "All Indian states & UTs competing across Olympic and indigenous disciplines in the Northeast.",
    href: "/events/39th-national-games-2027",
    cta: "View tournament",
    accent: "from-emerald-500/20 to-teal-500/5",
    countdown: null,
  },
  {
    id: "ahmedabad-2030",
    eyebrow: "COMMONWEALTH GAMES",
    title: "Ahmedabad 2030",
    dates: "October 2030",
    location: "Ahmedabad, Gujarat",
    desc: "India's next home multi-sport showcase — venues, sports programme, and preparation timeline.",
    href: "/games/ahmedabad-2030",
    cta: "Explore Ahmedabad 2030",
    accent: "from-sky-500/20 to-indigo-500/5",
    countdown: null,
  },
] as const;

const ARCHIVED_GAMES = [
  {
    title: "Aichi-Nagoya 2026 Asian Games",
    meta: "Completed · Full Indian medal tally & defining days",
    href: "/games/asian-games/aichi-nagoya-2026",
  },
  {
    title: "Glasgow 2026 Commonwealth Games",
    meta: "Completed · Results, medalists & recap",
    href: "/games/commonwealth-games/glasgow-2026",
  },
];

export default function MajorEventsHub() {
  const today = useMemo(() => todayIstIso(), []);
  const la28 = useCountdown("2028-07-14T17:00:00-07:00");
  const [selectedSport, setSelectedSport] = useState<string>("All");
  const [showPastList, setShowPastList] = useState(false);

  const { data: directoryData, isLoading } = useQuery<{
    events: DirectoryPageEvent[];
    total: number;
    today: string;
  }>({
    queryKey: ["/api/events/directory"],
    queryFn: async () => {
      const res = await fetch("/api/events/directory");
      if (!res.ok) throw new Error("Failed to fetch events");
      return res.json();
    },
    initialData: () => {
      const ssr = readSsrData<{
        kind?: string;
        directory?: { events: DirectoryPageEvent[]; total: number; today: string };
      }>();
      return ssr?.directory?.events?.length ? ssr.directory : undefined;
    },
    staleTime: 1000 * 60 * 5,
  });

  const { activeMajors, completedMajors, sports } = useMemo(() => {
    const all = (directoryData?.events ?? []).filter(isSpectatorMarqueeMajor);
    const active: { ev: DirectoryPageEvent; status: string }[] = [];
    const completed: DirectoryPageEvent[] = [];

    for (const ev of all) {
      const st = liveStatus(ev, today);
      if (st === "completed") completed.push(ev);
      else active.push({ ev, status: st });
    }

    const rank = (st: string) => (st === "ongoing" ? 0 : st === "upcoming" ? 1 : 2);
    active.sort((a, b) => {
      const r = rank(a.status) - rank(b.status);
      if (r !== 0) return r;
      return (a.ev.start_date || "9999-99-99").localeCompare(b.ev.start_date || "9999-99-99");
    });

    completed.sort((a, b) => (b.end_date || b.start_date || "").localeCompare(a.end_date || a.start_date || ""));

    const counts = new Map<string, number>();
    for (const { ev } of active) {
      if (ev.sport) counts.set(ev.sport, (counts.get(ev.sport) ?? 0) + 1);
    }
    const topSports = [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([name]) => name);

    return { activeMajors: active, completedMajors: completed, sports: ["All", ...topSports] };
  }, [directoryData, today]);

  const visibleMajors = useMemo(() => {
    if (selectedSport === "All") return activeMajors;
    return activeMajors.filter(({ ev }) => ev.sport === selectedSport);
  }, [activeMajors, selectedSport]);

  const ongoingCount = useMemo(
    () => activeMajors.filter((x) => x.status === "ongoing").length,
    [activeMajors],
  );

  return (
    <div className="min-h-screen bg-[#F5F5F7] text-slate-900 dark:bg-[#08101e] dark:text-slate-100">
      <div className="mx-auto max-w-[1200px] px-4 pb-20 pt-8 sm:px-6 lg:px-10">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-full bg-slate-900/[0.06] p-1 dark:bg-white/[0.07]">
            <Link
              href="/live"
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-slate-600 transition hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
            >
              <Radio className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
              Live Radar
            </Link>
            <Link
              href="/major-events"
              className="rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-sm dark:bg-white dark:text-slate-950"
            >
              Major Tournaments
            </Link>
            <Link
              href="/events"
              className="rounded-full px-4 py-2 text-xs font-semibold text-slate-600 transition hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
            >
              Participate &amp; Local Events
            </Link>
          </div>
        </div>

        <div
          className="mb-7 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white/80 px-4 py-2.5 text-xs font-medium text-slate-700 shadow-sm dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300"
          data-testid="major-events-split-banner"
        >
          <span>
            Tracking today&apos;s live map &amp; scores?{" "}
            <Link href="/live" className="font-bold text-emerald-600 hover:underline dark:text-emerald-400">
              Open Live Radar →
            </Link>
          </span>
          <span>
            Looking for open events to participate in?{" "}
            <Link href="/local-events" className="font-bold text-[#c2410c] hover:underline dark:text-amber-400">
              Browse Local Events →
            </Link>
          </span>
        </div>

        <header className="max-w-3xl">
          <p className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#c2410c] dark:text-amber-400">
            <Trophy className="h-3.5 w-3.5" />
            Major Tournaments &amp; Games
          </p>
          <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl dark:text-white">
            The big events India is chasing next.
          </h1>
          <p className="mt-3 text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
            Follow every upcoming World Championship, multi-sport Games, and marquee Indian league — with completed tournaments moved cleanly to the archive below.
          </p>
          {!isLoading && activeMajors.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center gap-3 text-sm font-medium text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                {ongoingCount} on now
              </span>
              <span className="rounded-full bg-slate-900/[0.06] px-3 py-1 dark:bg-white/[0.08]">
                {activeMajors.length} upcoming &amp; live major tournaments
              </span>
            </div>
          )}
        </header>
        <Spotlight events={directoryData?.events||[]} today={today}/>

        <section className="mt-12" aria-labelledby="flagship-games-heading">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <h2 id="flagship-games-heading" className="font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
                Multi-sport Games
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Dedicated hubs for India&apos;s biggest upcoming milestones.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {FLAGSHIP_GAMES.map((g,i) => (
              <Link
                key={g.id}
                href={g.href}
                className="group relative flex flex-col justify-between overflow-hidden rounded-2xl bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.06),inset_0_0_0_1px_rgba(15,23,42,0.08)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_34px_rgba(15,23,42,0.10),inset_0_0_0_1px_rgba(194,65,12,0.35)] dark:bg-[#101a2d] dark:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.09)] dark:hover:shadow-[0_18px_40px_rgba(0,0,0,0.45),inset_0_0_0_1px_rgba(251,191,36,0.4)]"
              >
                <div className="-mx-6 -mt-6 mb-5 aspect-video overflow-hidden rounded-t-2xl"><CardPhoto event={{sport:"Multi-sport",event_name:g.title,event_id:g.id}} variant={i+1}/></div>
                <div className="relative">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#c2410c] dark:text-amber-300">
                    {g.eyebrow}
                  </p>
                  <h3 className="mt-2 font-display text-2xl font-bold text-slate-950 dark:text-white">
                    {g.title}
                  </h3>
                  <p className="mt-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {g.dates} · {g.location}
                  </p>
                  {g.countdown && la28 && (
                    <div className="mt-3 inline-flex items-baseline gap-1.5 rounded-xl bg-slate-950/[0.06] px-3 py-1.5 font-mono text-xs font-bold text-slate-900 dark:bg-white/10 dark:text-amber-200">
                      <span>{la28.d}d</span>
                      <span>{String(la28.h).padStart(2, "0")}h</span>
                      <span>{String(la28.m).padStart(2, "0")}m</span>
                      <span className="font-sans text-[11px] font-medium opacity-75">to opening</span>
                    </div>
                  )}
                  <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {g.desc}
                  </p>
                </div>
                <span className="relative mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#c2410c] group-hover:gap-2 transition-all dark:text-amber-400">
                  {g.cta} <ArrowRight className="h-4 w-4" />
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section className="mt-14" aria-labelledby="upcoming-majors-heading">
          <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 id="upcoming-majors-heading" className="font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
                Upcoming &amp; live major tournaments
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                World championships, international tours, and premier Indian seasons.
              </p>
            </div>
            <Link
              href="/events"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#c2410c] hover:underline dark:text-amber-400"
            >
              Looking for local events to enter? <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="no-scrollbar -mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
            {sports.map((sp) => {
              const active = selectedSport === sp;
              return (
                <button
                  key={sp}
                  type="button"
                  onClick={() => setSelectedSport(sp)}
                  className={
                    active
                      ? "shrink-0 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white dark:bg-amber-400 dark:text-slate-950"
                      : "shrink-0 rounded-full bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-[inset_0_0_0_1px_rgba(15,23,42,0.1)] transition hover:bg-slate-100 dark:bg-white/[0.06] dark:text-slate-200 dark:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1)] dark:hover:bg-white/[0.12]"
                  }
                >
                  {sp}
                </button>
              );
            })}
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="mi-skeleton h-64 rounded-2xl">&nbsp;</div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {visibleMajors.slice(0,36).map(({ev,status},i)=>{
                
                const href = eventCanonicalPath(ev);
                return (
                  <Link
                    key={ev.event_id}
                    href={href}
                    className="group flex flex-col overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgba(15,23,42,0.06),inset_0_0_0_1px_rgba(15,23,42,0.08)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(15,23,42,0.10),inset_0_0_0_1px_rgba(194,65,12,0.3)] dark:bg-[#101a2d] dark:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.09)] dark:hover:shadow-[0_16px_36px_rgba(0,0,0,0.45),inset_0_0_0_1px_rgba(251,191,36,0.35)]"
                  >
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#0B1222]">
                      <CardPhoto event={ev} variant={i} status={status==="ongoing" ? "Day "+(1+diffDays(ev.start_date!,today))+" Live":status==="tba"?"TBA":status}/>
                    </div>
                    <div className="flex flex-1 flex-col p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {ev.competition_level || "Major"}
                      </p>
                      <h3 className="mt-1 line-clamp-2 font-display text-lg font-bold leading-snug text-slate-950 group-hover:text-[#c2410c] dark:text-white dark:group-hover:text-amber-300">
                        {ev.event_name}
                      </h3>
                      <div className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                        <p className="flex items-center gap-1.5">
                          <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[#c2410c] dark:text-amber-400" />
                          <span>{fmtDateRange(ev.start_date, ev.end_date)}</span>
                        </p>
                        <p className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#c2410c] dark:text-amber-400" />
                          <span className="truncate">{cleanPlace(ev.city, ev.state_or_union_territory)}</span>
                        </p>
                      </div>
                      <div className="mt-auto pt-4 text-xs font-semibold text-[#c2410c] dark:text-amber-400">
                        View tournament details →
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <section className="mt-14 rounded-3xl border border-slate-200 bg-white/80 p-6 sm:p-8 dark:border-white/10 dark:bg-white/[0.03]" aria-label="Browse tournaments by State and Sport">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Browse by Sport &amp; State
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-300">
                Direct hubs for every verified sport and all 36 States &amp; Union Territories across India.
              </p>
            </div>
            <Link href="/athletes" className="text-xs font-bold text-[#c2410c] hover:underline dark:text-sky-400">
              Explore Indian Athletes →
            </Link>
          </div>
          {sports.filter((s) => s !== "All").length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {sports.filter((s) => s !== "All").map((sp) => (
                <Link
                  key={sp}
                  href={`/events/sport/${slugify(hubSportOf(sp))}`}
                  className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:border-sky-500 hover:text-sky-700 dark:border-white/15 dark:bg-white/[0.05] dark:text-slate-200 dark:hover:border-sky-400 dark:hover:text-sky-300"
                >
                  {sp}
                </Link>
              ))}
            </div>
          )}
          <div className="mt-5 border-t border-slate-200/80 pt-4 dark:border-white/10">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              All 36 States &amp; Union Territories
            </p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {INDIA_STATES_AND_UTS.map((st) => (
                <Link
                  key={st.name}
                  href={`/events/state/${slugify(st.name)}`}
                  className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:bg-sky-100 hover:text-sky-800 dark:bg-white/[0.06] dark:text-slate-300 dark:hover:bg-sky-500/20 dark:hover:text-sky-300"
                >
                  {st.name}
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className="mt-16 rounded-3xl bg-slate-900/[0.035] p-6 sm:p-8 dark:bg-white/[0.03]" aria-labelledby="major-archive-heading">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
                <Clock className="h-3.5 w-3.5" />
                Archive · Completed
              </p>
              <h2 id="major-archive-heading" className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
                Past Games &amp; concluded tournaments
              </h2>
            </div>
            {completedMajors.length > 0 && (
              <button
                type="button"
                onClick={() => setShowPastList((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-[inset_0_0_0_1px_rgba(15,23,42,0.1)] dark:bg-white/[0.08] dark:text-slate-200 dark:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1)]"
              >
                {showPastList ? "Hide" : "Show"} {completedMajors.length} past tournaments
                <ChevronUp className={"h-3.5 w-3.5 transition-transform " + (showPastList ? "rotate-180" : "")} />
              </button>
            )}
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {ARCHIVED_GAMES.map((g,i) => (
              <Link
                key={g.href}
                href={g.href}
                className="flex items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-[inset_0_0_0_1px_rgba(15,23,42,0.08)] transition hover:shadow-[inset_0_0_0_1px_rgba(194,65,12,0.3)] dark:bg-[#101a2d] dark:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]"
              >
                <div className="h-24 w-28 shrink-0 overflow-hidden rounded-xl"><CardPhoto event={{sport:"Multi-sport",event_id:g.href,event_name:g.title}} variant={i}/></div>
                <div>
                  <p className="font-display text-base font-bold text-slate-900 dark:text-white">{g.title}</p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{g.meta}</p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
              </Link>
            ))}
          </div>

          {showPastList && (
            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {completedMajors.slice(0, 30).map((ev) => (
                <Link
                  key={ev.event_id}
                  href={eventCanonicalPath(ev)}
                  className="rounded-xl bg-white/80 px-3.5 py-3 text-sm transition hover:bg-white dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
                >
                  <div className="mb-2 aspect-video overflow-hidden rounded-xl"><CardPhoto event={ev}/></div>
                  <p className="font-semibold text-slate-800 dark:text-slate-200">{ev.event_name}</p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {fmtDateRange(ev.start_date, ev.end_date)} · {ev.city}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
