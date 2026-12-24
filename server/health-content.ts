import { fileURLToPath as __fileURLToPath } from "node:url";
const __dirname = __fileURLToPath(new URL(".", import.meta.url));
/**
 * Content health endpoint (v1.4.189, CTO review §2).
 *
 * GET /api/health/content — the site's data-trust gauges, computed
 * live from the same stores the pages read, never hardcoded:
 *
 *   medalTotal            1507, the pinned canonical total
 *                         (tally-api.ts CANONICAL_TALLY — the
 *                         editions table sums to 1,468, so the
 *                         total is taken from the canonical source,
 *                         not computed from the table).
 *   athleteCount          merged profile pages (PEOPLE + roster),
 *                         expected > 3000.
 *   eventCount            verified directory rows (v-*, CONFIRMED /
 *                         CROSS-VERIFIED), expected > 0.
 *   latestNewsDate        newest published news date (DB articles
 *                         plus code-seeded ARTICLES), with newsAgeDays
 *                         and newsFresh (within the News page's own
 *                         7-day window).
 *   facilitiesCount       open SAI centres + Khelo India academies
 *                         from the facilities data — computed, and
 *                         313 on the shipped data (99 open + 214).
 *   matchCentreResults24h results rows published in the last 24h
 *                         (non-negative; 0 is normal on a quiet day).
 *   standardsPhotoPolicy  whether the Standards copy and the About
 *                         photo policy agree that news photography
 *                         is real (Wikimedia / PIB), not
 *                         AI-generated — compared from the actual
 *                         strings served (see below).
 *
 * Alert semantics: ok is false when any count unexpectedly hits
 * zero, when there is no news date at all, or when the photo
 * policies disagree. matchCentreResults24h = 0 does NOT flip ok
 * (a quiet day has no results); newsFresh is reported separately
 * and likewise does not flip ok (staleness is a freshness signal,
 * not a zero count).
 *
 * The photo-policy comparison reads the strings the site actually
 * serves. In production the client source is not in the image, so
 * the check reads the built client bundle (dist/public/assets —
 * what the browser receives) and looks for both policy sentences
 * there; in development (tsx, no built bundle) it falls back to
 * the .tsx source files. If neither is readable the check is
 * false — fail closed, never a silent pass.
 */
import type { Express } from "express";
import fs from "node:fs";
import path from "node:path";
import { publicCache } from "./cache";
import { CANONICAL_TALLY } from "../client/src/lib/tally-api";
import { SAI, ACADEMIES } from "../client/src/data/rise";
import content from "../client/src/data/content.json";

const C: any = content;

/** The two policy sentences, as distinct markers (no em-dash, so
    the match survives bundling). Standards (action-buttons.tsx)
    vs About (explore.tsx). */
export const STANDARDS_PHOTO_MARKER = "News photographs are real photography";
export const ABOUT_PHOTO_MARKER = "News photography on this site is real photography";
/** The pre-188 contradiction (review's strongest finding): the
    Standards tab used to say news photographs are AI-generated. */
export const PHOTO_CONTRADICTION = "Photographs are illustrative and AI-generated";

/**
 * True when the served text carries BOTH policy sentences, both
 * naming real photography from Wikimedia Commons and the Press
 * Information Bureau with an explicit not/never-AI-generated
 * assertion, and nowhere carries the old AI-generated
 * contradiction. Pure: the caller supplies the text (bundle or
 * source files), so the rule is unit-testable without disk.
 */
export function photoPoliciesAligned(text: string): boolean {
  if (!text.includes(STANDARDS_PHOTO_MARKER)) return false;
  if (!text.includes(ABOUT_PHOTO_MARKER)) return false;
  if (!text.includes("Wikimedia Commons")) return false;
  if (!text.includes("Press Information Bureau")) return false;
  if (!/never AI-generated|not AI-generated/i.test(text)) return false;
  if (text.includes(PHOTO_CONTRADICTION)) return false;
  return true;
}

/** Candidate locations for the built client bundle / client source. */
function photoPolicyTextCandidates(): string[] {
  const roots = [
    path.resolve(__dirname, "..", "dist", "public", "assets"),
    path.resolve(__dirname, "public", "assets"),
    path.resolve(process.cwd(), "dist", "public", "assets"),
    path.resolve(process.cwd(), "client", "public", "assets"),
  ];
  const texts: string[] = [];
  for (const dir of roots) {
    try {
      if (!fs.existsSync(dir)) continue;
      for (const f of fs.readdirSync(dir)) {
        if (!f.endsWith(".js")) continue;
        try {
          texts.push(fs.readFileSync(path.join(dir, f), "utf8"));
        } catch {}
      }
      if (texts.length) return texts;
    } catch {}
  }
  // Development fallback: the .tsx sources (no built bundle yet).
  const srcs = [
    path.resolve(__dirname, "..", "client", "src", "components", "action-buttons.tsx"),
    path.resolve(__dirname, "..", "client", "src", "pages", "explore.tsx"),
    path.resolve(process.cwd(), "client", "src", "components", "action-buttons.tsx"),
    path.resolve(process.cwd(), "client", "src", "pages", "explore.tsx"),
  ];
  for (const f of srcs) {
    try {
      if (fs.existsSync(f)) texts.push(fs.readFileSync(f, "utf8"));
    } catch {}
  }
  return texts;
}

