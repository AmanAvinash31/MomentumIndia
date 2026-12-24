/**
 * Homepage hero lead rule — v1.4.192 (Aman, 8 Dec 2026 ~18:08 SGT:
 * "Rule: always an ongoing major"). Standing rule from now on: the
 * hero ALWAYS features an ongoing major event, by an automatic
 * date-driven rule.
 *
 * ONE rule, TWO consumers — the client heroLead (home-f1.tsx) and the
 * server first-paint seed (window.__MI_HERO__ in server/seo.ts) both
 * call these pickers, so the seed and the client can never disagree
 * about which event leads. Pure and dependency-free: it reads only the
 * fields below, so the seed object must carry them all (seo.ts
 * includes them in the embedded JSON).
 *
 * Priority (after the two expired Test windows, which heroLead keeps
 * exactly as-is and which simply never fire now):
 *   1. ONGOING MAJOR — tier-ranked pick among eligible rows with
 *      start_date <= today <= end_date. Kind "ongoing-major".
 *   2. NEXT UPCOMING MAJOR — current "major" behaviour in ordering
 *      (earliest start_date among end_date >= today, then event_name)
 *      BUT restricted to eligible rows. Kind "major".
 *   3. NEWEST DESK STORY — unchanged fallback (heroLead's story branch).
 *
 * Eligibility (steps 1 and 2): verification_status CONFIRMED or
 * CROSS-VERIFIED (defensive; the directory already serves verified
 * rows), start_date AND end_date non-null, date_precision === 'EXACT'.
 * The precision filter is what excludes the Khelo India Para Games
 * twin row (khelo-india-para-games-2026, date_precision TBA,
 * placeholder 1 Dec 2026–31 Jan 2027) — it is NEVER named as a
 * special case in code. It also excludes the year-window rows v-386
 * (FIFA U-17 Women's World Cup 2027) and v-389 (Archery Asia Cup
 * 2027 Leg 2), both TBA 1 Jan–31 Dec 2027, and Hero Hockey India
 * League 2027 v-338 (APPROXIMATE), and the NULL-dated canonical
 * v-322. Live effect on the shipped data: without the EXACT guard,
 * step 2 on 25 Jan 2027 would pick v-389 (earliest start in the
 * verified set); with it, step 2 picks v-344.
 *
 * Junior exclusion (step 1 only): a row is junior-only when its
 * age_category contains junior/youth/sub-junior/cadet/under-/U<number>/
 * kids (case-insensitive) AND does not contain "senior". The DB
 * carries many more age_category values than the DirectoryPageEvent
 * type's literals ("Adult", "Mixed", "Senior (open)", "Senior,
 * Junior and Sub-Junior", ...), so this is a runtime string check,
 * never a type-narrowed comparison. It excludes the 2nd Junior Roll
 * Ball World Cup v-504 (age Junior) and must NOT exclude
 * multi-category rows that include Senior (e.g. shooting nationals
 * "Senior, Junior and Sub-Junior"). Step 2 has no junior exclusion
 * and no tier filter, by design.
 *
 * Tier ranking (step 1):
 *   Tier 1: event_type === 'League'
 *   Tier 2: competition_level === 'International' AND event_type in
 *           ('World Cup', 'World Championship', 'World Cup Final',
 *            'Multi-sport Games', 'Continental Championship')
 *   Tier 3: competition_level === 'National' AND event_type in
 *           ('National Championship', 'Championship')
 * Within a tier: earliest start_date, then event_name (deterministic;
 * matches the existing sort).
 *
 * Sweep vs the shipped data.db (Dec 2026–Mar 2027, reproduced as a
 * fixture in tests/unit/v1-4-192.test.ts): 8 Dec 2026 → IWL v-257
 * (tier 1); 9 Dec → IWL v-257 (PVL v-290 is tier 1 too but started
 * later, 30 Nov); 24 Jan 2027 → 61st National Cross-Country
 * Championships v-533 (tier 3); 25 Jan–18 Feb → NO ongoing major
 * (falls to step 2/3); 19 Feb → 6th Senior Federation Cup v-530
 * (tier 3); 23 Feb → 20th National Circle Style Kabaddi
 * Championship v-531 (tier 3); 25 Feb–28 Mar → none; 29 Mar →
 * ITTF World Cup 2027 v-350 (tier 2).
 */

