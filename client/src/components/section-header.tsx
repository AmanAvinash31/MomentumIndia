/**
 * SectionHeader (v1.4.189 §E2 — CTO/designer review component system).
 *
 * The review's SectionHeader (kicker, title, dek, action) already
 * exists in the tree as SectionHead in ./site.tsx — live and imported
 * by athletes, community, compare, corrections and other pages. This
 * file does NOT duplicate it; it re-exports the live component under
 * the review's name so later page workers import one shared header
 * from the design system instead of inventing a second one.
 *
 * Rule 1 (one primary CTA per section) holds by construction: the
 * header takes a single `action` node, so a section gets at most one
 * primary CTA from its header.
 */
import { SectionHead } from "./site";
import type { ReactNode } from "react";

export function SectionHeader({
  kicker,
  title,
  dek,
  action,
  className,
}: {
  kicker?: string;
  title: ReactNode;
  dek?: ReactNode;
  /** Single action slot — at most one primary CTA (rule 1). */
  action?: ReactNode;
  className?: string;
}) {
  return <SectionHead kicker={kicker} title={title} dek={dek} action={action} className={className} />;
}

export { SectionHead };
