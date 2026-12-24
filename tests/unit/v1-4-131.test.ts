/**
 * v1.4.131 — DATA ONLY, on v1.4.130. Aman: "fold the verified dates
 * for now". Eleven verified date/venue changes from the 26 Nov 2026
 * upcoming-events registration/TBA check
 * (goals/india-sports-events-2026-directory-dashboard/hidden_files/
 * upcoming-events-registration-tba-check-2026-11-26.md, report §A/B/C/F).
 * Only the two inventory JSONs changed; no site code, no data.db.
 *
 * The 11: v-324 judo dated (JFI circular, 30 Dec — not 29), v-387 BWF
 * Worlds dated (BWF, 25 Nov), v-280 climbing firmed, v-300 boxing moved,
 * v-325 wrestling moved, v-351 South Asian Games POSTPONED (dates TBA),
 * v-368 Asian Relays to May 2027 (exact dates TBA), v-323 NESC corrected
 * to its real 6-7 Jun 2026 dates (Completed), v-338 HIL narrowed to the
 * first week of January 2027, v-344 U19 Women's T20 WC venues, v-346 FIH
 * Pro League India-leg venues.
 *
 * HELD (asserted unchanged below): all 20 registration deadlines
 * (report §D) and the 4 registration-status updates (§E); v-308 / v-317
 * (§G, single non-federation sources); v-374 (§F, host-announced only);
 * v-298 (§H, no HFI announcement exists).
 */
import { describe, it, expect, beforeAll } from "vitest";
import fs from "node:fs";
import path from "node:path";

import {
  liveStatus,
  insightsNumbers,
  type DirectoryEventInput,
} from "../../shared/events-directory";
import { eventDateLine } from "../../client/src/components/events/events-directory";

let mapVerifiedEvent2026: typeof import("../../scripts/import-verified-events-2026").mapVerifiedEvent;
let mapVerifiedEvent2027: typeof import("../../scripts/import-verified-events-2027").mapVerifiedEvent;

const ROOT = path.resolve(__dirname, "../..");
const TODAY = "2026-11-26";

beforeAll(async () => {
  ({ mapVerifiedEvent: mapVerifiedEvent2026 } = await import("../../scripts/import-verified-events-2026"));
  ({ mapVerifiedEvent: mapVerifiedEvent2027 } = await import("../../scripts/import-verified-events-2027"));
});

