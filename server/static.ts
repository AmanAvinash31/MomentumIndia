import express from "express";
import type { Express } from "express";
import fs from "node:fs";
import path from "node:path";
import { registerSeoRoutes, renderPage } from "./seo";
import { LEGACY } from "../client/src/lib/seo";

export function serveStatic(app: Express) {
  const distPath = path.resolve(__dirname, "public");
  if (!fs.existsSync(distPath)) {
    throw new Error(`Could not find the build directory: ${distPath}, make sure to build the client first`);
  }
  // White-page fix: read the shell fresh on every request. The template used
  // to be read once at startup, so a rebuild while the server ran kept serving
  // chunk hashes that no longer existed in dist (Vite empties the output
  // directory) — every fresh navigation then 404'd its main chunk and sat on
  // the loading splash forever. During the brief rebuild window the file may
  // not exist; fall back to the last good copy rather than 500ing.
  let lastGoodTemplate = fs.readFileSync(path.resolve(distPath, "index.html"), "utf-8");
  function readTemplate(): string {
    try {
      const fresh = fs.readFileSync(path.resolve(distPath, "index.html"), "utf-8");
      lastGoodTemplate = fresh;
      return fresh;
    } catch {
      return lastGoodTemplate;
    }
  }

  registerSeoRoutes(app);

  // TWA: Digital Asset Links — must come before express.static and
  // the catch-all below, which 404s paths with a file extension.
  app.get("/.well-known/assetlinks.json", (_req, res) => {
    const file = path.resolve(distPath, ".well-known", "assetlinks.json");
    if (!fs.existsSync(file)) {
      return res.status(404).type("application/json")
        .send('{"error":"assetlinks.json not found"}');
    }
    res.set({ "Content-Type": "application/json", "Cache-Control": "no-cache" });
    // sendFile ignores dotfiles by default and ".well-known" starts with
    // a dot — without this option the file 404s even though it exists.
    res.sendFile(file, { dotfiles: "allow" });
  });

  // Unknown API routes return JSON, never the app shell.
  app.use("/api", (_req, res) => res.status(404).json({ message: "Not found" }));

  // Old addresses move permanently.
  const legacy = new Map(LEGACY);
  app.use((req, res, next) => {
    const to = legacy.get(req.path.replace(/\/+$/, "") || "/");
    if (to && (req.method === "GET" || req.method === "HEAD")) return res.redirect(301, to);
    // Trailing slashes: one canonical form.
    if (req.path.length > 1 && req.path.endsWith("/") && !req.path.startsWith("/assets")) return res.redirect(301, req.path.replace(/\/+$/, "") + (req.url.slice(req.path.length) || ""));
    next();
  });

  app.use(express.static(distPath, {
    index: false,
    setHeaders: (res, file) => {
      if (file.includes(`${path.sep}assets${path.sep}`)) res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      // White-page fix: the service worker script itself must revalidate on
      // every navigation, so a new worker version (mi-v2) is picked up
      // promptly instead of waiting out the browser's up-to-24h worker
      // update check — that is what purges the old mi-v1 caches.
      else if (file.endsWith(`${path.sep}sw.js`)) res.setHeader("Cache-Control", "no-cache");
      else if (/\.(webp|png|jpe?g|svg|ico|woff2?)$/.test(file)) res.setHeader("Cache-Control", "public, max-age=604800");
    },
  }));

  // Every other GET gets the app shell, with page-specific tags and readable content.
  app.get("/{*path}", (req, res) => {
    let p = req.originalUrl.split("?")[0]; try { p = decodeURIComponent(p); } catch { /* malformed escape: use raw */ }
    if (/\.[a-z0-9]{2,5}$/i.test(p)) return res.status(404).type("text/plain").send("Not found");
    const { html, status } = renderPage(readTemplate(), p, req);
    res.status(status).set({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" }).send(html);
  });
}
