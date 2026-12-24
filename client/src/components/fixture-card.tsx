/**
 * FixtureCard (v1.4.189 §E2 — CTO/designer review component system).
 *
 * Match centre, schedule and leagues. A fixture's score is a big
 * number, so rule 5 applies: `source` or `verifiedAt` is required by
 * the props type, and the SourceBadge renders under the score.
 * Status renders through StatusTag (rule 3: green dot only for live;
 * pass statusLabel="Ongoing" for a tournament in progress).
 */
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { StatusTag, type StatusTagStatus } from "./status-tag";
import { SourceBadge } from "./source-badge";

type FixtureCardBase = {
  competition: string;
  home: string;
  away: string;
  /** Score line, e.g. "India 2–1 Australia" or "Starts 14:30 IST". */
  score?: string;
  status: StatusTagStatus;
  /** e.g. "Ongoing" for a tournament in progress — see StatusTag. */
  statusLabel?: string;
  meta?: string;
  /** Single action slot — at most one primary CTA (rule 1). */
  action?: ReactNode;
  className?: string;
};

/** Rule 5, type-level: a source name or a verified date is mandatory. */
export type FixtureCardProps = FixtureCardBase &
  ({ source: string; verifiedAt?: string } | { verifiedAt: string; source?: string });

export function FixtureCard(props: FixtureCardProps) {
  const { competition, home, away, score, status, statusLabel, meta, action, className } = props;
  const source = "source" in props ? props.source : undefined;
  const verifiedAt = "verifiedAt" in props ? props.verifiedAt : undefined;
  return (
    <article
      data-testid="fixture-card"
      className={cn(
        "rounded-[var(--mi-radius-card)] bg-[var(--mi-card)] p-4 shadow-[inset_0_0_0_1px_var(--mi-card-line)]",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-[var(--mi-muted)]">
          {competition}
        </span>
        <StatusTag status={status} label={statusLabel} />
      </div>
      <p className="mt-3 font-display text-lg font-bold leading-snug text-[var(--mi-ink)]">
        {home} <span className="text-[var(--mi-muted)]">vs</span> {away}
      </p>
      {score ? (
        <p className="mt-1 text-xl font-bold tabular-nums text-[var(--mi-ink)]">{score}</p>
      ) : null}
      {meta ? <p className="mt-1 text-sm text-[var(--mi-muted)]">{meta}</p> : null}
      <SourceBadge className="mt-3" source={source ?? "Momentum India Desk"} verifiedAt={verifiedAt} />
      {action ? <div className="mt-3">{action}</div> : null}
    </article>
  );
}
