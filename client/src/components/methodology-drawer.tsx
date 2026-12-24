/**
 * MethodologyDrawer (v1.4.189 §E2 — CTO/designer review component system).
 *
 * "How we count" — counting rules and caveats for any figure on a
 * public page, with a CorrectionCTA at the foot (review § data trust
 * layer: every public card should be able to render source, last
 * checked, confidence and a correction CTA).
 *
 * Built on the existing shadcn Drawer (client/src/components/ui/drawer,
 * already used by /events), not a new overlay system.
 */
import { useState } from "react";
import { CircleHelp } from "lucide-react";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { CorrectionCTA } from "./correction-cta";

export function MethodologyDrawer({
  title = "How we count",
  rules,
  caveats,
  triggerLabel = "How we count",
}: {
  title?: string;
  /** Counting rules, in the order they should be read. */
  rules: string[];
  /** Caveats and known limits — shown under their own heading. */
  caveats?: string[];
  triggerLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <DrawerTrigger asChild>
        <button
          type="button"
          data-testid="methodology-drawer-trigger"
          className="inline-flex min-h-11 items-center gap-2 rounded-[var(--mi-radius-btn)] px-3 text-sm font-semibold text-[var(--mi-saffron-text)] shadow-[inset_0_0_0_1px_var(--mi-saffron-soft-line)] hover:bg-[var(--mi-saffron-soft)]"
        >
          <CircleHelp className="h-4 w-4 shrink-0" aria-hidden="true" />
          {triggerLabel}
        </button>
      </DrawerTrigger>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{title}</DrawerTitle>
          <DrawerDescription>Counting rules and caveats behind the figures on this page.</DrawerDescription>
        </DrawerHeader>
        <div className="max-h-[60vh] space-y-5 overflow-y-auto px-4 pb-2">
          <section>
            <h3 className="text-sm font-bold uppercase tracking-[0.08em] text-[var(--mi-muted)]">
              Counting rules
            </h3>
            <ul className="mt-2 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--mi-ink)]">
              {rules.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </section>
          {caveats && caveats.length > 0 ? (
            <section>
              <h3 className="text-sm font-bold uppercase tracking-[0.08em] text-[var(--mi-muted)]">Caveats</h3>
              <ul className="mt-2 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--mi-ink)]">
                {caveats.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
        <DrawerFooter>
          <CorrectionCTA />
          <DrawerClose asChild>
            <button
              type="button"
              className="inline-flex min-h-11 items-center justify-center rounded-[var(--mi-radius-btn)] bg-[var(--mi-surface-2)] px-4 text-sm font-semibold text-[var(--mi-ink)]"
            >
              Close
            </button>
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
