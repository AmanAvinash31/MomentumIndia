/**
 * MedalBar (v1.4.189 §E2 — CTO/designer review component system).
 *
 * Gold/silver/bronze totals and Games splits. Medal counts are big
 * numbers, so rule 5 applies: `source` or `verifiedAt` is required
 * by the props type and the SourceBadge renders under the bar.
 *
 * Loading honesty: with `loading`, the bar renders as a skeleton and
 * NO counts at all — never a "0" while the totals are still loading.
 */
import { cn } from "@/lib/utils";
import { SourceBadge } from "./source-badge";

export type MedalSplit = { label: string; gold: number; silver: number; bronze: number };

type MedalBarBase = {
  gold: number;
  silver: number;
  bronze: number;
  /** Per-Games splits, e.g. [{ label: "Asian Games", gold: 21, ... }]. */
  splits?: MedalSplit[];
  /** Skeleton state: renders no counts, never "0" (loading honesty). */
  loading?: boolean;
  className?: string;
};

/** Rule 5, type-level: a source name or a verified date is mandatory. */
export type MedalBarProps = MedalBarBase &
  ({ source: string; verifiedAt?: string } | { verifiedAt: string; source?: string });

function MedalCount({ value, label, swatch }: { value: number; label: string; swatch: string }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: swatch }} />
      <span className="text-xl font-bold tabular-nums text-[var(--mi-ink)]">{value}</span>
      <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--mi-muted)]">{label}</span>
    </div>
  );
}

export function MedalBar(props: MedalBarProps) {
  const { gold, silver, bronze, splits, loading, className } = props;
  const source = "source" in props ? props.source : undefined;
  const verifiedAt = "verifiedAt" in props ? props.verifiedAt : undefined;
  const total = gold + silver + bronze;
  const pct = (n: number) => (total > 0 ? `${(n / total) * 100}%` : "0%");
  return (
    <div data-testid="medal-bar" className={cn("w-full", className)}>
      {loading ? (
        <div
          data-testid="medal-bar-loading"
          className="h-3 w-full animate-pulse rounded-full bg-[var(--mi-surface-2)]"
          aria-label="Loading"
          role="status"
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <MedalCount value={gold} label="Gold" swatch="var(--mi-gold)" />
            <MedalCount value={silver} label="Silver" swatch="var(--mi-silver)" />
            <MedalCount value={bronze} label="Bronze" swatch="var(--mi-bronze)" />
            <span className="ml-auto text-sm font-bold text-[var(--mi-ink)]">
              {total} <span className="font-semibold text-[var(--mi-muted)]">total</span>
            </span>
          </div>
          <div
            className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-[var(--mi-surface-2)]"
            role="img"
            aria-label={`${gold} gold, ${silver} silver, ${bronze} bronze`}
          >
            <span style={{ width: pct(gold), background: "var(--mi-gold)" }} />
            <span style={{ width: pct(silver), background: "var(--mi-silver)" }} />
            <span style={{ width: pct(bronze), background: "var(--mi-bronze)" }} />
          </div>
          {splits && splits.length > 0 ? (
            <dl className="mt-3 space-y-1.5">
              {splits.map((s) => (
                <div key={s.label} className="flex items-baseline justify-between gap-3 text-sm">
                  <dt className="font-semibold text-[var(--mi-ink)]">{s.label}</dt>
                  <dd className="tabular-nums text-[var(--mi-muted)]">
                    <span className="font-bold text-[var(--mi-ink)]">{s.gold + s.silver + s.bronze}</span>
                    {" · "}
                    {s.gold}G {s.silver}S {s.bronze}B
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}
          <SourceBadge className="mt-3" source={source ?? "Momentum India Desk"} verifiedAt={verifiedAt} />
        </>
      )}
    </div>
  );
}
