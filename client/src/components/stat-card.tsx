/**
 * StatCard (v1.4.189 §E2 — CTO/designer review component system).
 *
 * Hierarchy rules enforced here:
 * - Rule 5: every big number carries a source or verified date. The
 *   props type is a union that REQUIRES `source` or `verifiedAt` —
 *   a call without either does not compile. The badge is rendered
 *   under the number on every card.
 * - Rule 2: at most three top-level facts per card. `facts` is typed
 *   as a tuple of one to three entries; a fourth does not compile.
 * - Rule 1: one primary CTA per section. The card takes a single
 *   `action` node; pass at most one primary button in it.
 *
 * Loading honesty: with `loading`, the card renders a skeleton and
 * NO number at all — never a "0" while the value is still loading
 * (the hero-counter failure the review found on /events and
 * /athletes).
 */
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { SourceBadge } from "./source-badge";

export type StatFact = { label: string; value: string };

type StatCardBase = {
  value: ReactNode;
  label: string;
  description?: ReactNode;
  /** At most three top-level facts (rule 2). */
  facts?: readonly [StatFact] | readonly [StatFact, StatFact] | readonly [StatFact, StatFact, StatFact];
  /** One action slot — at most one primary CTA (rule 1). */
  action?: ReactNode;
  /** Skeleton state: renders no number, never "0" (loading honesty). */
  loading?: boolean;
  className?: string;
};

/** Rule 5, type-level: a source name or a verified date is mandatory. */
export type StatCardProps = StatCardBase &
  ({ source: string; verifiedAt?: string } | { verifiedAt: string; source?: string });

export function StatCard(props: StatCardProps) {
  const { value, label, description, facts, action, loading, className } = props;
  const source = "source" in props ? props.source : undefined;
  const verifiedAt = "verifiedAt" in props ? props.verifiedAt : undefined;
  return (
    <article
      data-testid="stat-card"
      className={cn(
        "rounded-[var(--mi-radius-card)] bg-[var(--mi-card)] p-5 shadow-[inset_0_0_0_1px_var(--mi-card-line)]",
        className,
      )}
    >
      <p className="text-[0.7rem] font-bold uppercase tracking-[0.12em] text-[var(--mi-muted)]">{label}</p>
      {loading ? (
        <div
          data-testid="stat-card-loading"
          className="mt-3 h-11 w-32 animate-pulse rounded-md bg-[var(--mi-surface-2)]"
          aria-label="Loading"
          role="status"
        />
      ) : (
        <p className="mt-2 font-display text-4xl font-bold leading-none tabular-nums text-[var(--mi-ink)]">
          {value}
        </p>
      )}
      {description ? (
        <p className="mt-2 text-sm leading-relaxed text-[var(--mi-muted)]">{description}</p>
      ) : null}
      {facts && facts.length > 0 ? (
        <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-[var(--mi-line)] pt-3">
          {facts.map((f) => (
            <div key={f.label} className="min-w-0">
              <dt className="truncate text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-[var(--mi-muted)]">
                {f.label}
              </dt>
              <dd className="mt-0.5 truncate text-sm font-bold text-[var(--mi-ink)]">{f.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {!loading && (source || verifiedAt) ? (
        <SourceBadge className="mt-3" source={source ?? "Momentum India Desk"} verifiedAt={verifiedAt} />
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </article>
  );
}
