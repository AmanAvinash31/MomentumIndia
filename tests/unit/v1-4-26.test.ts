/**
 * v1.4.26 tests — "Tentative" marker for the 5 TENTATIVE records.
 *
 * §21 left 4 records rendering their published windows bare:
 * v-336, v-339, v-358 (date_status TENTATIVE, precision TBA) and
 * v-374 (TENTATIVE, APPROXIMATE). Their windows are published but
 * not confirmed, so every surface that renders a date window must
 * carry a visible "Tentative" marker. The windows themselves do not
 * change — only the marker is added. v1.4.131 added a fifth: v-338
 * (Hero Hockey India League 2027), whose season commences in the
 * first week of January 2027 with no firm start date yet, so its
 * 1-7 Jan window is TENTATIVE/APPROXIMATE.
 *
 * Rule (shared, so every surface agrees — the v1.4.21 pattern):
 * isTentative() in shared/events-directory.ts, keyed on the record's
 * status/precision; eventDateLine() appends " (Tentative)" to the
 * badge. The bare-badge surfaces (the /events On-now hero, the
 * calendar agenda, the homepage On-now strip, the FeaturedMajors
 * dates, the standalone detail page) are switched to the same rule.
 * No DB is touched: the shared/client tests need none, and the
 * real-data pins map the shipped verified JSONs through the one-time
 * import mappers, exactly as the v1.4.21 pins did.
 */
import { describe, it, expect, beforeAll } from "vitest";
import fs from "node:fs";
import path from "node:path";

import {
  isTentative,
  liveStatus,
  type DirectoryEventInput,
} from "../../shared/events-directory";
import {
  eventDateLine,
  formatEventDateBadge,
} from "../../client/src/components/events/events-directory";

let mapVerifiedEvent2026: typeof import("../../scripts/import-verified-events-2026").mapVerifiedEvent;
let mapVerifiedEvent2027: typeof import("../../scripts/import-verified-events-2027").mapVerifiedEvent;

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");

/** Minimal directory-shaped event for the pure shared/client tests. */
const ev = (over: Partial<DirectoryEventInput> = {}): DirectoryEventInput => ({
  event_id: "v-900",
  event_name: "Test Event",
  sport: "Athletics",
  sport_category: "Marathon & Endurance",
  para_sport: 0,
  gender_category: "Open",
  start_date: "2026-11-15",
  end_date: "2026-11-15",
  date_status: "CONFIRMED",
  date_precision: "EXACT",
  event_status: "UPCOMING",
  city: "Pune",
  state_or_union_territory: "Maharashtra",
  venue: null,
  organizer: null,
  registration_url: null,
  official_event_url: null,
  registration_deadline: null,
  follow_or_participate: "follow",
  verification_status: "CROSS-VERIFIED",
  competition_level: "National",
  latitude: 0,
  longitude: 0,
  price_or_registration_fee: null,
  country: "India",
  ...over,
});

const TODAY = "2026-11-16";

/** The real 566-row directory, mapped exactly as the import does. */
function realDirectory(): DirectoryEventInput[] {
  const log = { defaultedCoordinates: [], defaultedStateCity: [], defaultedDates: [], mappedGender: [], mappedCompleteness: [], unmappedFollowOrParticipate: [] };
  const raw2026 = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../server/data/verified-events-2026.json"), "utf8")) as any[];
  const raw2027 = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../server/data/verified-events-2027.json"), "utf8")) as any[];
  return [
    ...raw2026.map((r) => mapVerifiedEvent2026(r, log)),
    ...raw2027.map((r) => mapVerifiedEvent2027(r, log)),
  ] as DirectoryEventInput[];
}

beforeAll(async () => {
  ({ mapVerifiedEvent: mapVerifiedEvent2026 } = await import("../../scripts/import-verified-events-2026"));
  ({ mapVerifiedEvent: mapVerifiedEvent2027 } = await import("../../scripts/import-verified-events-2027"));
});