/** The photo-policy comparison against the served text. False
    when the text cannot be read at all (fail closed). */
export function checkStandardsPhotoPolicy(): boolean {
  const texts = photoPolicyTextCandidates();
  if (!texts.length) return false;
  return photoPoliciesAligned(texts.join("\n"));
}

export interface ContentHealthValues {
  medalTotal: number;
  athleteCount: number;
  eventCount: number;
  latestNewsDate: string | null;
  facilitiesCount: number;
  matchCentreResults24h: number;
  standardsPhotoPolicy: boolean;
}

export interface ContentHealth extends ContentHealthValues {
  ok: boolean;
  newsAgeDays: number | null;
  newsFresh: boolean;
  checkedAt: string;
}

/** Pure: the response shape + ok flag from collected values. */
export function buildContentHealth(values: ContentHealthValues, now: Date = new Date()): ContentHealth {
  const ageDays =
    values.latestNewsDate && /^\d{4}-\d{2}-\d{2}$/.test(values.latestNewsDate)
      ? Math.max(0, Math.floor((now.getTime() - new Date(`${values.latestNewsDate}T00:00:00Z`).getTime()) / 86400000))
      : null;
  const ok =
    values.medalTotal > 0 &&
    values.athleteCount > 0 &&
    values.eventCount > 0 &&
    values.facilitiesCount > 0 &&
    values.latestNewsDate !== null &&
    values.standardsPhotoPolicy;
  return {
    ...values,
    ok,
    newsAgeDays: ageDays,
    newsFresh: ageDays !== null && ageDays <= 7,
    checkedAt: now.toISOString(),
  };
}

/**
 * Collect the values from the real stores. Dynamic imports keep
 * this module importable without booting the database (the stores
 * run their idempotent migrations on import); the route calls this
 * per request (behind a short public cache).
 */
export async function collectContentHealth(): Promise<ContentHealthValues> {
  const { articlesStorage, sqlite } = await import("./storage");
  const { eventsStorage } = await import("./events-storage");
  const { validAthleteSlugs } = await import("./seo");

  const medalTotal = CANONICAL_TALLY.total;

  let athleteCount = 0;
  try {
    athleteCount = validAthleteSlugs().size;
  } catch {
    athleteCount = 0;
  }

  let eventCount = 0;
  try {
    eventCount = eventsStorage.listVerified().length;
  } catch {
    eventCount = 0;
  }

  let latestNewsDate: string | null = null;
  try {
    const dbLatest = articlesStorage.list("published", 1)[0]?.published_at as string | undefined;
    const codeLatest = (C.ARTICLES ?? [])
      .map((a: any) => String(a.date ?? "").slice(0, 10))
      .filter((d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d))
      .sort()
      .pop() as string | undefined;
    const candidates = [dbLatest?.slice(0, 10), codeLatest].filter((d): d is string => !!d && /^\d{4}-\d{2}-\d{2}$/.test(d));
    latestNewsDate = candidates.length ? candidates.sort().pop()! : null;
  } catch {
    latestNewsDate = null;
  }

  // Open SAI centres + Khelo India academies, from the same
  // official-list data the Facilities page renders. Closed SAI
  // centres (18) are not counted — they are not places to train.
  const facilitiesCount = SAI.filter((x) => x.st === "open").length + ACADEMIES.length;

  let matchCentreResults24h = 0;
  try {
    const row = sqlite.prepare("SELECT COUNT(*) c FROM results WHERE published_at >= datetime('now', '-1 day')").get() as { c: number };
    matchCentreResults24h = Math.max(0, row?.c ?? 0);
  } catch {
    matchCentreResults24h = 0;
  }

  return {
    medalTotal,
    athleteCount,
    eventCount,
    latestNewsDate,
    facilitiesCount,
    matchCentreResults24h,
    standardsPhotoPolicy: checkStandardsPhotoPolicy(),
  };
}

export function registerHealthRoutes(
  app: Express,
  collect: () => Promise<ContentHealthValues> = collectContentHealth,
): void {
  app.get("/api/health/content", publicCache(5, 30), async (_req, res) => {
    try {
      const values = await collect();
      res.json(buildContentHealth(values));
    } catch {
      res.status(503).json({ ok: false, message: "Content health check unavailable." });
    }
  });
}
