/**
 * v1.4.161 — Khelo India Para Games 2026 (v-322) stops presenting
 * invented dates and a homepage as a registration link, and
 * TBA-precision records stop wearing a lane colour.
 *
 * (A) One-row data fix: v-322's shipped DB row now carries NULL dates
 * and NULL registration_url (the PCI homepage is not a registration
 * page). Its official_event_url (kheloindia.gov.in), TBA precision /
 * status and "both" label are kept. The placeholder window came from
 * scripts/import-verified-events-2026.ts NO_DATE_WINDOWS — v-322 is
 * removed from it, and a dateless TBA record now stores NULL dates
 * instead of a backfilled window, so a re-import cannot bring the
 * window (or the URL — the JSON row's registration_url is nulled too)
 * back. The schema itself allows NULL dates (v1.4.161).
 *
 * (B) Code guard in hubEventLane: date_precision "TBA" -> lane "none"
 * (grey), regardless of the raw dates — except v-347 (39th National
 * Games 2027), whose 10–30 Mar 2027 window is a published proposal,
 * cross-verified on event/host via PIB, Host State Contract signed
 * (IOA + Meghalaya, 30 May 2026). The guard reads precision only, NOT
 * date_status: v-298 (exact 26 Dec 2026) and v-368 (MONTH May 2027)
 * keep their gold lane.
 *
 * Counts (1 Dec 2026, computed from the packaged data.db, never
 * hardcoded): chips All 566 / Follow 104 / Participate 34. Live by
 * lane 130 (96 gold / 26 green / 8 both); 71 live labelled
 * participate/both, 34 of them genuinely enterable. v-322 was a
 * both-lane card before (A); the 9 precision-TBA rows were gold-only
 * before (B).
 */
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";
import {
  emptyHubFilters,
  hubCardFields,
  hubEventEnterable,
  hubEventLane,
  hubLaneFacetCounts,
  mapToHubEvent,
  type DirectoryPageEvent,
} from "@/components/events/events-hub-model";
import { mapVerifiedEvent } from "../../scripts/import-verified-events-2026";

const ROOT = path.resolve(__dirname, "../..");
const read = (rel: string) => fs.readFileSync(path.resolve(ROOT, rel), "utf8");
const TODAY = "2026-12-01";

function dbRows(): DirectoryPageEvent[] {
  const db = new Database(path.join(ROOT, "data.db"), { readonly: true });
  const rows = db
    .prepare("SELECT * FROM events_2026 WHERE event_id LIKE 'v-%'")
    .all() as unknown as DirectoryPageEvent[];
  db.close();
  return rows;
}

describe("v1.4.161 — PATCH_NOTES stays cumulative", () => {
  const notes = fs.readFileSync(path.join(ROOT, "PATCH_NOTES.md"), "utf8");

  it("prepends the v1.4.161 header and keeps the history below it", () => {
    expect(notes).toContain("# PATCH NOTES — v1.4.161 (on v1.4.160)");
    expect(notes).toContain("# PATCH NOTES — v1.4.160 (on v1.4.159)");
    expect(notes).toContain("# PATCH NOTES — v1.4.159 (on v1.4.158)");
    expect(notes.split("\n").length).toBeGreaterThan(13778);
  });
});

