/**
 * v1.4.185 — security (§1), cleanup (§2), features (§3), motion
 * (§4.2) and data reliability (§5). Pure-module unit tests plus
 * source assertions pinning the wiring.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { sanitizeCsvCell, csv } from "../../server/csv";
import { createThrottle, exportThrottle } from "../../server/throttle";
import { newRequestId, publicFail, errorHandler } from "../../server/errors";
import { buildCspHeader, CSP_LEGACY_HEADER, cspEnabled } from "../../server/csp";
import { withNonce } from "../../server/static";
import { displayConfidence, isStaleFor } from "../../shared/provenance";
import { todayIst, istDateOf, formatIstDate } from "../../shared/time-ist";
import {
  hashAdminToken, newAdminTokenValue, ensureAdminTokenTables,
  issueAdminToken, verifyAdminToken, revokeAdminToken,
} from "../../server/admin-tokens";
import {
  quarantineCheck, medalShapeRule, scoreNumericRule, futureFinalRule,
  duplicateExtIdRule, futureResultRule, ensureQuarantineTables,
  quarantineAdd, quarantineList, quarantineSetStatus,
} from "../../server/quarantine";
import { reconcileMedals } from "../../server/reconcile";
import { eventQuality, medalQuality, broadcastQuality, athleteQuality, summariseQuality } from "../../server/data-quality";
import type { eventsStorage } from "../../server/events-storage";
import { backupDb, pruneBackups, BACKUP_RETENTION_DAYS } from "../../server/backup";
import { castVote, hashVoterIp, type PollVoteStore } from "../../server/poll-votes";
import { hasChanged } from "../../client/src/lib/use-changed";
import { buildQueryUrl, QUERY_PRESETS, getQueryFn } from "../../client/src/lib/queryClient";
import { compareVerdict, medalTotal } from "../../client/src/data/athlete-compare";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");
const NOTES = () => read("PATCH_NOTES.md");

describe("v1.4.185 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.185 header and keeps the history", () => {
    const notes = NOTES();
    // v1.4.186 prepended its own header (previous cumulative-notes
    // test -> contains, new test -> startsWith): 185 is now the
    // second section, still present with its full history below.
    expect(notes).toContain("# PATCH_NOTES — v1.4.185 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.184 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.182 (on v1.4.181)");
    expect(notes).toContain("## §185.1 What changed (files)");
    expect(notes).toContain("## §185.2 Tests");
  });
});

describe("v1.4.185 §1.8 — CSV guard", () => {
  it("prefixes formula-leading cells and quotes the rest", () => {
    expect(sanitizeCsvCell("=SUM(A1:B10)")).toBe("\"'=SUM(A1:B10)\"");
    expect(sanitizeCsvCell("+1234567890")).toBe("\"'+1234567890\"");
    expect(sanitizeCsvCell("-cmd /c calc")).toBe("\"'-cmd /c calc\"");
    expect(sanitizeCsvCell("@SUM")).toBe("\"'@SUM\"");
    expect(sanitizeCsvCell("plain")).toBe("\"plain\"");
    expect(sanitizeCsvCell(42)).toBe("42");
    expect(sanitizeCsvCell(null)).toBe("\"\"");
    expect(csv([["a", "=b"], [1, 2]])).toBe("\"a\",\"'=b\"\n1,2");
  });
  it("routes-events.ts renders its export through csv()", () => {
    const src = read("server/routes-events.ts");
    expect(src).toContain('import { csv } from "./csv"');
    expect(src).toContain("const csvContent = csv(rows)");
    expect(src).not.toContain('`"\\${ev.event_id}"`');
  });
});

describe("v1.4.185 §1.7 — export throttle", () => {
  it("allows 10 calls per window, then refuses, then recovers", () => {
    const t = createThrottle(10, 10 * 60 * 1000);
    for (let i = 0; i < 10; i++) expect(t.allow("1.2.3.4", 1000 + i)).toBe(true);
    expect(t.allow("1.2.3.4", 1010)).toBe(false);
    expect(t.allow("5.6.7.8", 1010)).toBe(true);
    expect(t.count("1.2.3.4", 1010)).toBe(10);
    t.prune(1000 + 10 * 60 * 1000 + 1);
    expect(t.allow("1.2.3.4", 1000 + 10 * 60 * 1000 + 1)).toBe(true);
  });
  it("the shared export throttle is 10 per 10 minutes", () => {
    // Pinned by construction: a fresh key allows 10, not 11.
    const key = `test-${Date.now()}`;
    for (let i = 0; i < 10; i++) expect(exportThrottle.allow(key)).toBe(true);
    expect(exportThrottle.allow(key)).toBe(false);
  });
  it("both export routes check the throttle", () => {
    expect(read("server/routes-events.ts")).toContain("exportThrottle.allow(ip)");
    expect(read("server/routes-misc.ts")).toContain("exportThrottle.allow(ip)");
  });
});

describe("v1.4.185 §1.6 + §2.9 — public errors and request ids", () => {
  const mockRes = () => {
    const res: any = { statusCode: 0, body: null, headers: {} as Record<string, string> };
    res.status = (n: number) => { res.statusCode = n; return res; };
    res.json = (b: any) => { res.body = b; return res; };
    res.setHeader = (k: string, v: string) => { res.headers[k] = v; };
    return res;
  };
  it("newRequestId is mi- + 16 hex chars", () => {
    expect(newRequestId()).toMatch(/^mi-[0-9a-f]{16}$/);
    expect(newRequestId()).not.toBe(newRequestId());
  });
  it("publicFail carries message + ref, never internals", () => {
    const res = mockRes();
    publicFail(res, 500, "Something went wrong.", { requestId: "mi-0123456789abcdef" } as any);
    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({ message: "Something went wrong.", ref: "mi-0123456789abcdef" });
  });
  it("the global handler answers 500s generically with a reference", () => {
    const res = mockRes();
    const err: any = new Error("database password hunter2 leaked");
    errorHandler(err, { requestId: "mi-abcdef0123456789" } as any, res, (() => {}) as any);
    expect(res.statusCode).toBe(500);
    expect(res.body.message).not.toContain("hunter2");
    expect(res.body.message).not.toContain("database password");
    expect(res.body.ref).toBe("mi-abcdef0123456789");
  });
  it("4xx errors keep their own message", () => {
    const res = mockRes();
    const err: any = new Error("Pick one of the options");
    err.status = 400;
    errorHandler(err, { requestId: "mi-abcdef0123456789" } as any, res, (() => {}) as any);
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe("Pick one of the options");
  });
  it("index.ts wires the request-id middleware and the error handler", () => {
    const src = read("server/index.ts");
    expect(src).toContain("requestIdMiddleware");
    expect(src).toContain("app.use(errorHandler)");
    expect(src).not.toContain("err.message || \"Internal Server Error\"");
  });
});

describe("v1.4.185 §1.3 — CSP nonce", () => {
  it("is off by default and the legacy header is byte-identical", () => {
    delete process.env.CSP_NONCE;
    expect(cspEnabled()).toBe(false);
    expect(buildCspHeader()).toBe(CSP_LEGACY_HEADER);
    expect(CSP_LEGACY_HEADER).toContain("script-src 'self' 'unsafe-inline'");
  });
  it("a nonce header carries strict-dynamic and the report sink", () => {
    const h = buildCspHeader("abc123");
    expect(h).toContain("'nonce-abc123'");
    expect(h).toContain("'strict-dynamic'");
    expect(h).toContain("report-uri /api/csp-report");
    // script-src must not fall back to unsafe-inline (style-src keeps
    // its own unsafe-inline for the existing inline styles).
    expect(h.match(/script-src[^;]*/)?.[0]).not.toContain("'unsafe-inline'");
  });
  it("withNonce stamps executable scripts and leaves JSON-LD alone", () => {
    const html =
      '<html><head><script type="application/ld+json">{"@type":"X"}</script>' +
      '<script>window.__MI_PATH__=1</script></head><body>' +
      '<script type="module" src="/assets/index.js"></script></body></html>';
    const stamped = withNonce(html, "n0nce");
    expect(stamped).toContain('<script nonce="n0nce">window.__MI_PATH__=1</script>');
    expect(stamped).toContain('<script nonce="n0nce" type="module" src="/assets/index.js">');
    expect(stamped).toContain('<script type="application/ld+json">{"@type":"X"}</script>');
    expect(stamped).not.toContain('ld+json" nonce');
    expect(withNonce(html, undefined)).toBe(html);
  });
  it("index.ts mounts the CSP middleware and the report sink", () => {
    const src = read("server/index.ts");
    expect(src).toContain("cspMiddleware");
    expect(src).toContain("/api/csp-report");
    expect(src).not.toContain('res.setHeader(\n    "Content-Security-Policy"');
  });
});

