import { useState, useEffect } from "react";
import { ShieldCheck, X } from "lucide-react";
import { cn } from "@/lib/utils";

const CONSENT_KEY = "momentum_cookie_consent";

export type ConsentStatus = "accepted" | "essential" | null;

export function getConsent(): ConsentStatus {
  try {
    return (localStorage.getItem(CONSENT_KEY) as ConsentStatus) || null;
  } catch {
    return null;
  }
}

export function hasConsent(): boolean {
  return getConsent() === "accepted";
}

export function CmpBanner() {
  const [consent, setConsent] = useState<ConsentStatus>(() => {
    // Initial read
    try {
      return (localStorage.getItem(CONSENT_KEY) as ConsentStatus) || null;
    } catch {
      return "essential";
    }
  });

  const save = (status: "accepted" | "essential") => {
    try {
      localStorage.setItem(CONSENT_KEY, status);
    } catch {}
    setConsent(status);
    window.dispatchEvent(new CustomEvent("momentum_consent_change", { detail: status }));
  };

  /* v1.4.116 (home-mobile CLS 0.131, and the open dock-to-bottom item):
     the floating card's height changed when the webfonts swapped
     (font-display: swap), moving its top edge. It now docks flush to the
     bottom edge — a full-width bar with the content centred — and only
     appears once the document fonts are ready (1500ms fallback), so it
     renders once with its final metrics. Visible change, flagged in
     PATCH_NOTES: floating card → docked bottom bar. */
  const [fontsReady, setFontsReady] = useState(false);
  useEffect(() => {
    let done = false;
    const show = () => {
      if (!done) {
        done = true;
        setFontsReady(true);
      }
    };
    try {
      const p = (document as Document & { fonts?: { ready: Promise<unknown> } }).fonts?.ready;
      if (p) p.then(show, show);
      else show();
    } catch {
      show();
    }
    const t = setTimeout(show, 1500);
    return () => {
      done = true;
      clearTimeout(t);
    };
  }, []);

  if (consent !== null || !fontsReady) return null;

  return (
    <aside
      role="region"
      aria-label="Cookie and Privacy Consent"
      data-testid="cmp-banner"
      // On mobile (< lg), sit cleanly above the fixed tab-bar dock (.mi-203-dock)
      // so [data-testid="tab-menu"] and bottom navigation remain 100% clickable
      // even before consent is dismissed.
      className="fixed inset-x-3 bottom-[88px] z-[65] rounded-2xl border border-primary/30 bg-card/95 shadow-2xl backdrop-blur-md lg:inset-x-0 lg:bottom-0 lg:rounded-none lg:border-x-0 lg:border-b-0 lg:border-t"
    >
      <div className="mx-auto flex max-w-xl items-start gap-3 px-4 py-4 sm:px-5">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-bold text-foreground">Your privacy matters to us</h3>
          <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
            Momentum India uses anonymous performance vitals to ensure our multi-sport coverage loads blazing fast. We never sell your personal data.
          </p>
          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <button
              onClick={() => save("accepted")}
              data-testid="cmp-accept"
              className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary px-5 text-xs font-bold text-primary-foreground shadow-sm hover:brightness-105 active:scale-95 transition"
            >
              Accept All
            </button>
            <button
              onClick={() => save("essential")}
              data-testid="cmp-essential"
              className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-border bg-background px-4 text-xs font-bold text-muted-foreground hover:bg-muted hover:text-foreground active:scale-95 transition"
            >
              Essential Only
            </button>
          </div>
        </div>
        <button
          onClick={() => save("essential")}
          aria-label="Close consent banner"
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </aside>
  );
}
