import { useEffect } from "react";
import { useLocation } from "wouter";
import { getConsent } from "@/components/cmp-banner";

/**
 * Google Analytics 4, consent-gated.
 *
 * Activation requires BOTH:
 *  1. A Measurement ID. The default is Aman's real GA4 property
 *     "Momentum India Website" (themomentumindia.com), Measurement ID
 *     G-SZCX58T0Z4, shared by him on 1 Nov 2026. It was the default in
 *     main-line v1.3.14 and was never carried into the v1.4.x line until
 *     v1.4.15 set it here. Setting VITE_GA_MEASUREMENT_ID at build/deploy
 *     time overrides the default (then rebuild).
 *  2. The visitor accepting analytics in the cookie consent banner
 *     ("Accept All"). "Essential Only" or no choice yet = no tracking script
 *     is loaded and no page view is sent.
 *
 * SPA page views are sent manually on route change (send_page_view: false
 * on the initial config), so hash-routing in dev and path-routing in
 * production both report the in-app route, not just the first load.
 */

const GA_ID = (import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined)?.trim() || "G-SZCX58T0Z4";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

let loaded = false;

function loadGtag(): void {
  if (loaded || !GA_ID || typeof document === "undefined") return;
  loaded = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function (...args: unknown[]) {
    window.dataLayer!.push(args);
  };
  window.gtag("js", new Date());
  window.gtag("config", GA_ID, { anonymize_ip: true, send_page_view: false });
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`;
  document.head.appendChild(script);
}

function trackPageView(path: string): void {
  if (!loaded || !GA_ID || typeof window.gtag !== "function") return;
  window.gtag("config", GA_ID, { page_path: path, anonymize_ip: true });
}

export function Analytics() {
  const [loc] = useLocation();

  // Load only after consent is accepted, including when the visitor
  // accepts after this component first mounted.
  useEffect(() => {
    if (getConsent() === "accepted") loadGtag();
    const onConsent = (e: Event) => {
      if ((e as CustomEvent).detail === "accepted") loadGtag();
    };
    window.addEventListener("momentum_consent_change", onConsent);
    return () => window.removeEventListener("momentum_consent_change", onConsent);
  }, []);

  useEffect(() => {
    trackPageView(loc);
  }, [loc]);

  return null;
}
