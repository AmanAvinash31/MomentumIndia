/**
 * DirectoryCard (v1.4.189 §E2 — CTO/designer review component system).
 *
 * One shared card for athletes, events and facilities in the
 * directories. Rules enforced here:
 * - Rule 2: at most three top-level facts — `facts` is a tuple of
 *   one to three entries; a fourth does not compile.
 * - Rule 1: one primary CTA per section — a single `action` node.
 * - Rule 3: a green dot appears only for a live state, via
 *   StatusTag; pass `statusLabel="Ongoing"` for a tournament in
 *   progress (standing 27 Nov 2026 wording rule).
 */
import type { ReactNode } from "react";
import { Link } from "wouter";
import { cn } from "@/lib/utils";
import { StatusTag, type StatusTagStatus } from "./status-tag";

export type DirectoryFact = { label: string; value: string };

export function DirectoryCard({
  title,
  href,
  kicker,
  image,
  facts,
  status,
  statusLabel,
  action,
  className,
}: {
  title: string;
  href?: string;
  kicker?: string;
  image?: ReactNode;
  /** At most three top-level facts (rule 2). */
  facts?: readonly [DirectoryFact] | readonly [DirectoryFact, DirectoryFact] | readonly [DirectoryFact, DirectoryFact, DirectoryFact];
  status?: StatusTagStatus;
  /** e.g. "Ongoing" for a tournament in progress — see StatusTag. */
  statusLabel?: string;
  /** Single action slot — at most one primary CTA (rule 1). */
  action?: ReactNode;
  className?: string;
}) {
  const heading = href ? (
    <Link href={href} className="hover:underline underline-offset-2">
      {title}
    </Link>
  ) : (
    title
  );
  return (
    <article
      data-testid="directory-card"
      className={cn(
        "flex flex-col gap-3 rounded-[var(--mi-radius-card)] bg-[var(--mi-card)] p-4 shadow-[inset_0_0_0_1px_var(--mi-card-line)]",
        className,
      )}
    >
      {image ? <div className="overflow-hidden rounded-[var(--mi-radius-btn)]">{image}</div> : null}
      <div className="flex flex-wrap items-center gap-2">
        {kicker ? (
          <span className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-[var(--mi-saffron-text)]">
            {kicker}
          </span>
        ) : null}
        {status ? <StatusTag status={status} label={statusLabel} /> : null}
      </div>
      <h3 className="font-display text-lg font-bold leading-tight text-[var(--mi-ink)]">{heading}</h3>
      {facts && facts.length > 0 ? (
        <dl className="mt-auto grid grid-cols-3 gap-3 border-t border-[var(--mi-line)] pt-3">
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
      {action ? <div>{action}</div> : null}
    </article>
  );
}
