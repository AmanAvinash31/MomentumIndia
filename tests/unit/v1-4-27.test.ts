/**
 * v1.4.27 tests — admin add/delete-events form.
 *
 * Run against a throwaway database: DATA_DIR is pointed at a fresh
 * temp dir BEFORE any server module is imported (dynamic imports, the
 * v1.3.44 watcher-test pattern), so the work tree's data.db is never
 * touched by this file.
 *
 * What is pinned:
 * - Validation mirrors the import scripts (same enums, same defaults:
 *   end defaults to start, blank state/city -> Multiple/TBC, blank
 *   coordinates -> 0, gender Girls -> Women), plus the two checks an
 *   import of a trusted dataset never needed: end >= start, and a
 *   source URL is required.
 * - The render gate: only CROSS-VERIFIED / CONFIRMED can be added —
 *   PARTIALLY VERIFIED / UNCONFIRMED would count in totals but stay
 *   invisible on /events (the seed-row trap), so the form refuses them.
 * - The client may never supply event_id; the server assigns the next
 *   free v- number, floored at v-567 so a hand-added row can never
 *   collide with an imported row (v-001…v-566) even on a database the
 *   import has not run on yet.
 * - An added row renders: it is in listVerified() (the /events
 *   directory source) and getById() resolves it (the /events/<id>
 *   detail page). Delete needs confirm:true, removes the row and its
 *   counts, and leaves a delete_event audit row with a snapshot.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "events-admin-test-"));
process.env.DATA_DIR = tmpDir;

let adminMod: typeof import("../../server/events-admin");
let storage: typeof import("../../server/events-storage");

const ROOT = path.resolve(__dirname, "../..");

beforeAll(async () => {
  adminMod = await import("../../server/events-admin");
  storage = await import("../../server/events-storage");
});

afterAll(async () => {
  // Leave the throwaway DB clean: remove any test row still standing.
  try {
    for (const id of ["v-567", "test-seed-row-2026"]) {
      if (storage.eventsStorage.getById(id)) {
        adminMod.deleteEvent(id, { confirm: true, actor: "test-cleanup" });
      }
    }
  } catch { /* throwaway dir; nothing depends on this */ }
});

/** Minimal valid form body. */
const valid = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
  event_name: "Test National Archery Championships 2027",
  sport: "Archery",
  sport_category: "Olympic Sports",
  start_date: "2027-03-10",
  end_date: "2027-03-14",
  verification_status: "CROSS-VERIFIED",
  source_url: "https://example.org/archery-2027",
  state_or_union_territory: "Maharashtra",
  city: "Pune",
  ...over,
});

const errFields = (e: any): string[] => ((e?.errors ?? []) as { field: string }[]).map((x) => x.field);

describe("validateEventFormInput — required fields", () => {
  it("accepts a minimal valid payload", () => {
    const v = adminMod.validateEventFormInput(valid());
    expect(v.event_name).toBe("Test National Archery Championships 2027");
    expect(v.verification_status).toBe("CROSS-VERIFIED");
    expect(v.follow_or_participate).toBe("follow");
    expect(v.competition_level).toBe("National");
  });

  it("rejects a missing event name, sport and category, naming each field", () => {
    let caught: any = null;
    try {
      adminMod.validateEventFormInput(valid({ event_name: "  ", sport: "", sport_category: undefined }));
    } catch (e) { caught = e; }
    expect(caught).not.toBeNull();
    expect(caught.status).toBe(400);
    expect(errFields(caught)).toEqual(expect.arrayContaining(["event_name", "sport", "sport_category"]));
  });

  it("rejects a missing verification status", () => {
    let caught: any = null;
    try { adminMod.validateEventFormInput(valid({ verification_status: undefined })); } catch (e) { caught = e; }
    expect(caught).not.toBeNull();
    expect(errFields(caught)).toContain("verification_status");
  });

  it("rejects PARTIALLY VERIFIED and UNCONFIRMED — the invisible-row trap", () => {
    for (const s of ["PARTIALLY VERIFIED", "UNCONFIRMED"]) {
      let caught: any = null;
      try { adminMod.validateEventFormInput(valid({ verification_status: s })); } catch (e) { caught = e; }
      expect(caught).not.toBeNull();
      expect(errFields(caught)).toContain("verification_status");
    }
  });
});

