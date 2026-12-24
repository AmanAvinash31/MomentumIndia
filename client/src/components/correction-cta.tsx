/**
 * CorrectionCTA (v1.4.189 §E2 — CTO/designer review component system).
 *
 * "Report an error" — links to the public corrections route built in
 * v1.4.185: /about/corrections (route in client/src/App.tsx, page in
 * client/src/pages/corrections.tsx, backed by GET/POST /api/corrections).
 * Rendered at the foot of MethodologyDrawer and beside any SourceBadge
 * that needs one (review § data trust layer).
 */
import { Link } from "wouter";
import { Flag } from "lucide-react";
import { cn } from "@/lib/utils";

export function CorrectionCTA({
  label = "Report an error",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <Link
      href="/about/corrections"
      data-testid="correction-cta"
      className={cn(
        "inline-flex min-h-11 items-center gap-2 rounded-[var(--mi-radius-btn)] px-3 text-sm font-semibold text-[var(--mi-saffron-text)] shadow-[inset_0_0_0_1px_var(--mi-saffron-soft-line)] hover:bg-[var(--mi-saffron-soft)]",
        className,
      )}
    >
      <Flag className="h-4 w-4 shrink-0" aria-hidden="true" />
      {label}
    </Link>
  );
}
