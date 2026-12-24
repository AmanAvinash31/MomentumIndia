/**
 * People counts — registration overrides (v1.3.45).
 *
 * The "going" button is offered ONLY where entries are genuinely open.
 * That is decided by a field rule (see isGoingAllowedForEvent) PLUS this
 * researched override table, because the dataset's own fields cannot express
 * every truth:
 *   - A null registration_deadline does NOT mean "open for ever" — several
 *     events closed entries without ever publishing a deadline (Kaveri,
 *     Monduro, UST Trivandrum, National Squash), and several national
 *     championships are state-team / nomination only, so a visitor cannot
 *     enter them at all.
 *   - Two chess nationals have a real hard entry deadline (22 Nov 2026)
 *     that the dataset either omits (v-288) or stores as the early-bird
 *     deadline (v-289); the override carries the corrected deadline so the
 *     going button disappears when entries actually close.
 *
 * Every row below was verified 9 Nov 2026 against the organiser's or
 * federation's own page (or, where no public page states it, the dashboard
 * enrichment research of 7 Nov 2026). The override is seeded once on boot
 * (INSERT OR IGNORE) — it never overwrites a row an admin has changed, and
 * it never touches an event record. To change an override after deploy,
 * update the row in event_registration_overrides (no admin UI exists yet —
 * see PATCH_NOTES.md, open items).
 *
 * The field rule alone says 37 events are open; these 9 closures bring the
 * going-eligible set to 28 — the same count as the dashboard's Participate
 * lane, with the composition corrected (Kaveri out, National Chess in).
 */

export type RegistrationOverrideStatus = "open" | "closed" | "not_announced";

export interface RegistrationOverride {
  event_id: string;
  status: RegistrationOverrideStatus;
  reason: string;
  source: string | null;
  /** Corrected registration deadline (YYYY-MM-DD), or null to use the event's own. */
  deadline: string | null;
  verified_at: string; // YYYY-MM-DD
}

export interface RegistrationOverrideSeed extends RegistrationOverride {}

/**
 * event_id, status, reason, source, deadline, verified_at.
 * Status "closed" also covers "not open to the public" (state-team and
 * nomination-only events): a visitor cannot enter them, so no going button.
 */
export const REGISTRATION_OVERRIDE_SEED: RegistrationOverrideSeed[] = [
  {
    event_id: "v-252",
    status: "closed",
    reason:
      "Registration was requested by 30 Oct 2026 (Goalpara district letter); grassroots competitions under way 7-20 Nov 2026.",
    source: "Dashboard enrichment research e-030 (Goalpara district letter), verified 7 Nov 2026",
    deadline: null,
    verified_at: "2026-11-09",
  },
  {
    event_id: "v-253",
    status: "closed",
    reason: "Registration closed 2 Nov 2026.",
    source: "https://monduro.in/",
    deadline: null,
    verified_at: "2026-11-09",
  },
  {
    event_id: "v-265",
    status: "closed",
    reason: "Registration was open till 5 Nov 2026; now Registration Closed for all four distances.",
    source: "https://mysamay.in/public/event/info/e3e02f08-0651-493f-b7eb-953a359bf17f",
    deadline: null,
    verified_at: "2026-11-09",
  },
  {
    event_id: "v-266",
    status: "closed",
    reason: "Registration closed 12 Oct 2026, 6 PM; draws announced 6 Nov 2026.",
    source: "https://www.facebook.com/indiasquash/posts/pfbid021W8ti8NWDGT893ccUzTmVGijUk5KYKYfVY1a9Vc8UGrjKpmdXGmM6BePkQWms86zl",
    deadline: null,
    verified_at: "2026-11-09",
  },
  {
    event_id: "v-270",
    status: "closed",
    reason:
      "Registration Closed for all four distances (42.2K, 21.1K, 10K, 5K Fun Run) on the organiser's own site, checked 9 Nov 2026. This contradicts the dashboard enrichment note that listed it open — the live organiser page wins.",
    source: "https://kaveritrailmarathon.com/",
    deadline: null,
    verified_at: "2026-11-09",
  },
  {
    event_id: "v-277",
    status: "closed",
    reason:
      "State-team entry only: the AKFI circular directs affiliated units to select state players only, and the 22 Nov 2026 entry deadline is for state units, not public registration. State selection trials already held (e.g. Meghalaya, J&K).",
    source: "https://www.indiankabaddi.org/documents_2026/Circular_52nd_Junior_National_Kabaddi_Championship_2026-Girls.pdf",
    deadline: null,
    verified_at: "2026-11-09",
  },
  {
    event_id: "v-281",
    status: "closed",
    reason:
      "State-selection only: state associations already selected their teams via trials (J&K 24 fencers, 6 Nov 2026; Manipur coaching camp 6-23 Nov 2026). No public registration.",
    source: "https://www.dailyexcelsior.com/24-fencers-selected-for-senior-national-cship/",
    deadline: null,
    verified_at: "2026-11-09",
  },
  {
    event_id: "v-302",
    status: "closed",
    reason:
      "Nomination only: athletes are nominated by state/UT associations and national federations; no public entry.",
    source: "Dashboard enrichment research (Khelo India Youth Games), verified 7 Nov 2026",
    deadline: null,
    verified_at: "2026-11-09",
  },
  {
    event_id: "v-322",
    status: "closed",
    reason:
      "Khelo India event — entries by nomination/selection only, no public registration; dates TBA (Dec 2026-Jan 2027 window).",
    source: "Dashboard enrichment research (Khelo India Para Games), verified 7 Nov 2026",
    deadline: null,
    verified_at: "2026-11-09",
  },
  {
    event_id: "v-288",
    status: "open",
    reason:
      "Entries open via state associations for AICF-registered players; early entry deadline 15 Nov, hard cutoff 22 Nov 2026, 5 PM. Corrects the dataset's missing deadline (null).",
    source: "https://odishachess.com/2025/06/11/",
    deadline: "2026-11-22",
    verified_at: "2026-11-09",
  },
  {
    event_id: "v-289",
    status: "open",
    reason:
      "Entries open via state associations; the dataset's 15 Nov 2026 deadline is the early-entry deadline (avoid a Rs 250 late fee) — the hard cutoff is 22 Nov 2026, 5 PM. Corrected so the going button stays up until entries actually close.",
    source: "https://odishachess.com/2025/06/11/",
    deadline: "2026-11-22",
    verified_at: "2026-11-09",
  },
];

