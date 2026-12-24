import React from "react";
import { PARA_COUNTS } from "../data/medals-canonical";

export interface ParaResults {
  table: { rank: number; nation: string; gold: number; silver: number; bronze: number; total: number }[];
  topAthletes: { name: string; sport: string; event: string; medal: string; profileSlug?: string | null }[];
}

const DEFAULT_APG_TABLE: ParaResults["table"] = [
  { rank: 1, nation: "China", gold: 207, silver: 117, bronze: 111, total: 435 },
  { rank: 2, nation: "Japan", gold: 64, silver: 60, bronze: 62, total: 186 },
  { rank: 3, nation: "Uzbekistan", gold: 45, silver: 49, bronze: 51, total: 145 },
  { rank: 4, nation: "India", ...PARA_COUNTS[0].split },
];

const DEFAULT_APG_ATHLETES: ParaResults["topAthletes"] = [
  { name: "Sheetal Devi", sport: "Para Archery", medal: "2 Gold, 1 Silver", event: "Compound Open" },
  { name: "Sumit Antil", sport: "Para Athletics", medal: "Gold", event: "Javelin F64" },
  { name: "Sundar Singh Gurjar", sport: "Para Athletics", medal: "Gold", event: "Javelin F46" },
  { name: "Pramod Bhagat", sport: "Para Badminton", medal: "Gold", event: "Singles SL3" },
  { name: "Bhavina Patel", sport: "Para Table Tennis", medal: "Bronze", event: "Class 4 Singles" },
];

const EXPLORE_LINKS: { href: string; kicker: string; title: string; subtitle: string }[] = [
  {
    href: "/para",
    kicker: "Para Hub",
    title: "India Para Sports Hub",
    subtitle: "Paralympic record, classification guide & Paris 2024 medallists",
  },
  {
    href: "/events/khelo-india-para-games-2026",
    kicker: "National Event",
    title: "Khelo India Para Games 2026",
    subtitle: "Official status, New Delhi venues, disciplines & schedule",
  },
  {
    href: "/medals",
    kicker: "All-Time Archive",
    title: "India’s Medal Legacy",
    subtitle: "1,507 Olympic, Asian & Commonwealth Games medals since 1900",
  },
  {
    href: "/facilities",
    kicker: "Train in India",
    title: "SAI & Khelo India Centres",
    subtitle: "Open SAI NCOEs, academies & para-sport training facilities",
  },
];

function medalBadgeClass(medal: string): string {
  const m = medal.toLowerCase();
  if (m.includes("gold")) {
    return "bg-amber-500/15 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300";
  }
  if (m.includes("silver")) {
    return "bg-slate-400/20 text-slate-700 dark:bg-slate-300/15 dark:text-slate-200";
  }
  return "bg-orange-600/15 text-orange-800 dark:bg-orange-400/15 dark:text-orange-300";
}

