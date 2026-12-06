/**
 * Insights — "2026–27 IN NUMBERS" (the preview's Insights, exact port).
 * A set of chart cards: orange month bars (150px), green top-state bars,
 * blue top-sport bars, green/blue stacked verification and season-status
 * bars, and a maroon heatmap table (states × months, darker maroon =
 * more events; v1.4.132 — Aman asked for maroon shades, and for the
 * same 2026/2027 year toggle the month chart has, so the heatmap shows
 * one year — 12 months — at a time). All computed from the verified
 * events, with the reconciliation note that explains why the totals
 * differ (on the 389-event directory: monthly 371, state 348, heatmap
 * 342 — never 389, and the note says why). The bars and heatmap span
 * every directory year in the data (v1.4.20: 24 slots once the 2027
 * rows land), and the denominators are displayed from the numbers
 * insightsNumbers() computes — never hard-coded. No numbers are
 * invented; every figure comes from the data.
 *
 * v1.4.128 removed this section from the /events page (the redesign
 * replaced the page); v1.4.130 restores it — Aman: "Retain all 4" —
 * parked BELOW the Insights strip at the bottom of the page, restyled
 * for the redesign's dark theme (hub tokens: --eh-panel cards,
 * --eh-text, --eh-muted, gold accent #e8a83e month bars, green state
 * bars, blue sport bars, maroon heatmap). Same charts, same year
 * pagination, same reconciliation note, same numbers. State AND sport
 * names are plain text (hub links shelved in v1.4.60 — none
 * reintroduced).
 */
import React, { useState } from "react";
import { type DirectoryEventInput, insightsNumbers, liveStatus } from "@shared/events-directory";

const cardCls = "rounded-[18px] border border-[var(--eh-line)] bg-[var(--eh-panel)] p-[18px] shadow-[0_10px_30px_rgba(0,0,0,0.35)]";
const cardTitleCls = "font-['Barlow_Condensed'] text-lg font-bold uppercase text-[var(--eh-text)]";

/**
 * Maroon cell style for the heatmap (v1.4.132). Same convention as the
 * old orange scale: darker = more events, "·" (transparent cell) = no
 * events. The scale interpolates pale rose (#f7e2e0, 1 event) to deep
 * maroon (#7f1226, the highest count); the text flips to white once
 * the cell is dark enough to need it, so the count stays readable at
 * both ends. `maxCell` is the global maximum over all 24 months, so
 * the two years shade on one scale and stay comparable.
 */
