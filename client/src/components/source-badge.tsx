/**
 * SourceBadge (v1.4.189 §E2 — CTO/designer review component system).
 *
 * Renders "source + last checked" for any public card that carries
 * data (review § data trust layer: every public card should be able
 * to render source, last checked, confidence and a correction CTA).
 *
 * No-outbound-links rule (standing, 3 Nov 2026): the source is plain
 * text by default. The optional `href` is for an INTERNAL anchor only
 * (e.g. /about/sources); do not pass an external URL — the review's
 * proposal for a source/provenance drawer with source URLs still
 * needs Aman's ruling and must not be smuggled in through this prop.
 */
import { cn } from "@/lib/utils";

export type SourceConfidence = "verified" | "provisional" | "reported" | "disputed";

const CONFIDENCE_LABELS: Record<SourceConfidence, string> = {
  verified: "Verified",
  provisional: "Provisional",
  reported: "Reported",
  disputed: "Disputed",
};

export function SourceBadge({
  source,
  lastChecked,
  verifiedAt,
  confidence,
  href,
  className,
}: {
  /** Human-readable source name, e.g. "Official results book". Never a bare URL. */
  source: string;
  /** Date the source was last checked, e.g. "7 Dec 2026". */
  lastChecked?: string;
  /** Alias for lastChecked, for callers that carry a verified date. */
  verifiedAt?: string;
  confidence?: SourceConfidence;
  /** INTERNAL anchor only (see header). Omit for plain text. */
  href?: string;
  className?: string;
}) {
  const checked = lastChecked ?? verifiedAt;
  const inner = (
    <>
      <span className="font-semibold text-[var(--mi-ink-2)]">Source: {source}</span>
      {checked ? <span> · Checked {checked}</span> : null}
      {confidence ? <span> · {CONFIDENCE_LABELS[confidence]}</span> : null}
    </>
  );
  return (
    <p
      data-testid="source-badge"
      className={cn("text-xs leading-relaxed text-[var(--mi-muted)]", className)}
    >
      {href ? (
        <a href={href} className="underline decoration-[var(--mi-line-strong)] underline-offset-2 hover:text-[var(--mi-ink)]">
          {inner}
        </a>
      ) : (
        inner
      )}
    </p>
  );
}
