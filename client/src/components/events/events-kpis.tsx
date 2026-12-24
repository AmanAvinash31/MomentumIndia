/**
 * KPI band — the preview's trust bar + 9-tile KPI grid (exact port).
 *
 * Trust bar: green-soft, 1px green border, radius 16px, padding
 * 16px 18px, a 44px circular green seal and the "100% Verified Only"
 * heading + paragraph. KPI grid: auto-fit minmax 138px, gap 10px;
 * each tile a white card, radius 14px, padding 14px, 3px coloured top
 * border (saffron / green / blue), a 2rem Barlow Condensed number in
 * that colour, a .78rem uppercase muted label. Reconciliation note
 * below the grid.
 *
 * Values come from kpiNumbers() (shared) — live from the 389 verified
 * events (333 for 2026, 56 for 2027) — plus the states count the page computes. Nothing invented.
 */
import { ShieldCheck } from "lucide-react";

export interface PreviewKpis {
  total: number;
  crossVerified: number;
  confirmed: number;
  stillToCome: number;
  completed: number;
  international: number;
  canEnter: number;
  withFees: number;
  tba: number;
}

interface KPIProps {
  kpis: PreviewKpis | null;
  statesCount: number;
  loading?: boolean;
}

const TILE_COLORS = [
  { border: "var(--mi-saffron-ui)", text: "var(--mi-saffron-ui)" },
  { border: "var(--mi-green-ui)", text: "var(--mi-green-ui)" },
  { border: "var(--mi-blue)", text: "var(--mi-blue)" },
];

export function EventsKPIsSection({ kpis, statesCount, loading }: KPIProps) {
  if (loading || !kpis) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 animate-pulse">
        {Array.from({ length: 9 }).map((_, i) => (
          <div key={i} className="h-24 rounded-[14px] bg-[var(--mi-events-surface-2)]" />
        ))}
      </div>
    );
  }

  const tiles: { label: string; value: number }[] = [
    { label: "Events in India", value: kpis.total },
    { label: "Cross-verified", value: kpis.crossVerified },
    { label: "Confirmed", value: kpis.confirmed },
    { label: "Still to come", value: kpis.stillToCome },
    { label: "Completed", value: kpis.completed },
    { label: "International", value: kpis.international },
    { label: "You can enter", value: kpis.canEnter },
    { label: "With published fees", value: kpis.withFees },
    { label: "States & UTs", value: statesCount },
  ];

  return (
    <div>
      {/* Trust bar */}
      <div className="flex items-start gap-4 rounded-2xl border border-[var(--mi-green-ui)] bg-[var(--mi-green-soft)] p-4 sm:p-[16px_18px]">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--mi-green-ui)] text-white">
          <ShieldCheck className="h-6 w-6" />
        </span>
        <div>
          <h3 className="font-['Barlow_Condensed'] text-xl font-bold uppercase leading-tight text-[var(--mi-ink)]">
            100% Verified Only
          </h3>
          <p className="mt-0.5 text-sm leading-relaxed text-[var(--mi-muted)]">
            Every event in this directory is cross-verified or confirmed against an official source —
            federation calendars, circulars and press releases. Unverified events are never listed,
            and fees and dates are published-only: where nothing is published, we say so.
          </p>
        </div>
      </div>

      {/* 9-tile KPI grid */}
      <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 [grid-template-columns:repeat(auto-fit,minmax(138px,1fr))]">
        {tiles.map((t, i) => {
          const c = TILE_COLORS[i % 3];
          return (
            <div
              key={t.label}
              className="rounded-[14px] border border-[var(--mi-events-line)] bg-white p-3.5"
              style={{ borderTopWidth: 3, borderTopColor: c.border }}
            >
              <p
                className="font-['Barlow_Condensed'] text-[2rem] font-bold leading-none"
                style={{ color: c.text }}
              >
                {(Number(t.value ?? 0) || 0).toLocaleString()}
              </p>
              <p className="mt-1.5 text-[0.78rem] font-bold uppercase tracking-[0.06em] text-[var(--mi-muted)]">
                {t.label}
              </p>
            </div>
          );
        })}
      </div>

      <p className="mt-2.5 text-xs text-[var(--mi-muted)]">
        {kpis.completed} completed + {kpis.stillToCome} still to come + {kpis.tba} with dates TBA ={" "}
        {kpis.total} events.
      </p>
    </div>
  );
}