export function heatmapCellStyle(
  count: number,
  maxCell: number,
): { backgroundColor: string; color: string } {
  if (count === 0) return { backgroundColor: "transparent", color: "var(--eh-muted)" };
  const t = Math.min(1, count / Math.max(1, maxCell));
  const from = [247, 226, 224]; // pale rose
  const to = [127, 18, 38]; // deep maroon
  const c = from.map((f, i) => Math.round(f + (to[i] - f) * t));
  const brightness = (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255;
  return {
    backgroundColor: `rgb(${c[0]}, ${c[1]}, ${c[2]})`,
    color: brightness < 0.5 ? "#ffffff" : "#171717",
  };
}

export function EventsInsights({ events, today }: { events: DirectoryEventInput[]; today: string }) {
  const n = insightsNumbers(events);
  // v1.4.62: the month chart is paginated by year — 24 bars (Jan 2026–Dec 2027)
  // ran off the page. Twelve months at a time, opening on the first (fullest)
  // year. maxMonth stays global so the bars keep their exact heights and
  // counts; only the visible twelve change. v1.4.132: the heatmap gets
  // the same year toggle (Aman: the 24-month table is unreadable on
  // mobile) — one year, 12 columns, at a time, defaulting to the first
  // (fullest) year. The state rows stay ranked by their full 24-month
  // totals; only the month columns change. maxCell stays global so the
  // maroon shades keep one scale across both years.
  const [monthYear, setMonthYear] = useState<number>(n.years[0] ?? 2026);
  const yearIdx = Math.max(0, n.years.indexOf(monthYear));
  const shownMonthly = n.monthly.slice(yearIdx * 12, yearIdx * 12 + 12);
  const shownLabels = n.monthLabels.slice(yearIdx * 12, yearIdx * 12 + 12);
  const shownShortLabels = n.monthShortLabels.slice(yearIdx * 12, yearIdx * 12 + 12);
  const [heatYear, setHeatYear] = useState<number>(n.years[0] ?? 2026);
  const heatYearIdx = Math.max(0, n.years.indexOf(heatYear));
  const shownHeatLabels = n.monthShortLabels.slice(heatYearIdx * 12, heatYearIdx * 12 + 12);
  const maxMonth = Math.max(1, ...n.monthly);
  const topStates = [...n.stateTotals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  const maxState = Math.max(1, ...topStates.map(([, c]) => c));

  const sportCounts = new Map<string, number>();
  for (const e of events) sportCounts.set(e.sport, (sportCounts.get(e.sport) ?? 0) + 1);
  const topSports = [...sportCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  const maxSport = Math.max(1, ...topSports.map(([, c]) => c));

  const crossVerified = events.filter((e) => e.verification_status === "CROSS-VERIFIED").length;
  const confirmed = events.filter((e) => e.verification_status === "CONFIRMED").length;
  const completed = events.filter((e) => liveStatus(e, today) === "completed").length;
  const stillToCome = events.filter((e) => {
    const s = liveStatus(e, today);
    return s === "upcoming" || s === "ongoing";
  }).length;
  const tba = events.filter((e) => liveStatus(e, today) === "tba").length;

  const heatStates = [...n.heatmap.entries()].sort((a, b) => {
    const ta = a[1].reduce((x, y) => x + y, 0);
    const tb = b[1].reduce((x, y) => x + y, 0);
    return tb - ta || a[0].localeCompare(b[0]);
  }).slice(0, 10);
  const maxCell = Math.max(1, ...heatStates.flatMap(([, row]) => row));

  const pct = (v: number, total: number) => Math.round((v / Math.max(1, total)) * 100);

  return (
    <section id="insights" aria-label="2026–27 in numbers" data-testid="hub-years-counted" className="mt-10 scroll-mt-32">
      <div className="mb-4">
        <span className="pv-kicker text-[var(--eh-accent)]">2026–27 in numbers</span>
        <h2 className="pv-h2 mt-1 text-[var(--eh-text)]">The years, counted</h2>
        <p className="mt-1 max-w-3xl text-sm leading-relaxed text-[var(--eh-muted)]">
          Monthly bars total {n.monthlyTotal} — {n.pre2026Starts} events began before {n.years[0]} and ran into the
          directory, and {n.noFixedStart} have no fixed start date. State totals total {n.stateTotal} — {n.nationwide} events are
          nationwide with no single host state. The heatmap totals {n.heatmapTotal}: it counts each event once, in
          its first directory month, so it is short of the state total by exactly the {n.noFixedStart} with no fixed start date.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Events by month — orange bars, 150px, paginated by year (v1.4.62) */}
        <div className={cardCls}>
          <div className="flex items-center justify-between gap-2">
            <h3 className={cardTitleCls}>Events by month</h3>
            <div className="flex gap-1" role="group" aria-label="Year">
              {n.years.map((y) => (
                /* v1.4.130 (dark restyle): the selected year toggle is
                   the gold accent #e8a83e with dark #171717 text —
                   high contrast on the dark card. */
                <button
                  key={y}
                  type="button"
                  aria-pressed={monthYear === y}
                  onClick={() => setMonthYear(y)}
                  className={`rounded-full px-2.5 py-1 text-xs font-bold ${monthYear === y ? "bg-[var(--eh-accent)] text-[#171717]" : "bg-[var(--eh-card2)] text-[var(--eh-text)] hover:bg-[var(--eh-line)]"}`}
                >
                  {y}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-3 flex items-end gap-1.5" role="group" aria-label="Events per month" data-testid="hub-years-months">
            {shownMonthly.map((count, i) => (
              <div key={shownLabels[i]} className="flex flex-1 flex-col items-center gap-1.5" title={`${shownLabels[i]}: ${count} events`}>
                <span className="text-[11px] font-bold text-[var(--eh-text)]">{count}</span>
                <span
                  className="w-full rounded-t-md bg-[var(--eh-accent)]"
                  style={{ height: `${Math.max(6, Math.round((count / maxMonth) * 150))}px` }}
                />
                <span className="text-[10px] font-bold text-[var(--eh-muted)]">{shownShortLabels[i]}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Top states & UTs — green bars */}
        <div className={cardCls}>
          <h3 className={cardTitleCls}>Top states &amp; UTs</h3>
          <div className="mt-3 space-y-2.5">
            {topStates.map(([state, count]) => (
              <div key={state} className="space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold">
                  {/* v1.4.54: each top state links to its state hub.
                      v1.4.60: state hubs are shelved, so the name is
                      plain text — no link to a shelved hub. */}
                  <span className="text-[var(--eh-text)]">{state}</span>
                  <span className="font-bold text-[var(--eh-green-soft)]">{count}</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--eh-card2)]">
                  <div className="h-full rounded-full bg-[var(--eh-green)]" style={{ width: `${Math.round((count / maxState) * 100)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Top sports — blue bars */}
        <div className={cardCls}>
          <h3 className={cardTitleCls}>Top sports</h3>
          <div className="mt-3 space-y-2.5">
            {topSports.map(([sport, count]) => (
              <div key={sport} className="space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold">
                  {/* v1.4.54: each top sport links to its sport hub.
                      v1.4.60 + v1.4.130: hub links are shelved — the
                      name is plain text, never a link. */}
                  <span className="text-[var(--eh-text)]">{sport}</span>
                  <span className="font-bold text-[#8db4f5]">{count}</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--eh-card2)]">
                  <div className="h-full rounded-full bg-[#5b8def]" style={{ width: `${Math.round((count / maxSport) * 100)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Verification + season status — green/blue stacked bars */}
        <div className={cardCls}>
          <h3 className={cardTitleCls}>Verification</h3>
          <div className="mt-3 flex h-6 w-full overflow-hidden rounded-full">
            <div className="h-full bg-[var(--eh-green)]" style={{ width: `${pct(crossVerified, events.length)}%` }} title={`Cross-verified ${crossVerified}`} />
            <div className="h-full bg-[#5b8def]" style={{ width: `${pct(confirmed, events.length)}%` }} title={`Confirmed ${confirmed}`} />
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-[var(--eh-muted)]">
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[var(--eh-green)]" /> Cross-verified — {crossVerified}</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#5b8def]" /> Confirmed — {confirmed}</span>
          </div>

          <h3 className={`${cardTitleCls} mt-6`}>Season status</h3>
          <div className="mt-3 flex h-6 w-full overflow-hidden rounded-full">
            <div className="h-full bg-[var(--eh-green)]" style={{ width: `${pct(completed, events.length)}%` }} title={`Completed ${completed}`} />
            <div className="h-full bg-[#5b8def]" style={{ width: `${pct(stillToCome, events.length)}%` }} title={`Still to come ${stillToCome}`} />
            <div className="h-full bg-[var(--eh-accent)]" style={{ width: `${pct(tba, events.length)}%` }} title={`Dates TBA ${tba}`} />
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-[var(--eh-muted)]">
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[var(--eh-green)]" /> Completed — {completed}</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#5b8def]" /> Still to come — {stillToCome}</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[var(--eh-accent)]" /> Dates TBA — {tba}</span>
          </div>
        </div>
      </div>

      {/* Heatmap — maroon, one year at a time (v1.4.132 year toggle) */}
      <div className={`${cardCls} mt-4`} data-testid="hub-years-heatmap">
        <div className="flex items-center justify-between gap-2">
          <h3 className={cardTitleCls}>Heatmap — events by state and month</h3>
          <div className="flex gap-1" role="group" aria-label="Heatmap year" data-testid="hub-years-heatmap-years">
            {n.years.map((y) => (
              <button
                key={y}
                type="button"
                aria-pressed={heatYear === y}
                onClick={() => setHeatYear(y)}
                className={`rounded-full px-2.5 py-1 text-xs font-bold ${heatYear === y ? "bg-[var(--eh-accent)] text-[#171717]" : "bg-[var(--eh-card2)] text-[var(--eh-text)] hover:bg-[var(--eh-line)]"}`}
              >
                {y}
              </button>
            ))}
          </div>
        </div>
        <p className="mb-3 mt-1 text-[11px] text-[var(--eh-muted)]">· = no events that month; darker maroon = more events.</p>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr>
                <th className="py-1 pr-2 text-left font-bold text-[var(--eh-muted)]">State</th>
                {shownHeatLabels.map((m) => (
                  <th key={m} className="px-1 py-1 text-center font-bold text-[var(--eh-muted)]">{m}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {heatStates.map(([state, row]) => (
                <tr key={state}>
                  <td className="whitespace-nowrap py-1 pr-2 font-semibold text-[var(--eh-text)]">{state}</td>
                  {row.slice(heatYearIdx * 12, heatYearIdx * 12 + 12).map((count, i) => (
                    <td key={i} className="px-1 py-1 text-center">
                      <span
                        className="inline-block min-w-6 rounded px-1 py-0.5 font-bold"
                        style={heatmapCellStyle(count, maxCell)}
                      >
                        {count === 0 ? "·" : count}
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
