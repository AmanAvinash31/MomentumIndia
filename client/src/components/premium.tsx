/* Shared premium components (v1.4.184 §2).
 * One home for the small pieces the premium pass reuses: status
 * pills driven by the nine-state live model, the Verified label,
 * cards, stats, sections, empty states and tabs. All styling lives
 * in client/src/mi-premium.css (token-only); this file carries no
 * inline colours. */
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { LIVE_STATE_META, type LiveState } from "@/lib/live-state";

/** Status pill driven by the nine-state model. The label comes from
 * LIVE_STATE_META — "On now", never "LIVE" (B57). `label` overrides
 * the model label for one slot only (the Where-to-watch card, where
 * a tbc state reads "Awaiting broadcaster confirmation"). */
export function StatusTag({
  state,
  label,
  className,
  testid,
}: {
  state: LiveState;
  label?: string;
  className?: string;
  testid?: string;
}) {
  const meta = LIVE_STATE_META[state];
  return (
    <span
      data-testid={testid}
      className={cn("mi-tag", `mi-tag--${meta.tone}`, className)}
      title={meta.description}
    >
      {label ?? meta.label}
    </span>
  );
}

/** Verified label. `date` is the verification date shown beside the
 * mark; it defaults to the site's verification date (8 Oct 2026,
 * the date the verified datasets were checked). No "may be outdated"
 * judgement here — that belongs to the profile badge, not to a
 * byline or a drawer. */
export function Verified({
  date = "2026-10-08",
  className,
}: {
  date?: string;
  className?: string;
}) {
  const fmt = (d: string) => {
    try {
      return new Date(d + "T00:00:00+05:30").toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    } catch {
      return d;
    }
  };
  return (
    <span className={cn("mi-verified", className)} data-testid="verified-label">
      <span aria-hidden="true">✓</span> Verified{date ? ` ${fmt(date)}` : ""}
    </span>
  );
}

/** Premium card shell. */
export function PremiumCard({
  children,
  className,
  testid,
}: {
  children: ReactNode;
  className?: string;
  testid?: string;
}) {
  return (
    <div data-testid={testid} className={cn("mi-card", className)}>
      {children}
    </div>
  );
}

/** One statistic: a big value, a label, an optional sub-line. */
export function Stat({
  label,
  value,
  sub,
  testid,
}: {
  label: string;
  value: ReactNode;
  sub?: string;
  testid?: string;
}) {
  return (
    <div data-testid={testid} className="mi-stat">
      <p className="mi-stat-value">{value}</p>
      <p className="mi-stat-label">{label}</p>
      {sub ? <p className="mi-stat-sub">{sub}</p> : null}
    </div>
  );
}

/** Section wrapper: kicker, title, optional dek, then content. */
export function PremiumSection({
  kicker,
  title,
  dek,
  children,
  className,
}: {
  kicker?: string;
  title: string;
  dek?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("mi-section", className)}>
      {kicker ? <p className="mi-section-kicker">{kicker}</p> : null}
      <h2 className="mi-section-title">{title}</h2>
      {dek ? <p className="mi-section-dek">{dek}</p> : null}
      {children}
    </section>
  );
}

/** Empty state: a title, an optional sub-line, an optional action
 * (usually a button). The honest "nothing here" block. */
export function EmptyState({
  title,
  sub,
  action,
  testid,
}: {
  title: string;
  sub?: string;
  action?: ReactNode;
  testid?: string;
}) {
  return (
    <div className="mi-empty-state" role="status" data-testid={testid}>
      <p className="mi-empty-state-title">{title}</p>
      {sub ? <p className="mi-empty-state-sub">{sub}</p> : null}
      {action ? <div className="mi-empty-state-action">{action}</div> : null}
    </div>
  );
}

/** Tab row. Renders a real tablist (role="tablist", aria-selected);
 * the caller keeps the panels. */
export function PremiumTabs<T extends string>({
  tabs,
  value,
  onChange,
  ariaLabel,
  testid,
}: {
  tabs: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  ariaLabel: string;
  testid?: string;
}) {
  return (
    <div className="mi-tabs" role="tablist" aria-label={ariaLabel} data-testid={testid}>
      {tabs.map((t) => (
        <button
          key={t.value}
          type="button"
          role="tab"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={cn("mi-tab", value === t.value && "mi-tab--active")}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