describe("v1.4.185 §5.1 — provenance", () => {
  it("labels confidence with an IST verification date", () => {
    expect(displayConfidence("verified", "2026-10-08T00:00:00+05:30")).toBe("Verified · 8 Oct 2026");
    expect(displayConfidence("reported")).toBe("Reported");
    expect(displayConfidence("provisional")).toContain("awaiting confirmation");
    expect(displayConfidence("unverified", "garbage")).toBe("Unverified");
  });
  it("stale thresholds: live 15 min, news 7 days, archival never", () => {
    const now = Date.parse("2026-12-07T12:00:00+05:30");
    expect(isStaleFor("live", new Date(now - 16 * 60 * 1000).toISOString(), now)).toBe(true);
    expect(isStaleFor("live", new Date(now - 14 * 60 * 1000).toISOString(), now)).toBe(false);
    expect(isStaleFor("news", new Date(now - 8 * 24 * 3600 * 1000).toISOString(), now)).toBe(true);
    expect(isStaleFor("archival", "1900-01-01", now)).toBe(false);
    expect(isStaleFor("live", null, now)).toBe(true);
  });
});

describe("v1.4.185 §2.6 — shared IST helpers", () => {
  it("todayIst is YYYY-MM-DD and istDateOf never throws", () => {
    expect(todayIst(new Date("2026-12-07T10:00:00Z"))).toBe("2026-12-07");
    expect(istDateOf("2026-12-07T00:00:00Z")).toBe("2026-12-07");
    expect(istDateOf("not-a-date")).toBe("");
    expect(istDateOf(null)).toBe("");
    expect(formatIstDate("2026-12-07")).toBe("7 Dec 2026");
    expect(formatIstDate("garbage")).toBe("");
  });
  it("the four local copies now delegate to shared/time-ist.ts", () => {
    expect(read("client/src/data/polls.ts")).toContain('from "@shared/time-ist"');
    expect(read("client/src/components/fan-zone/fan-api.ts")).toContain('from "@shared/time-ist"');
    expect(read("server/registration-overrides.ts")).toContain('export { todayIst } from "../shared/time-ist"');
    expect(read("client/src/pages/agent.tsx")).toContain('from "@shared/time-ist"');
    expect(read("client/src/data/polls.ts")).not.toContain('timeZone: "Asia/Kolkata",\n    year: "numeric",');
  });
});