/** Minimal event shape the rule reads. Both DirectoryPageEvent
 * (client) and Event2026Record (server) satisfy it structurally;
 * age_category is deliberately `string | null` here, wider than the
 * type literals, because the DB carries values outside them. */
export interface HeroLeadEvent {
  event_id: string;
  event_name: string;
  event_type: string | null;
  competition_level: string;
  age_category: string | null;
  start_date: string | null;
  end_date: string | null;
  date_precision: string;
  verification_status: string;
  /** Stored status; POSTPONED/CANCELLED rows are never hero-eligible
   * (v4.0.5, v-315). Optional for older fixtures. */
  event_status?: string;
}

/** Step 1 + 2 eligibility: verified, dated, EXACT precision. */
export function isHeroEligible(ev: HeroLeadEvent): boolean {
  return (
    (ev.verification_status === "CONFIRMED" || ev.verification_status === "CROSS-VERIFIED") &&
    ev.start_date != null &&
    ev.end_date != null &&
    ev.date_precision === "EXACT" &&
    ev.event_status !== "POSTPONED" &&
    ev.event_status !== "CANCELLED"
  );
}

/** Step 1 junior exclusion (runtime string check — see header). */
export function isJuniorOnlyAge(ageCategory: string | null): boolean {
  if (!ageCategory) return false;
  const age = ageCategory.toLowerCase();
  if (age.includes("senior")) return false;
  return /junior|youth|sub-junior|cadet|under-|u\d+|kids/.test(age);
}

/** Tier of an eligible row for step 1, or null when it is not a major. */
export function heroTier(ev: HeroLeadEvent): 1 | 2 | 3 | null {
  if (ev.event_type === "League") return 1;
  if (
    ev.competition_level === "International" &&
    (ev.event_type === "World Cup" ||
      ev.event_type === "World Championship" ||
      ev.event_type === "World Cup Final" ||
      ev.event_type === "Multi-sport Games" ||
      ev.event_type === "Continental Championship")
  ) {
    return 2;
  }
  if (
    ev.competition_level === "National" &&
    (ev.event_type === "National Championship" || ev.event_type === "Championship")
  ) {
    return 3;
  }
  return null;
}

function byStartThenName(a: HeroLeadEvent, b: HeroLeadEvent): number {
  return (a.start_date ?? "").localeCompare(b.start_date ?? "") || a.event_name.localeCompare(b.event_name);
}

/**
 * Step 1 — ONGOING MAJOR: tier-ranked pick among eligible,
 * non-junior-only rows with start_date <= today <= end_date.
 * Within a tier: earliest start_date, then event_name.
 */
export function pickOngoingMajor<T extends HeroLeadEvent>(
  events: readonly T[] | undefined,
  today: string,
): T | undefined {
  const ranked = (events ?? [])
    .filter((e) => isHeroEligible(e))
    .filter((e) => !isJuniorOnlyAge(e.age_category))
    .filter((e) => (e.start_date ?? "") <= today && today <= (e.end_date ?? ""))
    .map((e) => ({ e, tier: heroTier(e) }))
    .filter((x): x is { e: T; tier: 1 | 2 | 3 } => x.tier !== null)
    .sort((a, b) => a.tier - b.tier || byStartThenName(a.e, b.e));
  return ranked[0]?.e;
}

/**
 * Step 2 — NEXT UPCOMING MAJOR: earliest start_date among eligible
 * rows with end_date >= today, then event_name. Same ordering as the
 * old "major" behaviour, restricted to eligible (EXACT-date) rows —
 * the twin guard. No tier filter and no junior exclusion here, by
 * design.
 */
export function pickNextMajor<T extends HeroLeadEvent>(
  events: readonly T[] | undefined,
  today: string,
): T | undefined {
  return (events ?? [])
    .filter((e) => isHeroEligible(e))
    .filter((e) => (e.end_date ?? "") >= today)
    .sort(byStartThenName)[0];
}
