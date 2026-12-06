import { useRef, useState } from "react";
import { MedalTriplet, StackBar } from "@/components/site";
import { cn } from "@/lib/utils";

/**
 * India vs one nation, Paris 2024 medal metrics only.
 *
 * Verified data (Olympics.com, Paris 2024 medal table — the same figures
 * as the Vision 2030 BENCH table and the /sporting-nation benchmark):
 * the eight nations below are the only ones with a published Paris 2024
 * medal split in the site's data. Medals per 100 million people exist
 * for four nations only (Australia 198, Great Britain 95, Japan 37,
 * India 0.4) and are shown only where published — never estimated.
 * No training, infrastructure, budget or grassroots metric exists per
 * nation, so the slider is medal metrics only.
 */
export interface CompareNation {
  code: string;
  name: string;
  g: number;
  s: number;
  b: number;
  per100m?: number;
  color: string;
}

export const COMPARE_NATIONS: CompareNation[] = [
  { code: "CHN", name: "China", g: 40, s: 27, b: 24, color: "#dc2626" },
  { code: "USA", name: "United States", g: 40, s: 44, b: 42, color: "#1d4ed8" },
  { code: "GBR", name: "Great Britain", g: 14, s: 22, b: 29, per100m: 95, color: "#0f172a" },
  { code: "AUS", name: "Australia", g: 18, s: 19, b: 16, per100m: 198, color: "#b45309" },
  { code: "JPN", name: "Japan", g: 20, s: 12, b: 13, per100m: 37, color: "#b91c1c" },
  { code: "GER", name: "Germany", g: 12, s: 13, b: 8, color: "#111827" },
  { code: "KOR", name: "South Korea", g: 13, s: 9, b: 10, color: "#2563eb" },
  { code: "SGP", name: "Singapore", g: 0, s: 0, b: 1, color: "#dc2626" },
];

export const INDIA: CompareNation = { code: "IND", name: "India", g: 0, s: 1, b: 5, per100m: 0.4, color: "#15803d" };

const total = (n: CompareNation) => n.g + n.s + n.b;

/** Paired metric rows for the two nations. Pure, so the slider can never show a figure the data does not hold. */
export function compareMetrics(a: CompareNation, b: CompareNation) {
  const rows: { key: string; label: string; a: number; b: number; suffix?: string }[] = [
    { key: "gold", label: "Gold", a: a.g, b: b.g },
    { key: "silver", label: "Silver", a: a.s, b: b.s },
    { key: "bronze", label: "Bronze", a: a.b, b: b.b },
    { key: "total", label: "Total", a: total(a), b: total(b) },
  ];
  if (a.per100m !== undefined && b.per100m !== undefined) {
    rows.push({ key: "per100m", label: "Medals per 100m people", a: a.per100m, b: b.per100m });
  }
  return rows;
}

/**
 * v1.4.106 — the opponent panel anchors its content to the right edge.
 * Both panels were left-aligned, so at the 50% divider the opponent's
 * name, total and bar fill all sat behind India's panel and the right
 * half showed only empty track. The wipe still clips India to the left
 * of the divider; the opponent now reads from the right, so both
 * nations are visible at the default position. The bar segments flip
 * (flex-row-reverse) so the fill anchors to the right edge.
 */
function NationPanel({ n, dimmed, align = "left" }: { n: CompareNation; dimmed?: boolean; align?: "left" | "right" }) {
  const right = align === "right";
  return (
    <div className={cn("flex h-full flex-col justify-between p-5 md:p-6", dimmed && "opacity-90")}>
      <div>
        <p className={cn("flex items-center gap-3", right && "justify-end")}>
          <span className="grid h-8 w-12 place-items-center rounded font-mono text-xs font-bold text-white" style={{ background: n.color }}>
            {n.code}
          </span>
          <span className="font-display text-xl font-semibold text-white">{n.name}</span>
        </p>
        <p className={cn("mt-3 font-display text-6xl font-semibold leading-none text-white tnum", right && "text-right")}>{total(n)}</p>
        <p className={cn("mt-1 text-sm text-slate-400", right && "text-right")}>Paris 2024 medals</p>
      </div>
      <div className="mt-4">
        <MedalTriplet g={n.g} s={n.s} b={n.b} size="sm" className={cn("text-white", right && "justify-end")} />
        <StackBar g={n.g} s={n.s} b={n.b} max={126} className={cn("mt-3 h-3", right && "flex-row-reverse")} />
      </div>
    </div>
  );
}