describe("v1.4.185 §1.2 — hashed admin tokens", () => {
  it("hashes deterministically and tokens carry the prefix", () => {
    expect(hashAdminToken("abc")).toBe(hashAdminToken("abc"));
    expect(hashAdminToken("abc")).not.toBe(hashAdminToken("abd"));
    expect(newAdminTokenValue()).toMatch(/^miat_/);
  });
  it("issue / verify / expire / revoke round-trips on a memory DB", () => {
    const db = new Database(":memory:");
    ensureAdminTokenTables(db);
    const { token, row } = issueAdminToken(db, { username: "aman", role: "admin" });
    expect(row.username).toBe("aman");
    const verified = verifyAdminToken(db, token);
    expect(verified?.username).toBe("aman");
    expect(verified?.role).toBe("admin");
    expect(verified?.last_used_at).not.toBeNull();
    expect(verifyAdminToken(db, "miat_wrong")).toBeNull();
    const { token: old } = issueAdminToken(db, { username: "old", role: "editor", ttlMs: -1000 });
    expect(verifyAdminToken(db, old)).toBeNull();
    expect(revokeAdminToken(db, row.id)).toBe(true);
    expect(verifyAdminToken(db, token)).toBeNull();
    db.close();
  });
  it("auth.ts checks hashed tokens before the legacy fallback", () => {
    const src = read("server/auth.ts");
    expect(src).toContain("verifyAdminToken(sqlite, given)");
    expect(src.indexOf("verifyAdminToken(sqlite, given)")).toBeLessThan(src.indexOf("FROM admin_users WHERE token"));
  });
  it("the migration script exists and never touches admin_users", () => {
    const src = read("scripts/migrate-admin-tokens.ts");
    expect(src).toContain("INSERT OR IGNORE INTO admin_tokens");
    expect(src).toContain("hashAdminToken");
    expect(src).not.toContain("DELETE FROM admin_users");
    expect(src).not.toContain("UPDATE admin_users");
  });
  it("the admin token is held in memory only on the client", () => {
    const src = read("client/src/pages/admin.tsx");
    expect(src).toContain("let memToken");
    expect(src).not.toContain("localStorage");
  });
});

