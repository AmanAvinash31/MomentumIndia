/**
 * v1.4.117 — TWA wrapper prep pack applied to the site (Aman approved,
 * 25 Nov 2026): the fixed manifest (192/512 PNG + 512 maskable icons),
 * the three icons, the assetlinks.json file and the server route that
 * serves it, all from ~/workspace/twa-wrapper/. The fingerprint stays
 * the placeholder REPLACE_WITH_SHA256_FINGERPRINT_FROM_YOUR_SIGNING_KEY
 * — the real one comes from the signing key later; nothing invented.
 * twa-manifest.json and generate-icons.py stay with the pack and are
 * NOT shipped in the site zip. favicon.svg is unchanged (still the
 * site favicon, still referenced by client/index.html).
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "..", "..");

function readJson(rel: string): any {
  return JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf-8"));
}

function pngSize(rel: string): [number, number] {
  const buf = fs.readFileSync(path.join(ROOT, rel));
  // PNG signature + IHDR width/height (big-endian uint32 at offsets 16/20).
  expect(buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), rel).toBe(true);
  return [buf.readUInt32BE(16), buf.readUInt32BE(20)];
}

describe("v1.4.117 — TWA prep pack applied", () => {
  it("the manifest lists exactly the three PNG icons, no SVG", () => {
    const manifest = readJson("client/public/manifest.webmanifest");
    expect(manifest.name).toBe("The Momentum India");
    expect(manifest.short_name).toBe("Momentum India");
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/");
    expect(manifest.scope).toBe("/");
    expect(manifest.icons).toEqual([
      { purpose: "any", sizes: "192x192", src: "/icon-192.png", type: "image/png" },
      { purpose: "any", sizes: "512x512", src: "/icon-512.png", type: "image/png" },
      { purpose: "maskable", sizes: "512x512", src: "/icon-512-maskable.png", type: "image/png" },
    ]);
    expect(JSON.stringify(manifest.icons)).not.toContain("favicon.svg");
  });

  it("the three icons are real PNGs at the right sizes", () => {
    expect(pngSize("client/public/icon-192.png")).toEqual([192, 192]);
    expect(pngSize("client/public/icon-512.png")).toEqual([512, 512]);
    expect(pngSize("client/public/icon-512-maskable.png")).toEqual([512, 512]);
  });

  it("assetlinks.json names the package with the placeholder fingerprint", () => {
    const links = readJson("client/public/.well-known/assetlinks.json");
    expect(links).toHaveLength(1);
    expect(links[0].relation).toEqual(["delegate_permission/common.handle_all_urls"]);
    expect(links[0].target.namespace).toBe("android_app");
    expect(links[0].target.package_name).toBe("com.themomentumindia.app");
    expect(links[0].target.sha256_cert_fingerprints).toEqual([
      "REPLACE_WITH_SHA256_FINGERPRINT_FROM_YOUR_SIGNING_KEY",
    ]);
  });

  it("server/static.ts serves assetlinks before express.static and the catch-all", () => {
    const src = fs.readFileSync(path.join(ROOT, "server/static.ts"), "utf-8");
    const routeAt = src.indexOf('app.get("/.well-known/assetlinks.json"');
    expect(routeAt).toBeGreaterThan(-1);
    const seoAt = src.indexOf("registerSeoRoutes(app);");
    const staticAt = src.indexOf("app.use(express.static(distPath");
    const catchAllAt = src.indexOf('app.get("/{*path}"');
    expect(seoAt).toBeGreaterThan(-1);
    expect(staticAt).toBeGreaterThan(routeAt);
    expect(catchAllAt).toBeGreaterThan(routeAt);
    expect(routeAt).toBeGreaterThan(seoAt);
    expect(src).toContain('"Content-Type": "application/json"');
    expect(src).toContain('".well-known", "assetlinks.json"');
    // sendFile ignores dotfiles by default and ".well-known" starts with
    // a dot — without this the route 404s even though the file exists.
    expect(src).toContain('dotfiles: "allow"');
  });

  it("favicon.svg is still the site favicon and index.html still references it", () => {
    expect(fs.existsSync(path.join(ROOT, "client/public/favicon.svg"))).toBe(true);
    const html = fs.readFileSync(path.join(ROOT, "client/index.html"), "utf-8");
    expect(html).toContain('<link rel="icon" type="image/svg+xml" href="/favicon.svg" />');
    expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest" />');
  });

  it("the Bubblewrap config and icon generator are NOT shipped in the site", () => {
    expect(fs.existsSync(path.join(ROOT, "twa-manifest.json"))).toBe(false);
    expect(fs.existsSync(path.join(ROOT, "generate-icons.py"))).toBe(false);
    expect(fs.existsSync(path.join(ROOT, "client/public/twa-manifest.json"))).toBe(false);
  });
});
