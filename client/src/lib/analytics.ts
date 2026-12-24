import { useEffect, useRef } from "react";
import { useLocation } from "wouter";

/**
 * Google Tag Manager (GTM-KMCXRWQN) SPA Route Analytics.
 * The single GTM container script is loaded immediately after <head> in index.html;
 * no duplicate Google tags are injected at runtime.
 */

declare global {
  interface Window {
    dataLayer?: unknown[];
  }
}

export function Analytics() {
  const [loc] = useLocation();
  const lastTrackedRef = useRef<string>("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const search = window.location.search || "";
    const pagePath = `${loc}${search}`;
    if (lastTrackedRef.current === pagePath) return;
    lastTrackedRef.current = pagePath;

    const timer = window.setTimeout(() => {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({
        event: "page_view",
        page_path: pagePath,
        page_title: document.title,
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loc]);

  return null;
}