export function AsianParaResults({
  results,
  resolveAthleteHref,
}: {
  results?: ParaResults;
  resolveAthleteHref?: (name: string, slug?: string | null) => string | undefined;
}) {
  const rows = results?.table?.length ? results.table : DEFAULT_APG_TABLE;
  const athletes = results?.topAthletes?.length ? results.topAthletes : DEFAULT_APG_ATHLETES;
  const indiaRow = rows.find((r) => r.nation.toLowerCase() === "india") ?? {
    rank: 4,
    nation: "India",
    ...PARA_COUNTS[0].split,
  };
  const hangzhouTotal = PARA_COUNTS[1]?.split.total ?? 111;
  const improvement = indiaRow.total - hangzhouTotal;

  return (
    <div className="space-y-8" data-testid="apg-results-shell">
      {/* KPI Stat Cards */}
      <section aria-label="India Asian Para Games 2026 summary stats">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="min-w-0 rounded-2xl bg-card p-4 shadow-[0_6px_22px_rgba(8,19,43,0.06)] dark:shadow-[0_6px_22px_rgba(0,0,0,0.3)] sm:p-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Total Medals</p>
            <p className="mt-1.5 font-display text-3xl font-bold tabular-nums text-foreground sm:text-4xl">{indiaRow.total}</p>
            <p className="mt-1 text-xs text-muted-foreground">India&apos;s highest APG haul</p>
          </div>

          <div className="min-w-0 rounded-2xl bg-card p-4 shadow-[0_6px_22px_rgba(8,19,43,0.06)] dark:shadow-[0_6px_22px_rgba(0,0,0,0.3)] sm:p-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Medal Split</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-display text-xl font-bold tabular-nums sm:text-2xl">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-gold" aria-hidden="true" />
                {indiaRow.gold}G
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-silver" aria-hidden="true" />
                {indiaRow.silver}S
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-bronze" aria-hidden="true" />
                {indiaRow.bronze}B
              </span>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              {indiaRow.gold} Gold · {indiaRow.silver} Silver · {indiaRow.bronze} Bronze
            </p>
          </div>

          <div className="min-w-0 rounded-2xl bg-card p-4 shadow-[0_6px_22px_rgba(8,19,43,0.06)] dark:shadow-[0_6px_22px_rgba(0,0,0,0.3)] sm:p-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Overall Finish</p>
            <p className="mt-1.5 font-display text-3xl font-bold tabular-nums text-foreground sm:text-4xl">
              {indiaRow.rank === 4 ? "4th" : `#${indiaRow.rank}`} <span className="text-base font-semibold text-muted-foreground">in Asia</span>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">Behind China, Japan &amp; Uzbekistan</p>
          </div>

          <div className="min-w-0 rounded-2xl bg-card p-4 shadow-[0_6px_22px_rgba(8,19,43,0.06)] dark:shadow-[0_6px_22px_rgba(0,0,0,0.3)] sm:p-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Vs Hangzhou 2022</p>
            <p className="mt-1.5 font-display text-3xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400 sm:text-4xl">
              {improvement >= 0 ? `+${improvement}` : improvement}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {indiaRow.total} vs {hangzhouTotal} medals at Hangzhou
            </p>
          </div>
        </div>
      </section>

      {/* Card-Wrapped Responsive Standings Table */}
      <section
        id="standings"
        aria-label="Asian Para Games 2026 final standings"
        className="rounded-2xl bg-card p-4 shadow-[0_8px_28px_rgba(8,19,43,0.06)] dark:shadow-[0_8px_28px_rgba(0,0,0,0.32)] sm:p-6"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">Aichi-Nagoya 2026 · Top Nations</p>
            <h2 className="mt-1 font-display text-xl font-bold text-foreground sm:text-2xl">
              Asian Para Games 2026 final standings
            </h2>
          </div>
          <span className="inline-flex w-fit items-center rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">
            18–24 Oct 2026 · Japan
          </span>
        </div>

        <div className="mt-4 overflow-x-auto rounded-xl bg-muted/40">
          <table className="w-full min-w-[460px] text-left text-sm" data-testid="apg-standings-table">
            <thead>
              <tr className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
                <th scope="col" className="px-4 py-3">Rank</th>
                <th scope="col" className="px-4 py-3">Nation</th>
                <th scope="col" className="px-4 py-3 text-right">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-gold" aria-hidden="true" />
                    Gold
                  </span>
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-silver" aria-hidden="true" />
                    Silver
                  </span>
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-bronze" aria-hidden="true" />
                    Bronze
                  </span>
                </th>
                <th scope="col" className="px-4 py-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const isIndia = row.nation.toLowerCase() === "india";
                return (
                  <tr
                    key={row.nation}
                    className={
                      isIndia
                        ? "mi-india-row bg-primary/10 font-bold text-foreground"
                        : "odd:bg-background/40 text-foreground"
                    }
                  >
                    <td className="px-4 py-3 tabular-nums">{row.rank}</td>
                    <td className="px-4 py-3 font-semibold">{row.nation}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{row.gold}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{row.silver}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{row.bronze}</td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums">{row.total}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Styled Indian Medallist Cards */}
      <section aria-label="Indian medallists at Asian Para Games 2026">
        <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">Champions Spotlight</p>
            <h2 className="mt-1 font-display text-xl font-bold text-foreground sm:text-2xl">Indian medallists</h2>
          </div>
          <p className="text-xs text-muted-foreground">{athletes.length} standout Indian performers featured</p>
        </div>

        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3" data-testid="apg-medallist-cards">
          {athletes.map((a) => {
            const href = resolveAthleteHref?.(a.name, a.profileSlug);
            return (
              <li
                key={a.name + a.event}
                className="flex min-w-0 flex-col justify-between gap-3 rounded-2xl bg-card p-4 shadow-[0_6px_22px_rgba(8,19,43,0.06)] dark:shadow-[0_6px_22px_rgba(0,0,0,0.3)]"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-primary">{a.sport}</p>
                  <h3 className="mt-1 font-display text-lg font-bold leading-snug text-foreground">
                    {href ? (
                      <a href={href} className="hover:text-primary hover:underline">
                        {a.name}
                      </a>
                    ) : (
                      a.name
                    )}
                  </h3>
                  <p className="mt-0.5 text-sm text-muted-foreground">{a.event}</p>
                </div>
                <span
                  className={`inline-flex w-fit items-center rounded-full px-3 py-1 text-xs font-bold ${medalBadgeClass(a.medal)}`}
                >
                  {a.medal}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Explore More Card Grid */}
      <section aria-label="Explore more para and India sports hubs">
        <div className="mb-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">Explore More</p>
          <h2 className="mt-1 font-display text-xl font-bold text-foreground sm:text-2xl">
            More Para &amp; India Sports Hubs
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="apg-explore-more">
          {EXPLORE_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="group flex min-h-[44px] min-w-0 flex-col justify-between gap-2 rounded-2xl bg-card p-4 shadow-[0_6px_22px_rgba(8,19,43,0.06)] transition hover:-translate-y-0.5 hover:shadow-md dark:shadow-[0_6px_22px_rgba(0,0,0,0.3)]"
            >
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-primary">{item.kicker}</p>
                <p className="mt-1 font-display text-base font-bold leading-snug text-foreground group-hover:text-primary">
                  {item.title}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{item.subtitle}</p>
              </div>
              <span className="mt-1 text-xs font-bold text-primary">Open →</span>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
