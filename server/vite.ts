import type { Express } from 'express';
import { createServer as createViteServer, createLogger } from "vite";
import type { Server } from 'node:http';
import viteConfig from "../vite.config";
import fs from "node:fs";
import path from "node:path";
import { nanoid } from "nanoid";
import { registerSeoRoutes, renderPage } from "./seo";
import { withNonce } from "./static";
import { LEGACY } from "../client/src/lib/seo";

const viteLogger = createLogger();

export async function setupVite(server: Server, app: Express) {
  registerSeoRoutes(app);

  // Old addresses move permanently (parity with server/static.ts).
  const legacy = new Map(LEGACY);
  app.use((req, res, next) => {
    const to = legacy.get(req.path.replace(/\/+$/, "") || "/");
    if (to && (req.method === "GET" || req.method === "HEAD")) return res.redirect(301, to);
    if (
      req.path.length > 1 &&
      req.path.endsWith("/") &&
      !req.path.startsWith("/assets") &&
      !req.path.startsWith("/src") &&
      !req.path.startsWith("/@")
    ) {
      return res.redirect(301, req.path.replace(/\/+$/, "") + (req.url.slice(req.path.length) || ""));
    }
    next();
  });

  const serverOptions = {
    middlewareMode: true,
    hmr: { server, path: "/vite-hmr" },
    allowedHosts: true as const,
    fs: {
      strict: false,
      allow: [
        path.resolve(import.meta.dirname, ".."),
        path.resolve(import.meta.dirname, "../.."),
      ],
      deny: ["**/.*"],
    },
  };

  const vite = await createViteServer({
    ...viteConfig,
    configFile: false,
    customLogger: {
      ...viteLogger,
      error: (msg, options) => {
        viteLogger.error(msg, options);
      },
    },
    server: serverOptions,
    appType: "custom",
  });

  app.use(vite.middlewares);

  app.use("/{*path}", async (req, res, next) => {
    const url = req.originalUrl;
    let p = url.split("?")[0];
    try { p = decodeURIComponent(p); } catch {}
    if (p.startsWith("/api") || /\.[a-z0-9]{2,5}$/i.test(p)) return next();

    try {
      const clientTemplate = path.resolve(
        import.meta.dirname,
        "..",
        "client",
        "index.html",
      );

      // always reload the index.html file from disk incase it changes
      let template = await fs.promises.readFile(clientTemplate, "utf-8");
      template = template.replace(
        `src="/src/main.tsx"`,
        `src="/src/main.tsx?v=${nanoid()}"`,
      );
      const transformed = await vite.transformIndexHtml(url, template);
      const { html, status, noindex, nofollow } = renderPage(transformed, p, req);
      const headers: Record<string, string> = {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-cache, no-store, must-revalidate",
      };
      if (noindex) headers["X-Robots-Tag"] = nofollow ? "noindex, nofollow" : "noindex, follow";
      res.status(status).set(headers).end(withNonce(html, req.cspNonce));
    } catch (e) {
      vite.ssrFixStacktrace(e as Error);
      next(e);
    }
  });
}
