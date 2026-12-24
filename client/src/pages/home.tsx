import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarDays, MapPin, Trophy, Clock, Award, ExternalLink, Check, Radio } from "lucide-react";
import { ARTICLES, PEOPLE, ATHLETE_PHOTOS, fmtDate, readTime, type Article } from "@/data";
import { Img, useCountdown } from "@/components/site";
import { apiRequest } from "@/lib/queryClient";
import { readSsrData } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { storyCardAspectClass } from "@/lib/image-fit";
import { dedupePlaceParts, todayIstIso, liveStatus, eventCanonicalPath, SEEDED_REGISTER_URLS, type LiveStatus } from "@shared/events-directory";
import { INDIA_STATES_AND_UTS } from "@shared/india-cities";
import { slugify } from "@shared/events-hubs";
import type { DirectoryPageEvent } from "@/components/events/events-types";
import {CardPhoto,SportPhoto,Spotlight} from "@/components/events/coverage";
import { buckets, summarizeLiveEvents } from "@shared/coverage";
import { NewsEditorialCard } from "@/components/events/sport-editorial-card";
import { resolveNewsMedia } from "@/lib/news-media";
import { useUserHub } from "@/lib/user-hub";
import { KIYG_ROUTE, type KiygHomeTeaser } from "@shared/khelo-india";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const POLL_VOTES_KEY = "mi_poll_votes_v1";

interface LivePollItem {
  id: number;
  topic: string;
  question: string;
  options: string[];
  votes: Record<string, number>;
  total_votes: number;
  status: string;
}

type StoredPollVote = { option: number; totalAtVote: number };

function loadStoredPollVotes(): Record<string, StoredPollVote> {
  try {
    const raw = localStorage.getItem(POLL_VOTES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: Record<string, StoredPollVote> = {};
    for (const [q, v] of Object.entries(parsed)) {
      const o = (v as StoredPollVote)?.option;
      const t = (v as StoredPollVote)?.totalAtVote;
      if (typeof o === "number" && typeof t === "number") out[q] = { option: o, totalAtVote: t };
    }
    return out;
  } catch {
    return {};
  }
}

function saveStoredPollVote(question: string, vote: StoredPollVote) {
  try {
    localStorage.setItem(POLL_VOTES_KEY, JSON.stringify({ ...loadStoredPollVotes(), [question]: vote }));
  } catch {}
}

const SPORT_PILLS = [
  "All",
  "Cricket",
  "Badminton",
  "Athletics",
  "Football",
  "Shooting",
  "Hockey",
  "Chess",
  "Wrestling",
  "Table Tennis",
] as const;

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
  if (a[0] === b[0] && a[1] === b[1]) return Number(a[2]) + "–" + Number(b[2]) + " " + MONTHS[Number(a[1]) - 1] + " " + a[0];
  return fmt(start) + " – " + fmt(end);
}

function daysUntil(startIso?: string | null, todayIso?: string): number | null {
  if (!startIso || !todayIso) return null;
  const a = Date.parse(startIso + "T00:00:00Z");
  const b = Date.parse(todayIso + "T00:00:00Z");
  if (isNaN(a) || isNaN(b)) return null;
  return Math.round((a - b) / 86400000);
}

function cleanPlace(city?: string | null, state?: string | null): string {
  const parts = dedupePlaceParts(city, state);
  return parts.length ? parts.join(", ") : "India";
}

