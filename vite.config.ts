import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { brandEntities } from "./shared/brand";
import path from "node:path";

export default defineConfig({
  plugins: [react(), {
    name: "brand-schema",
    transformIndexHtml() {
      return brandEntities().map(node => ({
        tag: "script", attrs: { type: "application/ld+json" }, children: JSON.stringify(node),
      }));
    },
  }],
  resolve: {
    alias: [
      { find: "@", replacement: path.resolve(import.meta.dirname, "client", "src") },
      { find: "@shared", replacement: path.resolve(import.meta.dirname, "shared") },
      { find: "@assets", replacement: path.resolve(import.meta.dirname, "attached_assets") },
      // Build-time fix (v1.4.79): the bare `lucide-react` specifier resolves
      // to client/src/lib/lucide-icons.ts, which re-exports only the 104
      // icons the site actually uses. Without this, Rollup loads and
      // treeshakes all 1,745 icon modules behind the package index on every
      // build. The regex matches ONLY the bare specifier, so the shim's own
      // per-icon imports (lucide-react/dist/...) still resolve normally.
      { find: /^lucide-react$/, replacement: path.resolve(import.meta.dirname, "client", "src", "lib", "lucide-icons.ts") },
    ],
  },
  root: path.resolve(import.meta.dirname, "client"),
  base: "/",
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
    // Skip the gzip/brotli size report: it costs seconds on a 60-chunk
    // bundle and changes nothing about the output (v1.4.79 build-time fix).
    reportCompressedSize: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          /* v1.4.116 (Lighthouse: unused JS ~200 KiB on every page).
             - react / react-dom / scheduler are pinned to the entry chunk
               ("index"): they are imported by every route, so they belong
               in the entry. Without this, Rollup parked React + ReactDOM
               inside recharts-vendor (524 KiB, up from 101 KiB) and the
               jsx runtime inside motion-vendor, so the entry statically
               imported both vendor chunks on every page anyway.
             - clsx + tailwind-merge are used by the shell's cn() (utils.ts)
               AND by recharts; Rollup deduped clsx into the recharts-vendor
               chunk, so the entry chunk statically imported the whole
               recharts chunk on every page. Pin them to the entry chunk
               too, so the main bundle no longer imports recharts-vendor.
             - @radix-ui is no longer grouped: the shell uses only dialog /
               toast / tooltip, so the 79 KiB single radix chunk dragged in
               primitives only the lazy routes use (~37 KiB wasted). Without
               the grouping Rollup splits radix per usage, and the lazy-route
               primitives load with their routes.
             - recharts / leaflet / framer-motion keep their vendor chunks:
               they now load only with the lazy routes that import them
               (nation/rise charts, events/home maps) — see App.tsx (the
               MotionConfig moved into nation.tsx / rise.tsx) and home.tsx
               (Leaflet is dynamically imported inside the map effect). */
          if (id.includes("node_modules/react/") || id.includes("node_modules/react-dom/") || id.includes("node_modules/scheduler/")) return "index";
          if (id.includes("node_modules/clsx") || id.includes("node_modules/tailwind-merge")) return "index";
          if (id.includes("node_modules/recharts")) return "recharts-vendor";
          if (id.includes("node_modules/leaflet")) return "leaflet-vendor";
          if (id.includes("node_modules/framer-motion")) return "motion-vendor";
        },
      },
    },
  },
  server: {
    fs: {
      strict: false,
      allow: [path.resolve(import.meta.dirname)],
      deny: ["**/.*"],
    },
  },
});