export function CompareSlider() {
  const [code, setCode] = useState("CHN");
  const [wipe, setWipe] = useState(50);
  const trackRef = useRef<HTMLDivElement>(null);
  const other = COMPARE_NATIONS.find((n) => n.code === code)!;
  const metrics = compareMetrics(INDIA, other);
  const maxMetric = Math.max(...metrics.map((m) => Math.max(m.a, m.b)), 1);

  const fromPointer = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setWipe(Math.min(100, Math.max(0, ((clientX - r.left) / r.width) * 100)));
  };

  return (
    <div data-testid="compare-slider" className="mt-10">
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Flip the comparison</p>
      <h3 className="mt-2 font-display text-2xl font-semibold">India vs one nation, medal for medal</h3>
      <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
        Drag the divider — or move the slider — to flip between India and the nation you pick. Paris 2024 medals only; that is the comparison the site can verify.
      </p>

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Choose a nation to compare with India">
        {COMPARE_NATIONS.map((n) => (
          <button
            key={n.code}
            onClick={() => setCode(n.code)}
            aria-pressed={code === n.code}
            data-testid={`compare-nation-${n.code}`}
            className={cn(
              "rounded-full px-3 py-1.5 text-sm font-bold transition-colors",
              code === n.code ? "bg-[#c2410c] text-white" : "border border-border bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            {n.name}
          </button>
        ))}
      </div>

      <div
        ref={trackRef}
        data-testid="compare-wipe"
        className="relative mt-4 touch-none select-none overflow-hidden rounded-2xl border-none bg-[var(--mi-surface-dark)]"
        onPointerDown={(e) => {
          (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
          fromPointer(e.clientX);
        }}
        onPointerMove={(e) => {
          if (e.buttons === 1) fromPointer(e.clientX);
        }}
        role="slider"
        aria-label={`Compare India with ${other.name}`}
        aria-valuenow={Math.round(wipe)}
        aria-valuemin={0}
        aria-valuemax={100}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") setWipe((w) => Math.max(0, w - 5));
          if (e.key === "ArrowRight") setWipe((w) => Math.min(100, w + 5));
        }}
      >
        {/* Wipe: one panel slot. The opponent fills it; India sits on top,
          clipped to the left of the divider, so dragging flips between them. */}
      <div className="relative min-h-[240px]">
        <div className="absolute inset-0 bg-[var(--mi-surface-dark)]">
          <NationPanel n={other} align="right" />
        </div>
        <div
          className="absolute inset-0 bg-[var(--mi-surface-dark)]"
          style={{ clipPath: `inset(0 ${100 - wipe}% 0 0)` }}
          aria-hidden={wipe === 100}
        >
          <NationPanel n={INDIA} />
        </div>
        <div
          className="pointer-events-none absolute inset-y-0 z-10 flex w-0 items-stretch justify-center"
          style={{ left: `${wipe}%` }}
          aria-hidden="true"
        >
          <div className="w-0.5 bg-saffron" />
          <span className="absolute top-1/2 grid h-10 w-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-saffron font-display text-lg font-bold text-white shadow-lg">⇄</span>
        </div>
      </div>
      </div>

      <label className="mt-3 flex items-center gap-3">
        <span className="shrink-0 text-xs font-bold text-muted-foreground">India</span>
        <input
          type="range"
          min={0}
          max={100}
          value={wipe}
          onChange={(e) => setWipe(Number(e.target.value))}
          data-testid="compare-range"
          aria-label={`Slide to compare India with ${other.name}`}
          className="w-full accent-[#c2410c]"
        />
        <span className="shrink-0 text-xs font-bold text-muted-foreground">{other.name}</span>
      </label>

      <div className="mt-6 space-y-4">
        {metrics.map((m) => (
          <div key={m.key} data-testid={`compare-metric-${m.key}`}>
            <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
              <span className="font-bold">
                India <span className="font-display text-lg font-semibold tnum">{m.a}</span>
              </span>
              <span className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">{m.label}</span>
              <span className="font-bold">
                <span className="font-display text-lg font-semibold tnum">{m.b}</span> {other.name}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="flex h-2.5 justify-end overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-indgreen transition-[width] duration-300" style={{ width: `${(m.a / maxMetric) * 100}%` }} />
              </div>
              <div className="flex h-2.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-saffron transition-[width] duration-300" style={{ width: `${(m.b / maxMetric) * 100}%` }} />
              </div>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        Source: Olympics.com, Paris 2024 medal table. Medals per 100 million people are shown only for the four nations with comparable published population data.
      </p>
    </div>
  );
}