function rawRows(): Record<string, any> {
  const byId: Record<string, any> = {};
  for (const f of ["server/data/verified-events-2026.json", "server/data/verified-events-2027.json"]) {
    for (const r of JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"))) byId[r.event_id] = r;
  }
  return byId;
}

/** The real 566-row directory, mapped exactly as the import does. */
function realDirectory(): DirectoryEventInput[] {
  const log = { defaultedCoordinates: [], defaultedStateCity: [], defaultedDates: [], mappedGender: [], mappedCompleteness: [], unmappedFollowOrParticipate: [] };
  const raw2026 = JSON.parse(fs.readFileSync(path.join(ROOT, "server/data/verified-events-2026.json"), "utf8")) as any[];
  const raw2027 = JSON.parse(fs.readFileSync(path.join(ROOT, "server/data/verified-events-2027.json"), "utf8")) as any[];
  return [
    ...raw2026.map((r) => mapVerifiedEvent2026(r, log)),
    ...raw2027.map((r) => mapVerifiedEvent2027(r, log)),
  ] as DirectoryEventInput[];
}

describe("v1.4.131 — the 11 verified date/venue changes, as stored", () => {
  const rows = rawRows();

  it("still 566 events, 479 + 87", () => {
    expect(Object.keys(rows)).toHaveLength(566);
  });

  it("v-324 Senior National Judo: 30 Dec 2026–3 Jan 2027, Dehradun (circular, not 29 Dec, not Lucknow)", () => {
    const e = rows["v-324"];
    expect(e.start_date).toBe("2026-12-30");
    expect(e.end_date).toBe("2027-01-03");
    expect(e.date_status).toBe("CONFIRMED");
    expect(e.date_precision).toBe("EXACT");
    expect(e.state_or_union_territory).toBe("Uttarakhand");
    expect(e.city).toBe("Dehradun");
    expect(e.venue).toBe("Multipurpose Hall, Maharana Pratap Sports College, Raipur");
    expect(e.registration_deadline).toBeNull();
    expect(e.notes).toContain("30 Dec is the circular's date");
    expect(e.notes).toContain("15 Dec 2026 entry deadline");
    expect(e.notes).toContain("NOT applied");
    expect(e.source_urls).toContain("https://onlinejfi.org/event-details.php?id=3660");
  });

  it("v-387 BWF World Championships 2027: 14–25 Jul 2027, Mississauga, Canada", () => {
    const e = rows["v-387"];
    expect(e.start_date).toBe("2027-07-14");
    expect(e.end_date).toBe("2027-07-25");
    expect(e.date_status).toBe("CONFIRMED");
    expect(e.date_precision).toBe("EXACT");
    expect(e.country).toBe("Canada");
    expect(e.city).toBe("Mississauga");
    expect(e.registration_deadline).toBeNull();
    expect(e.source_urls).toContain("https://bwfbadminton.com/news-single/2026/11/25/bwf-awards-major-championships-through-2030/");
  });

  it("v-280 Sport Climbing: confirmed 27–29 Nov 2026, PCMC Climbing Complex, Pimpri Chinchwad", () => {
    const e = rows["v-280"];
    expect(e.start_date).toBe("2026-11-27");
    expect(e.end_date).toBe("2026-11-29");
    // v1.4.141: the JSON is normalised to the canonical vocabulary.
    expect(e.date_status).toBe("CONFIRMED");
    expect(e.city).toBe("Pimpri Chinchwad");
    expect(e.venue).toBe("PCMC Climbing Complex, Yoga Park, Pimple Saudagar, Pimpri Chinchwad"); // v4.0.11 fuller venue
    expect(e.registration_deadline).toBeNull();
    expect(e.notes).toContain("20 Nov 2026 pre-registration deadline is NOT applied");
  });

  it("v-300 Elite Women's National Boxing: Aurangabad (Chhatrapati Sambhajinagar), 15–20 Dec 2026; 1 Dec deadline untouched", () => {
    const e = rows["v-300"];
    expect(e.start_date).toBe("2026-12-15");
    expect(e.end_date).toBe("2026-12-20");
    expect(e.state_or_union_territory).toBe("Maharashtra");
    expect(e.city).toBe("Chhatrapati Sambhajinagar");
    expect(e.venue).toBeNull();
    expect(e.registration_deadline).toBe("2026-12-01");
    expect(e.notes).toContain("UNCHANGED");
  });

  it("v-325 Senior National Wrestling: Varanasi, 20–23 Dec 2026 (competition 21–23 Dec), BHU indoor hall", () => {
    const e = rows["v-325"];
    expect(e.start_date).toBe("2026-12-20");
    expect(e.end_date).toBe("2026-12-23");
    expect(e.state_or_union_territory).toBe("Uttar Pradesh");
    expect(e.city).toBe("Varanasi");
    expect(e.venue).toBe("Dr Vibhuti Narayan Indoor Hall, BHU");
    expect(e.registration_deadline).toBeNull();
    expect(e.event_description).toContain("competition 21-23 Dec");
  });

  it("v-351 South Asian Games 2027: 18–27 Sep 2027 Lahore/Islamabad (v4.0.5 supersedes the TBA placeholder)", () => {
    const e = rows["v-351"];
    // v4.0.5: POA 27 Nov + OCA 29 Nov 2026 primaries confirm
    // 18-27 Sep 2027; the v1.4.131 year-window placeholder is gone.
    expect(e.start_date).toBe("2027-09-18");
    expect(e.end_date).toBe("2027-09-27");
    expect(e.date_status).toBe("CONFIRMED");
    expect(e.date_precision).toBe("EXACT");
    expect(e.event_status).toBe("UPCOMING");
    expect(e.city).toBe("Lahore and Islamabad");
    expect(e.registration_deadline).toBeNull();
    expect(e.notes).toContain("POSTPONED (sixth time)");
    expect(e.notes).toContain("POA 27 Nov 2026");
    expect(e.event_description).toContain("18-27 September 2027");
    expect(e.event_description).toContain("not finally confirmed");
  });

  it("v-368 Asian Relay Championships 2027: 12-13 Aug 2027, Chandigarh (v4.0.7 AFI calendar)", () => {
    const e = rows["v-368"];
    // v4.0.7: AFI's 2027 calendar (11 Dec 2026) reverses the May
    // window this test originally pinned; AAA confirmation pending,
    // so TENTATIVE.
    expect(e.start_date).toBe("2027-08-12");
    expect(e.end_date).toBe("2027-08-13");
    expect(e.date_status).toBe("TENTATIVE");
    expect(e.date_precision).toBe("EXACT");
    expect(e.city).toBe("Chandigarh");
    expect(e.venue).toBe("Sector 7 Sports Complex");
    expect(e.registration_deadline).toBeNull();
    expect(e.notes).toContain("12-13 Aug 2027");
    expect(e.event_description).toContain("12-13 August 2027");
  });

  it("v-323 NESC 2026: real dates 6–7 Jun 2026 (not deleted)", () => {
    const e = rows["v-323"];
    expect(e.start_date).toBe("2026-06-06");
    expect(e.end_date).toBe("2026-06-07");
    expect(e.date_status).toBe("CONFIRMED");
    expect(e.date_precision).toBe("EXACT");
    expect(e.event_status).toBe("COMPLETED");
    expect(e.city).toBe("New Delhi");
    expect(e.venue).toBe("Yashobhoomi Convention Centre, Dwarka, New Delhi");
    expect(e.registration_deadline).toBeNull();
  });

  it("v-338 Hero Hockey India League 2027: first week of January 2027, no invented start day", () => {
    const e = rows["v-338"];
    expect(e.start_date).toBe("2027-01-01");
    // v4.0.5: exact 1-7 Jan days removed; January month window.
    expect(e.end_date).toBe("2027-01-31");
    expect(e.date_status).toBe("TENTATIVE");
    expect(e.date_precision).toBe("MONTH");
    expect(e.registration_deadline).toBeNull();
    expect(e.notes).toContain("first week of January 2027");
    expect(e.notes).toContain("not a confirmed start day");
    expect(e.notes).toContain("7 Dec 2026");
    expect(e.event_description).toContain("first week of January 2027");
  });

  it("v-344 U19 Women's T20 World Cup 2027: dates unchanged, new host/venues folded", () => {
    const e = rows["v-344"];
    expect(e.start_date).toBe("2027-01-21");
    expect(e.end_date).toBe("2027-02-06");
    expect(e.country).toBe("Bangladesh, Nepal");
    expect(e.venue).toContain("Matiur Rahman Cricket Stadium, Chattogram");
    expect(e.venue).toContain("Sylhet International Cricket Stadium, Sylhet");
    expect(e.venue).toContain("TU International Cricket Stadium, Kathmandu");
    expect(e.venue).toContain("Upper Mulpani International Cricket Ground, Kathmandu");
    expect(e.registration_deadline).toBeNull();
  });

  it("v-346 FIH Pro League India leg: dates unchanged, Rajgir + Rourkela venues folded", () => {
    const e = rows["v-346"];
    expect(e.start_date).toBe("2027-02-13");
    expect(e.end_date).toBe("2027-02-28");
    expect(e.venue).toBe("Rajgir Sports Complex, Rajgir, Bihar; Birsa Munda Hockey Stadium, Rourkela");
    expect(e.registration_deadline).toBeNull();
    expect(e.event_description).toContain("Rajgir Sports Complex");
    expect(e.event_description).not.toContain("still to be confirmed");
  });
});

describe("v1.4.131 — the 11 changes as the site derives them", () => {
  it("v-351 derives as a dated upcoming event (v4.0.5 confirmed dates)", () => {
    const all = realDirectory();
    const e = all.find((x) => x.event_id === "v-351")!;
    expect(liveStatus(e, TODAY)).toBe("upcoming");
    expect(eventDateLine(e as any, TODAY)).toBe("18 – 27 Sep 2027");
    expect(e.event_status).toBe("UPCOMING");
    expect(e.date_status).toBe("CONFIRMED");
  });

  it("v-323 derives as Completed with its real 6–7 Jun 2026 line", () => {
    const all = realDirectory();
    const e = all.find((x) => x.event_id === "v-323")!;
    expect(liveStatus(e, TODAY)).toBe("completed");
    expect(eventDateLine(e as any, TODAY)).toBe("6 – 7 Jun 2026");
  });

  it("v-324, v-387, v-300, v-325 derive as upcoming with their new date lines", () => {
    const all = realDirectory();
    const line = (id: string) => {
      const e = all.find((x) => x.event_id === id)!;
      expect(liveStatus(e, TODAY)).toBe("upcoming");
      return eventDateLine(e as any, TODAY);
    };
    expect(line("v-324")).toBe("30 Dec 2026 – 3 Jan 2027");
    expect(line("v-387")).toBe("14 – 25 Jul 2027");
    expect(line("v-300")).toBe("15 – 20 Dec 2026");
    expect(line("v-325")).toBe("20 – 23 Dec 2026");
  });

  it("v-338 shows the first-week window, labelled Tentative", () => {
    const all = realDirectory();
    const e = all.find((x) => x.event_id === "v-338")!;
    expect(liveStatus(e, TODAY)).toBe("upcoming");
    expect(eventDateLine(e as any, TODAY)).toBe("1 – 31 Jan 2027 (Tentative)");
  });

  it("v-368 shows 12-13 Aug 2027 (v4.0.7 AFI calendar, tentative)", () => {
    const all = realDirectory();
    const e = all.find((x) => x.event_id === "v-368")!;
    expect(liveStatus(e, TODAY)).toBe("upcoming");
    expect(eventDateLine(e as any, TODAY)).toContain("Aug 2027");
    expect(eventDateLine(e as any, TODAY)).not.toContain("May");
  });

  it("v-280 shows its firmed 27–29 Nov line", () => {
    const all = realDirectory();
    const e = all.find((x) => x.event_id === "v-280")!;
    expect(liveStatus(e, TODAY)).toBe("upcoming");
    expect(eventDateLine(e as any, TODAY)).toBe("27 – 29 Nov 2026");
  });

  it("directory still 566; season 398 completed / 158 to come / 8 TBA / 2 postponed; monthly 552 (v4.0.12)", () => {
    const all = realDirectory();
    expect(all).toHaveLength(566);
    const n = insightsNumbers(all);
    // v4.0.5 corrections move v-315 to postponed, v-298 to TBA,
    // v-351 to dated upcoming.
    expect(n.monthlyTotal).toBe(552); // v4.0.8: v-347 fixed start
    expect(n.noFixedStart).toBe(9); // v4.0.8: v-347 MONTH fixed
    expect(all.filter((e) => liveStatus(e, TODAY) === "completed")).toHaveLength(398) // v4.0.12; // v4.0.10; // v4.0.9 roll-forward
    expect(all.filter((e) => ["upcoming", "ongoing"].includes(liveStatus(e, TODAY)))).toHaveLength(158) // v4.0.12; // v4.0.10; // v4.0.9 roll-forward
    expect(all.filter((e) => liveStatus(e, TODAY) === "postponed")).toHaveLength(2); // v4.0.12
    expect(all.filter((e) => liveStatus(e, TODAY) === "tba")).toHaveLength(8); // v4.0.8: v-347 dated
  });
});

describe("v1.4.131 — the holds: nothing else touched", () => {
  const rows = rawRows();

  it("no registration deadline changed for the 11 (only v-300 carries one)", () => {
    expect(rows["v-300"].registration_deadline).toBe("2026-12-01");
    for (const id of ["v-324", "v-387", "v-280", "v-325", "v-351", "v-368", "v-323", "v-338", "v-344", "v-346"]) {
      expect(rows[id].registration_deadline, id).toBeNull();
    }
  });

  it("v-308 hockey end 28 Dec NOT applied (single non-federation source)", () => {
    const e = rows["v-308"];
    expect(e.start_date).toBe("2026-12-16");
    expect(e.end_date).toBe("2026-12-27");
    expect(e.city).toBe("Kolkata");
  });

  it("v-317 netball start 24 Dec NOT applied (single non-federation source)", () => {
    const e = rows["v-317"];
    expect(e.start_date).toBe("2026-12-25");
    expect(e.end_date).toBe("2026-12-27");
    expect(e.city).toBe("Bhiwani");
  });

  it("v-374 weightlifting 21 Sep–3 Oct 2027 NOT confirmed (host-announced only, IWF unconfirmed)", () => {
    const e = rows["v-374"];
    expect(e.start_date).toBe("2027-09-21");
    expect(e.end_date).toBe("2027-10-03");
    expect(e.date_status).toBe("TENTATIVE");
    expect(e.date_precision).toBe("APPROXIMATE");
  });

  it("v-298 HFI Junior Boys handball moved Feb 2027 Haryana (v4.0.5, HFI calendar)", () => {
    const e = rows["v-298"];
    expect(e.start_date).toBe("2027-02-01");
    expect(e.end_date).toBe("2027-02-28");
    expect(e.date_precision).toBe("MONTH");
    expect(e.state_or_union_territory).toBe("Haryana");
    expect(e.city).toBeNull();
    expect(e.registration_deadline).toBeNull();
  });

  it("the 11 changed records carry the v1.4.131 note; no other record does", () => {
    const changed = Object.values(rows).filter((r: any) => String(r.notes ?? "").includes("[v1.4.131"));
    expect(changed.map((r: any) => r.event_id).sort()).toEqual([
      "v-280", "v-300", "v-323", "v-324", "v-325",
      "v-338", "v-344", "v-346", "v-351", "v-368", "v-387",
    ]);
  });
});

describe("v1.4.131 — PATCH_NOTES stays cumulative", () => {
  const notes = fs.readFileSync(path.join(ROOT, "PATCH_NOTES.md"), "utf8");

  it("holds the v1.4.131 header in the history and the full history below it", () => {
    expect(notes).toContain("# PATCH NOTES — v1.4.131 (on v1.4.130)");
    expect(notes).toContain("# PATCH NOTES — v1.4.130 (on v1.4.129)");
    expect(notes).toContain("# PATCH NOTES — v1.4.129 (on v1.4.128)");
    expect(notes.split("\n").length).toBeGreaterThan(7499);
    expect(notes).toContain("046fdbe4cb30f8a083d4da69593ece47");
    for (const id of ["v-324", "v-387", "v-280", "v-300", "v-325", "v-351", "v-368", "v-323", "v-338", "v-344", "v-346"]) {
      expect(notes).toContain(id);
    }
    expect(notes).toContain("HELD");
    expect(notes).toContain("v-308");
    expect(notes).toContain("v-374");
    expect(notes).toContain("v-298");
  });
});