describe("isTentative — keyed on status + precision", () => {
  it("TENTATIVE with TBA precision is tentative (v-336 / v-339 / v-358)", () => {
    expect(isTentative(ev({ date_status: "TENTATIVE", date_precision: "TBA" }))).toBe(true);
  });

  it("TENTATIVE with APPROXIMATE precision is tentative (v-374)", () => {
    expect(isTentative(ev({ date_status: "TENTATIVE", date_precision: "APPROXIMATE" }))).toBe(true);
  });

  it("CONFIRMED / EXACT is not tentative", () => {
    expect(isTentative(ev({ date_status: "CONFIRMED", date_precision: "EXACT" }))).toBe(false);
  });

  it("TBA is not tentative — it is TBA, handled by the v1.4.21 rule", () => {
    expect(isTentative(ev({ date_status: "TBA", date_precision: "TBA" }))).toBe(false);
    expect(isTentative(ev({ date_status: "TBA", date_precision: "MONTH" }))).toBe(false);
  });

  it("TENTATIVE with EXACT precision is not marked (rule: its dates are exact, only its happening is tentative)", () => {
    expect(isTentative(ev({ date_status: "TENTATIVE", date_precision: "EXACT" }))).toBe(false);
  });
});

describe("eventDateLine — the Tentative marker", () => {
  it("a tentative record keeps its window, labelled '(Tentative)'", () => {
    expect(
      eventDateLine(ev({ event_id: "v-336", start_date: "2026-11-02", end_date: "2026-11-20", date_status: "TENTATIVE", date_precision: "TBA" }) as any, TODAY),
    ).toBe("2 – 20 Nov 2026 (Tentative)");
    expect(
      eventDateLine(ev({ event_id: "v-374", start_date: "2027-09-21", end_date: "2027-10-03", date_status: "TENTATIVE", date_precision: "APPROXIMATE" }) as any, TODAY),
    ).toBe("21 Sep – 3 Oct 2027 (Tentative)");
  });

  it("a confirmed record renders its bare range exactly as before", () => {
    const confirmed = ev({ start_date: "2026-11-15", end_date: "2026-11-17" });
    expect(eventDateLine(confirmed as any, TODAY)).toBe("15 – 17 Nov 2026");
    expect(eventDateLine(confirmed as any, TODAY)).toBe(formatEventDateBadge("2026-11-15", "2026-11-17"));
    expect(eventDateLine(confirmed as any, TODAY)).not.toContain("Tentative");
  });

  it("the v1.4.21 TBA rule is unchanged", () => {
    expect(
      eventDateLine(ev({ event_id: "v-347", start_date: "2027-03-10", end_date: "2027-03-30", date_status: "TBA", date_precision: "TBA" }) as any, TODAY),
    ).toBe("Proposed 10 – 30 Mar 2027");
    expect(
      eventDateLine(ev({ event_id: "v-322", start_date: "2026-12-01", end_date: "2027-01-31", date_status: "TBA", date_precision: "TBA" }) as any, TODAY),
    ).toBe("Dates TBA");
  });

  it("real directory: exactly the 6 TENTATIVE-marked records (v4.0.8: v-347 MONTH/TENTATIVE joins), each line marked, no other record marked", () => {
    const all = realDirectory();
    expect(all).toHaveLength(566);
    const tentative = all.filter((e) => isTentative(e));
    expect(tentative.map((e) => e.event_id).sort()).toEqual(["v-336", "v-338", "v-339", "v-347", "v-358", "v-374"]); // v4.0.8: v-347 MONTH/TENTATIVE
    const lines: Record<string, string> = {
      "v-336": "2 – 20 Nov 2026 (Tentative)",
      "v-338": "1 – 31 Jan 2027 (Tentative)",
      "v-339": "1 Dec 2026 – 28 Feb 2027 (Tentative)",
      "v-347": "1 – 31 Mar 2027 (Tentative)",
      "v-358": "1 Jan – 31 Oct 2027 (Tentative)", // v4.0.8 stage window
      "v-374": "21 Sep – 3 Oct 2027 (Tentative)",
    };
    for (const e of tentative) {
      expect(eventDateLine(e as any, TODAY)).toBe(lines[e.event_id]);
    }
    for (const e of all.filter((e) => !isTentative(e))) {
      expect(eventDateLine(e as any, TODAY)).not.toContain("Tentative");
    }
    // The marker never changes a live status or a window: v-336 is
    // still on now today, and its badge is still its published window.
    const v336 = all.find((e) => e.event_id === "v-336")!;
    expect(liveStatus(v336, TODAY)).toBe("ongoing");
    expect(formatEventDateBadge(v336.start_date, v336.end_date)).toBe("2 – 20 Nov 2026");
    // v-280 was the fifth TENTATIVE record; v1.4.131 confirmed its
    // dates (IMF poster: 27-29 Nov 2026, Pimpri Chinchwad), so it is
    // now CONFIRMED/EXACT — and still deliberately NOT marked.
    const v280 = all.find((e) => e.event_id === "v-280")!;
    expect(v280.date_status).toBe("CONFIRMED");
    expect(v280.date_precision).toBe("EXACT");
    expect(isTentative(v280)).toBe(false);
    expect(eventDateLine(v280 as any, TODAY)).toBe("27 – 29 Nov 2026");
    // The five records' published windows, from the shipped data files.
    expect(v336.event_name).toBe("IHAI U20 Boys League & Selection Trials - Final 20");
    expect(all.find((e) => e.event_id === "v-338")!.event_name).toBe("Hero Hockey India League 2027");
    expect(all.find((e) => e.event_id === "v-339")!.event_name).toBe("IHAI Men's League & Selection Trials - Final 20");
    expect(all.find((e) => e.event_id === "v-358")!.event_name).toBe("IHAI Women's League & Selection Trials - Final 20");
    expect(all.find((e) => e.event_id === "v-374")!.event_name).toBe("World Weightlifting Championships 2027");
  });
});