/** Today's date (YYYY-MM-DD) in Asia/Kolkata, the site's timezone.
 * v1.4.185 §2.6 / B2: the local copy is deleted; this re-exports the
 * shared helper from shared/time-ist.ts (server/events-storage.ts
 * imports it from here, so the name stays). */
export { todayIst } from "../shared/time-ist";

import { getEventProfile, profileGoingAllowed } from "../shared/event-profiles";

/** The fields the going rule reads off an event record. */
export interface GoingRuleEvent {
  event_id?: string;
  follow_or_participate?: string | null;
  event_status: string;
  // v1.4.161: nullable — a TBA record (v-322) stores NULL dates.
  // isGoingAllowedForEvent already guards end_date before comparing.
  start_date: string | null;
  end_date: string | null;
  registration_deadline: string | null;
}

export type GoingNotAllowedReason =
  | "not_participate"
  | "completed"
  | "postponed_or_cancelled"
  | "ended"
  | "override_closed"
  | "profile_closed"
  | "deadline_passed";

/**
 * The going rule (pure — no DB access, so it is unit-testable).
 * "Going" is offered only where entries are genuinely open:
 *   1. the event must be a Participate-type event (follow_or_participate
 *      "participate" or "both"); a Follow-only event never gets a going
 *      button, however open its entries are;
 *   2. it must not be completed, postponed, cancelled, or past its end date;
 *   3. a researched override wins over the field rule — a "closed" override
 *      always refuses, an "open" override allows subject to its deadline;
 *   4. otherwise the registration deadline decides (null = no deadline
 *      published, treated as open while the event is live).
 * v4.0.3: an amplified event profile (shared/event-profiles.ts) is the
 * newest researched layer and wins over both the override table and the
 * directory deadline — e.g. v-314's on-ground deadline has passed but
 * its Virtual Run route is genuinely open to 18 Dec, while v-310's
 * district registration day has passed. Entry state is computed from
 * the profile's category deadlines, so Going closes by itself.
 * Dates are compared as YYYY-MM-DD strings (lexicographic = chronological).
 */
export function isGoingAllowedForEvent(
  ev: GoingRuleEvent,
  override: RegistrationOverride | null | undefined,
  todayIso: string,
): { allowed: boolean; reason: GoingNotAllowedReason | "open" | "override_open" | "profile_open" } {
  // v4.0.10: a researched profile whose entry is genuinely open wins
  // over the lane/completed field checks — v-034's template record is
  // the completed 2026 edition while charity/virtual entry for 2027
  // is open, and v-006's directory lane is follow while its 17th
  // edition entry is publicly open. Refusals are unchanged: a closed
  // profile still falls through to the field rule below.
  const openProfile = getEventProfile(ev.event_id);
  if (openProfile && profileGoingAllowed(openProfile, todayIso).allowed) {
    return { allowed: true, reason: "profile_open" };
  }
  if (ev.follow_or_participate !== "participate" && ev.follow_or_participate !== "both") {
    return { allowed: false, reason: "not_participate" };
  }
  if (ev.event_status === "COMPLETED") {
    return { allowed: false, reason: "completed" };
  }
  if (ev.event_status === "POSTPONED" || ev.event_status === "CANCELLED") {
    return { allowed: false, reason: "postponed_or_cancelled" };
  }
  if (ev.end_date && todayIso > ev.end_date) {
    return { allowed: false, reason: "ended" };
  }
  const profile = getEventProfile(ev.event_id);
  if (profile) {
    const going = profileGoingAllowed(profile, todayIso);
    return going.allowed
      ? { allowed: true, reason: "profile_open" }
      : { allowed: false, reason: "profile_closed" };
  }
  if (override) {
    if (override.status === "closed" || override.status === "not_announced") {
      return { allowed: false, reason: "override_closed" };
    }
    const deadline = override.deadline ?? ev.registration_deadline;
    if (deadline && todayIso > deadline) {
      return { allowed: false, reason: "deadline_passed" };
    }
    return { allowed: true, reason: "override_open" };
  }
  if (ev.registration_deadline && todayIso > ev.registration_deadline) {
    return { allowed: false, reason: "deadline_passed" };
  }
  return { allowed: true, reason: "open" };
}
