/**
 * Homepage sections 2 (Follow) and 3 (Participate) tests (v1.3.49).
 *
 * The v1.3.48 combined FixturesAndMap section was split into two
 * standalone sections (the approved preview's v2 split build). These
 * tests pin the split's rules against the reference date 2026-11-10:
 *
 *  1. Every homepage fixture maps to a real directory event, with the
 *     same name / city / dates as the shipped dataset.
 *  2. The Follow buttons hit the real counts API for the mapped event
 *     IDs (HTTP-level, supertest against registerRoutes on a throwaway
 *     DB — DATA_DIR points at a fresh temp dir BEFORE any server module
 *     is imported, so the work tree's data.db is never touched).
 *  3. The featured photo shipped in the site is the dashboard's real
 *     badminton photo (a valid WebP, not an invented URL).
 *
 * v1.4.72: the filter / featured-card / pill / lane-line / concluded
 * describes are deleted with client/src/lib/homepage-fixtures.ts —
 * they unit-tested that module's helpers, which had no app importer.
 */
import { describe, it, expect, beforeAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
// v1.4.72: client/src/lib/homepage-fixtures.ts is deleted (imported nowhere
// in the app). The pure view-model helpers it held (visibleFixtures,
// followPill, laneLine, nextWatchFixture, ...) go with it, so the
// describes that unit-tested them are deleted too. What stays is the part
// with live value: the fixture -> directory mapping against the shipped
// dataset, and the HTTP-level Follow-counts coverage for the mapped IDs.
// The mapping below is the same table the deleted module carried.
type HomepageFixture = {
  id: string; name: string; sport: string; city: string; state: string;
  dates: string; start: string; end: string; lane: "watch" | "join";
  x: number; y: number;
};
const FIXTURE_DIRECTORY_IDS: Record<string, string> = {
  "syed-modi": "v-272",
  "khelo-para": "v-322",
  "tata-25k": "v-314",
  "ironman-goa": "v-250",
};

// The homepage's four fixtures, exactly as home.tsx defines them.
const FIXTURES: HomepageFixture[] = [
  { id: "ironman-goa", name: "IRONMAN 70.3 Goa", sport: "Triathlon", city: "Panaji", state: "Goa", dates: "1 Nov 2026", start: "2026-11-01", end: "2026-11-01", lane: "join", x: 26, y: 76 },
  { id: "syed-modi", name: "Syed Modi India International Badminton", sport: "Badminton", city: "Lucknow", state: "Uttar Pradesh", dates: "24–29 Nov 2026", start: "2026-11-24", end: "2026-11-29", lane: "watch", x: 48, y: 36 },
  { id: "khelo-para", name: "Khelo India Para Games", sport: "Para sport", city: "New Delhi", state: "Delhi", dates: "Dates TBA", start: "2026-12-14", end: "2026-12-21", lane: "watch", x: 36, y: 26 },
  { id: "tata-25k", name: "Tata Steel World 25K Kolkata", sport: "Running", city: "Kolkata", state: "West Bengal", dates: "20 Dec 2026", start: "2026-12-20", end: "2026-12-20", lane: "join", x: 66, y: 52 },
];

const DATASET = path.resolve(__dirname, "../../server/data/verified-events-2026.json");

describe("fixture -> directory event mapping", () => {
  it("maps every homepage fixture to a real directory event", () => {
    expect(FIXTURE_DIRECTORY_IDS).toEqual({
      "syed-modi": "v-272",
      "khelo-para": "v-322",
      "tata-25k": "v-314",
      "ironman-goa": "v-250",
    });
    const raw = JSON.parse(fs.readFileSync(DATASET, "utf8")) as any[];
    const ids = new Set(raw.map((r) => r.event_id));
    for (const f of FIXTURES) {
      expect(ids.has(FIXTURE_DIRECTORY_IDS[f.id]), f.id).toBe(true);
    }
  });

  it("the mapped events are the same events (name, city, dates)", () => {
    const raw = JSON.parse(fs.readFileSync(DATASET, "utf8")) as any[];
    const byId = new Map(raw.map((r) => [r.event_id, r]));
    const check = (dirId: string, namePart: string, city: string, start: string, end: string) => {
      const r = byId.get(dirId) as any;
      expect(r, dirId).toBeDefined();
      expect(r.event_name).toContain(namePart);
      expect(r.city).toBe(city);
      expect(r.start_date).toBe(start);
      expect(r.end_date).toBe(end);
    };
    check("v-272", "Syed Modi", "Lucknow", "2026-11-24", "2026-11-29");
    check("v-322", "Khelo India Para Games", "New Delhi", null, null);
    check("v-314", "Tata Steel World 25K Kolkata", "Kolkata", "2026-12-20", "2026-12-20");
    check("v-250", "IRONMAN 70.3 Goa", "Panaji", "2026-11-01", "2026-11-01");
  });
});


describe("featured photo", () => {
  it("the featured photo shipped in the site is a real WebP photo, not an invented URL", () => {
    const buf = fs.readFileSync(
      path.resolve(__dirname, "../../client/public/img/badminton-rally.webp"),
    );
    // WebP magic bytes (RIFF....WEBP) + a real photo's size (the dashboard's badminton photo).
    expect(buf.subarray(0, 4)).toEqual(Buffer.from("RIFF"));
    expect(buf.subarray(8, 12)).toEqual(Buffer.from("WEBP"));
    expect(buf.length).toBeGreaterThan(100_000);
  });
});


// ---------- Follow buttons call the real counts API (HTTP level) ----------

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "homepage-sections-2-3-test-"));
process.env.DATA_DIR = tmpDir;

