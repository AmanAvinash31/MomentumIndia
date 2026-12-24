/**
 * Athlete photo rights / image provenance (v1.4.189, dataset
 * validation #11).
 *
 * The credits already exist in client/src/data/athlete-photo-credits.json
 * (1,100 entries, generated from the verified Commons/PIB photo
 * library): slug, file, licence, attribution, credit_line,
 * file_url, needs_attribution, source. This module wires that file
 * into the athlete/profile API responses — nothing is invented:
 * a slug with no entry stays credit-less (the field is null).
 *
 * The JSON is imported statically so the bundler inlines it into
 * the server build, the same way routes-desk.ts imports
 * content.json — no filesystem path to resolve at runtime.
 */

import creditsData from "../client/src/data/athlete-photo-credits.json";

export interface AthletePhotoCredit {
  slug: string;
  file: string;
  licence: string;
  credit: string;
  attribution: string;
  source: string;
  file_url: string;
  needs_attribution: boolean;
}

interface CreditsFile {
  credits?: {
    slug?: string;
    file?: string;
    licence?: string;
    attribution?: string;
    credit_line?: string;
    file_url?: string;
    needs_attribution?: boolean;
    source?: string;
  }[];
}

function buildIndex(): Map<string, AthletePhotoCredit> {
  const map = new Map<string, AthletePhotoCredit>();
  const rows = (creditsData as CreditsFile).credits ?? [];
  for (const r of rows) {
    if (!r.slug) continue;
    map.set(r.slug, {
      slug: r.slug,
      file: r.file ?? "",
      licence: r.licence ?? "",
      credit: r.credit_line ?? r.attribution ?? "",
      attribution: r.attribution ?? "",
      source: r.source ?? "",
      file_url: r.file_url ?? "",
      needs_attribution: r.needs_attribution ?? false,
    });
  }
  return map;
}

const BY_SLUG = buildIndex();

/**
 * The photo credit for an athlete slug, or null when the library
 * holds no credit for them. A null is credit-less, never a
 * placeholder credit.
 */
export function athletePhotoCredit(slug: string | null | undefined): AthletePhotoCredit | null {
  if (!slug) return null;
  return BY_SLUG.get(slug) ?? null;
}

/** How many slugs the credits file covers (for the manifest/test). */
export function athletePhotoCreditCount(): number {
  return BY_SLUG.size;
}
