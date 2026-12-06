import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "wouter";
import { ArrowRight, Download, ExternalLink, Search } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import {
  OLY, CWG, ASIAN, sumEditions, total, isPlayed, type Edition, OLY_MEDALS, OLY_SPORTS, CWG_SPORTS, ASIAN_SPORTS_2026, OLY_MILESTONES, CWG_MILESTONES, ASIAN_MILESTONES,
  OLY_STARS, CWG_STARS, MEDAL_SOURCES, IMG, TALLY_ALL_ASIAN, MEDAL_LABEL, type MedalCode, PEOPLE, UPDATED,
} from "@/data";
import { Container, Kicker, SectionHead, MedalTriplet, MedalDot, CountUp, PageHero, Reveal, StackBar, Tabs } from "@/components/site";
import { EditionChart, EditionSheet, EditionStrip, SportBars, ord } from "@/components/charts";
import { TallyHub, TallyExplainerSlot } from "@/components/tally-hub";
import { GamesJourney } from "@/components/games-journey";
import { API_BASE } from "@/lib/queryClient";
import NotFound from "./not-found";
import { cn } from "@/lib/utils";

type G = "oly" | "cwg" | "asian";
const META: Record<G, { name: string; slug: string; data: Edition[]; img: string; sports: { rows: [string, number, number, number][]; label: string }; milestones?: [string, string, string][] }> = {
  oly: { name: "Olympic Games", slug: "olympics", data: OLY, img: IMG.hockey, sports: { rows: OLY_SPORTS, label: "All Olympic medals by sport" }, milestones: OLY_MILESTONES },
  cwg: { name: "Commonwealth Games", slug: "commonwealth", data: CWG, img: IMG.weightlifting, sports: { rows: CWG_SPORTS, label: "All Commonwealth medals by sport" }, milestones: CWG_MILESTONES },
  asian: { name: "Asian Games", slug: "asian-games", data: ASIAN, img: IMG.cricket, sports: { rows: ASIAN_SPORTS_2026, label: "Aichi-Nagoya 2026 medals by sport" }, milestones: ASIAN_MILESTONES },
};
const bySlug = (s: string) => (Object.keys(META) as G[]).find(k => META[k].slug === s);

/* Milestone athletes (B29): the milestone's named athlete, resolved through
   PEOPLE exactly like the GREATS list and the medallist explorer, so a link
   renders only when the profile exists. P. T. Usha and Milkha Singh light up
   once their profiles land (sibling agent, this wave; Phase 10 to confirm). */
const MILESTONE_ATHLETE: Record<G, Record<string, string>> = {
  oly: { "1900": "Norman Pritchard", "1952": "KD Jadhav", "2000": "Karnam Malleswari", "2008": "Abhinav Bindra", "2012": "Sushil Kumar", "2016–20": "PV Sindhu", "2020": "Neeraj Chopra", "2024": "Manu Bhaker" },
  cwg: { "1958": "Milkha Singh", "2026": "Mirabai Chanu" },
  asian: { "1951": "Sachin Nag", "1958": "Milkha Singh", "1970": "Kamaljeet Sandhu", "1982": "MD Valsamma", "1986": "P. T. Usha", "1998": "Dhanraj Pillay", "2018": "Neeraj Chopra" },
};
const milestoneProfile = (g: G, y: string) => {
  const n = MILESTONE_ATHLETE[g]?.[y];
  return n ? PEOPLE.find(p => p.name.toLowerCase() === n.toLowerCase()) : undefined;
};
const MilestoneProfileLink = ({ g, y }: { g: G; y: string }) => {
  const p = milestoneProfile(g, y);
  if (!p) return null;
  return <Link href={`/athletes/${p.slug}`} className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-orange-400 hover:underline">{p.name}’s profile<ArrowRight className="h-3.5 w-3.5" /></Link>;
};

