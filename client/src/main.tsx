import { createRoot } from "react-dom/client";
import App from "./App";
import { ErrorBoundary } from "./components/error-boundary";
import "./fonts.css";
import "./index.css";
// v1.4.184 §3: the premium layer loads AFTER the base stylesheet so
// its component classes win over base rules; fonts stay first so
// @font-face is registered before any text renders.
import "./mi-premium.css";
// Momentum India V3.0: unified editorial, interaction and responsive quality layer.
import "./mi-v3.css";
// V3.0 editorial refinement: calmer spacing and more legible typography.
import "./mi-v3-editorial.css";
import { initWebVitals } from "./lib/vitals";

// Initialize anonymous web vitals beaconing — after the first paint, never
// on the critical path (v1.4.8). The observers use buffered:true, so LCP/CLS
// entries from before install are still delivered.
if (typeof window !== "undefined") {
  // requestIdleCallback is declared on Window in lib.dom, so the `in`
  // check narrows the else branch to never — read it through a cast.
  const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void }).requestIdleCallback;
  if (typeof ric === "function") {
    ric(() => initWebVitals(), { timeout: 1500 });
  } else {
    window.addEventListener("load", () => setTimeout(initWebVitals, 0));
  }
}

// Installable app: register the service worker (static assets + shell only;
// API/admin are never cached, see client/public/sw.js).
if (typeof window !== "undefined" && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}

// The production server injects window.__MI_PATH__ and serves real paths (/news/...).
// Static previews (no server) fall back to hash addresses (#/news/...).
export const PATH_MODE = typeof window !== "undefined" && (Boolean((window as any).__MI_PATH__) || /^https?:$/i.test(window.location.protocol));

if (PATH_MODE) {
  // Old shared links like /#/news/story move to /news/story.
  if (window.location.hash.startsWith("#/")) window.history.replaceState(null, "", window.location.hash.slice(1) || "/");
} else if (!window.location.hash) {
  // keep path-based routing without forcing #/
}

createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);

// White-page fix: signal the boot fallback in index.html that the app
// started. If the main chunk fails to load, this never runs and the fallback
// shows a Reload button instead of a stuck loading screen.
(window as unknown as { __MI_MOUNTED__?: boolean }).__MI_MOUNTED__ = true;