describe("v1.4.161 — (A) v-322 is dateless in the packaged DB", () => {
  it("stores NULL dates and NULL registration_url, keeps the rest", () => {
    const db = new Database(path.join(ROOT, "data.db"), { readonly: true });
    const row = db
      .prepare("SELECT * FROM events_2026 WHERE event_id = 'v-322'")
      .get() as unknown as DirectoryPageEvent;
    expect(row.start_date).toBeNull();
    expect(row.end_date).toBeNull();
    expect(row.registration_url).toBeNull();
    expect(row.official_event_url).toBe("https://kheloindia.gov.in/");
    expect(row.date_precision).toBe("TBA");
    expect(row.date_status).toBe("TBA");
    expect(row.follow_or_participate).toBe("both");
    expect(
      db.prepare("SELECT COUNT(*) as n FROM events_2026").get(),
    ).toEqual({ n: 634 });
    // v4.0.5: v-322 and postponed v-315 are dateless.
    expect(
      db
        .prepare("SELECT COUNT(*) as n FROM events_2026 WHERE start_date IS NULL")
        .get(),
    ).toEqual({ n: 2 });
    db.close();
  });

  it("the schema allows NULL dates", () => {
    const storage = read("server/events-storage.ts");
    expect(storage).toContain("start_date TEXT,");
    expect(storage).not.toContain("start_date TEXT NOT NULL");
    expect(storage).toContain("end_date TEXT,");
    expect(storage).not.toContain("end_date TEXT NOT NULL");
    const db = new Database(path.join(ROOT, "data.db"), { readonly: true });
    const info = db
      .prepare("PRAGMA table_info(events_2026)")
      .all() as { name: string; notnull: number }[];
    expect(info.find((c) => c.name === "start_date")?.notnull).toBe(0);
    expect(info.find((c) => c.name === "end_date")?.notnull).toBe(0);
    db.close();
  });

  it("the card is grey with Dates TBA and no Register button", () => {
    const rows = dbRows();
    const raw = rows.find((r) => r.event_id === "v-322")!;
    const hub = mapToHubEvent(raw, TODAY);
    expect(hub.status).toBe("Not published");
    expect(hubEventLane(hub)).toBe("none");
    expect(hubEventEnterable(hub)).toBe(false);
    const fields = hubCardFields(hub);
    expect(fields.lane).toBe("none");
    expect(fields.statusPlain).toBe("Dates TBA");
    expect(fields.statusPill).toBe("DATES TBA");
    expect(fields.dateRangeUpper).toBe("DATES TBA");
  });
});

describe("v1.4.161 — (A) the import cannot bring the window back", () => {
  it("maps the v-322 JSON record to NULL dates and NULL registration_url", () => {
    const json = JSON.parse(
      read("server/data/verified-events-2026.json"),
    ) as any[];
    const raw = json.find((r) => r.event_id === "v-322")!;
    expect(raw.start_date).toBeNull();
    expect(raw.end_date).toBeNull();
    expect(raw.registration_url).toBeNull();
    const log = {
      defaultedCoordinates: [],
      defaultedStateCity: [],
      defaultedDates: [],
      mappedGender: [],
      mappedCompleteness: [],
      unmappedFollowOrParticipate: [],
    };
    const mapped = mapVerifiedEvent(raw, log);
    expect(mapped.start_date).toBeNull();
    expect(mapped.end_date).toBeNull();
    expect(mapped.registration_url).toBeNull();
    expect(mapped.date_precision).toBe("TBA");
    expect(log.defaultedDates.join(" ")).toContain("storing NULL dates");
  });

  it("no longer carries a v-322 placeholder window", () => {
    const script = read("scripts/import-verified-events-2026.ts");
    expect(script).not.toContain('"v-322": { start:');
    // The genuine published month window (v-324, MONTH) is untouched.
    expect(script).toContain(
      '"v-324": { start: "2026-12-01", end: "2026-12-31", precision: "MONTH" }',
    );
  });
});

