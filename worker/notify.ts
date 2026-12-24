import { SITE_ORIGIN } from "../shared/brand";
import type { Env } from "./types";

const DEFAULT_INDEXNOW_KEY = "118cdc6f3d2c4adaa7a75278ac0ec62c";
const INDEXNOW_HOST = "themomentumindia.com";
const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";
const WEBSUB_HUB_ENDPOINT = "https://pubsubhubbub.appspot.com/";

export function indexNowKeyFor(env?: Pick<Env, "INDEXNOW_KEY">): string {
  return (env?.INDEXNOW_KEY || DEFAULT_INDEXNOW_KEY).trim();
}

export function canonicalSiteUrl(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return `${SITE_ORIGIN}${pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`}`;
}

/**
 * Non-blocking discovery notifier for Cloudflare Workers:
 * - IndexNow batch ping (Bing / DuckDuckGo / Yahoo) for newly added or updated canonical URLs
 * - Lightweight WebSub hub publish ping for /rss.xml and /news.xml
 */
export async function pingDiscoveryHubs(
  env: Pick<Env, "INDEXNOW_KEY"> | undefined,
  pathsOrUrls: readonly string[],
  options: { pingWebSub?: boolean } = {},
): Promise<void> {
  const key = indexNowKeyFor(env);
  const urlList = Array.from(
    new Set(
      pathsOrUrls
        .map((u) => canonicalSiteUrl(String(u || "").trim()))
        .filter((u) => u.startsWith(`${SITE_ORIGIN}/`)),
    ),
  ).slice(0, 10000);

  if (urlList.length > 0 && key) {
    try {
      await fetch(INDEXNOW_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({
          host: INDEXNOW_HOST,
          key,
          keyLocation: `${SITE_ORIGIN}/${key}.txt`,
          urlList,
        }),
        signal: AbortSignal.timeout(5000),
      });
    } catch {
      // Never allow external ping latency/failures to interrupt cron or admin flows.
    }
  }

  if (options.pingWebSub !== false) {
    for (const feedUrl of [`${SITE_ORIGIN}/feed.xml`, `${SITE_ORIGIN}/rss.xml`, `${SITE_ORIGIN}/news.xml`]) {
      try {
        await fetch(WEBSUB_HUB_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            "hub.mode": "publish",
            "hub.url": feedUrl,
          }).toString(),
          signal: AbortSignal.timeout(4000),
        });
      } catch {
        // Non-blocking WebSub ping failure is intentionally swallowed.
      }
    }
  }
}
