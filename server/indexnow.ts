const DEFAULT_INDEXNOW_KEY = "118cdc6f3d2c4adaa7a75278ac0ec62c";
const INDEXNOW_HOST = "themomentumindia.com";
const INDEXNOW_ORIGIN = `https://${INDEXNOW_HOST}`;
const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";
const INDEXNOW_MAX_URLS = 10000;

/**
 * Build a canonical https://themomentumindia.com/... URL from a site path.
 */
export function indexNowUrl(path: string): string {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${INDEXNOW_ORIGIN}${cleanPath}`;
}

/**
 * Notify IndexNow of newly added or updated canonical URLs in production.
 * Never throws so background ingestion jobs and admin handlers are unaffected.
 */
export async function notifyIndexNow(urls: string[]): Promise<void> {
  if (process.env.NODE_ENV !== "production" || !Array.isArray(urls) || urls.length === 0) {
    return;
  }

  const key = (process.env.INDEXNOW_KEY || DEFAULT_INDEXNOW_KEY).trim();
  if (!key) {
    return;
  }

  const cleanUrls = Array.from(
    new Set(
      urls
        .filter((u): u is string => typeof u === "string")
        .map((u) => u.trim())
        .filter((u) => u.startsWith(`${INDEXNOW_ORIGIN}/`)),
    ),
  ).slice(0, INDEXNOW_MAX_URLS);

  if (cleanUrls.length === 0) {
    return;
  }

  try {
    const response = await fetch(INDEXNOW_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host: INDEXNOW_HOST,
        key,
        keyLocation: `${INDEXNOW_ORIGIN}/${key}.txt`,
        urlList: cleanUrls,
      }),
    });

    if (response.status !== 200 && response.status !== 202) {
      let detail = "";
      try {
        detail = typeof response.text === "function" ? (await response.text()).slice(0, 200) : "";
      } catch {
        // Ignore body read failures when logging non-OK IndexNow responses.
      }
      console.warn(
        `[indexnow] unexpected response ${response.status} for ${cleanUrls.length} url(s)${detail ? `: ${detail}` : ""}`,
      );
    }
  } catch (err: any) {
    console.warn(`[indexnow] failed to notify ${cleanUrls.length} url(s):`, err?.message || err);
  }
}
