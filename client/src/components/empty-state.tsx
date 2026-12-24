/**
 * EmptyState (v1.4.189 §E2 — CTO/designer review component system).
 *
 * Honest states only: loading / empty / error / maintenance.
 *
 * Loading honesty (the review's hero-counter finding): while loading,
 * this component renders a skeleton and the word "Loading" — and NO
 * number at all. A count of 0 must never appear before the data has
 * arrived, so callers must not render their own "0 results" text
 * while a fetch is in flight; render <EmptyState state="loading" />
 * instead. The loading branch below is deliberately number-free.
 *
 * Rule 4: saffron is action/emphasis, never error — the error state
 * uses the destructive red, never saffron.
 */
import type { ReactNode } from "react";
import { CloudOff, CircleAlert, Wrench } from "lucide-react";
import { cn } from "@/lib/utils";

export type EmptyStateKind = "loading" | "empty" | "error" | "maintenance";

const COPY: Record<EmptyStateKind, { title: string; message: string }> = {
  loading: { title: "Loading…", message: "Fetching the latest verified figures." },
  empty: { title: "Nothing here yet", message: "There is nothing to show for this selection right now." },
  error: { title: "Something went wrong", message: "We could not load this. Try again — nothing here is a real zero." },
  maintenance: { title: "Briefly unavailable", message: "This section is being updated. Please check back shortly." },
};

export function EmptyState({
  state,
  title,
  message,
  /** Single action slot — at most one primary CTA (rule 1). */
  action,
  className,
}: {
  state: EmptyStateKind;
  title?: string;
  message?: string;
  action?: ReactNode;
  className?: string;
}) {
  const copy = COPY[state];
  if (state === "loading") {
    return (
      <div
        data-testid="empty-state"
        data-state="loading"
        role="status"
        className={cn(
          "flex flex-col items-start gap-3 rounded-[var(--mi-radius-card)] bg-[var(--mi-card)] p-6 shadow-[inset_0_0_0_1px_var(--mi-card-line)]",
          className,
        )}
      >
        <div className="h-5 w-40 animate-pulse rounded bg-[var(--mi-surface-2)]" />
        <div className="h-4 w-72 max-w-full animate-pulse rounded bg-[var(--mi-surface-2)]" />
        <p className="text-sm text-[var(--mi-muted)]">Loading…</p>
      </div>
    );
  }
  const Icon = state === "error" ? CircleAlert : state === "maintenance" ? Wrench : CloudOff;
  return (
    <div
      data-testid="empty-state"
      data-state={state}
      role="status"
      className={cn(
        "flex flex-col items-start gap-3 rounded-[var(--mi-radius-card)] bg-[var(--mi-card)] p-6 shadow-[inset_0_0_0_1px_var(--mi-card-line)]",
        className,
      )}
    >
      <Icon
        className={cn(
          "h-6 w-6",
          state === "error" ? "text-[var(--mi-alert)]" : "text-[var(--mi-muted)]",
        )}
        aria-hidden="true"
      />
      <p className="font-display text-lg font-bold text-[var(--mi-ink)]">{title ?? copy.title}</p>
      <p className="text-sm leading-relaxed text-[var(--mi-muted)]">{message ?? copy.message}</p>
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}