function isMarqueeTournament(ev: DirectoryPageEvent): boolean {
  const lvl = (ev.competition_level ?? "").toLowerCase();
  const name = (ev.event_name ?? "").toLowerCase();
  const sp = (ev.sport ?? "").toLowerCase();
  if (sp.includes("school") || name.includes("school games") || name.includes("sub-junior")) return false;
  if (lvl.includes("international") || lvl.includes("world") || lvl.includes("asian") || lvl.includes("olympic") || lvl.includes("commonwealth")) return true;
  return /(world cup|world championship|asian games|commonwealth|national games|khelo india|india open|premier league|super league|women's league|pro kabaddi|ranji|bwf|issf|fih|grand prix|masters)/.test(name);
}

function matchesSportFilter(text: string | null | undefined, selected: string): boolean {
  if (selected === "All") return true;
  return (text || "").toLowerCase().includes(selected.toLowerCase());
}

export function sportLabelFor(a: { slug: string; title: string }): string | null {
  const t = (a.slug + " " + a.title).toLowerCase();
  if (/\bioa\b/.test(t)) return "Olympic";
  if (/\bittf\b|table tennis/.test(t)) return "Table Tennis";
  if (/shooting|air rifle|rifle|pistol|shotgun|trap|skeet|bhaker|\bissf\b/.test(t)) return "Shooting";
  if (/cricket|mushtaq|ranji|\bsmat\b|\bipl\b|\bwpl\b|\bispl\b|christchurch|sooryavanshi|\bu19\b/.test(t)) return "Cricket";
  if (/football|\bsaff\b|\biwl\b|\bifl\b|\bisl\b/.test(t)) return "Football";
  if (/badminton|lakshya|sindhu|satwik|chirag|\bbwf\b/.test(t)) return "Badminton";
  if (/hockey|asian champions trophy|\bfih\b/.test(t)) return "Hockey";
  if (/boxing/.test(t)) return "Boxing";
  if (/archery|sheetal/.test(t)) return "Archery";
  if (/weightlift|mirabai/.test(t)) return "Weightlifting";
  if (/kabaddi/.test(t)) return "Kabaddi";
  if (/\btennis\b|\btpl\b/.test(t)) return "Tennis";
  if (/chess|grandmaster/.test(t)) return "Chess";
  if (/athlet|javelin|marathon|steeplechase|sprinter/.test(t)) return "Athletics";
  if (/wrestl/.test(t)) return "Wrestling";
  if (/golf/.test(t)) return "Golf";
  if (/swim/.test(t)) return "Swimming";
  if (/squash/.test(t)) return "Squash";
  if (/triathlon|ironman/.test(t)) return "Triathlon";
  if (/judo/.test(t)) return "Judo";
  if (/gymnast/.test(t)) return "Gymnastics";
  if (/cycl/.test(t)) return "Cycling";
  if (/para/.test(t)) return "Para Sports";
  return null;
}

export function StoryCard({ a, size = "md", className }: { a: Article; size?: "lg" | "md" | "sm"; className?: string }) {
  const media = resolveNewsMedia({
    slug: a.slug,
    title: a.title,
    dek: a.dek,
    body: a.body,
    img: a.img,
    image: (a as any).image,
    image_type: (a as any).image_type,
    sport: (a as any).sport,
  });
  if (size === "sm") {
    return (
      <Link href={"/news/" + a.slug} data-testid={"card-story-" + a.slug} className={cn("mi-card--story group flex gap-4 p-4", className)}>
        <span className="relative aspect-[16/9] w-32 shrink-0 overflow-hidden rounded-md bg-[#0A0F1D]">
          {media.mode === "photo" && media.src ? (
            <Img src={media.src} alt={a.title} className="h-full w-full object-cover object-[50%_20%] transition-transform duration-700 group-hover:scale-105" />
          ) : (
            <NewsEditorialCard categoryBadge={media.categoryBadge} sport={media.sport} compact />
          )}
        </span>
        <span className="min-w-0">
          <span className="text-xs font-bold uppercase tracking-[0.1em] text-primary">{sportLabelFor(a) ?? "Momentum India Desk"}</span>
          <span className="mt-1 line-clamp-3 block font-bold leading-snug group-hover:text-primary">{a.title}</span>
        </span>
      </Link>
    );
  }
  return (
    <Link href={"/news/" + a.slug} data-testid={"card-story-" + a.slug} className={cn("mi-card--story group block p-4", className)}>
      <span className={cn("relative block overflow-hidden rounded-lg bg-[#0A0F1D]", media.mode === "photo" && media.src ? storyCardAspectClass(media.src) : "aspect-[16/9]")}>
        {media.mode === "photo" && media.src ? (
          <Img src={media.src} alt={a.title} className="transition-transform duration-700 group-hover:scale-105" />
        ) : (
          <NewsEditorialCard categoryBadge={media.categoryBadge} sport={media.sport} headline={a.title} />
        )}
      </span>
      <span className={cn("mt-4 block font-display font-semibold leading-[1.08] group-hover:text-primary", size === "lg" ? "text-[clamp(1.6rem,1rem+1.6vw,2.4rem)]" : "text-xl")}>
        {a.title}
      </span>
      <span className="mt-3 flex items-center gap-3 text-xs text-muted-foreground">
        <span>{fmtDate(a.date)}</span>
        <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{readTime(a)} min read</span>
      </span>
    </Link>
  );
}

const SURFACE =
  "rounded-2xl bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),inset_0_0_0_1px_rgba(0,0,0,0.07)] transition duration-200 hover:shadow-[0_10px_26px_rgba(0,0,0,0.07),inset_0_0_0_1px_rgba(0,0,0,0.12)] dark:bg-[#111b2e] dark:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)] dark:hover:shadow-[0_16px_36px_rgba(0,0,0,0.45),inset_0_0_0_1px_rgba(255,255,255,0.16)]";

type ActiveEventItem = { ev: DirectoryPageEvent; status: LiveStatus };

const LazyLiveRadarMap = lazy(() => import("@/components/events/live-radar-map"));

export default function Home() {
  const [, setLocation] = useLocation();
  const [radarMounted, setRadarMounted] = useState(false);
  const radarHostRef = useRef<HTMLDivElement>(null);
  const today = todayIstIso();
  const la28 = useCountdown("2028-07-14T17:00:00-07:00");
  const { sport: selectedSport, setSport: pickSport, homeState, setHomeState, trackedEvents: trackedIds, toggleTrackEvent: toggleTrack, followedAthletes, recent, streak, bumpStreak } = useUserHub();
  const [pollVotes, setPollVotes] = useState<Record<number, number>>({});
  const [voteBase, setVoteBase] = useState<Record<number, { option: number; total: number }>>({});
  const [pollFeedback, setPollFeedback] = useState<string | null>(null);

  const { data: livePollsData, isLoading: pollsLoading, refetch: refetchPolls } = useQuery<{
    polls: LivePollItem[];
    updated_at?: string;
  }>({
    queryKey: ["/api/fan/polls"],
    queryFn: async () => {
      const res = await fetch("/api/fan/polls", { cache: "no-store" });
      if (!res.ok) throw new Error(`${res.status}`);
      return res.json();
    },
    staleTime: 15_000,
  });

  const pollsList = livePollsData?.polls ?? [];
  const pollListLen = pollsList.length;
  useEffect(() => {
    if (pollListLen === 0) return;
    const stored = loadStoredPollVotes();
    setPollVotes((prev) => {
      const next = { ...prev };
      pollsList.forEach((p) => {
        const s = stored[p.question];
        if (s !== undefined && next[p.id] === undefined) next[p.id] = s.option;
      });
      return next;
    });
    setVoteBase((prev) => {
      const next = { ...prev };
      pollsList.forEach((p) => {
        const s = stored[p.question];
        if (s !== undefined && next[p.id] === undefined) next[p.id] = { option: s.option, total: s.totalAtVote };
      });
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pollListLen]);

  const voteMutation = useMutation({
    mutationFn: async ({
      pollId,
      optionIndex,
    }: {
      pollId: number;
      optionIndex: number;
      question: string;
      totalAtVote: number;
    }) => {
      const res = await fetch(`/api/fan/polls/${pollId}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ optionIndex }),
      });
      if (res.status === 409) {
        return { duplicate: true };
      }
      if (!res.ok) {
        const msg = await res.text();
        throw new Error(msg || "Could not record vote");
      }
      return res.json();
    },
    onSuccess: (result: any, vars) => {
      setPollVotes((prev) => ({ ...prev, [vars.pollId]: vars.optionIndex }));
      setVoteBase((prev) => ({
        ...prev,
        [vars.pollId]: {
          option: vars.optionIndex,
          total: result?.duplicate ? Math.max(0, vars.totalAtVote - 1) : vars.totalAtVote,
        },
      }));
      saveStoredPollVote(vars.question, {
        option: vars.optionIndex,
        totalAtVote: result?.duplicate ? Math.max(0, vars.totalAtVote - 1) : vars.totalAtVote,
      });
      bumpStreak();
      setPollFeedback(result?.duplicate ? "Already voted on this poll." : null);
      void refetchPolls();
    },
    onError: () => {
      setPollFeedback("Could not record your vote right now. Please try again.");
    },
  });

  const { data: dirData, isLoading } = useQuery<{ events?: DirectoryPageEvent[]; total?: number; today?: string }>({
    queryKey: ["/api/home-calendar"],
    queryFn: async () => (await apiRequest("GET", "/api/home-calendar")).json(),
    initialData: () => {
      const ssr = readSsrData<{ kind?: string; calendar?: { events?: DirectoryPageEvent[]; total?: number; today?: string } }>();
      return ssr?.kind === "home" && ssr.calendar?.events?.length ? ssr.calendar : undefined;
    },
    staleTime: 1000 * 60 * 5,
  });

  const { data: deskData } = useQuery<{ articles?: any[] }>({
    queryKey: ["/api/desk-wire", "home"],
    queryFn: async () => (await apiRequest("GET", "/api/desk-wire")).json(),
    initialData: () => {
      const ssr = readSsrData<{ kind?: string; deskArticles?: any[] }>();
      return ssr?.kind === "home" && Array.isArray(ssr.deskArticles) ? { articles: ssr.deskArticles } : undefined;
    },
    staleTime: 1000 * 60 * 5,
  });

  const { data: kiygTeaser } = useQuery<KiygHomeTeaser | null>({
    queryKey: ["home-kiyg-teaser"],
    queryFn: async () => {
      const res = await fetch("/api/khelo-india/medal-tally");
      if (!res.ok) return null;
      const d = await res.json();
      return {
        edition_name: d.meta.edition_name,
        host_state: d.meta.host_state,
        dates_label: d.meta.dates_label,
        total_medals: d.meta.total_medals,
        total_sports: d.meta.total_sports,
        total_states: d.meta.total_states,
        last_synced_at: d.meta.last_synced_at,
        top3: (d.states ?? []).slice(0, 3).map((s: any) => ({
          rank: s.rank, name: s.name, slug: s.slug, gold: s.gold, silver: s.silver, bronze: s.bronze, total: s.total,
        })),
      };
    },
    initialData: () => {
      const ssr = readSsrData<{ kind?: string; kiygTeaser?: KiygHomeTeaser | null }>();
      return ssr?.kind === "home" ? (ssr.kiygTeaser ?? null) : undefined;
    },
    staleTime: 1000 * 60 * 5,
  });

  const allEvents = useMemo(() => (Array.isArray(dirData?.events) ? dirData.events : []), [dirData]);
  const summaryToday = dirData?.today || today;

  const { trackedEvents, heroEvent, localEvents, ongoingCount, upcoming14Count } = useMemo(() => {
    const rank = (st: LiveStatus) => (st === "ongoing" ? 0 : st === "upcoming" ? 1 : 2);
    const allItems: ActiveEventItem[] = allEvents.map((ev) => ({ ev, status: liveStatus(ev, summaryToday) }));
    const active: ActiveEventItem[] = allItems.filter((x) => x.status !== "completed");

    const byId = new Map<string, ActiveEventItem>(allItems.map((x) => [x.ev.event_id, x]));
    const tracked: ActiveEventItem[] = trackedIds
      .map((id) => byId.get(id))
      .filter((x): x is ActiveEventItem => Boolean(x));

    const filteredActive = selectedSport === "All"
      ? active
      : active.filter((x) => matchesSportFilter(x.ev.sport, selectedSport) || matchesSportFilter(x.ev.event_name, selectedSport));
    const pool = filteredActive.length > 0 ? filteredActive : active;

    const marquees = pool
      .filter((x) => isMarqueeTournament(x.ev))
      .sort((a, b) => rank(a.status) - rank(b.status) || (a.ev.start_date || "9999-99-99").localeCompare(b.ev.start_date || "9999-99-99"));

    const locals = pool
      .filter((x) => x.ev.going_allowed)
      .sort((a, b) => rank(a.status) - rank(b.status) || (a.ev.start_date || "9999-99-99").localeCompare(b.ev.start_date || "9999-99-99"));

    const { spotlight: top } = buckets(pool.map(x => x.ev as any), summaryToday);
    const unified = summarizeLiveEvents(allEvents as any, summaryToday);
    const lead = byId.get(top[0]?.event_id) ?? marquees[0] ?? pool[0] ?? null;
    return {
      trackedEvents: tracked,
      heroEvent: lead,

      localEvents: locals.slice(0, 4),
      ongoingCount: unified.liveTotalCount,
      upcoming14Count: unified.upcoming14TotalCount,
    };
  }, [allEvents, summaryToday, selectedSport, trackedIds]);

  useEffect(() => {
    const el = radarHostRef.current;
    if (!el || radarMounted) return;
    if (typeof IntersectionObserver === "undefined") {
      setRadarMounted(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setRadarMounted(true);
          obs.disconnect();
        }
      },
      { rootMargin: "220px" },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [radarMounted]);

  const latestNews = useMemo(() => {
    const bySlug = new Map<string, any>();
    ARTICLES.forEach((a, i) => bySlug.set(a.slug, { ...a, idx: i }));
    for (const d of deskData?.articles ?? []) {
      const seeded = bySlug.get(d.slug);
      bySlug.set(d.slug, {
        slug: d.slug,
        title: d.title,
        dek: d.dek ?? seeded?.dek ?? null,
        date: seeded?.date ?? String(d.published_at ?? "").slice(0, 10),
        body: seeded?.body ?? d.excerpt ?? "",
        sport: d.sport ?? null,
        image: d.image ?? null,
        image_type: d.image_type ?? null,
        img: seeded?.img ?? d.image ?? null,
        kind: seeded?.kind ?? "news",
        idx: seeded?.idx ?? ARTICLES.length + 1,
      });
    }
    const all = [...bySlug.values()]
      .filter((a) => a.date && (a.kind === "news" || !a.kind))
      .sort((a, b) => String(b.date).localeCompare(String(a.date)) || (b.idx ?? 0) - (a.idx ?? 0));

    if (selectedSport !== "All") {
      const matched = all.filter((a) => (sportLabelFor(a) || "").toLowerCase() === selectedSport.toLowerCase());
      if (matched.length >= 2) return matched.slice(0, 4);
    }
    return all.slice(0, 4);
  }, [deskData, selectedSport]);

  const athletes = useMemo(() => {
    const photoMap = ATHLETE_PHOTOS as Record<string, string>;
    const base = PEOPLE.filter((p) => !p.isTeam && !!p.sport && Boolean(photoMap[p.slug] || p.img) && (p.featured || p.career.some((c) => !!c.medal)));
    const pool = selectedSport === "All" ? base : base.filter((p) => matchesSportFilter(p.sport, selectedSport));
    const ordered = [...(pool.length >= 3 ? pool : base)].sort((a, b) => Number(followedAthletes.includes(b.slug)) - Number(followedAthletes.includes(a.slug)));
    return ordered.slice(0, 10).map((p) => ({
      slug: p.slug,
      name: p.name,
      sport: p.sport,
      img: photoMap[p.slug] ?? p.img,
      g: p.career.filter((c) => c.medal === "G").length,
      s: p.career.filter((c) => c.medal === "S").length,
      b: p.career.filter((c) => c.medal === "B").length,
    }));
  }, [selectedSport, followedAthletes]);

  const stateEvents = useMemo(() => {
    if (homeState === "All") return [];
    const target = homeState.toLowerCase();
    return allEvents
      .map((ev) => ({ ev, status: liveStatus(ev, today) }))
      .filter(({ ev, status }) => status !== "completed" && (ev.state_or_union_territory ?? "").toLowerCase() === target)
      .slice(0, 6);
  }, [allEvents, homeState, today]);

  const activePolls = pollsList.filter((p) => p.status === "open" || !p.status);
  const pollPool = activePolls.length > 0 ? activePolls : pollsList;
  const dailyPoll = pollPool.length > 0 ? pollPool[Number(today.slice(-2)) % pollPool.length] : null;
  const heroDays = heroEvent ? daysUntil(heroEvent.ev.start_date, today) : null;
  const leadStory = latestNews[0];
  const wireStories = latestNews.slice(1, 4);

  return (
    <div className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F] dark:bg-[#0A0F1D] dark:text-[#FFFFFF]">
      <div className="mx-auto max-w-[1240px] px-4 pb-8 pt-4 sm:px-6 sm:pb-12 lg:px-10">

        {/* 1. LIVE PULSE + MY STATE & MY SPORTS 1-TAP PERSONALIZER */}
        <div className="mb-4 flex min-w-0 flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white/90 p-3 shadow-sm sm:p-4 dark:border-white/10 dark:bg-[#111B2E]">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2.5">
            <Link
              href="/events?status=ongoing"
              className="inline-flex min-h-[38px] w-fit max-w-full flex-wrap items-center gap-2 rounded-full bg-slate-100 px-3.5 py-1.5 text-xs font-semibold text-[#1D1D1F] transition hover:opacity-90 dark:bg-[#0A0F1D] dark:text-white dark:shadow-[inset_0_0_0_1px_rgba(56,189,248,0.3)]"
            >
              <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-[#10B981]" />
              <span>{ongoingCount > 0 ? "Live & trending · "+ongoingCount+" on today" : "Live & trending"}</span>
              <span className="rounded-full bg-[#F97316]/15 px-2 py-0.5 text-[10px] font-bold text-[#c2410c] dark:text-[#F97316]">
                🔥 Day {streak} Streak
              </span>
              <span className="font-bold text-[#2563EB] dark:text-[#38BDF8]">Open →</span>
            </Link>

            <div className="flex min-w-0 max-w-full flex-1 flex-wrap items-center gap-2 sm:flex-initial">
              <label className="flex min-w-0 max-w-full flex-1 items-center gap-1.5 text-xs font-bold text-slate-600 sm:flex-initial dark:text-[#CBD5E1]">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#F97316]" aria-hidden="true" />
                <span className="shrink-0">My State:</span>
                <select
                  value={homeState}
                  onChange={(e) => setHomeState(e.target.value)}
                  aria-label="Select your Indian State or UT"
                  data-testid="home-state-picker"
                  className="h-10 min-w-0 max-w-[205px] flex-1 truncate rounded-full border border-slate-200 bg-white px-3 text-xs font-bold text-slate-900 outline-none focus:border-[#38BDF8] sm:h-9 sm:max-w-none sm:flex-initial dark:border-white/15 dark:bg-[#0A0F1D] dark:text-white"
                >
                  <option value="All">All India</option>
                  {INDIA_STATES_AND_UTS.map((st) => (
                    <option key={st.name} value={st.name}>{st.name}</option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <div className="no-scrollbar -mx-1 flex items-center gap-1.5 overflow-x-auto px-1" role="tablist" aria-label="My Sports">
            {SPORT_PILLS.map((sp) => {
              const active = selectedSport === sp;
              return (
                <button
                  key={sp}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => pickSport(sp)}
                  className={
                    active
                      ? "min-h-[38px] shrink-0 rounded-full bg-[#2563EB] px-3.5 py-2 text-xs font-bold text-white shadow-sm dark:bg-[#38BDF8] dark:text-[#0A0F1D]"
                      : "min-h-[38px] shrink-0 rounded-full bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-200 dark:bg-white/[0.06] dark:text-[#E2E8F0] dark:hover:bg-white/[0.12] dark:hover:text-white"
                  }
                >
                  {sp === "All" ? "Your Sports: All" : sp}
                </button>
              );
            })}
          </div>
        </div>

        {/* PERSONALIZED STATE FEED: HAPPENING IN [YOUR STATE] */}
        {homeState !== "All" && (
          <section className="mb-5 rounded-2xl border border-sky-400/30 bg-sky-500/[0.07] p-4 dark:bg-[#111B2E]" aria-label={`Happening in ${homeState}`} data-testid="home-my-state-feed">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#38BDF8]" />
                <h2 className="font-display text-base font-bold text-slate-900 sm:text-lg dark:text-white">
                  Happening in {homeState}
                </h2>
              </div>
              <Link href={`/events/state/${slugify(homeState)}`} className="text-xs font-bold text-[#2563EB] hover:underline dark:text-[#38BDF8]">
                Full {homeState} Calendar →
              </Link>
            </div>
            {stateEvents.length > 0 ? (
              <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
                {stateEvents.map(({ ev, status }) => {
                  const d = daysUntil(ev.start_date, today);
                  const regDays = daysUntil(ev.effective_registration_deadline, today);
                  const badge =
                    status === "ongoing"
                      ? "Live Now"
                      : regDays !== null && regDays >= 0 && regDays <= 14
                        ? regDays === 0 ? "Closing today" : `Closing in ${regDays}d`
                        : d !== null && d >= 0 && d <= 2
                          ? d === 0 ? "Starts today" : `Starts in ${d * 24}h`
                          : d !== null && d > 2
                            ? `In ${d}d`
                            : "Upcoming";
                  return (
                    <Link key={ev.event_id} href={eventCanonicalPath(ev)} className={cn(SURFACE, "flex w-[240px] shrink-0 flex-col justify-between p-3.5")}>
                      <div className="mb-1 aspect-video overflow-hidden rounded-xl"><CardPhoto event={ev} status={badge}/></div>
                      <p className="mt-1 line-clamp-2 text-sm font-bold text-slate-900 dark:text-white">{ev.event_name}</p>
                      <p className="mt-1.5 text-[11px] text-slate-600 dark:text-[#CBD5E1]">
                        {fmtDateRange(ev.start_date, ev.end_date)} · {cleanPlace(ev.city, ev.state_or_union_territory)}
                      </p>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-600 dark:text-[#CBD5E1]">
                No active fixtures queued right now — check the <Link href={`/events/state/${slugify(homeState)}`} className="font-bold text-[#38BDF8] underline">{homeState} hub</Link> for full state records.
              </p>
            )}
          </section>
        )}

        {/* 1B. LIVE KHELO INDIA YOUTH GAMES 2026 MEDAL TALLY BANNER */}
        <Link
          href={KIYG_ROUTE}
          data-testid="home-kiyg-medal-tally-banner"
          className="group mb-4 block overflow-hidden rounded-2xl border border-[#e7bc65]/35 p-4 text-white shadow-md transition hover:border-[#f4bd55]/75 sm:p-5"
          style={{
            background:
              "radial-gradient(circle at 92% 15%, rgba(244,189,85,0.22), transparent 42%), linear-gradient(135deg, #1b2a42, #0b1426)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f4bd55]/20 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-[0.14em] text-[#f4bd55]">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" aria-hidden="true" />
                  Live Medal Tally
                </span>
                <span className="text-[11px] font-semibold text-[#aebbd0]">
                  Telangana · 11–22 Dec 2026
                  {kiygTeaser ? ` · ${kiygTeaser.total_medals} medals across ${kiygTeaser.total_sports} sports` : ""}
                </span>
              </div>
              <p className="mt-1.5 font-display text-lg font-extrabold tracking-tight text-white sm:text-xl">
                Khelo India Youth Games 2026 Medal Tally — Live State &amp; Sport Standings
              </p>
            </div>
            <span className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full bg-[#f4bd55] px-4 py-1.5 text-xs font-black text-[#141a24] transition group-hover:bg-[#ffd075]">
              View Full Tally <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>
          {kiygTeaser && kiygTeaser.top3.length > 0 && (
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {kiygTeaser.top3.map((st) => (
                <div
                  key={st.slug}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-[#080e1c]/60 px-3 py-2 text-xs"
                >
                  <span className="truncate font-bold text-white">
                    <span className="mr-1.5 text-[#f4bd55]">#{st.rank}</span>
                    {st.name}
                  </span>
                  <span className="ml-2 shrink-0 font-bold tabular-nums text-[#d5dfeb]">
                    <span className="text-[#f4bd55]">{st.gold}G</span>{" "}
                    <span>{st.silver}S</span>{" "}
                    <span className="text-[#c98958]">{st.bronze}B</span>{" "}
                    <span className="ml-1 text-white">({st.total})</span>
                  </span>
                </div>
              ))}
            </div>
          )}
        </Link>

        {/* 2. SAVED SCHEDULE / RECENTLY VIEWED */}
        {(trackedEvents.length > 0 || recent.length > 0) && (
          <section id="my-schedule" className="mb-5 scroll-mt-24" aria-label="Your tracked events" data-testid="home-saved-schedule">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-[#6E6E73] dark:text-amber-400">
                {trackedEvents.length > 0 ? "Your Saved Schedule (" + trackedEvents.length + ")" : "Pick Up Where You Left Off"}
              </p>
              <Link href="/events" className="text-xs font-semibold text-[#0071E3] dark:text-amber-400">
                + Add more
              </Link>
            </div>
            <div className="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
              {trackedEvents.map(({ ev, status }) => {
                const d = daysUntil(ev.start_date, today);
                return (
                  <div
                    key={ev.event_id}
                    className={cn(SURFACE, "relative flex w-[256px] shrink-0 flex-col justify-between p-3.5")}
                  >
                    <button
                      type="button"
                      onClick={() => toggleTrack(ev.event_id)}
                      aria-label={"Remove " + ev.event_name + " from Saved Schedule"}
                      className="absolute right-2.5 top-2.5 grid h-6 w-6 place-items-center rounded-full text-xs text-[#6E6E73] hover:bg-black/5 hover:text-[#1D1D1F] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                    >
                      ×
                    </button>
                    <Link href={eventCanonicalPath(ev)} className="block pr-6">
                      <div className="mb-1 aspect-video overflow-hidden rounded-xl"><CardPhoto event={ev} status={status}/></div>
                      <p className="mt-1 line-clamp-1 text-sm font-bold">{ev.event_name}</p>
                      <p className="mt-0.5 truncate text-[11px] text-[#6E6E73] dark:text-slate-400">
                        {fmtDateRange(ev.start_date, ev.end_date)} · {cleanPlace(ev.city, ev.state_or_union_territory)}
                      </p>
                    </Link>
                  </div>
                );
              })}
              {trackedEvents.length === 0 && recent.slice(0, 4).map((r) => (
                <Link
                  key={"rc-" + r.kind + "-" + r.id}
                  href={r.href}
                  className={cn(SURFACE, "flex w-[225px] shrink-0 flex-col justify-between p-3.5")}
                >
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#6E6E73] dark:text-slate-400">
                    Recently viewed · {r.kind}
                  </span>
                  <p className="mt-1 line-clamp-1 text-sm font-bold">{r.title}</p>
                  <p className="mt-0.5 truncate text-[11px] text-[#6E6E73] dark:text-slate-400">{r.sub}</p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* 3. HERO STAGE (Dark-Scrim Photo Intact) + COMMAND RAIL */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-8">
            {heroEvent ? (
              <div className="group relative flex min-h-[320px] flex-col justify-end overflow-hidden rounded-3xl bg-[#0B1222] p-6 text-white shadow-[0_14px_38px_rgba(0,0,0,0.22)] sm:min-h-[380px] sm:p-8">
                <SportPhoto event={heroEvent.ev} eager className="absolute inset-0 h-full w-full opacity-85"/>
                <div className="absolute inset-0 bg-gradient-to-t from-[#070C18] via-[#070C18]/70 to-[#070C18]/25" />
                <div className="relative z-10 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-950">
                      {heroEvent.status === "ongoing"
                        ? "On now"
                        : heroDays !== null && heroDays > 0
                          ? "Starts in " + heroDays + " days"
                          : "Up next"}
                    </span>
                    <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-white backdrop-blur-md">
                      {heroEvent.ev.sport}
                    </span>
                  </div>
                  <h1 className="mt-3 font-display text-2xl font-bold leading-[1.08] tracking-tight text-white sm:text-4xl lg:text-5xl">
                    {heroEvent.ev.event_name}
                  </h1>
                  <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-medium text-white/80">
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays className="h-4 w-4 text-amber-400" />
                      {fmtDateRange(heroEvent.ev.start_date, heroEvent.ev.end_date)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 text-amber-400" />
                      {cleanPlace(heroEvent.ev.city, heroEvent.ev.state_or_union_territory)}
                    </span>
                  </p>
                  <div className="mt-5 flex flex-wrap items-center gap-2.5">
                    <Link
                      href={eventCanonicalPath(heroEvent.ev)}
                      className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#1D1D1F] transition hover:bg-white/90"
                    >
                      Open Event Hub <ArrowRight className="h-4 w-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => toggleTrack(heroEvent.ev.event_id)}
                      className={
                        trackedIds.includes(heroEvent.ev.event_id)
                          ? "inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950"
                          : "inline-flex items-center gap-1.5 rounded-full bg-white/15 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-white/25"
                      }
                    >
                      {trackedIds.includes(heroEvent.ev.event_id) ? <><Check className="h-4 w-4" /> Tracking</> : "+ Track Event"}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mi-skeleton min-h-[340px] rounded-3xl">&nbsp;</div>
            )}
          </div>

          <div className="flex flex-col gap-3 lg:col-span-4">
            <Link
              href="/match-centre"
              className="flex flex-1 flex-col justify-between rounded-3xl bg-[#1D1D1F] p-5 text-white shadow-sm transition hover:opacity-95 dark:bg-[#111b2e] dark:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1)]"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                  <Trophy className="h-3 w-3" /> Match Centre
                </span>
                <ArrowRight className="h-4 w-4 text-white/60" />
              </div>
              <div className="mt-4">
                <p className="font-display text-2xl font-bold">Live Board &amp; Results</p>
                <p className="mt-1 text-xs text-white/70">
                  Today&apos;s verified Indian fixtures, scorecards, and Desk updates.
                </p>
              </div>
            </Link>

            <div className="grid grid-cols-2 gap-3">
              <Link href="/events" className={cn(SURFACE, "flex flex-col justify-between p-4")}>
                <MapPin className="h-5 w-5 text-[#0071E3] dark:text-amber-400" />
                <div className="mt-3">
                  <p className="text-sm font-bold">Local Events</p>
                  <p className="mt-0.5 text-[11px] text-[#6E6E73] dark:text-slate-400">Compete near you</p>
                </div>
              </Link>
              <Link href="/athletes" className={cn(SURFACE, "flex flex-col justify-between p-4")}>
                <Award className="h-5 w-5 text-[#D9480F] dark:text-amber-400" />
                <div className="mt-3">
                  <p className="text-sm font-bold">Athletes</p>
                  <p className="mt-0.5 text-[11px] text-[#6E6E73] dark:text-slate-400">3,600+ profiles</p>
                </div>
              </Link>
            </div>

            <Link href="/next-major" className={cn(SURFACE, "flex items-center justify-between gap-3 px-4 py-3.5")}>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#6E6E73] dark:text-amber-400">Road to LA 2028</p>
                <p className="text-sm font-bold">{la28 ? la28.d + " days · Quota Tracker" : "Olympic Quota Tracker"}</p>
              </div>
              <span className="text-xs font-semibold text-[#0071E3] dark:text-amber-400">Open →</span>
            </Link>
          </div>
        </section>

        {/* COMPACT LIVE ACROSS INDIA RADAR PREVIEW */}
        <section
          ref={radarHostRef}
          className="mt-5 overflow-hidden rounded-3xl border border-slate-200/80 bg-[#0A1324] p-4 text-white shadow-sm sm:p-5 dark:border-white/10"
          aria-label="Live Across India Today radar preview"
          data-testid="home-live-radar-preview"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                <Radio className="h-3.5 w-3.5 animate-pulse" aria-hidden="true" />
                Live Across India Today
              </span>
              <span className="text-xs font-semibold text-slate-300">
                {ongoingCount} live now · {upcoming14Count} starting next 14 days
              </span>
            </div>
            <Link
              href="/live"
              data-testid="home-open-live-radar"
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400 px-4 py-1.5 text-xs font-extrabold text-slate-950 transition hover:bg-emerald-300"
            >
              Open Full Live Radar <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          <div
            onClick={() => setLocation("/live")}
            className="relative h-[280px] w-full overflow-hidden rounded-2xl border border-white/10 bg-[#070d1a] cursor-pointer"
          >
            {radarMounted ? (
              <Suspense
                fallback={
                  <div className="grid h-full w-full place-items-center bg-[#070d1a] text-xs font-semibold text-slate-400">
                    Loading live India radar preview…
                  </div>
                }
              >
                <LazyLiveRadarMap
                  events={allEvents as any}
                  today={summaryToday}
                  mode="preview"
                  onPreviewNavigate={() => setLocation("/live")}
                />
              </Suspense>
            ) : (
              <div className="grid h-full w-full place-items-center bg-[#070d1a] text-xs font-semibold text-slate-400">
                Live India Sports Radar · Tap to explore →
              </div>
            )}
          </div>
        </section>

        <Spotlight events={allEvents} today={today}/>

        {/* 4. AUTHORITY HUBS: LIVE, FACILITIES & FLAGSHIP INDIAN MULTI-SPORT GAMES */}
        <section className="mt-6" aria-label="Flagship Indian multi-sport Games and core hubs" data-testid="home-authority-hubs">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#38BDF8]">
                Flagship Games &amp; Core Hubs
              </p>
              <h2 className="font-display text-lg font-bold tracking-tight sm:text-xl">
                Khelo India, National Games &amp; Live Directory
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
              <Link href="/live" className="rounded-full bg-emerald-500/15 px-3 py-1 text-emerald-700 hover:bg-emerald-500/25 dark:text-emerald-300">
                Live Hub →
              </Link>
              <Link href="/events" className="rounded-full bg-slate-200/80 px-3 py-1 text-slate-800 hover:bg-slate-300 dark:bg-white/10 dark:text-white dark:hover:bg-white/20">
                Events Directory →
              </Link>
              <Link href="/facilities" className="rounded-full bg-slate-200/80 px-3 py-1 text-slate-800 hover:bg-slate-300 dark:bg-white/10 dark:text-white dark:hover:bg-white/20">
                SAI &amp; Khelo India Centres →
              </Link>
              <Link href="/major-events" className="rounded-full bg-orange-500/15 px-3 py-1 text-[#c2410c] hover:bg-orange-500/25 dark:text-amber-300">
                Mega Events →
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                tag: "LIVE · DEC 11–22",
                title: "8th Khelo India Youth Games 2026",
                meta: "Telangana (Hyderabad + 5 cities) · 27 Medal Sports",
                href: "/events/khelo-india-youth-games-2026",
              },
              {
                tag: "UPCOMING · JAN 9–14",
                title: "Khelo India Beach Games 2027",
                meta: "Ghoghla Beach, Diu · 6 Medal Beach Sports",
                href: "/events/khelo-india-beach-games-2027",
              },
              {
                tag: "PROPOSED · MAR 2027",
                title: "39th National Games 2027",
                meta: "Meghalaya (Shillong, Jowai, Tura) · 36 Proposed Sports",
                href: "/events/39th-national-games-2027",
              },
              {
                tag: "3RD EDITION · NEW DELHI",
                title: "Khelo India Para Games 2026",
                meta: "New Delhi, Delhi · Official Status & Host Guide",
                href: "/events/khelo-india-para-games-2026",
              },
            ].map((hub) => (
              <Link
                key={hub.href}
                href={hub.href}
                className={cn(SURFACE, "group flex flex-col justify-between p-4")}
              >
                <div>
                  <span className="inline-block rounded-full bg-[#2563EB]/10 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#2563EB] dark:bg-[#38BDF8]/15 dark:text-[#38BDF8]">
                    {hub.tag}
                  </span>
                  <p className="mt-2 font-display text-base font-bold leading-snug text-slate-900 group-hover:text-[#0071E3] dark:text-white dark:group-hover:text-amber-300">
                    {hub.title}
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-[#CBD5E1]">{hub.meta}</p>
                </div>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#0071E3] dark:text-amber-400">
                  Quick Facts &amp; Schedule <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* 5. OPEN EVENTS TO ENTER */}
        {localEvents.length > 0 && (
          <section className="mt-10" aria-labelledby="home-local">
            <div className="mb-3.5 flex items-baseline justify-between gap-4">
              <h2 id="home-local" className="font-display text-xl font-bold tracking-tight sm:text-2xl">
                Open Events to Enter
              </h2>
              <Link href="/events" className="text-xs font-semibold text-[#0071E3] hover:underline sm:text-sm dark:text-amber-400">
                Browse 570+ →
              </Link>
            </div>

            <div className={cn(SURFACE, "divide-y divide-black/[0.06] overflow-hidden dark:divide-white/[0.07]")}>
              {localEvents.map(({ ev }) => {
                const place = cleanPlace(ev.city, ev.state_or_union_territory);
                const regDays = daysUntil(ev.effective_registration_deadline, today);
                const regUrl =
                  (ev as { register_url?: string | null }).register_url ||
                  ev.registration_url ||
                  (SEEDED_REGISTER_URLS as Record<string, string>)[ev.event_id] ||
                  null;
                return (
                  <div key={ev.event_id} className="flex min-w-0 flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                    <div className="h-28 w-full shrink-0 overflow-hidden rounded-xl sm:w-40"><CardPhoto event={ev}/></div>
                    <Link href={eventCanonicalPath(ev)} className="group min-w-0 flex-1 overflow-hidden">
                      <p className="mb-2 break-words font-display text-base font-bold">{ev.event_name}</p>
                      <div className="flex min-w-0 flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-600 dark:text-[#CBD5E1]">
                        <span>{fmtDateRange(ev.start_date, ev.end_date)}</span>
                        <span>·</span>
                        <span className="min-w-0 truncate">{place}</span>
                        {regDays !== null && regDays >= 0 && regDays <= 21 && (
                          <span className="rounded-full bg-[#F97316]/15 px-2 py-0.5 text-[10px] font-bold text-[#c2410c] dark:text-[#F97316]">
                            {regDays === 0 ? "Closing today" : `Closing in ${regDays} days`}
                          </span>
                        )}
                      </div>
                    </Link>

                    <div className="flex min-w-0 shrink-0 flex-wrap items-center gap-2">
                      {regUrl && (
                        <a
                          href={regUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-[#0071E3] px-3.5 py-2 text-xs font-semibold text-white transition hover:brightness-110"
                        >
                          Register <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      <a
                        href={"https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(place + ", India") + "&travelmode=transit"}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-[#F5F5F7] px-3.5 py-2 text-xs font-semibold text-[#1D1D1F] hover:bg-[#E5E5EA] dark:bg-white/10 dark:text-slate-200"
                      >
                        <MapPin className="h-3 w-3" /> Route
                      </a>
                      <Link
                        href={eventCanonicalPath(ev)}
                        className="inline-flex min-h-[38px] items-center rounded-full bg-[#F5F5F7] px-3.5 py-2 text-xs font-semibold text-[#1D1D1F] hover:bg-[#E5E5EA] dark:bg-white/10 dark:text-slate-200"
                      >
                        Hub →
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* 6. DAILY PULSE (Live Backend Polls) */}
        <section className="mt-10" aria-label="Daily sports pulse" data-testid="home-daily-pulse">
          <div className={cn(SURFACE, "p-5 sm:p-6")}>
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#38BDF8]">
                <Trophy className="h-3.5 w-3.5 text-[#F97316]" /> Daily Pulse · Live Vote
              </span>
              <div className="flex items-center gap-2.5">
                <span className="rounded-full bg-[#F97316]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#c2410c] dark:text-[#F97316]">
                  🔥 Day {streak}
                </span>
                <Link href="/polls" className="text-xs font-semibold text-slate-600 hover:text-slate-900 dark:text-[#CBD5E1] dark:hover:text-white">
                  All live polls →
                </Link>
              </div>
            </div>
            {pollsLoading ? (
              <div className="mt-3 space-y-2">
                <div className="mi-skeleton h-6 w-2/3">&nbsp;</div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="mi-skeleton h-12">&nbsp;</div>
                  <div className="mi-skeleton h-12">&nbsp;</div>
                </div>
              </div>
            ) : dailyPoll ? (
              (() => {
                const chosen = pollVotes[dailyPoll.id];
                const hasVoted = chosen !== undefined;
                const base = voteBase[dailyPoll.id];
                const counted = base !== undefined && dailyPoll.total_votes > base.total;
                const totalShown = hasVoted && base !== undefined && !counted ? dailyPoll.total_votes + 1 : dailyPoll.total_votes;
                return (
                  <>
                    <h2 className="mt-2 font-display text-lg font-bold sm:text-xl">{dailyPoll.question}</h2>
                    <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {dailyPoll.options.map((label, idx) => {
                        const rawCnt = dailyPoll.votes?.[String(idx)] ?? 0;
                        const cnt = hasVoted && base !== undefined && !counted && base.option === idx ? rawCnt + 1 : rawCnt;
                        const pct = totalShown > 0 ? Math.round((cnt / totalShown) * 100) : 0;
                        const selected = chosen === idx;
                        return (
                          <button
                            key={idx}
                            type="button"
                            disabled={voteMutation.isPending || hasVoted}
                            onClick={() =>
                              voteMutation.mutate({
                                pollId: dailyPoll.id,
                                optionIndex: idx,
                                question: dailyPoll.question,
                                totalAtVote: dailyPoll.total_votes,
                              })
                            }
                            data-testid={`home-poll-opt-${idx}`}
                            className={cn(
                              "relative overflow-hidden rounded-xl px-4 py-3 text-left text-sm font-semibold transition disabled:cursor-default",
                              selected
                                ? "bg-[#0071E3]/12 text-[#0071E3] shadow-[inset_0_0_0_1.5px_#0071E3] dark:bg-amber-400/15 dark:text-amber-300 dark:shadow-[inset_0_0_0_1.5px_rgba(251,191,36,0.7)]"
                                : "bg-[#F5F5F7] text-[#1D1D1F] hover:bg-[#EAEAEF] dark:bg-white/[0.06] dark:text-slate-100 dark:hover:bg-white/[0.1]",
                            )}
                          >
                            {(hasVoted || totalShown > 0) && (
                              <span
                                className="pointer-events-none absolute inset-y-0 left-0 bg-[#2563EB]/15 transition-all duration-700 ease-out dark:bg-[#38BDF8]/20"
                                style={{ width: pct + "%" }}
                              />
                            )}
                            <span className="relative flex items-center justify-between gap-2">
                              <span>{label}</span>
                              {(hasVoted || totalShown > 0) && (
                                <span className="font-mono text-xs whitespace-nowrap">
                                  {pct}% · {(Number(cnt ?? 0) || 0).toLocaleString("en-IN")}
                                </span>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <p className="mt-3 text-xs text-[#6E6E73] dark:text-slate-400">
                      {(Number(totalShown ?? 0) || 0).toLocaleString("en-IN")} verified votes
                      {pollFeedback ? ` · ${pollFeedback}` : hasVoted ? " · Your vote is recorded" : " · Tap an option to vote"}
                    </p>
                  </>
                );
              })()
            ) : (
              <p className="mt-2 text-sm text-[#6E6E73] dark:text-slate-400">
                Community polls are available in the <Link href="/polls" className="underline">Live Polls hub</Link>.
              </p>
            )}
          </div>
        </section>

        {/* 7. LATEST FROM THE DESK */}
        <section className="mt-10" aria-labelledby="home-news">
          <div className="mb-3.5 flex items-baseline justify-between gap-4">
            <h2 id="home-news" className="font-display text-xl font-bold tracking-tight sm:text-2xl">
              Latest from the Desk
            </h2>
            <Link href="/news" className="text-xs font-semibold text-[#0071E3] hover:underline sm:text-sm dark:text-amber-400">
              All news →
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {leadStory && (() => {
              const leadMedia = resolveNewsMedia({
                slug: leadStory.slug,
                title: leadStory.title,
                dek: leadStory.dek,
                body: leadStory.body,
                sport: leadStory.sport,
                image: leadStory.image,
                img: leadStory.img,
                image_type: leadStory.image_type,
              });
              return (
              <Link href={"/news/" + leadStory.slug} className={cn(SURFACE, "group flex flex-col overflow-hidden lg:col-span-6")}>
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#0A0F1D]">
                  {leadMedia.mode === "photo" && leadMedia.src ? (
                    <Img src={leadMedia.src} alt={leadStory.title} className="object-[50%_20%] transition duration-500 group-hover:scale-105" />
                  ) : (
                    <NewsEditorialCard categoryBadge={leadMedia.categoryBadge} sport={leadMedia.sport} headline={leadStory.title} />
                  )}
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-amber-400">
                    {sportLabelFor(leadStory) ?? "Desk"} · {fmtDate(leadStory.date)}
                  </p>
                  <h3 className="mt-1.5 font-display text-xl font-bold leading-tight text-[#1D1D1F] group-hover:text-[#0071E3] sm:text-2xl dark:text-white dark:group-hover:text-amber-300">
                    {leadStory.title}
                  </h3>
                  {leadStory.body && (
                    <p className="mt-2 line-clamp-2 text-sm text-[#6E6E73] dark:text-slate-300">{leadStory.body}</p>
                  )}
                </div>
              </Link>
              );
            })()}

            <div className={cn(SURFACE, "flex flex-col divide-y divide-black/[0.06] overflow-hidden dark:divide-white/[0.07] lg:col-span-6")}>
              {wireStories.map((s) => (
                <Link key={s.slug} href={"/news/" + s.slug} className="group flex items-center justify-between gap-4 px-5 py-4 transition hover:bg-black/[0.02] dark:hover:bg-white/[0.03]">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#6E6E73] dark:text-amber-400">
                      {sportLabelFor(s) ?? "Desk"} · {fmtDate(s.date)}
                    </p>
                    <h3 className="mt-1 line-clamp-2 font-display text-base font-bold leading-snug text-[#1D1D1F] group-hover:text-[#0071E3] dark:text-white dark:group-hover:text-amber-300">
                      {s.title}
                    </h3>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#6E6E73] transition group-hover:translate-x-0.5 group-hover:text-[#0071E3]" />
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* 8. ATHLETES RAIL */}
        <section className="mt-10" aria-labelledby="home-athletes">
          <div className="mb-3.5 flex items-baseline justify-between gap-4">
            <h2 id="home-athletes" className="font-display text-xl font-bold tracking-tight sm:text-2xl">
              Athletes to Follow
            </h2>
            <Link href="/athletes" className="text-xs font-semibold text-[#0071E3] hover:underline sm:text-sm dark:text-amber-400">
              All 3,600+ →
            </Link>
          </div>

          <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
            {athletes.map((a) => (
              <Link key={a.slug} href={"/athletes/" + a.slug} className={cn(SURFACE, "group w-[165px] shrink-0 snap-start overflow-hidden sm:w-[195px]")}>
                <div className="relative aspect-[4/5] w-full overflow-hidden bg-slate-200 dark:bg-slate-800">
                  <Img src={a.img} alt={a.name} className="object-[50%_20%] transition duration-500 group-hover:scale-105" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/88 via-black/15 to-transparent" />
                  <div className="absolute bottom-3 left-3 right-3 text-white">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">{a.sport}</p>
                    <h3 className="mt-0.5 truncate font-display text-sm font-bold sm:text-base">{a.name}</h3>
                    {(a.g + a.s + a.b) > 0 && (
                      <div className="mt-1 flex items-center gap-2 text-[11px] font-semibold text-white/90">
                        {a.g > 0 && <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-amber-400" />{a.g}</span>}
                        {a.s > 0 && <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-slate-300" />{a.s}</span>}
                        {a.b > 0 && <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-orange-400" />{a.b}</span>}
                      </div>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

      </div>
    </div>
  );
}