describe("v1.4.185 §1.5 — one vote per IP per poll", () => {
  const fakeStore = (): PollVoteStore & { votes: Map<string, number> } => {
    const seen = new Set<string>();
    return {
      votes: new Map(),
      hasVoted: (pollId, ipHash) => seen.has(`${pollId}:${ipHash}`),
      recordVote: (pollId, ipHash, optionIndex) => {
        const k = `${pollId}:${ipHash}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      },
    };
  };
  const poll = { id: 7, status: "active", closes_at: null as string | null, options: ["A", "B", "C"] };
  it("hashes IPs deterministically and salt-sensitively", () => {
    expect(hashVoterIp("1.2.3.4", "s")).toBe(hashVoterIp("1.2.3.4", "s"));
    expect(hashVoterIp("1.2.3.4", "s")).not.toBe(hashVoterIp("1.2.3.4", "t"));
    expect(hashVoterIp("1.2.3.4", "s")).not.toContain("1.2.3.4");
  });
  it("accepts a first vote and rejects repeats, bad indexes and closed polls", () => {
    const store = fakeStore();
    expect(castVote(store, poll, 1, "h1")).toEqual({ ok: true });
    expect(castVote(store, poll, 2, "h1")).toEqual({ ok: false, status: 409, message: "This connection has already voted in this poll" });
    expect(castVote(store, poll, 1, "h2")).toEqual({ ok: true });
    expect(castVote(store, poll, 3, "h3")).toEqual({ ok: false, status: 400, message: "Invalid poll vote selection" });
    expect(castVote(store, poll, -1, "h3")).toEqual({ ok: false, status: 400, message: "Invalid poll vote selection" });
    expect(castVote(store, undefined, 0, "h3")).toEqual({ ok: false, status: 404, message: "Poll not found" });
    expect(castVote(store, { ...poll, status: "settled" }, 0, "h9")).toEqual({ ok: false, status: 409, message: "This poll is closed" });
    expect(castVote(store, { ...poll, closes_at: "2026-01-01" }, 0, "h9", Date.parse("2026-12-07"))).toEqual({ ok: false, status: 409, message: "Picks for this poll have closed" });
  });
  it("the route uses castVote and the hashed IP", () => {
    const src = read("server/routes-dynamic.ts");
    expect(src).toContain("castVote(");
    expect(src).toContain("hashVoterIp(ip, getManageSecret())");
    expect(src).not.toContain("fanInteractiveStorage.votePoll(id, optionIndex)");
  });
});

describe("v1.4.185 §5.4 — feed quarantine rules", () => {
  const today = "2026-12-07";
  it("rule 1: medal rows must be complete with a G/S/B code", () => {
    expect(medalShapeRule({ kind: "medal", games: "apg2026", date: "2026-12-01", athlete: "A", sport: "S", event: "E", medal: "G" })).toBeNull();
    expect(medalShapeRule({ kind: "medal", games: "apg2026", date: "2026-12-01", athlete: "", sport: "S", event: "E", medal: "G" })?.rule).toBe("medal-shape");
    expect(medalShapeRule({ kind: "medal", games: "apg2026", date: "2026-12-01", athlete: "A", sport: "S", event: "E", medal: "X" })?.rule).toBe("medal-shape");
    expect(medalShapeRule({ kind: "fixture", date: "2026-12-01" })).toBeNull();
  });
  it("rule 2: scores must be whole numbers 0–999, never text", () => {
    expect(scoreNumericRule({ kind: "fixture", home_score: 2, away_score: null })).toBeNull();
    expect(scoreNumericRule({ kind: "fixture", home_score: "2-1" as any })?.rule).toBe("score-numeric");
    expect(scoreNumericRule({ kind: "fixture", home_score: 1000 })?.rule).toBe("score-numeric");
  });
  it("rule 3: a final fixture cannot be dated ahead", () => {
    expect(futureFinalRule({ kind: "fixture", date: "2026-12-20", status: "final" }, { todayIst: today })?.rule).toBe("future-final");
    expect(futureFinalRule({ kind: "fixture", date: "2026-12-08", status: "final" }, { todayIst: today })).toBeNull();
    expect(futureFinalRule({ kind: "fixture", date: "2026-12-20", status: "scheduled" }, { todayIst: today })).toBeNull();
  });
  it("rule 4: duplicate ext_ids never overwrite", () => {
    expect(duplicateExtIdRule({ kind: "medal", ext_id: "x1" }, { existingExtIds: new Set(["x1"]) })?.rule).toBe("duplicate-ext-id");
    expect(duplicateExtIdRule({ kind: "medal", ext_id: "x1" }, { batchExtIds: new Set(["x1"]) })?.rule).toBe("duplicate-ext-id");
    expect(duplicateExtIdRule({ kind: "medal", ext_id: "x2" }, { existingExtIds: new Set(["x1"]) })).toBeNull();
  });
  it("rule 5: results more than a day ahead are held", () => {
    expect(futureResultRule({ kind: "medal", date: "2026-12-09" }, { todayIst: today })?.rule).toBe("future-result");
    expect(futureResultRule({ kind: "medal", date: "2026-12-08" }, { todayIst: today })).toBeNull();
  });
  it("quarantineCheck runs the rules in order and the store round-trips", () => {
    expect(quarantineCheck({ kind: "medal", games: "apg2026", date: "2026-12-01", athlete: "A", sport: "S", event: "E", medal: "G" }, { todayIst: today })).toBeNull();
    const db = new Database(":memory:");
    ensureQuarantineTables(db);
    const id = quarantineAdd(db, { source: "feed", kind: "medal", payload: { x: 1 }, rule: "medal-shape", reason: "No athlete." });
    expect(quarantineList(db, "pending")).toHaveLength(1);
    expect(quarantineSetStatus(db, id, "rejected", "aman")).toBe(true);
    expect(quarantineList(db, "pending")).toHaveLength(0);
    expect(quarantineList(db, "rejected")).toHaveLength(1);
    expect(quarantineSetStatus(db, id, "approved", "aman")).toBe(false);
    db.close();
  });
  it("the feed poller and admin ingest screen before ingesting", () => {
    const src = read("server/routes-live.ts");
    expect(src).toContain("ingestFeed(p.data");
    expect(src).toContain("screenFeed(data");
    expect(src).toContain("quarantineCheck");
  });
});

describe("v1.4.185 §5.3 — medal reconciliation", () => {
  it("passes when the editions sum to the canonical totals", () => {
    const r = reconcileMedals([
      { games_type: "olympics", total: 41 },
      { games_type: "asian-games", total: 864 },
      { games_type: "commonwealth", total: 602 },
    ]);
    expect(r.ok).toBe(true);
    expect(r.arithmeticOk).toBe(true);
    expect(r.canonicalTotal).toBe(1507);
    expect(r.dbGrandTotal).toBe(1507);
  });
  it("surfaces the known Asian 863 vs 864 wrinkle instead of failing", () => {
    const r = reconcileMedals([
      { games_type: "olympics", total: 41 },
      { games_type: "asian-games", total: 863 },
      { games_type: "commonwealth", total: 602 },
    ]);
    expect(r.ok).toBe(false);
    expect(r.families.find((f) => f.games === "asian-games")?.match).toBe(false);
    expect(r.notes.join(" ")).toContain("863");
    expect(r.notes.join(" ")).toContain("open with Aman");
  });
  it("boot and nightly jobs run it warn-only", () => {
    expect(read("server/index.ts")).toContain("runReconcile(sqlite)");
    expect(read("server/cron.ts")).toContain("runReconcile(sqlite)");
    expect(read("server/reconcile.ts")).not.toContain("process.exit");
  });
});

describe("v1.4.185 §5.2 — data quality", () => {
  it("scores field coverage per section", () => {
    const ev = eventQuality([
      { event_name: "A", sport: "Hockey", start_date: "2026-12-01", end_date: "2026-12-02", city: "Delhi", state_or_union_territory: "Delhi", venue: "X", organizer: "Y", official_event_url: "https://example.com", registration_url: null },
      { event_name: "B", sport: "Cricket", start_date: null, end_date: null, city: "Mumbai", state_or_union_territory: "Maharashtra" },
    ]);
    expect(ev.total).toBe(2);
    expect(ev.completePct).toBe(0.5);
    expect(ev.notes.join(" ")).toContain("1 event(s) have no published dates");
    const med = medalQuality([
      { games_type: "olympics", year: 2024, gold: 0, silver: 1, bronze: 5, total: 6 },
      { games_type: "olympics", year: 2020, gold: 1, silver: 2, bronze: 4, total: 8 },
    ]);
    expect(med.completePct).toBe(1);
    expect(med.notes.join(" ")).toContain("olympics: 14 medals");
    const bad = medalQuality([{ games_type: "olympics", year: 2024, gold: 1, silver: 1, bronze: 1, total: 9 }]);
    expect(bad.notes.join(" ")).toContain("do not sum");
    expect(broadcastQuality([{ event_title: "T", sport: "S", channel: "C", stream_app: "A", start_time_ist: "18:00", source: "X" }]).completePct).toBe(1);
    expect(athleteQuality([{ name: "A", sport: "Hockey", games: ["Olympics"], medals_source: "IOA" }]).notes.join(" ")).toContain("1 of 1 rows carry a verified medal count");
  });
  it("the public summary route and the /about/sources section exist", () => {
    expect(read("server/routes-misc.ts")).toContain('"/api/data-quality"');
    const src = read("client/src/pages/sources.tsx");
    expect(src).toContain("/api/data-quality");
    // The testids are rendered at runtime from the labels:
    // `quality-${label.toLowerCase()}` with label "Events" -> "quality-events".
    expect(src).toContain("data-testid={`quality-${label.toLowerCase()}`}");
    expect(src).toContain('["Events", quality.events]');
  });
  it("passes the events list's items array to summariseQuality, not the {items,total} wrapper (rendered-check 500)", () => {
    // eventsStorage.list() returns { items, total } — the pre-fix route
    // passed that wrapper straight into summariseQuality, whose
    // eventQuality() calls rows.filter(...) on it (TypeError -> the
    // route's catch -> HTTP 500, /about/sources stuck on "Loading…").
    // The literal below is the real list() shape, typed against the
    // real signature so a future shape change breaks this test.
    const listed = {
      items: [
        { event_name: "A", sport: "Hockey", start_date: "2026-12-01", end_date: "2026-12-02", city: "Delhi", state_or_union_territory: "Delhi" },
      ],
      total: 1,
    } as unknown as ReturnType<typeof eventsStorage.list>;
    // The wrapper itself is not an array, so the old wiring throws:
    expect(() => summariseQuality({ events: listed as any, medals: [], broadcast: [], athletes: [] })).toThrow(TypeError);
    // The fixed wiring unwraps .items first:
    const summary = summariseQuality({ events: listed.items as any, medals: [], broadcast: [], athletes: [] });
    expect(summary.events.total).toBe(1);
    expect(summary.events.completePct).toBe(1);
    // And the route source must do exactly that unwrap:
    expect(read("server/routes-misc.ts")).toContain("events: events.items");
  });
});

describe("v1.4.185 §5.5 — nightly backup", () => {
  it("VACUUM INTO writes a readable copy and prunes past 7 days", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mi-backup-"));
    const src = path.join(dir, "src.db");
    const sdb = new Database(src);
    sdb.exec("CREATE TABLE t (x TEXT); INSERT INTO t VALUES ('hello');");
    sdb.close();
    const dest = backupDb({ dbPath: src, dir, now: new Date("2026-12-07T02:00:00Z") });
    expect(dest).toBe(path.join(dir, "momentum-2026-12-07.db"));
    const bdb = new Database(dest!);
    expect((bdb.prepare("SELECT x FROM t").get() as any).x).toBe("hello");
    bdb.close();
    const old = path.join(dir, "momentum-2026-11-20.db");
    fs.writeFileSync(old, "stale");
    fs.utimesSync(old, new Date("2026-11-20"), new Date("2026-11-20"));
    expect(pruneBackups(dir, new Date("2026-12-07T02:00:00Z"))).toContain(old);
    expect(fs.existsSync(old)).toBe(false);
    expect(BACKUP_RETENTION_DAYS).toBe(7);
    fs.rmSync(dir, { recursive: true, force: true });
  });
  it("cron runs it nightly at 02:00 IST and reconcile at 03:00 IST", () => {
    const src = read("server/cron.ts");
    expect(src).toContain('"0 2 * * *"');
    expect(src).toContain('"0 3 * * *"');
    expect(src).toContain("backupDb({ dbPath: DB_PATH, dir: backupDir() })");
  });
});

describe("v1.4.185 §2.2–2.4 — query client", () => {
  it("has no __PORT_5000__ sentinel and tiered presets", () => {
    const src = read("client/src/lib/queryClient.ts");
    // The sentinel is gone from code; the explanatory comment that
    // names it is stripped before asserting.
    const code = src.split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");
    expect(code).not.toContain("__PORT_5000__");
    expect(src).toContain('export const API_BASE = ""');
    expect(src).toContain("ARCHIVAL");
    expect(src).toContain("LIVE");
    expect(QUERY_PRESETS.ARCHIVAL.staleTime).toBe(Infinity);
    expect(QUERY_PRESETS.LIVE.staleTime).toBe(60_000);
    expect(QUERY_PRESETS.LIVE.refetchInterval).toBe(60_000);
  });
  it("buildQueryUrl serialises a params object and keeps path segments", () => {
    expect(buildQueryUrl(["/api/events"])).toBe("/api/events");
    expect(buildQueryUrl(["/api/events", { sport: "Hockey", state: "UP" }])).toBe("/api/events?sport=Hockey&state=UP");
    expect(buildQueryUrl(["/api/athletes", "pv-sindhu"])).toBe("/api/athletes/pv-sindhu");
    expect(buildQueryUrl(["/api/x", { a: undefined, b: null, c: [1, 2] }])).toBe("/api/x?c=1&c=2");
  });
  it("getQueryFn fetches the serialised URL", async () => {
    const calls: string[] = [];
    const origFetch = global.fetch;
    (global as any).fetch = async (url: string) => {
      calls.push(url);
      return { ok: true, status: 200, json: async () => ({ ok: true }) } as any;
    };
    try {
      const fn = getQueryFn({ on401: "throw" });
      const out = await (fn as any)({ queryKey: ["/api/events", { sport: "Hockey" }] });
      expect(out).toEqual({ ok: true });
      expect(calls[0]).toBe("/api/events?sport=Hockey");
    } finally {
      (global as any).fetch = origFetch;
    }
  });
});

describe("v1.4.185 §4.2 — useChanged", () => {
  it("hasChanged: first render counts as changed, repeats do not", () => {
    expect(hasChanged(undefined, "x")).toBe(true);
    expect(hasChanged("x", "x")).toBe(false);
    expect(hasChanged("x", "y")).toBe(true);
    expect(hasChanged(0, 0)).toBe(false);
  });
  it("the hook is wired into the compare verdict", () => {
    expect(read("client/src/pages/compare.tsx")).toContain("useChanged(verdict)");
    // v1.4.186 §3 refines the hook with a first-render guard (the
    // documented change: the 185 hook deliberately had none, so
    // this assertion flips with the behaviour, same strength).
    const code = read("client/src/lib/use-changed.ts").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    expect(code).toContain("firstRef");
    expect(read("client/src/lib/use-changed.ts")).toContain("first-render guard");
  });
});

describe("v1.4.185 §3.1 — athlete comparison", () => {
  it("the verdict: golds first, then totals, then a tie", () => {
    expect(compareVerdict({ name: "A", medals: { G: 5, S: 2, B: 1 } }, { name: "B", medals: { G: 3, S: 9, B: 9 } })).toBe("A leads on gold — 5 against 3.");
    expect(compareVerdict({ name: "A", medals: { G: 2, S: 0, B: 0 } }, { name: "B", medals: { G: 2, S: 1, B: 1 } })).toBe("Level on gold (2 each) — B leads on total medals, 4 against 2.");
    expect(compareVerdict({ name: "A", medals: { G: 1, S: 1, B: 1 } }, { name: "B", medals: { G: 1, S: 1, B: 1 } })).toBe("Dead even on verified medals — 1 gold each, 3 medals each.");
    expect(compareVerdict({ name: "A", medals: null }, { name: "B", medals: { G: 1, S: 0, B: 0 } })).toContain("still being verified");
    expect(compareVerdict({ name: "A", medals: null }, { name: "B", medals: null })).toContain("nothing to compare");
    expect(medalTotal({ G: 5, S: 2, B: 1 })).toBe(8);
  });
  it("route, sitemap and page wiring", () => {
    const app = read("client/src/App.tsx");
    expect(app).toContain('path="/athletes/compare"');
    expect(app.indexOf('"/athletes/compare"')).toBeLessThan(app.indexOf('"/athletes/:slug"'));
    expect(read("client/src/lib/seo.ts")).toContain('"/athletes/compare"');
    expect(read("client/src/pages/compare.tsx")).toContain("compare-verdict");
    expect(read("client/src/pages/compare.tsx")).toContain("Count being verified");
  });
});

describe("v1.4.185 §3.3 — medal progression removed with /medals (B9)", () => {
  it("the medal-progression module and its page/components are deleted", () => {
    // /medals removal: medal-progression.ts (the 1,506 edition
    // series) went with medals.tsx and its chart components.
    for (const rel of [
      "client/src/data/medal-progression.ts",
      "client/src/pages/medals.tsx",
      "client/src/components/games-journey.tsx",
      "client/src/components/tally-hub.tsx",
      "client/src/components/charts.tsx",
    ]) {
      expect(fs.existsSync(path.resolve(ROOT, rel)), rel).toBe(false);
    }
    expect(read("client/src/App.tsx")).not.toContain("medal-progression");
    expect(read("client/src/App.tsx")).not.toContain('path="/medals"');
  });
  it("every /medals address permanently redirects to /legacy", () => {
    const seo = read("client/src/lib/seo.ts");
    for (const from of ["/medals", "/medals/overview", "/medals/olympics", "/medals/asian-games", "/medals/commonwealth", "/medals/history", "/medal-history", "/medals-table"]) {
      expect(seo, from).toContain(`["${from}", "/legacy"]`);
    }
    expect(seo).not.toContain('"/medals": {');
  });
  it("the medals page no longer renders the sections; /legacy is the route", () => {
    const app = read("client/src/App.tsx");
    expect(app).toContain('path="/legacy"');
    expect(app).not.toContain("best-edition-");
    expect(app).not.toContain("best-sport-");
    expect(app).not.toContain("one bronze short of the pinned 1,507");
  });
});

describe("v1.4.185 §3.5 — public corrections log (B10)", () => {
  it("route, sitemap, page and public API wiring", () => {
    expect(read("client/src/App.tsx")).toContain('path="/about/corrections"');
    expect(read("client/src/lib/seo.ts")).toContain('"/about/corrections"');
    expect(read("client/src/pages/corrections.tsx")).toContain('fetch("/api/corrections")');
    expect(read("server/routes-public.ts")).toContain('"/api/corrections"');
    expect(read("server/storage.ts")).toContain("listPublic");
    expect(read("server/storage.ts")).toContain("status = 'resolved'");
  });
});

describe("v1.4.185 §2.5 + §2.7 — headers and route split", () => {
  it("Permissions-Policy is extended and geolocation=() is preserved", () => {
    const src = read("server/index.ts");
    expect(src).toContain("geolocation=()");
    expect(src).toContain("payment=()");
    expect(src).toContain("usb=()");
    expect(src).toContain("interest-cohort=()");
  });
  it("routes.ts is a thin orchestrator over ten modules", () => {
    const src = read("server/routes.ts");
    expect(src.split("\n").length).toBeLessThan(120);
    expect(src).not.toContain('app.post("/api/subscribe"');
    expect(src).not.toContain('app.post("/api/contact"');
    expect(src).not.toContain('app.get("/api/admin/overview"');
    for (const m of ["routes-public", "routes-desk", "routes-admin", "routes-misc"]) {
      expect(read(`server/${m}.ts`)).toContain(`register${m === "routes-public" ? "Public" : m === "routes-desk" ? "Desk" : m === "routes-admin" ? "Admin" : "Misc"}Routes`);
    }
    expect(src).toContain("registerPublicRoutes(app)");
    expect(src).toContain("registerDeskRoutes(app)");
    expect(src).toContain("registerAdminRoutes(app)");
    expect(src).toContain("registerMiscRoutes(app)");
    expect(src).toContain('export { sanitizeCsvCell, csv } from "./csv"');
  });
  it("SSE is capped at 500 total and 3 per IP", () => {
    const src = read("server/routes-misc.ts");
    expect(src).toContain("SSE_MAX_TOTAL = 500");
    expect(src).toContain("SSE_MAX_PER_IP = 3");
    expect(src).toContain("Live stream is full right now");
  });
});

describe("v1.4.185 §2.8 — dead i18n path and orphan routes", () => {
  it("lang is restricted to en and only the English table is exported", () => {
    expect(read("shared/schema.ts")).toContain('z.enum(["en"])');
    expect(read("shared/schema.ts")).not.toContain('"hi", "gu"');
    expect(read("client/src/data/index.ts")).toContain("I18N_EN");
    expect(read("client/src/data/index.ts")).not.toContain("export const I18N:");
    expect(read("client/src/lib/prefs.tsx")).toContain("I18N_EN");
  });
  it("every static App route has an SEO entry (orphan check)", () => {
    const app = read("client/src/App.tsx");
    const seo = read("client/src/lib/seo.ts");
    const allow = new Set(["/admin"]);
    const routes = [...app.matchAll(/path="([^"]+)"/g)].map((m) => m[1]);
    expect(routes.length).toBeGreaterThan(20);
    for (const r of routes) {
      if (r.includes(":")) {
        const base = "/" + r.split("/").filter(Boolean)[0];
        expect(seo.includes(`"${base}"`) || seo.includes(`"${r.split("/:")[0]}"`), `parameterised route ${r} has no SEO base`).toBe(true);
      } else if (!allow.has(r)) {
        expect(seo.includes(`"${r}"`), `static route ${r} has no SEO entry`).toBe(true);
      }
    }
  });
});

describe("v1.4.185 §1.9 + §1.10 — dead deps and Dockerfile", () => {
  it("passport, session, memorystore, stripe, multer, nodemailer and supabase are gone", () => {
    const pkg = JSON.parse(read("package.json"));
    for (const d of ["passport", "passport-local", "express-session", "memorystore", "@supabase/supabase-js"]) {
      expect(pkg.dependencies?.[d]).toBeUndefined();
    }
    for (const d of ["@types/passport", "@types/passport-local", "@types/express-session"]) {
      expect(pkg.devDependencies?.[d]).toBeUndefined();
    }
    const build = read("script/build.ts");
    for (const d of ["express-session", "memorystore", "multer", "nodemailer", "passport", "passport-local", "stripe"]) {
      expect(build).not.toContain(`"${d}"`);
    }
    const lock = read("package-lock.json");
    expect(lock).not.toContain('"node_modules/passport"');
    expect(lock).not.toContain('"node_modules/express-session"');
  });
  it("Dockerfile is Node 22 with no native toolchain", () => {
    const src = read("Dockerfile");
    expect(src).toContain("FROM node:22-bookworm-slim");
    expect(src).not.toContain("node:20");
    // The header comment names the dropped toolchain; strip it first.
    const code = src.split("\n").filter((l) => !l.trim().startsWith("#")).join("\n");
    expect(code).not.toContain("python3");
    expect(code).not.toContain("make g++");
  });
  it("1.1 prep: .gitignore covers the database, archive and secrets", () => {
    const gi = read(".gitignore");
    expect(gi).toContain("data.db");
    expect(gi).toContain("live_news_archive.json");
    expect(gi).toContain(".env");
  });
});

describe("v1.4.185 §5.1b — ingested_at", () => {
  it("storage migrates ingested_at and exposes lastIngestAt", () => {
    const src = read("server/storage.ts");
    expect(src).toContain("ADD COLUMN ingested_at TEXT");
    expect(src).toContain("lastIngestAt()");
    expect(src).toContain("COALESCE(ingested_at");
    expect(read("server/routes-misc.ts")).toContain("ingestMeta.lastIngestAt()");
  });
});