const Exports = ({ sets }: { sets: [string, string][] }) => (
  <div className="flex flex-wrap gap-2">
    {sets.map(([name, label]) => (
      <a key={name} href={`${API_BASE}/api/export/${name}.csv`} target="_blank" rel="noopener noreferrer" data-testid={`link-export-${name}`}
        className="inline-flex h-9 items-center gap-2 rounded-full border border-border px-4 text-sm font-bold text-white hover:border-primary hover:text-primary"><Download className="h-4 w-4" />{label}</a>
    ))}
  </div>
);

export function MedalsOverview() {
  /* v1.4.175 — white-stripe rule: the /medals pages get their own
     page-scoped body class (tone #0c1226, index.css), so the gap above
     the footer is dark in both themes. */
  useEffect(() => {
    document.body.classList.add("medals-page");
    return () => {
      document.body.classList.remove("medals-page");
    };
  }, []);
  const { data: overviewData, isLoading } = useQuery<{
    total_medals: number;
    telemetry_source: string;
    updated_at: string;
    overview: {
      key: G;
      name: string;
      slug: string;
      gold: number;
      silver: number;
      bronze: number;
      total: number;
      sub: string;
    }[];
  }>({
    queryKey: ["/api/medals/overview"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/medals/overview");
      return res.json();
    },
    staleTime: 60000,
  });

  const rows: [G, { g: number; s: number; b: number }, string][] = useMemo(() => {
    if (overviewData?.overview?.length) {
      return overviewData.overview.map(item => [
        item.key,
        { g: item.gold, s: item.silver, b: item.bronze },
        item.sub,
      ]);
    }
    return [
      ["oly", sumEditions(OLY), "Since Paris 1900, all at the Summer Games"],
      ["asian", { g: TALLY_ALL_ASIAN[2], s: TALLY_ALL_ASIAN[3], b: TALLY_ALL_ASIAN[4] }, `All-time since 1951, ranked ${TALLY_ALL_ASIAN[0]}`],
      ["cwg", sumEditions(CWG), "19 Games since 1934, fourth all-time"],
    ];
  }, [overviewData]);

  const all = overviewData?.total_medals ?? rows.reduce((t, [, m]) => t + total(m), 0);
  // Tally hub totals, keyed so the hub can never drift from the
  // published tally (1,507 = 41 Olympics + 864 Asian Games + 602
  // Commonwealth Games).
  const tallyTotals = useMemo(() => {
    const byKey = Object.fromEntries(rows.map(([k, m]) => [k, total(m)])) as Record<G, number>;
    return { oly: byKey.oly ?? 0, asian: byKey.asian ?? 0, cwg: byKey.cwg ?? 0, total: all };
  }, [rows, all]);
  const timeline = [...OLY_MILESTONES.map(m => [...m, "Olympics"]), ...CWG_MILESTONES.map(m => [...m, "Commonwealth"]), ...ASIAN_MILESTONES.map(m => [...m, "Asian Games"])].sort((a, b) => a[0].localeCompare(b[0]));
  return (
    <>
      <PageHero kicker="Medal history" title={<>India's medal record, <span className="text-saffron">in full.</span></>} img={IMG.crowd}
        dek={<>{all.toLocaleString("en-IN")} medals across the Olympics, Asian Games and Commonwealth Games. Pick a Games to explore every edition.</>} />
      <Container className="-mt-10 relative z-10">
        {isLoading ? (
          <div className="rounded-2xl border-none bg-[var(--mi-surface-dark)] p-8 text-center text-slate-400">
            <p className="font-semibold text-white">Live telemetry updating...</p>
            <p className="mt-1 text-xs">Syncing medal databases from official international federations.</p>
          </div>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-3">
              {rows.map(([k, m, sub], i) => (
                <Link key={k} href={`/medals/${META[k].slug}`} data-testid={`card-games-${k}`} className="group rounded-2xl border-none bg-[var(--mi-surface-dark)] hover:bg-[#131926] p-6 text-slate-100 shadow-xl shadow-black/5 transition hover:-translate-y-0.5">
                  <p className="font-bold">{META[k].name}</p>
                  <p className="mt-2 font-display text-6xl font-semibold leading-none"><CountUp to={total(m)} /></p>
                  <p className="mt-1 text-sm text-slate-400">{sub}</p>
                  <StackBar g={m.g} s={m.s} b={m.b} className="mt-5" delayMs={i * 130} />
                  <MedalTriplet g={m.g} s={m.s} b={m.b} size="sm" className="mt-3" />
                  <span className="mt-5 inline-flex items-center gap-1 text-sm font-bold text-orange-400">Explore every edition<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></span>
                </Link>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5 font-medium">
                <span className="h-2 w-2 rounded-full bg-indgreen animate-pulse" />
                Source: {overviewData?.telemetry_source ?? "International Olympic Committee (IOC) & Olympic Council of Asia (OCA)"}
              </span>
              <span className="rounded bg-muted px-2 py-0.5 font-mono text-[11px]">Real-time Telemetry Active</span>
            </div>
            {/* Tally hub (FIFA-7, FIFA-8, F1-11): movement / next update,
                the where-the-medals-come-from chart, and the tally
                explainer slot (hidden until the Desk publishes one). */}
            <TallyHub totals={tallyTotals} />
            <TallyExplainerSlot />
          </>
        )}
      </Container>
      {/* v1.4.175 — Games journey: the scroll-drawn timeline of India's
          Games, between the tally hub and the Milestones list. */}
      <Container className="py-16 md:py-24">
        <GamesJourney />
      </Container>
      <Container className="py-16 md:py-24">
        <SectionHead kicker="Timeline" title="Milestones that shaped Indian sport" />
        <ol className="relative space-y-0 border-l-2 border-border pl-6 md:ml-24">
          {timeline.map(([y, h, t, g], i) => (
            <Reveal key={i}><li className="relative pb-8">
              <span className={cn("absolute -left-[33px] top-1.5 h-4 w-4 rounded-full border-4 border-background", g === "Olympics" ? "bg-indgreen" : g === "Asian Games" ? "bg-saffron" : "bg-[hsl(226_80%_60%)]")} />
              <span className="font-display text-xl font-semibold text-primary md:absolute md:-left-[7.5rem] md:top-0 md:w-20 md:text-right">{y}</span>
              <p className="font-bold">{h} <span className="ml-1 rounded-full bg-muted px-2 py-0.5 text-xs font-bold text-muted-foreground">{g}</span></p>
              <p className="mt-1 max-w-2xl text-muted-foreground">{t}</p><MilestoneProfileLink g={g === "Olympics" ? "oly" : g === "Asian Games" ? "asian" : "cwg"} y={y} />
            </li></Reveal>
          ))}
        </ol>
      </Container>
    </>
  );
}

import { PaginationControl } from "@/components/pagination-control";

function MedallistExplorer() {
  const [q, setQ] = useState(""); const [m, setM] = useState<"all" | MedalCode>("all"); const [sp, setSp] = useState("all");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 20;

  const sports = [...new Set(OLY_MEDALS.map(x => x.sp))].sort();
  const list = useMemo(() => OLY_MEDALS.filter(x => (m === "all" || x.m === m) && (sp === "all" || x.sp === sp) && (!q || `${x.n} ${x.ev} ${x.y}`.toLowerCase().includes(q.toLowerCase()))).sort((a, b) => b.y - a.y), [q, m, sp]);
  const slug = (n: string) => PEOPLE.find(p => p.name.toLowerCase() === n.toLowerCase())?.slug;

  const paginatedList = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return list.slice(start, start + PAGE_SIZE);
  }, [list, page]);

  const handleFilter = (setter: (v: any) => void) => (val: any) => {
    setter(val);
    setPage(1);
  };

  return (
    <div>
      <div className="flex flex-col gap-3 md:flex-row">
        <label className="relative flex-1"><span className="sr-only">Search medallists</span><Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={e => { setQ(e.target.value); setPage(1); }} placeholder="Search a name, event or year" data-testid="input-medallist-search" className="h-11 w-full rounded-full border-none bg-[#131926] text-slate-200 pl-11 pr-4 outline-none focus:ring-0 placeholder:text-slate-400" /></label>
        <select value={sp} onChange={e => handleFilter(setSp)(e.target.value)} data-testid="select-medallist-sport" aria-label="Sport" className="h-11 rounded-full border-none bg-[#131926] text-slate-200 px-4 font-bold outline-none cursor-pointer">
          <option value="all" className="bg-[var(--mi-surface-dark)] text-slate-200">All sports</option>{sports.map(s => <option key={s} value={s} className="bg-[var(--mi-surface-dark)] text-slate-200">{s}</option>)}</select>
        <div className="flex rounded-full border-none bg-[#131926] p-1" role="radiogroup" aria-label="Medal">
          {(["all", "G", "S", "B"] as const).map(k => <button key={k} role="radio" aria-checked={m === k} onClick={() => handleFilter(setM)(k)} data-testid={`filter-medal-${k}`} className={cn("flex items-center gap-1.5 rounded-full px-3 text-sm font-bold border-none transition-colors", m === k ? "bg-[#c2410c] text-white" : "text-slate-400 hover:text-white")}>{k !== "all" && <MedalDot m={k} className="ring-0" />}{k === "all" ? "All" : MEDAL_LABEL[k]}</button>)}
        </div>
      </div>
      <p className="mt-4 text-sm text-muted-foreground" aria-live="polite">{list.length} of {OLY_MEDALS.length} medals</p>
      {list.length === 0 ? <p className="mt-4 rounded-xl border-none bg-[var(--mi-surface-dark)] p-8 text-center text-slate-400">No medals match. Clear the search or pick another sport.</p> : (
        <>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {paginatedList.map((x, i) => { const s = slug(x.n); return (
              <li key={i} className="flex gap-3 rounded-xl border-none bg-[var(--mi-surface-dark)] hover:bg-[#131926] p-4 transition-colors">
                <span className="flex w-14 shrink-0 flex-col items-center"><MedalDot m={x.m} className="h-5 w-5" /><span className="mt-1.5 font-display text-lg font-semibold text-white tnum">{x.y}</span></span>
                <div className="min-w-0">{s ? <Link href={`/athletes/${s}`} className="font-bold text-white hover:text-primary">{x.n}</Link> : <p className="font-bold text-white">{x.n}</p>}
                  <p className="text-sm text-slate-400">{x.sp} · {x.ev}</p><p className="text-xs text-slate-400">{x.d}</p></div>
              </li>); })}
          </ul>
          <PaginationControl
            page={page}
            setPage={setPage}
            pageSize={PAGE_SIZE}
            totalItems={list.length}
            label="Olympic medals"
          />
        </>
      )}
    </div>
  );
}

function EditionsTable({ data, onPick }: { data: Edition[]; onPick: (e: Edition) => void }) {
  const rows = [...data].reverse();
  return (
    <div className="overflow-x-auto rounded-lg" data-testid="editions-table">
      <table className="w-full min-w-[620px] text-sm">
        <thead className="bg-muted/30 text-left text-xs uppercase tracking-[0.1em] text-muted-foreground"><tr><th className="sticky left-0 bg-background p-3">Games</th><th className="p-3 text-right">Gold</th><th className="p-3 text-right">Silver</th><th className="p-3 text-right">Bronze</th><th className="p-3 text-right">Total</th><th className="p-3 text-right">Rank</th><th className="w-48 p-3 text-left">Split</th></tr></thead>
        <tbody>
            {rows.map(e => (
              <tr key={e.y} onClick={() => isPlayed(e) && onPick(e)} className={cn("tnum", isPlayed(e) ? "cursor-pointer hover:bg-muted/60" : "text-muted-foreground")} data-testid={`row-edition-${e.y}`}>
                <td className="sticky left-0 bg-background p-3"><b>{e.y}</b> <span className="text-muted-foreground">{e.host}</span></td>
                {e.dnp ? <td colSpan={5} className="p-3 text-right italic">Did not take part</td> : e.upcoming ? <td colSpan={5} className="p-3 text-right italic">Upcoming</td> : <>
                  <td className="p-3 text-right">{e.g}</td><td className="p-3 text-right">{e.s}</td><td className="p-3 text-right">{e.b}</td><td className="p-3 text-right font-bold">{total(e)}</td><td className="p-3 text-right">{e.rank ? ord(String(e.rank)) : "–"}</td></>}
                <td className="p-3">{isPlayed(e) && <StackBar g={e.g} s={e.s} b={e.b} max={Math.max(...data.filter(isPlayed).map(total))} />}</td>
              </tr>
            ))}
          </tbody>
      </table>
    </div>
  );
}

export function MedalsGames() {
  /* v1.4.175 — white-stripe rule: see MedalsOverview. */
  useEffect(() => {
    document.body.classList.add("medals-page");
    return () => {
      document.body.classList.remove("medals-page");
    };
  }, []);
  const { games } = useParams<{ games: string }>();
  const k = bySlug(games);
  const [pick, setPick] = useState<Edition | null>(null);
  const [view, setView] = useState<"chart" | "table">("chart");

  const { data: historyData, isLoading: historyLoading } = useQuery<{
    games_type: string;
    count: number;
    telemetry_source: string;
    updated_at: string;
    editions: Edition[];
  }>({
    queryKey: ["/api/medals/history", k],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/medals/history/${k}`);
      return res.json();
    },
    enabled: !!k,
    staleTime: 60000,
  });

  if (!k) return <NotFound />;
  const M = META[k];
  // The live API can return `rank` as a number while the shared components
  // expect the string form used by the bundled data. Normalise once here so
  // EditionStrip/EditionChart/EditionsTable never receive a numeric rank and
  // crash the page.
  const editionsData: Edition[] = (historyData?.editions?.length ? historyData.editions : M.data)
    .map(e => ({ ...e, rank: e.rank == null ? e.rank : String(e.rank) }));
  const s = k === "asian" && !historyData?.editions?.length ? { g: TALLY_ALL_ASIAN[2], s: TALLY_ALL_ASIAN[3], b: TALLY_ALL_ASIAN[4] } : sumEditions(editionsData);
  const played = editionsData.filter(isPlayed);
  const best = played.length > 0 ? played.reduce((a, b) => (total(b) > total(a) ? b : a)) : { host: "N/A", y: 2024, g: 0, s: 0, b: 0, rank: 0 };
  const topSport = [...M.sports.rows].sort((a, b) => (b[1] + b[2] + b[3]) - (a[1] + a[2] + a[3]))[0];
  const last = played.length > 0 ? played[played.length - 1] : best;
  const stars = k === "oly" ? OLY_STARS.map(r => ({ n: r[0], sp: r[1], t: r[2] })) : k === "cwg" ? CWG_STARS.map(r => ({ n: r[0], sp: r[1], t: r[2] })) : [];
  const exportSets: [string, string][] = k === "oly" ? [["india-olympic-editions", "Editions CSV"], ["india-olympic-medals", "All 41 medals CSV"]] : k === "cwg" ? [["india-commonwealth-editions", "Editions CSV"]] : [["asian-games-editions", "Editions CSV"], ["asian-games-2026-medal-table", "2026 medal table CSV"]];
  const otherKeys = (Object.keys(META) as G[]).filter(x => x !== k);
  return (
    <>
      <PageHero kicker={`India at the ${M.name}`} img={M.img} accent={k === "oly" ? "hsl(var(--indgreen))" : k === "cwg" ? "hsl(226 80% 60%)" : undefined}
        title={<><CountUp to={total(s)} /> medals.</>}
        dek={k === "oly" ? "Ten golds, ten silvers and 21 bronzes, from Norman Pritchard in 1900 to Paris 2024." : k === "cwg" ? "India's 602 medals rank fourth all-time, behind Australia, England and Canada." : `India rank ${TALLY_ALL_ASIAN[0]} on the all-time Asian Games table with medals won across all 20 editions since New Delhi 1951.`}>
        <MedalTriplet g={s.g} s={s.s} b={s.b} size="lg" className="mt-8 text-paper" />
      </PageHero>

      <div className="sticky top-[67px] z-30 border-b border-border bg-background/90 backdrop-blur-xl">
        <Container className="flex items-center gap-2 overflow-x-auto py-2 no-scrollbar">
          <Link href="/medals" className="shrink-0 rounded-full px-3 py-1.5 text-sm font-bold text-muted-foreground hover:text-foreground">Overview</Link>
          {(Object.keys(META) as G[]).map(x => <Link key={x} href={`/medals/${META[x].slug}`} data-testid={`subnav-${x}`} className={cn("shrink-0 rounded-full px-3 py-1.5 text-sm font-bold", x === k ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground")}>{META[x].name}</Link>)}
        </Container>
      </div>

      <Container className="py-12 md:py-16">
        <div className="grid grid-cols-2 gap-2 overflow-hidden rounded-2xl border-none bg-transparent md:grid-cols-4">
          {[["Best Games", `${best.host.split(",")[0]} ${best.y}`, `${total(best)} medals`], [k === "asian" ? "Top sport in 2026" : "Top sport", topSport[0], `${topSport[1] + topSport[2] + topSport[3]} medals, ${topSport[1]} gold`], ["Latest", `${last.host.split(",")[0]} ${last.y}`, `${total(last)} medals${last.rank ? `, ${ord(String(last.rank))}` : ""}`], ["Games attended", String(played.length), k === "asian" ? `all ${played.length} editions since 1951` : `of ${editionsData.filter(e => !e.upcoming).length} held`]].map(([a, b, c]) => (
            <div key={a} className="bg-[var(--mi-surface-dark)] rounded-xl p-5 border-none"><p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-400">{a}</p><p className="mt-2 font-display text-2xl font-semibold leading-tight text-white">{b}</p><p className="text-sm text-slate-400">{c}</p></div>
          ))}
        </div>
      </Container>


      {/* v1.4.158: wrap-up story banner — Asian Games and Commonwealth
          Games only (k !== "oly"). The story pages are edition stories,
          not the medal-history tables on this page. */}
      {k !== "oly" && (
        <Container className="pb-4">
          <div className="liquid-glass-card flex flex-col gap-4 rounded-2xl p-6 md:flex-row md:items-center md:justify-between" data-testid="medals-story-banner">
            <div>
              <Kicker className="text-gold-ink">{k === "cwg" ? "Glasgow 2026" : "Aichi-Nagoya 2026"}</Kicker>
              <p className="mt-2 font-display text-2xl font-semibold leading-tight text-white">{k === "cwg" ? "39 medals from the leanest Games in decades — and boxing's perfect day." : "85 medals, and a campaign carried by the archers, the boxers and the team sports."}</p>
              <p className="mt-1 text-sm text-slate-300">{k === "cwg" ? "The wrap-up story: how it began, the defining days, the final tally and what it means next — with the full 39-name medallist list." : "The wrap-up story: how it began, the defining days, the final tally and what it means next — with the full 85-name medallist list."}</p>
            </div>
            <Link href={k === "cwg" ? "/games/commonwealth-games/glasgow-2026" : "/games/asian-games/aichi-nagoya-2026"} className="liquid-glass-btn-primary shrink-0">Read the wrap-up story →</Link>
          </div>
        </Container>
      )}

      <Container>
        <SectionHead kicker="Edition by edition" title="Every Games, one view" dek="Hover a column for the haul. Click any Games for its details." action={<Tabs tabs={[["chart", "Chart"], ["table", "Table"]]} value={view} onChange={setView} className="border-0" />} />
        {historyLoading ? (
          <div className="rounded-2xl border-none bg-[var(--mi-surface-dark)] p-8 text-center text-slate-400">
            <p className="font-semibold text-white">Live telemetry updating...</p>
            <p className="mt-1 text-xs">Syncing editions from database.</p>
          </div>
        ) : view === "chart" ? (
          <div className="rounded-2xl border-none bg-[var(--mi-surface-dark)] p-4 md:p-6"><EditionChart data={editionsData} games={k} onPick={setPick} height={340} /></div>
        ) : (
          <EditionsTable data={editionsData} onPick={setPick} />
        )}
        <div className="mt-8"><EditionStrip data={editionsData} onPick={setPick} active={pick?.y} /></div>
      </Container>

      <Container className="grid gap-16 py-16 md:py-24 lg:grid-cols-[1.2fr_1fr]">
        <div><SectionHead kicker="Sports" title={M.sports.label} /><SportBars rows={M.sports.rows} limit={10} testid={`sports-${k}`} /></div>
        {stars.length > 0 ? <div><SectionHead kicker="Greats" title="India's standout performers" />
          <ul className="space-y-1">{stars.map(st => { const p = PEOPLE.find(x => x.name.toLowerCase() === st.n.toLowerCase()); return (
            <li key={st.n} className="py-4">{p ? <Link href={`/athletes/${p.slug}`} className="font-bold hover:text-primary">{st.n}</Link> : <p className="font-bold">{st.n}</p>}<p className="text-sm text-muted-foreground">{st.sp} · {st.t}</p></li>); })}</ul></div>
          : <div className="rounded-lg bg-ink p-8 text-paper"><Kicker className="text-paper/70">Aichi-Nagoya 2026</Kicker><p className="mt-3 font-display text-3xl font-semibold">India's second-best Asian Games, with golds in cricket and hockey for both men and women.</p></div>}
      </Container>

      {M.milestones && <Container className="pb-16">
        <SectionHead kicker="Milestones" title="Moments that defined the record" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{M.milestones.map(([y, h, t]) => (
          <div key={y + h} className="rounded-xl border-none bg-[var(--mi-surface-dark)] p-5"><p className="font-display text-3xl font-semibold text-orange-400 tnum">{y}</p><p className="mt-2 font-bold text-white">{h}</p><p className="mt-1 text-sm text-slate-400">{t}</p><MilestoneProfileLink g={k} y={y} /></div>
        ))}</div>
      </Container>}

      {k === "oly" && <Container className="pb-16"><SectionHead kicker="All 41" title="Every Indian Olympic medal" /><MedallistExplorer /></Container>}

      <Container className="pb-8">
        <div className="flex flex-col gap-6 rounded-2xl border-none bg-[var(--mi-surface-dark)] p-6 md:flex-row md:items-center md:justify-between">
          <div><p className="font-bold text-white">Download the data</p><p className="text-sm text-slate-400">Medal history is archival and is updated when a Games concludes. India's totals are verified against official tallies; other nations' splits in fallback tables are provisional until independently verified. Free to use with credit to the original sources.</p></div>
          <Exports sets={exportSets} />
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <div><p className="mb-2 text-sm font-bold">Sources</p><ul className="space-y-1.5">{MEDAL_SOURCES.map(([l, u]) => <li key={u}><a href={u} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary">{l}<ExternalLink className="h-3 w-3" /></a></li>)}</ul></div>
          <div><p className="mb-2 text-sm font-bold">Compare</p><div className="flex flex-wrap gap-2">{otherKeys.map(x => <Link key={x} href={`/medals/${META[x].slug}`} className="inline-flex h-9 items-center gap-1 rounded-full border border-border px-4 text-sm font-bold hover:border-primary">{META[x].name}<ArrowRight className="h-3.5 w-3.5" /></Link>)}</div></div>
        </div>
      </Container>
      <EditionSheet edition={pick} games={k} onClose={() => setPick(null)} />
    </>
  );
}