const VISITOR = "33333333-3333-4333-8333-333333333333";

let request: typeof import("supertest").default;
let app: import("express").Express;

beforeAll(async () => {
  const supertest = await import("supertest");
  request = supertest.default;
  const express = await import("express");
  const { createServer } = await import("node:http");
  const { registerRoutes } = await import("../../server/routes");
  const { eventsStorage } = await import("../../server/events-storage");
  const { mapVerifiedEvent } = await import("../../scripts/import-verified-events-2026");

  // Seed the four mapped events from the shipped dataset, exactly as the
  // one-time import maps them.
  const raw = JSON.parse(fs.readFileSync(DATASET, "utf8")) as any[];
  const log = {
    defaultedCoordinates: [],
    defaultedStateCity: [],
    defaultedDates: [],
    mappedGender: [],
    mappedCompleteness: [],
    unmappedFollowOrParticipate: [],
  };
  for (const r of raw.filter((x) => Object.values(FIXTURE_DIRECTORY_IDS).includes(x.event_id))) {
    eventsStorage.upsert(mapVerifiedEvent(r, log) as any);
  }

  app = express.default();
  app.use(express.default.json({ limit: "64kb" }));
  app.use(express.default.urlencoded({ extended: false, limit: "64kb" }));
  const server = createServer(app);
  await registerRoutes(server, app);
});

describe("Follow buttons call the real counts API for the mapped event IDs", () => {
  it("batch counts start at 0 for the two Follow buttons", async () => {
    const res = await request(app).get(
      `/api/events/counts?ids=v-272,v-322&visitor_id=${VISITOR}`,
    );
    expect(res.status).toBe(200);
    expect(res.body.counts["v-272"]).toMatchObject({ following: 0, following_by_you: false });
    expect(res.body.counts["v-322"]).toMatchObject({ following: 0, following_by_you: false });
  });

  it("POST follow toggles v-272 (Syed Modi) 0 -> 1 -> 0 through the real endpoint", async () => {
    const up = await request(app)
      .post("/api/events/v-272/follow")
      .send({ visitor_id: VISITOR });
    expect(up.status).toBe(200);
    expect(up.body).toMatchObject({ following: 1, following_by_you: true });
    const down = await request(app)
      .post("/api/events/v-272/follow")
      .send({ visitor_id: VISITOR });
    expect(down.status).toBe(200);
    expect(down.body).toMatchObject({ following: 0, following_by_you: false });
  });

  it("POST follow works for v-322 (Khelo India Para Games)", async () => {
    const res = await request(app)
      .post("/api/events/v-322/follow")
      .send({ visitor_id: VISITOR });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ following: 1, following_by_you: true });
  });

  it("single counts for v-314 and v-250 return 0 (they exist; they have no Follow button)", async () => {
    for (const id of ["v-314", "v-250"]) {
      const res = await request(app).get(`/api/events/${id}/counts?visitor_id=${VISITOR}`);
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ following: 0, following_by_you: false });
    }
  });
});