describe("validateEventFormInput — dates", () => {
  it("rejects an inverted date range (end before start)", () => {
    let caught: any = null;
    try { adminMod.validateEventFormInput(valid({ start_date: "2027-03-14", end_date: "2027-03-10" })); } catch (e) { caught = e; }
    expect(caught).not.toBeNull();
    expect(errFields(caught)).toContain("end_date");
  });

  it("accepts a same-day range", () => {
    const v = adminMod.validateEventFormInput(valid({ start_date: "2027-03-10", end_date: "2027-03-10" }));
    expect(v.end_date).toBe("2027-03-10");
  });

  it("defaults end to start when end is omitted (import rule)", () => {
    const v = adminMod.validateEventFormInput(valid({ end_date: undefined }));
    expect(v.end_date).toBe("2027-03-10");
  });

  it("rejects impossible and malformed dates", () => {
    for (const bad of ["2027-02-30", "2027-13-01", "10 Mar 2027", "2027/03/10"]) {
      let caught: any = null;
      try { adminMod.validateEventFormInput(valid({ start_date: bad, end_date: bad })); } catch (e) { caught = e; }
      expect(caught, bad).not.toBeNull();
      expect(errFields(caught)).toContain("start_date");
    }
    expect(adminMod.isRealDate("2027-02-28")).toBe(true);
    expect(adminMod.isRealDate("2027-02-30")).toBe(false);
  });

  it("rejects a bad registration deadline", () => {
    let caught: any = null;
    try { adminMod.validateEventFormInput(valid({ registration_deadline: "2027-02-30" })); } catch (e) { caught = e; }
    expect(caught).not.toBeNull();
    expect(errFields(caught)).toContain("registration_deadline");
  });
});

describe("validateEventFormInput — import rules carried over", () => {
  it("rejects a client-supplied event_id — the server assigns it", () => {
    let caught: any = null;
    try { adminMod.validateEventFormInput(valid({ event_id: "v-001" })); } catch (e) { caught = e; }
    expect(caught).not.toBeNull();
    expect(errFields(caught)).toContain("event_id");
  });

  it("requires a source URL, and it must be http(s)", () => {
    for (const bad of [undefined, "", "not-a-url", "ftp://example.org/x"]) {
      let caught: any = null;
      try { adminMod.validateEventFormInput(valid({ source_url: bad })); } catch (e) { caught = e; }
      expect(caught, String(bad)).not.toBeNull();
      expect(errFields(caught)).toContain("source_url");
    }
  });

  it("defaults blank state+city to Multiple/Multiple, state-only to city TBC", () => {
    const both = adminMod.validateEventFormInput(valid({ state_or_union_territory: "", city: "" }));
    expect(both.state_or_union_territory).toBe("Multiple");
    expect(both.city).toBe("Multiple");
    const stateOnly = adminMod.validateEventFormInput(valid({ city: "" }));
    expect(stateOnly.state_or_union_territory).toBe("Maharashtra");
    expect(stateOnly.city).toBe("TBC");
  });

  it("defaults blank coordinates to 0 and rejects out-of-range ones (never invented)", () => {
    const v = adminMod.validateEventFormInput(valid({ latitude: "", longitude: undefined }));
    expect(v.latitude).toBe(0);
    expect(v.longitude).toBe(0);
    let caught: any = null;
    try { adminMod.validateEventFormInput(valid({ latitude: "91" })); } catch (e) { caught = e; }
    expect(caught).not.toBeNull();
    expect(errFields(caught)).toContain("latitude");
  });

  it("maps gender like the import (Girls -> Women, Boys and Girls -> Mixed)", () => {
    expect(adminMod.validateEventFormInput(valid({ gender_category: "Girls" })).gender_category).toBe("Women");
    expect(adminMod.validateEventFormInput(valid({ gender_category: "Boys and Girls" })).gender_category).toBe("Mixed");
    let caught: any = null;
    try { adminMod.validateEventFormInput(valid({ gender_category: "Alien" })); } catch (e) { caught = e; }
    expect(caught).not.toBeNull();
    expect(errFields(caught)).toContain("gender_category");
  });

  it("rejects an unknown lane and an unknown competition level", () => {
    let caught: any = null;
    try { adminMod.validateEventFormInput(valid({ follow_or_participate: "watch" })); } catch (e) { caught = e; }
    expect(caught).not.toBeNull();
    expect(errFields(caught)).toContain("follow_or_participate");
    caught = null;
    try { adminMod.validateEventFormInput(valid({ competition_level: "Galactic" })); } catch (e) { caught = e; }
    expect(caught).not.toBeNull();
    expect(errFields(caught)).toContain("competition_level");
  });

  it("builds a renderable row: v- id, verified status, India, completeness 1.0", () => {
    const rec = adminMod.buildEventRecord(adminMod.validateEventFormInput(valid()), "v-567", "2026-11-16T00:00:00.000Z");
    expect(rec.event_id).toBe("v-567");
    expect(rec.country).toBe("India");
    expect(rec.data_completeness).toBe(1.0);
    expect(rec.source_urls).toBe(JSON.stringify(["https://example.org/archery-2027"]));
    expect(rec.follow_or_participate).toBe("follow");
    expect(rec.last_verified_at).toBe("2026-11-16T00:00:00.000Z");
  });
});