describe("the marker reaches every surface that renders a date window", () => {
  it("EvCard, follow list, participate banner, map, modal and share text all use eventDateLine", () => {
    for (const f of [
      "client/src/components/events/events-ev-card.tsx",
      "client/src/components/events/events-follow-list.tsx",
      "client/src/components/events/events-participate-list.tsx",
      "client/src/components/events/events-map.tsx",
      "client/src/components/events/events-modal.tsx",
    ]) {
      expect(read(f)).toContain("eventDateLine(");
    }
    // shareEvent builds its text from the same shared date line.
    expect(read("client/src/components/events/events-directory.tsx")).toContain("eventDateLine(ev, today)");
  });

  it("the bare-badge surfaces now go through the shared rule", () => {
    // /events On-now hero rows (v-336 is on now today) and the
    // calendar agenda rows.
    // v1.4.128: the /events page is the Events Hub redesign — its date
    // line comes from the hub model (hubCardFields, built on the same
    // shared formatHubDateRange rules), not the old eventDateLine call.
    expect(read("client/src/pages/events.tsx")).toContain("hubCardFields(event)");
    expect(read("client/src/components/events/events-calendar.tsx")).toContain("eventDateLine(ev, todayIso)");
    // Homepage On-now strip rows and FeaturedMajors dates.
    expect(read("client/src/pages/home.tsx")).toContain('isTentative(e) ? " (Tentative)" : ""');
    expect(read("client/src/pages/home.tsx")).toContain('f.tentative ? " (Tentative)" : ""');
    // Standalone detail page (/events/<id>) Dates row.
    expect(read("client/src/pages/event-detail.tsx")).toContain('isTentative(ev) ? " (Tentative)" : ""');
    // No visitor surface still renders a bare badge for an event window:
    // the only remaining formatEventDateBadge call outside its own
    // definition is the registration deadline, not the event window.
    const badgeUses = read("client/src/components/events/events-participate-list.tsx").match(/formatEventDateBadge\(/g) ?? [];
    expect(badgeUses).toHaveLength(1);
    expect(read("client/src/components/events/events-participate-list.tsx")).toContain(
      "formatEventDateBadge(ev.registration_deadline, ev.registration_deadline)",
    );
  });
});
