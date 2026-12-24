import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import {
  ArrowRight,
  ExternalLink,
  LayoutGrid,
  List,
  MapPin,
  Search,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import {
  KIYG_SOURCE_URL,

  formatKiygSyncedIst,
  kiygFaqs,
  kiygSportEmoji,
  kiygStateBadge,


  type KiygTallySummary,
} from "@shared/khelo-india";
import { readSsrData } from "@/lib/seo";
import { TournamentResults,useTournament } from "@/components/tournament-results";
import { youthGames,tournamentUrl,normal } from "@shared/tournament";
import { cn } from "@/lib/utils";
import "./event-detail.css";

type TabKey = "states" | "sports" | "matrix";

function MedalDots({ g, s, b }: { g: number; s: number; b: number }) {
  return (
    <span className="inline-flex items-center gap-2 text-xs font-bold tabular-nums">
      <span className="inline-flex items-center gap-1 text-[#f4bd55]">
        <span className="h-2 w-2 rounded-full bg-[#f4bd55]" aria-hidden="true" />
        {g}
      </span>
      <span className="inline-flex items-center gap-1 text-[#d5dfeb]">
        <span className="h-2 w-2 rounded-full bg-[#d5dfeb]" aria-hidden="true" />
        {s}
      </span>
      <span className="inline-flex items-center gap-1 text-[#c98958]">
        <span className="h-2 w-2 rounded-full bg-[#c98958]" aria-hidden="true" />
        {b}
      </span>
    </span>
  );
}

function StateCodeBadge({ name }: { name: string }) {
  const { code, color } = kiygStateBadge(name);
  return (
    <span
      className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-[10px] font-black tracking-wide text-white shadow-inner"
      style={{ backgroundColor: color }}
      aria-hidden="true"
    >
      {code}
    </span>
  );
}

export default function KheloIndiaMedalTallyPage() {
  const [tab, setTab] = useState<TabKey>("states");
  const [stateQuery, setStateQuery] = useState("");
  const [stateView, setStateView] = useState<"table" | "cards">("table");
  const [sportQuery, setSportQuery] = useState("");
  const model=useTournament(youthGames);
  const [compareA, setCompareA] = useState("maharashtra");
  const [compareB, setCompareB] = useState("haryana");
  const [expandedAthleteId, setExpandedAthleteId] = useState<number | null>(null);

  useEffect(() => {
    document.body.classList.add("event-page");
    return () => document.body.classList.remove("event-page");
  }, []);

  const { data: tally, isLoading, isError, refetch } = useQuery<KiygTallySummary>({
    queryKey: ["/api/khelo-india/medal-tally"],
    queryFn: async () => {
      const res = await fetch("/api/khelo-india/medal-tally");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    },
    initialData: () => {
      const ssr = readSsrData<{ kind?: string; tally?: KiygTallySummary | null }>();
      return ssr?.kind === "khelo-india" && ssr.tally ? ssr.tally : undefined;
    },
    staleTime: 1000 * 60 * 2, refetchInterval:300000,
  });

  const filteredStates = useMemo(() => {
    const list = tally?.states ?? [];
    const q = stateQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter((s) => s.name.toLowerCase().includes(q));
  }, [tally, stateQuery]);

  const filteredSports = useMemo(() => {
    const list = tally?.sports ?? [];
    const q = sportQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter((sp) => sp.name.toLowerCase().includes(q));
  }, [tally, sportQuery]);

  const matrixLookup = useMemo(() => {
    const map = new Map<string, { gold: number; silver: number; bronze: number; total: number }>();
    for (const ss of tally?.stateSports ?? []) {
      map.set(`${ss.state_slug}::${ss.sport_slug}`, ss);
    }
    return map;
  }, [tally]);

  const stateA = tally?.states.find((s) => s.slug === compareA) ?? tally?.states[0];
  const stateB = tally?.states.find((s) => s.slug === compareB) ?? tally?.states[1] ?? tally?.states[0];

  const comparisonRows = useMemo(() => {
    if (!tally || !stateA || !stateB) return [];
    return tally.sports
      .map((sp) => {
        const a = matrixLookup.get(`${stateA.slug}::${sp.slug}`) ?? { gold: 0, silver: 0, bronze: 0, total: 0 };
        const b = matrixLookup.get(`${stateB.slug}::${sp.slug}`) ?? { gold: 0, silver: 0, bronze: 0, total: 0 };
        return { sport: sp, a, b };
      })
      .filter((r) => r.a.total > 0 || r.b.total > 0)
      .sort((x, y) => y.a.total + y.b.total - (x.a.total + x.b.total));
  }, [tally, stateA, stateB, matrixLookup]);

  const leader = tally?.states[0];
  const topSport = tally?.sports[0];
  const faqs = useMemo(() => (tally ? kiygFaqs(tally) : []), [tally]);
  const topMatrixStates = useMemo(() => tally?.states.slice(0, 8) ?? [], [tally]);

  return (
    <div className="evp min-h-screen text-[#eef1fb]">
      <div className="mx-auto w-full max-w-[1160px] px-4 pb-16 pt-6 sm:px-6 lg:px-8">
        {/* TOP CONTEXT PILL */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2a3157] pb-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 font-extrabold uppercase tracking-[0.12em] text-emerald-300">
              Completed · Final Results
            </span>
            <span className="text-[#a8b1c7]">
              8th Khelo India Youth Games 2026 · Telangana (11–22 Dec 2026)
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#a8b1c7]">
            {tally?.meta.last_synced_at && (
              <span data-nosnippet>Final sync: <strong className="text-[#eef1fb]">{formatKiygSyncedIst(tally.meta.last_synced_at)}</strong></span>
            )}
            <a
              href={KIYG_SOURCE_URL}
              target="_blank"
              rel="external noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-full border border-[#2a3157] bg-[#0e1738] px-3 py-1 font-bold text-[#ffb866] transition hover:border-[#ffac52]/60 hover:bg-white/10"
            >
              Official Source <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        {/* HERO — aligned with standard /events/[slug] .evp dark-navy hero */}
        <section className="relative mt-6 grid grid-cols-1 items-center gap-6 overflow-hidden rounded-3xl border border-[#2a3157] bg-[#0B1222] p-6 shadow-[0_18px_48px_rgba(0,0,0,0.34)] sm:p-8 md:grid-cols-[1.15fr_0.85fr] md:p-10">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[4px] bg-gradient-to-r from-[#FF9933] via-white to-[#138808]" aria-hidden="true" />
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.22em] text-[#ffb866]">
              8th Khelo India Youth Games · Telangana 2026
            </p>
            <h1 className="mt-3 font-display text-[clamp(2rem,5vw,3.6rem)] font-bold leading-[1.04] tracking-[-0.02em] text-white">
              Khelo India Youth Games 2026 <br />
              <span className="text-[#ffac52]">Final Medal Tally</span>
            </h1>
            <p className="mt-4 max-w-[560px] text-sm leading-relaxed text-[#b8c3dc] sm:text-[15px]">
              Completed · Final Results (11–22 Dec 2026). {leader ? `${leader.name} finished #1 with ${leader.gold}G, ${leader.silver}S, ${leader.bronze}B — ${leader.total} total medals.` : "Explore every final podium finish, head-to-head state matchup, and multi-medal athlete."}
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5 text-xs font-bold">
              <Link
                href="/events/khelo-india-youth-games-2026"
                className="evp-hero-cta"
              >
                Event Hub &amp; Schedule <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/facilities"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-white/20 bg-white/5 px-4 py-2 text-[#eef1fb] transition hover:border-white/40 hover:bg-white/10"
              >
                SAI &amp; Khelo India Academies
              </Link>
            </div>
          </div>

          <div className="relative flex flex-col items-center justify-center rounded-2xl border border-[#2a3157] bg-[#0e1738] p-6 text-center">
            <Trophy
              className="h-14 w-14 text-[#f4bd55]"
              aria-hidden="true"
            />
            {leader ? (
              <div className="mt-3">
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#ffb866]">
                  Final Champion · 11–22 Dec 2026
                </p>
                <p className="mt-1 font-display text-2xl font-bold text-white">
                  {leader.name} #1
                </p>
                <p className="mt-1 text-sm font-semibold tabular-nums text-[#d5dfeb]">
                  {leader.gold}G · {leader.silver}S · {leader.bronze}B — {leader.total} total
                </p>
              </div>
            ) : (
              <span className="mt-4 text-[10px] font-black uppercase tracking-[0.24em] text-[#a8b1c7]">
                Final Official Standings
              </span>
            )}
          </div>
        </section>

        {/* ERROR / LOADING */}
        {isError && !tally && (
          <div className="my-8 rounded-2xl border border-amber-500/40 bg-[#1d273b] p-6 text-center">
            <p className="text-sm font-semibold text-white">Couldn&apos;t load the live medal tally right now.</p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-3 rounded-full bg-[#f4bd55] px-5 py-2 text-xs font-extrabold text-[#141a24]"
            >
              Try again
            </button>
          </div>
        )}

        {isLoading && !tally && (
          <div className="my-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-28 animate-pulse rounded-2xl bg-white/10" />
            ))}
          </div>
        )}

        {tally && (
          <>
            {/* 4 KPI CARDS */}
            <section className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-[1.5fr_repeat(3,1fr)]" aria-label="Final medal tally totals">
              <div className="col-span-2 rounded-2xl border border-[#ffac52]/40 bg-[#0e1738] p-4 sm:p-5 md:col-span-1">
                <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#ffb866]">
                  Final Medals Awarded
                </p>
                <p className="mt-1 font-display text-4xl font-black tabular-nums text-white sm:text-5xl">
                  {tally.meta.total_medals.toLocaleString("en-IN")}
                </p>
                <p className="mt-1 text-[11px] text-[#a8b1c7]">
                  {tally.meta.total_sports} sports · {tally.meta.total_states} States &amp; UTs
                </p>
              </div>
              <div className="rounded-2xl border border-[#2a3157] bg-[#0e1738] p-4 sm:p-5">
                <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#a8b1c7]">Gold</p>
                <p className="mt-1 font-display text-3xl font-black tabular-nums text-[#f4bd55] sm:text-4xl">
                  {tally.meta.total_gold.toLocaleString("en-IN")}
                </p>
                <p className="mt-1 text-[11px] text-[#8b9ab0]">Champions</p>
              </div>
              <div className="rounded-2xl border border-[#2a3157] bg-[#0e1738] p-4 sm:p-5">
                <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#a8b1c7]">Silver</p>
                <p className="mt-1 font-display text-3xl font-black tabular-nums text-[#d5dfeb] sm:text-4xl">
                  {tally.meta.total_silver.toLocaleString("en-IN")}
                </p>
                <p className="mt-1 text-[11px] text-[#8b9ab0]">Podium finishes</p>
              </div>
              <div className="col-span-2 rounded-2xl border border-[#2a3157] bg-[#0e1738] p-4 sm:col-span-1 sm:p-5">
                <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#a8b1c7]">Bronze</p>
                <p className="mt-1 font-display text-3xl font-black tabular-nums text-[#c98958] sm:text-4xl">
                  {tally.meta.total_bronze.toLocaleString("en-IN")}
                </p>
                <p className="mt-1 text-[11px] text-[#8b9ab0]">Medal winners</p>
              </div>
            </section>

            <TournamentResults key={tournamentUrl(youthGames,model.slice)} model={model}/>
            {/* 3 PRIMARY VIEW TABS */}
            <div className="mt-7 flex justify-center">
              <div
                role="tablist"
                aria-label="Medal tally views"
                className="flex w-full max-w-[540px] gap-1 rounded-2xl border border-white/15 bg-[#0e182a] p-1.5"
              >
                {([
                  ["states", "◈ STATES"],
                  ["sports", "✦ SPORTS"],
                  ["matrix", "⊞ STATE × SPORT"],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={tab === key}
                    onClick={() => setTab(key)}
                    className={cn(
                      "min-h-[42px] flex-1 rounded-xl px-2 py-2.5 text-[11px] font-extrabold tracking-wide transition sm:px-4 sm:text-xs",
                      tab === key
                        ? "text-[#171c26] shadow-lg"
                        : "text-[#aab7ca] hover:bg-white/5 hover:text-white",
                    )}
                    style={
                      tab === key
                        ? { background: "#f97316", color: "#081028" }
                        : undefined
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* TAB 1: STATES */}
            {tab === "states" && (
              <section className="mt-7" aria-label="State-wise medal standings">
                <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.24em] text-[#ffb866]">
                      Final State Standings
                    </p>
                    <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-white">
                      Final state-wise table
                    </h2>
                    <p className="text-xs text-[#a8b1c7]">
                      Ranked by Gold, then Silver, then Bronze. Ties share rank. Tap any state to inspect its medals.
                    </p>
                  </div>
                  <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                    <label className="relative min-w-0 flex-1 sm:w-56 sm:flex-initial">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8b9ab0]" />
                      <input
                        type="search"
                        value={stateQuery}
                        onChange={(e) => setStateQuery(e.target.value)}
                        placeholder="Search State or UT"
                        aria-label="Search State or UT"
                        className="h-10 w-full rounded-xl border border-white/15 bg-[#111c30] pl-9 pr-3 text-sm text-white placeholder-[#7f90a8] outline-none focus:border-[#f4bd55]"
                      />
                    </label>
                    <div className="flex rounded-xl border border-white/15 bg-[#0e182a] p-1">
                      <button
                        type="button"
                        onClick={() => setStateView("table")}
                        aria-pressed={stateView === "table"}
                        className={cn(
                          "inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition",
                          stateView === "table" ? "bg-[#f4bd55] text-[#141a24]" : "text-[#9baac0] hover:text-white",
                        )}
                      >
                        <List className="h-3.5 w-3.5" /> Table
                      </button>
                      <button
                        type="button"
                        onClick={() => setStateView("cards")}
                        aria-pressed={stateView === "cards"}
                        className={cn(
                          "inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition",
                          stateView === "cards" ? "bg-[#f4bd55] text-[#141a24]" : "text-[#9baac0] hover:text-white",
                        )}
                      >
                        <LayoutGrid className="h-3.5 w-3.5" /> Cards
                      </button>
                    </div>
                  </div>
                </div>

                {stateView === "table" ? (
                  <div className="overflow-hidden rounded-2xl border border-white/12 bg-[#0f192b]">
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                        <caption className="sr-only">
                          8th Khelo India Youth Games 2026 State and UT Medal Standings
                        </caption>
                        <thead>
                          <tr className="border-b border-white/10 bg-[#142139] text-[10px] font-black uppercase tracking-[0.14em] text-[#9baac0]">
                            <th scope="col" className="w-12 px-3 py-3 text-center">Rank</th>
                            <th scope="col" className="sticky left-0 z-10 bg-[#142139] px-3 py-3">State / UT</th>
                            <th scope="col" className="px-3 py-3 text-right">Sports</th>
                            <th scope="col" className="px-3 py-3 text-right text-[#f4bd55]">G</th>
                            <th scope="col" className="px-3 py-3 text-right text-[#d5dfeb]">S</th>
                            <th scope="col" className="px-3 py-3 text-right text-[#c98958]">B</th>
                            <th scope="col" className="px-4 py-3 text-right text-white">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.06]">
                          {filteredStates.map((s) => (
                            <tr
                              key={s.state_id}
                              tabIndex={0}
                              onClick={() => model.pivot("state",s.name)}
                              onKeyDown={(e) => {
                                if (e.target===e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                                  e.preventDefault();
                                  model.pivot("state",s.name);
                                }
                              }}
                              className="cursor-pointer transition hover:bg-white/[0.06] focus:bg-white/[0.08] focus:outline-none"
                            >
                              <td className="px-3 py-3 text-center font-bold tabular-nums text-[#aebbd0]">
                                {s.rank <= 3 ? (
                                  <span
                                    className={cn(
                                      "inline-grid h-6 w-6 place-items-center rounded-full text-xs font-black",
                                      s.rank === 1 && "bg-[#f4bd55] text-[#141a24]",
                                      s.rank === 2 && "bg-[#d5dfeb] text-[#141a24]",
                                      s.rank === 3 && "bg-[#c98958] text-[#141a24]",
                                    )}
                                  >
                                    {s.rank}
                                  </span>
                                ) : (
                                  s.rank
                                )}
                              </td>
                              <td className="sticky left-0 z-10 bg-[#0f192b] px-3 py-3">
                                <div className="flex items-center gap-2.5">
                                  <StateCodeBadge name={s.name} />
                                  <span className="font-bold text-white">
                                    {s.name}
                                    {s.is_host === 1 && (
                                      <span className="ml-2 rounded-full bg-rose-500/20 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-rose-300">
                                        Host
                                      </span>
                                    )}
                                  </span>
                                </div>
                              </td>
                              <td className="px-3 py-3 text-right tabular-nums text-[#9baac0]">
                                {s.sports_won} / {tally.meta.total_sports}
                              </td>
                              <td className="px-3 py-3 text-right font-bold tabular-nums text-[#f4bd55]">{s.gold?<button aria-label={s.name+" gold medals"} onClick={e=>{e.stopPropagation();model.change({...model.slice,state:s.name,medal:"gold",athlete:undefined},true)}}>{s.gold}</button>:0}</td>
                              <td className="px-3 py-3 text-right font-bold tabular-nums text-[#d5dfeb]">{s.silver?<button aria-label={s.name+" silver medals"} onClick={e=>{e.stopPropagation();model.change({...model.slice,state:s.name,medal:"silver",athlete:undefined},true)}}>{s.silver}</button>:0}</td>
                              <td className="px-3 py-3 text-right font-bold tabular-nums text-[#c98958]">{s.bronze?<button aria-label={s.name+" bronze medals"} onClick={e=>{e.stopPropagation();model.change({...model.slice,state:s.name,medal:"bronze",athlete:undefined},true)}}>{s.bronze}</button>:0}</td>
                              <td className="px-4 py-3 text-right font-display text-base font-black tabular-nums text-white">
                                {s.total}
                              </td>
                            </tr>
                          ))}
                          {filteredStates.length === 0 && (
                            <tr>
                              <td colSpan={7} className="px-4 py-10 text-center text-sm text-[#9baac0]">
                                No State or UT matches &ldquo;{stateQuery}&rdquo;.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {filteredStates.map((s) => (
                      <button
                        key={s.state_id}
                        type="button"
                        onClick={() => model.pivot("state",s.name)}
                        className="group relative flex min-h-[155px] flex-col justify-between overflow-hidden rounded-2xl border border-white/15 p-4 text-left transition hover:-translate-y-1 hover:border-[#d8a84e] focus:border-[#d8a84e] focus:outline-none"
                        style={{ background: "linear-gradient(145deg, #1c2b43, #101a2b)" }}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <StateCodeBadge name={s.name} />
                            <span className="text-xs font-extrabold text-[#9baac0]">#{s.rank}</span>
                          </div>
                          <span className="text-[#f4bd55] transition group-hover:translate-x-0.5">↗</span>
                        </div>
                        <div className="mt-3">
                          <h3 className="font-display text-base font-bold text-white">
                            {s.name}
                            {s.is_host === 1 && (
                              <span className="ml-1.5 text-[10px] font-bold uppercase text-rose-300">· Host</span>
                            )}
                          </h3>
                          <p className="mt-0.5 text-[11px] text-[#8e9db3]">
                            {s.sports_won} / {tally.meta.total_sports} sports won
                          </p>
                        </div>
                        <div className="mt-3 flex items-end justify-between">
                          <div>
                            <p className="font-display text-3xl font-black leading-none tabular-nums text-white">{s.total}</p>
                            <p className="mt-1 text-[9px] font-bold uppercase tracking-[0.14em] text-[#91a0b6]">
                              Total medals
                            </p>
                          </div>
                          <MedalDots g={s.gold} s={s.silver} b={s.bronze} />
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* TAB 2: SPORTS */}
            {tab === "sports" && (
              <section className="mt-7" aria-label="Sport-wise medal breakdown">
                <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.24em] text-[#f4bd55]">
                      Disciplines That Deliver
                    </p>
                    <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-white">
                      All {tally.meta.total_sports} medal sports
                    </h2>
                    <p className="text-xs text-[#9baac0]">
                      Tap any sport to inspect its State leaderboard and event-level medallists.
                    </p>
                  </div>
                  <label className="relative w-full sm:w-56">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8b9ab0]" />
                    <input
                      type="search"
                      value={sportQuery}
                      onChange={(e) => setSportQuery(e.target.value)}
                      placeholder="Filter sports"
                      aria-label="Filter sports"
                      className="h-10 w-full rounded-xl border border-white/15 bg-[#111c30] pl-9 pr-3 text-sm text-white placeholder-[#7f90a8] outline-none focus:border-[#f4bd55]"
                    />
                  </label>
                </div>

                {/* Spotlight pair */}
                <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-[1.15fr_0.85fr]">
                  {topSport && (
                    <button
                      type="button"
                      onClick={() => model.pivot("sport",topSport.name)}
                      className="relative overflow-hidden rounded-2xl border border-white/15 p-5 text-left transition hover:border-[#f4bd55]/70"
                      style={{
                        background:
                          "radial-gradient(circle at 90% 0%, rgba(217,163,68,0.18), transparent 40%), linear-gradient(140deg, #25344b, #111b2d)",
                      }}
                    >
                      <span className="text-2xl" aria-hidden="true">{kiygSportEmoji(topSport.name)}</span>
                      <h3 className="mt-2 font-display text-lg font-bold text-white">Sport of the Games · {topSport.name}</h3>
                      <p className="mt-0.5 text-xs text-[#aab8cb]">Leading discipline by total medals awarded.</p>
                      <p className="mt-4 font-display text-4xl font-black tabular-nums text-white">
                        {topSport.total}{" "}
                        <span className="text-xs font-bold uppercase tracking-wider text-[#f4bd55]">
                          medals ({topSport.gold}G · {topSport.silver}S · {topSport.bronze}B)
                        </span>
                      </p>
                    </button>
                  )}
                  <div
                    className="relative overflow-hidden rounded-2xl border border-white/15 p-5"
                    style={{
                      background:
                        "radial-gradient(circle at 90% 0%, rgba(56,189,248,0.14), transparent 40%), linear-gradient(140deg, #25344b, #111b2d)",
                    }}
                  >
                    <Sparkles className="h-6 w-6 text-[#f4bd55]" aria-hidden="true" />
                    <h3 className="mt-2 font-display text-lg font-bold text-white">Full Programme Covered</h3>
                    <p className="mt-0.5 text-xs text-[#aab8cb]">Olympic, indigenous &amp; debut disciplines verified.</p>
                    <p className="mt-4 font-display text-4xl font-black tabular-nums text-white">
                      {tally.meta.total_sports}{" "}
                      <span className="text-xs font-bold uppercase tracking-wider text-[#aebbd0]">sports</span>
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredSports.map((sp) => {
                    const active = normal(model.slice.sport||"")===normal(sp.name);
                    return (
                      <button
                        key={sp.sport_id}
                        type="button"
                        onClick={() => model.pivot("sport",active?"":sp.name)}
                        className={cn(
                          "group flex min-h-[135px] flex-col justify-between rounded-2xl border p-4 text-left transition hover:-translate-y-0.5",
                          active
                            ? "border-[#f4bd55] bg-[#1e2d47]"
                            : "border-white/12 hover:border-[#d8a84e]/70",
                        )}
                        style={active ? undefined : { background: "linear-gradient(145deg, #1c2b43, #101a2b)" }}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-2xl" aria-hidden="true">{kiygSportEmoji(sp.name)}</span>
                          <span className="text-xs font-bold text-[#f4bd55]">{active ? "Open ▾" : "Explore ↗"}</span>
                        </div>
                        <div className="mt-2">
                          <h3 className="font-display text-base font-bold text-white">{sp.name}</h3>
                          <p className="text-[11px] text-[#8e9db3]">{sp.event_count} medal events</p>
                        </div>
                        <div className="mt-3 flex items-end justify-between">
                          <span className="font-display text-2xl font-black tabular-nums text-white">{sp.total}</span>
                          <MedalDots g={sp.gold} s={sp.silver} b={sp.bronze} />
                        </div>
                      </button>
                    );
                  })}
                </div>

              </section>
            )}

            {/* TAB 3: HEAD-TO-HEAD (STATE × SPORT) */}
            {tab === "matrix" && (
              <section className="mt-7" aria-label="State by sport head-to-head comparison">
                <div className="mb-4">
                  <p className="text-[10px] font-black uppercase tracking-[0.24em] text-[#f4bd55]">
                    The Crossover
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-white">
                    State × Sport face-off
                  </h2>
                  <p className="text-xs text-[#9baac0]">
                    Compare any two States or UTs sport-by-sport across all {tally.meta.total_sports} disciplines.
                  </p>
                </div>

                {/* Comparison picker */}
                <div className="rounded-2xl border border-white/15 bg-[#111c30] p-4 sm:p-5">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
                    <label className="text-xs font-bold text-[#9baac0]">
                      State A
                      <select
                        value={stateA?.slug ?? ""}
                        onChange={(e) => setCompareA(e.target.value)}
                        className="mt-1 h-11 w-full rounded-xl border border-white/15 bg-[#0b1322] px-3 text-sm font-bold text-white outline-none focus:border-[#f4bd55]"
                      >
                        {tally.states.map((s) => (
                          <option key={s.state_id} value={s.slug}>
                            #{s.rank} {s.name} ({s.gold}G / {s.total})
                          </option>
                        ))}
                      </select>
                    </label>
                    <span className="hidden rounded-full border border-[#f4bd55]/40 bg-[#f4bd55]/10 px-3 py-1 text-center text-xs font-black text-[#f4bd55] sm:mt-5 sm:inline-block">
                      VS
                    </span>
                    <label className="text-xs font-bold text-[#9baac0]">
                      State B
                      <select
                        value={stateB?.slug ?? ""}
                        onChange={(e) => setCompareB(e.target.value)}
                        className="mt-1 h-11 w-full rounded-xl border border-white/15 bg-[#0b1322] px-3 text-sm font-bold text-white outline-none focus:border-[#f4bd55]"
                      >
                        {tally.states.map((s) => (
                          <option key={s.state_id} value={s.slug}>
                            #{s.rank} {s.name} ({s.gold}G / {s.total})
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {stateA && stateB && (
                    <>
                      <div className="mt-5 grid grid-cols-2 gap-3">
                        <div className="rounded-xl border border-white/10 bg-[#0b1322] p-3.5">
                          <p className="text-xs font-bold text-[#9baac0]">#{stateA.rank} {stateA.name}</p>
                          <p className="mt-1 font-display text-3xl font-black tabular-nums text-white">{stateA.total}</p>
                          <MedalDots g={stateA.gold} s={stateA.silver} b={stateA.bronze} />
                        </div>
                        <div className="rounded-xl border border-white/10 bg-[#0b1322] p-3.5">
                          <p className="text-xs font-bold text-[#9baac0]">#{stateB.rank} {stateB.name}</p>
                          <p className="mt-1 font-display text-3xl font-black tabular-nums text-white">{stateB.total}</p>
                          <MedalDots g={stateB.gold} s={stateB.silver} b={stateB.bronze} />
                        </div>
                      </div>

                      <div className="mt-5 space-y-2.5">
                        {comparisonRows.map(({ sport, a, b }) => {
                          const maxTotal = Math.max(a.total, b.total, 1);
                          return (
                            <div
                              key={sport.sport_id}
                              className="grid grid-cols-[1fr_110px_1fr] items-center gap-2 rounded-xl border border-white/[0.06] bg-[#0b1322] px-3 py-2.5 text-xs sm:grid-cols-[1fr_160px_1fr] sm:gap-3"
                            >
                              <div className="flex items-center justify-end gap-2">
                                <span className="tabular-nums font-bold text-white">
                                  {a.total} <span className="hidden text-[10px] text-[#f4bd55] sm:inline">({a.gold}G)</span>
                                </span>
                                <div className="h-2.5 w-20 overflow-hidden rounded-full bg-white/10 sm:w-32">
                                  <div
                                    className="ml-auto h-full rounded-full bg-[#f4bd55]"
                                    style={{ width: `${(a.total / maxTotal) * 100}%` }}
                                  />
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  model.pivot("sport",sport.name);
                                  setTab("sports");
                                }}
                                className="truncate text-center font-bold text-[#d5dfeb] hover:text-[#f4bd55]"
                              >
                                {kiygSportEmoji(sport.name)} {sport.name}
                              </button>
                              <div className="flex items-center gap-2">
                                <div className="h-2.5 w-20 overflow-hidden rounded-full bg-white/10 sm:w-32">
                                  <div
                                    className="h-full rounded-full bg-sky-400"
                                    style={{ width: `${(b.total / maxTotal) * 100}%` }}
                                  />
                                </div>
                                <span className="tabular-nums font-bold text-white">
                                  {b.total} <span className="hidden text-[10px] text-sky-300 sm:inline">({b.gold}G)</span>
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>

                {/* Top 8 States × All Sports Compact Matrix */}
                <div className="mt-6">
                  <h3 className="mb-3 text-xs font-black uppercase tracking-[0.18em] text-[#f4bd55]">
                    Top 8 States × Sport Matrix (Total Medals)
                  </h3>
                  <div className="overflow-x-auto rounded-2xl border border-white/12 bg-[#0f192b]">
                    <table className="w-full min-w-[700px] border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-white/10 bg-[#142139] text-[10px] font-black uppercase tracking-wider text-[#9baac0]">
                          <th className="sticky left-0 z-10 bg-[#142139] px-3 py-2.5 text-left">Sport</th>
                          {topMatrixStates.map((st) => (
                            <th key={st.state_id} className="px-2 py-2.5 text-center text-white">
                              {kiygStateBadge(st.name).code}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06]">
                        {tally.sports.map((sp) => (
                          <tr key={sp.sport_id} className="hover:bg-white/[0.04]">
                            <td className="sticky left-0 z-10 bg-[#0f192b] px-3 py-2 font-semibold text-white">
                              {sp.name}
                            </td>
                            {topMatrixStates.map((st) => {
                              const cell = matrixLookup.get(`${st.slug}::${sp.slug}`);
                              return (
                                <td
                                  key={st.state_id}
                                  className={cn(
                                    "px-2 py-2 text-center tabular-nums",
                                    cell?.gold
                                      ? "bg-[#f4bd55]/15 font-extrabold text-[#f4bd55]"
                                      : cell?.total
                                        ? "text-[#d5dfeb]"
                                        : "text-white/20",
                                  )}
                                >
                                  {cell?.total ?? "–"}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            )}

            {/* TOP MULTI-MEDAL ATHLETES STRIP */}
            <section className="mt-10" aria-label="Top multi-medal athletes">
              <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.24em] text-[#f4bd55]">
                    Stars of Telangana 2026
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-white">
                    Top multi-medal athletes
                  </h2>
                </div>
                <p className="text-xs text-[#9baac0]">Tap any athlete to see medal-winning events</p>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {tally.topAthletes.slice(0, 12).map((a) => {
                  const open = expandedAthleteId === a.id;
                  const profile=model.query.data?.find(r=>r.state===a.state_name&&r.athlete===a.athlete_name&&r.profile)?.profile;
                  return (
                    <div key={a.id} className="flex flex-col rounded-2xl border border-white/12 bg-[#111c30] p-4 text-left transition hover:border-[#f4bd55]/60">
                      <div className="flex w-full items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate font-display text-base font-bold text-white">
                            #{a.rank} {profile?<Link href={"/athletes/"+profile}>{a.athlete_name}</Link>:<button onClick={()=>model.change({state:a.state_name,athlete:a.athlete_name},true)}>{a.athlete_name}</button>}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-[#9baac0]">
                            {a.state_name} · {a.sports.join(", ") || a.primary_sport}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-[#f4bd55]/15 px-2.5 py-1 text-xs font-black tabular-nums text-[#f4bd55]">
                          {a.total}
                        </span>
                      </div>
                      <div className="mt-3">
                        <MedalDots g={a.gold} s={a.silver} b={a.bronze} />
                      </div>
                      <button className="mt-3 text-left text-xs text-amber-300" aria-expanded={open} onClick={()=>setExpandedAthleteId(open?null:a.id)}>{open?"Hide results":"Show results"}</button>
                      {open && a.events.length > 0 && (
                        <ul className="mt-3 w-full space-y-1 border-t border-white/10 pt-2.5 text-[11px] text-[#cfd8e6]">
                          {a.events.map((ev, i) => (
                            <li key={`${ev.event_id}-${i}`} className="flex items-center justify-between gap-2">
                              <button className="truncate" onClick={()=>model.change({state:a.state_name,sport:ev.sport_name,event:String(ev.event_id),medal:ev.medal,athlete:a.athlete_name},true)}>{ev.event_name}</button>
                              <span
                                className={cn(
                                  "shrink-0 font-black uppercase",
                                  ev.medal === "gold" && "text-[#f4bd55]",
                                  ev.medal === "silver" && "text-[#d5dfeb]",
                                  ev.medal === "bronze" && "text-[#c98958]",
                                )}
                              >
                                {ev.medal}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* FAQs */}
            {faqs.length > 0 && (
              <section className="mt-10 rounded-2xl border border-white/10 bg-[#0f192b] p-5 sm:p-6" aria-label="Frequently asked questions">
                <p className="text-[10px] font-black uppercase tracking-[0.24em] text-[#f4bd55]">Quick Answers</p>
                <h2 className="mt-1 font-display text-xl font-bold text-white">Khelo India Youth Games 2026 FAQs</h2>
                <dl className="mt-4 space-y-4">
                  {faqs.map(([q, a]) => (
                    <div key={q} className="border-b border-white/[0.06] pb-3 last:border-0 last:pb-0">
                      <dt className="text-sm font-bold text-white">{q}</dt>
                      <dd className="mt-1 text-sm text-[#aebbd0]">{a}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
          </>
        )}

        <p className="mt-8 text-center text-xs text-[#7c8ca3]">
          Official medal data sourced from{" "}
          <a href={KIYG_SOURCE_URL} target="_blank" rel="external noopener noreferrer" className="underline hover:text-[#f4bd55]">
            youth.kheloindia.gov.in/medal-tally
          </a>
          . Rankings follow Gold → Silver → Bronze order; ties share rank.
        </p>
      </div>


    </div>
  );
}