describe("nextEventId — the dataset floor", () => {
  it("floors at v-567 with no existing ids, and steps past the max", () => {
    expect(adminMod.nextEventId([])).toBe("v-567");
    expect(adminMod.nextEventId(["v-001", "v-566"])).toBe("v-567");
    expect(adminMod.nextEventId(["v-567", "v-568"])).toBe("v-569");
    expect(adminMod.nextEventId(["tata-mumbai-marathon-2026"])).toBe("v-567");
  });

  it("DATASET_MAX_V_NUMBER matches the highest v- id in the shipped JSONs", () => {
    const maxOf = (p: string) => {
      const rows = JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf8")) as { event_id: string }[];
      return Math.max(...rows.map((r) => Number(String(r.event_id).slice(2)) || 0));
    };
    expect(maxOf("server/data/verified-events-2026.json")).toBe(564);
    expect(maxOf("server/data/verified-events-2027.json")).toBe(566);
    expect(adminMod.DATASET_MAX_V_NUMBER).toBe(566);
  });
});

describe("addEvent / deleteEvent — throwaway DB", () => {
  it("nextFreeEventId is v-567 on an empty table (import not run yet)", () => {
    expect(adminMod.nextFreeEventId()).toBe("v-567");
  });

  it("add assigns v-567 and the row renders (directory + detail)", () => {
    const { event } = adminMod.addEvent(valid(), "test-admin", "admin");
    expect(event.event_id).toBe("v-567");
    expect(storage.eventsStorage.getById("v-567")?.event_name).toBe("Test National Archery Championships 2027");
    expect(storage.eventsStorage.listVerified().some((r) => r.event_id === "v-567")).toBe(true);
    expect(adminMod.listAdminEvents("Archery").some((r) => r.event_id === "v-567")).toBe(true);
  });

  it("delete without confirm:true is refused and the row survives", () => {
    let caught: any = null;
    try { adminMod.deleteEvent("v-567", { confirm: false, actor: "test-admin" }); } catch (e) { caught = e; }
    expect(caught).not.toBeNull();
    expect(caught.status).toBe(400);
    expect(storage.eventsStorage.getById("v-567")).toBeDefined();
  });

  it("delete with confirm removes the row and audits a snapshot", () => {
    const { deleted } = adminMod.deleteEvent("v-567", { confirm: true, actor: "test-admin" });
    expect(deleted.event_id).toBe("v-567");
    expect(deleted.event_name).toBe("Test National Archery Championships 2027");
    expect(storage.eventsStorage.getById("v-567")).toBeUndefined();
    expect(storage.eventsStorage.listVerified().some((r) => r.event_id === "v-567")).toBe(false);
    const entries = adminMod.listEventAdminAudit(10);
    const entry = entries.find((e) => e.action === "delete_event" && e.snapshot?.event_id === "v-567");
    expect(entry).toBeDefined();
    expect(entry?.snapshot?.event_name).toBe("Test National Archery Championships 2027");
    expect(entry?.actor).toBe("test-admin");
  });

  it("delete of an unknown id is a 404", () => {
    let caught: any = null;
    try { adminMod.deleteEvent("v-999", { confirm: true }); } catch (e) { caught = e; }
    expect(caught).not.toBeNull();
    expect(caught.status).toBe(404);
  });

  it("re-adding after deleting the highest id reuses it (max+1, pinned)", () => {
    const { event } = adminMod.addEvent(valid(), "test-admin", "admin");
    expect(event.event_id).toBe("v-567");
    const creates = adminMod.listEventAdminAudit(10).filter((e) => e.action === "create_event" && e.snapshot?.event_id === "v-567");
    expect(creates.length).toBeGreaterThanOrEqual(1);
    expect(creates[0]?.snapshot?.event_name).toBe("Test National Archery Championships 2027");
  });

  it("a non-v- (seed-style) row can also be deleted", () => {
    const rec = adminMod.buildEventRecord(adminMod.validateEventFormInput(valid()), "test-seed-row-2026");
    storage.eventsStorage.upsert(rec);
    expect(storage.eventsStorage.getById("test-seed-row-2026")).toBeDefined();
    const { deleted } = adminMod.deleteEvent("test-seed-row-2026", { confirm: true, actor: "test-admin" });
    expect(deleted.event_id).toBe("test-seed-row-2026");
    expect(storage.eventsStorage.getById("test-seed-row-2026")).toBeUndefined();
  });

  it("meta reports the next id and the categories in the table", () => {
    const meta = adminMod.getAdminEventsMeta();
    expect(meta.nextEventId).toBe("v-568");
    expect(meta.sportCategories).toContain("Olympic Sports");
    expect(meta.states).toContain("Maharashtra");
  });
});