describe("v1.4.161 — (B) TBA-precision rows go grey, v-347 stays gold", () => {
  // v4.0.5: v-339 (MONTH tentative) and v-351 (EXACT confirmed)
  // left the precision-TBA grey set.
  const GREY_IDS = [
    "v-358",
    "v-365",
    "v-384",
    "v-385",
    "v-386",
    "v-388",
    "v-389",
  ];

  it("greys the 7 precision-TBA rows (all gold-only before)", () => {
    const rows = dbRows();
    for (const id of GREY_IDS) {
      const raw = rows.find((r) => r.event_id === id)!;
      expect(raw.date_precision).toBe("TBA");
      const hub = mapToHubEvent(raw, TODAY);
      expect(hub.status).toBe("Upcoming");
      expect(hubEventLane(hub)).toBe("none");
      expect(hubCardFields(hub).lane).toBe("none");
    }
  });

  it("keeps v-347 gold with its tentative March 2027 window (v4.0.8)", () => {
    const rows = dbRows();
    const raw = rows.find((r) => r.event_id === "v-347")!;
    expect(raw.date_precision).toBe("MONTH"); // v4.0.8: tentative March window
    expect(raw.date_status).toBe("TENTATIVE");
    const hub = mapToHubEvent(raw, TODAY);
    expect(hubEventLane(hub)).toBe("follow");
    const fields = hubCardFields(hub);
    expect(fields.lane).toBe("follow");
    expect(fields.statusPlain).toBe("Upcoming");
    expect(fields.dateRangeUpper).toContain("MAR 2027");
  });

  it("keeps v-298 (month, v4.0.5) gold and v-368 exact-dated (v4.0.7) — precision, not status", () => {
    const rows = dbRows();
    const v298 = mapToHubEvent(
      rows.find((r) => r.event_id === "v-298")!,
      TODAY,
    );
    expect(v298.datePrecision).toBe("MONTH");
    expect(hubEventLane(v298)).toBe("follow");
    const v368 = mapToHubEvent(
      rows.find((r) => r.event_id === "v-368")!,
      TODAY,
    );
    expect(v368.datePrecision).toBe("EXACT"); // v4.0.7 AFI calendar dates
    expect(hubEventLane(v368)).toBe("follow");
  });

  it("names v-347 as the explicit allow-list, and nothing else", () => {
    const model = read("client/src/components/events/events-hub-model.ts");
    expect(model).toContain('event.datePrecision === "TBA"');
    expect(model).toContain('event.id !== "v-347"');
    expect(model).toContain("39th National Games 2027");
  });
});

describe("v1.4.161 — date-pinned counts from the packaged data.db", () => {
  it("computes chips 121/27 (v4.0.12 sets 4-6 roll-forward + profile gating) from the live data (not literals)", () => {
    const rows = dbRows();
    expect(rows).toHaveLength(566);
    const lanes = rows.map((r) => hubEventLane(mapToHubEvent(r, TODAY)));
    const live = lanes.filter((l) => l !== "none");
    // Live by lane 131 (98 gold / 26 green / 7 both): v-322 went
    // dateless in (A), the TBA rows went grey in (B), and v4.0.5
    // un-greys v-339/v-351 while postponed v-315 goes grey.
    expect(live).toHaveLength(143); // v4.0.12 sets 4-6 roll-forward/lane corrections
    expect(lanes.filter((l) => l === "follow")).toHaveLength(116); // v4.0.12 sets 4-6 // v4.0.11 // v4.0.10 // v4.0.9 roll-forward + gating
    expect(lanes.filter((l) => l === "participate")).toHaveLength(22); // v4.0.12 sets 4-6 // v4.0.9 roll-forward + gating
    expect(lanes.filter((l) => l === "both")).toHaveLength(5); // v4.0.12 unchanged // v4.0.11
    const labelled = rows.filter(
      (r) =>
        (r.follow_or_participate === "participate" ||
          r.follow_or_participate === "both") &&
        hubEventLane(mapToHubEvent(r, TODAY)) !== "none",
    );
    expect(labelled).toHaveLength(63); // v4.0.12 sets 4-6 // v4.0.11 gating // v4.0.9 roll-forward
    const enterable = labelled.filter((r) =>
      hubEventEnterable(mapToHubEvent(r, TODAY)),
    );
    // v4.0.5 profile gating removes one enterable at 1 Dec.
    expect(enterable).toHaveLength(27); // v4.0.12 sets 4-6 // v4.0.11 gating // v4.0.9 roll-forward + gating
    const hubs = rows.map((r) => mapToHubEvent(r, TODAY));
    const chips = hubLaneFacetCounts(hubs, emptyHubFilters(), TODAY);
    expect(chips).toEqual({ all: 566, follow: 121, participate: 27 }); // v4.0.12 sets 4-6 // v4.0.11 gating // v4.0.10 roll-forward // v4.0.9 roll-forward + gating
  });
});
