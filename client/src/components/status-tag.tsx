/**
 * StatusTag (v1.4.189 §E2 — CTO/designer review component system).
 *
 * Statuses: Live, Final, Reported, Verified, Provisional.
 *
 * Hierarchy rules enforced here (review § visual hierarchy):
 * - Rule 3: the green dot is ONLY for live states. Verified uses a
 *   check mark, never a dot; Reported / Provisional / Final use no
 *   green at all.
 * - Rule 4: saffron is action/emphasis, never error. There is no
 *   error variant on this tag; error states belong on EmptyState,
 *   which uses the destructive red.
 *
 * "Live" wording: the review's label is "Live", but the site's
 * standing rule (27 Nov 2026) is that nothing is labelled LIVE unless
 * a match is actually ongoing — a multi-day tournament in progress is
 * "Ongoing". The `label` prop exists for exactly that: pass
 * label="Ongoing" for tournament-in-progress states, and use the
 * default "Live" only for a match happening right now.
 */
import { Check, Clock, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

export type StatusTagStatus = "live" | "final" | "reported" | "verified" | "provisional";

const DEFAULT_LABELS: Record<StatusTagStatus, string> = {
  live: "Live",
  final: "Final",
  reported: "Reported",
  verified: "Verified",
  provisional: "Provisional",
};

export function StatusTag({
  status,
  label,
  className,
}: {
  status: StatusTagStatus;
  /** Override the rendered label — e.g. "Ongoing" for a tournament in progress. */
  label?: string;
  className?: string;
}) {
  const text = label ?? DEFAULT_LABELS[status];
  return (
    <span
      data-testid="status-tag"
      data-status={status}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.68rem] font-bold uppercase tracking-[0.08em] leading-none",
        status === "live" && "bg-[var(--mi-green-soft)] text-[var(--mi-green-text)]",
        status === "final" && "bg-[var(--mi-surface-2)] text-[var(--mi-muted)]",
        status === "reported" && "bg-[var(--mi-saffron-soft)] text-[var(--mi-saffron-text)]",
        status === "verified" && "bg-[var(--mi-green-soft)] text-[var(--mi-green-text)]",
        status === "provisional" &&
          "bg-transparent text-[var(--mi-saffron-text)] shadow-[inset_0_0_0_1px_var(--mi-saffron-soft-line)]",
        className,
      )}
    >
      {status === "live" && (
        <span
          aria-hidden="true"
          className="h-2 w-2 shrink-0 rounded-full bg-[var(--mi-green-ui)] motion-safe:animate-pulse"
        />
      )}
      {status === "final" && <Check className="h-3 w-3 shrink-0" aria-hidden="true" />}
      {status === "reported" && <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />}
      {status === "verified" && <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />}
      {text}
    </span>
  );
}
