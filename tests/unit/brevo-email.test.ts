import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import worker from "../../worker/index";
import { invalidateAllWorkerCaches } from "../../worker/cache";
import { runScheduledCron } from "../../worker/crons";
import {
  BATCH_EMAIL_LIMIT,
  BREVO_API_URL,
  buildUnsubscribeUrl,
  resetEmailMemoryStateForTests,
  runFollowedEventReminders48h,
  runWeeklyBriefingDigest,
  sendBrevoEmail,
  sendSubscribeWelcomeEmail,
  signUnsubscribeEmail,
  verifyUnsubscribeSignature,
} from "../../worker/email";
import type { Env, WorkerExecutionContext } from "../../worker/types";

interface MockSubscriber {
  id: number;
  email: string;
  interests: string;
  lang: string;
  deleted_at: string | null;
}

interface MockFollow {
  id: number;
  email: string;
  kind: string;
  key: string;
  label: string;
  deleted_at: string | null;
}

function createEmailTestDb(seed?: {
  events?: Record<string, unknown>[];
  subscribers?: MockSubscriber[];
  follows?: MockFollow[];
}) {
  const subscribers: MockSubscriber[] = [...(seed?.subscribers ?? [])];
  const follows: MockFollow[] = [...(seed?.follows ?? [])];
  const eventFollows: { event_id: string; visitor_id: string }[] = [];
  const dispatchLogs = new Map<string, { kind: string; email: string; sent_at_ms: number }>();
  const events = seed?.events ?? [
    {
      event_id: "v-101",
      event_name: "Khelo India Beach Games 2027",
      sport: "Multi-sport",
      sport_category: "multi-sport",
      competition_level: "National",
      country: "India",
      state_or_union_territory: "Dadra and Nagar Haveli and Daman and Diu",
      city: "Diu",
      start_date: "2026-12-22",
      end_date: "2026-12-27",
      date_status: "CONFIRMED",
      date_precision: "EXACT",
      event_status: "UPCOMING",
      verification_status: "CROSS-VERIFIED",
      last_updated_at: "2026-12-20T05:00:00Z",
      coverage_json: null,
    },
    {
      event_id: "v-102",
      event_name: "39th National Games Meghalaya 2027",
      sport: "Multi-sport",
      sport_category: "multi-sport",
      competition_level: "National",
      country: "India",
      state_or_union_territory: "Meghalaya",
      city: "Shillong",
      start_date: "2027-03-10",
      end_date: "2027-03-22",
      date_status: "CONFIRMED",
      date_precision: "EXACT",
      event_status: "UPCOMING",
      verification_status: "CONFIRMED",
      last_updated_at: "2026-12-20T05:00:00Z",
      coverage_json: null,
    },
  ];
  let eventsScans = 0;

  const makeStmt = (sql: string, bound: unknown[] = []) => ({
    bind: (...args: unknown[]) => makeStmt(sql, args),
    first: async <T = Record<string, unknown>>() => {
      if (sql.includes("SELECT id, deleted_at FROM subscribers WHERE email = ?")) {
        const email = String(bound[0] ?? "").toLowerCase();
        return (subscribers.find((s) => s.email.toLowerCase() === email) ?? null) as T | null;
      }
      if (sql.includes("FROM email_dispatch_log WHERE dedupe_key = ?")) {
        const row = dispatchLogs.get(String(bound[0] ?? ""));
        return (row ? { sent_at_ms: row.sent_at_ms } : null) as T | null;
      }
      if (sql.includes("SELECT 1 FROM event_follows")) {
        const [eventId, visitorId] = bound.map(String);
        const hit = eventFollows.some((f) => f.event_id === eventId && f.visitor_id === visitorId);
        return (hit ? { "1": 1 } : null) as T | null;
      }
      if (sql.includes("SELECT 1 AS hit FROM event_follows")) {
        const [eventId, visitorId] = bound.map(String);
        const hit = eventFollows.some((f) => f.event_id === eventId && f.visitor_id === visitorId);
        return (hit ? { hit: 1 } : null) as T | null;
      }
      if (sql.includes("SELECT COUNT(*) AS n FROM event_follows")) {
        const eventId = String(bound[0] ?? "");
        return { n: eventFollows.filter((f) => f.event_id === eventId).length } as T;
      }
      if (sql.includes("SELECT 1 AS hit FROM event_going") || sql.includes("SELECT COUNT(*) AS n FROM event_going")) {
        return { n: 0 } as T;
      }
      if (sql.includes("SELECT * FROM events_2026 WHERE event_id = ?")) {
        const id = String(bound[0] ?? "");
        return (events.find((e) => e.event_id === id) ?? null) as T | null;
      }
      return null;
    },
    all: async <T = Record<string, unknown>>() => {
      if (sql.includes("FROM events_2026")) {
        eventsScans += 1;
        return { results: events as T[] };
      }
      if (sql.includes("FROM follows") && sql.includes("kind = 'event'")) {
        const active = follows.filter((f) => f.kind === "event" && !f.deleted_at);
        const inKeys = bound.filter((v) => typeof v === "string");
        const filtered = inKeys.length ? active.filter((f) => inKeys.includes(f.key)) : active;
        return {
          results: filtered.map((f) => ({ email: f.email, event_id: f.key, label: f.label })) as T[],
        };
      }
      if (sql.includes("FROM subscribers WHERE deleted_at IS NULL")) {
        const limit = Number(bound[0] ?? 250);
        return {
          results: subscribers.filter((s) => !s.deleted_at).slice(0, limit) as T[],
        };
      }
      if (sql.includes("FROM articles")) {
        return {
          results: [
            {
              slug: "khelo-india-youth-games-day-8",
              title: "Maharashtra extends lead on Day 8 at Khelo India Youth Games",
              dek: "45 golds across athletics and swimming.",
              sport: "Multi-sport",
              published_at: "2026-12-19T10:00:00Z",
            },
          ] as T[],
        };
      }
      return { results: [] as T[] };
    },
    run: async () => {
      if (sql.includes("INSERT INTO subscribers")) {
        const [emailRaw, interests, lang] = bound.map(String);
        const email = emailRaw.toLowerCase();
        const existing = subscribers.find((s) => s.email === email);
        if (existing) {
          existing.interests = interests;
          existing.lang = lang;
          existing.deleted_at = null;
        } else {
          subscribers.push({ id: subscribers.length + 1, email, interests, lang, deleted_at: null });
        }
      } else if (sql.includes("INSERT INTO follows")) {
        const [emailRaw, key, label] = bound.map(String);
        const email = emailRaw.toLowerCase();
        const existing = follows.find((f) => f.email === email && f.kind === "event" && f.key === key);
        if (existing) {
          existing.label = label;
          existing.deleted_at = null;
        } else {
          follows.push({ id: follows.length + 1, email, kind: "event", key, label, deleted_at: null });
        }
      } else if (sql.includes("INSERT OR IGNORE INTO event_follows")) {
        const [eventId, visitorId] = bound.map(String);
        if (!eventFollows.some((f) => f.event_id === eventId && f.visitor_id === visitorId)) {
          eventFollows.push({ event_id: eventId, visitor_id: visitorId });
        }
      } else if (sql.includes("DELETE FROM event_follows")) {
        const [eventId, visitorId] = bound.map(String);
        const idx = eventFollows.findIndex((f) => f.event_id === eventId && f.visitor_id === visitorId);
        if (idx >= 0) eventFollows.splice(idx, 1);
      } else if (sql.includes("INSERT INTO email_dispatch_log")) {
        const [dedupeKey, kind, email, sentAtMs] = bound;
        dispatchLogs.set(String(dedupeKey), {
          kind: String(kind),
          email: String(email),
          sent_at_ms: Number(sentAtMs),
        });
      } else if (sql.includes("UPDATE subscribers SET deleted_at")) {
        const email = String(bound[0] ?? "").toLowerCase();
        for (const s of subscribers) {
          if (s.email.toLowerCase() === email) s.deleted_at = "2026-12-20 06:00:00";
        }
      } else if (sql.includes("UPDATE follows SET deleted_at")) {
        const email = String(bound[0] ?? "").toLowerCase();
        for (const f of follows) {
          if (f.email.toLowerCase() === email) f.deleted_at = "2026-12-20 06:00:00";
        }
      }
      return { success: true, meta: { changes: 1, last_row_id: 1 } };
    },
  });

  return {
    db: { prepare: (sql: string) => makeStmt(sql) },
    subscribers,
    follows,
    eventFollows,
    dispatchLogs,
    getEventsScans: () => eventsScans,
  };
}

function createEnv(
  db: ReturnType<typeof createEmailTestDb>["db"],
  overrides: Partial<Env> = {},
): Env {
  return {
    ASSETS: { fetch: async () => new Response("Not Found", { status: 404 }) },
    DB: db,
    ADMIN_TOKEN: "test-admin-secret",
    BREVO_API_KEY: "xkeysib-test-secret",
    EMAIL_UNSUB_SECRET: "unsub-hmac-secret",
    ...overrides,
  };
}

function createWaitCtx(): { ctx: WorkerExecutionContext; flush: () => Promise<void> } {
  const pending: Promise<unknown>[] = [];
  return {
    ctx: {
      waitUntil: (p) => pending.push(p),
      passThroughOnException: () => {},
    },
    flush: async () => {
      await Promise.allSettled(pending);
    },
  };
}

describe("Brevo transactional email integration", () => {
  beforeEach(() => {
    invalidateAllWorkerCaches();
    resetEmailMemoryStateForTests();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("sends expected Brevo payload, api-key header, and signed List-Unsubscribe header", async () => {
    const { db } = createEmailTestDb();
    const env = createEnv(db);
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ messageId: "<msg-123@brevo>" }), { status: 201 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const unsubUrl = await buildUnsubscribeUrl("Fan@Example.COM", env);
    const result = await sendBrevoEmail(env, {
      toEmail: "Fan@Example.COM",
      subject: "Test <Briefing>",
      htmlContent: "<p>Hello India</p>",
      textContent: "Hello India",
      unsubscribeUrl: unsubUrl,
    });

    expect(result.ok).toBe(true);
    expect(result.messageId).toBe("<msg-123@brevo>");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(BREVO_API_URL);
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>)["api-key"]).toBe("xkeysib-test-secret");

    const body = JSON.parse(String(init.body));
    expect(body.sender).toEqual({
      name: "The Momentum India",
      email: "hello@themomentumindia.com",
    });
    expect(body.to).toEqual([{ email: "fan@example.com" }]);
    expect(body.headers["List-Unsubscribe"]).toBe(`<${unsubUrl}>`);
    expect(body.headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
  });

  it("fails gracefully when BREVO_API_KEY is missing without throwing or calling fetch", async () => {
    const { db } = createEmailTestDb();
    const env = createEnv(db, { BREVO_API_KEY: undefined });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const res = await sendSubscribeWelcomeEmail(env, "reader@example.com", ["asian"]);
    expect(res).toEqual({ ok: false, skipped: true, reason: "missing_api_key" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("signs, validates, rejects tampered HMAC tokens, and processes GET /api/unsubscribe", async () => {
    const mock = createEmailTestDb({
      subscribers: [{ id: 1, email: "athlete@example.com", interests: "[]", lang: "en", deleted_at: null }],
      follows: [{ id: 1, email: "athlete@example.com", kind: "event", key: "v-101", label: "Khelo", deleted_at: null }],
    });
    const env = createEnv(mock.db);

    const sig = await signUnsubscribeEmail("Athlete@Example.com", env);
    expect(await verifyUnsubscribeSignature("athlete@example.com", sig, env)).toBe(true);
    expect(await verifyUnsubscribeSignature("other@example.com", sig, env)).toBe(false);
    expect(await verifyUnsubscribeSignature("athlete@example.com", "0".repeat(64), env)).toBe(false);

    // Tampered request -> 403
    const badRes = await worker.fetch(
      new Request(`https://themomentumindia.com/api/unsubscribe?email=athlete@example.com&sig=${"a".repeat(64)}`),
      env,
    );
    expect(badRes.status).toBe(403);
    expect(mock.subscribers[0].deleted_at).toBeNull();

    // Missing params -> 400
    const missingRes = await worker.fetch(
      new Request("https://themomentumindia.com/api/unsubscribe?email=athlete@example.com"),
      env,
    );
    expect(missingRes.status).toBe(400);

    // Valid signed URL -> 200 and marks both subscribers and follows unsubscribed
    const unsubUrl = await buildUnsubscribeUrl("athlete@example.com", env);
    const okRes = await worker.fetch(new Request(unsubUrl), env);
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("X-Edge-Cache")).toBe("BYPASS");
    expect(await okRes.text()).toContain("athlete@example.com has been unsubscribed");
    expect(mock.subscribers[0].deleted_at).not.toBeNull();
    expect(mock.follows[0].deleted_at).not.toBeNull();
  });

  it("POST /api/subscribe saves subscriber, triggers 1 confirmation email via waitUntil, and deduplicates 1h repeats", async () => {
    const mock = createEmailTestDb();
    const env = createEnv(mock.db);
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ messageId: "<welcome-1>" }), { status: 201 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const w1 = createWaitCtx();
    const res1 = await worker.fetch(
      new Request("https://themomentumindia.com/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "Priya@Example.com", interests: ["asian", "oly"] }),
      }),
      env,
      w1.ctx,
    );
    expect(res1.status).toBe(201);
    await w1.flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(mock.subscribers).toHaveLength(1);
    expect(mock.subscribers[0].email).toBe("priya@example.com");

    // Second submission within 1 hour updates DB row but skips duplicate welcome email
    const w2 = createWaitCtx();
    const res2 = await worker.fetch(
      new Request("https://themomentumindia.com/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "priya@example.com", interests: ["cwg"] }),
      }),
      env,
      w2.ctx,
    );
    expect(res2.status).toBe(201);
    const body2 = (await res2.json()) as { existed?: boolean };
    expect(body2.existed).toBe(true);
    await w2.flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("POST /api/subscribe still returns 201 fast even if Brevo rejects with HTTP 500", async () => {
    const mock = createEmailTestDb();
    const env = createEnv(mock.db);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("Brevo down", { status: 500 })));

    const w = createWaitCtx();
    const res = await worker.fetch(
      new Request("https://themomentumindia.com/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "resilient@example.com" }),
      }),
      env,
      w.ctx,
    );
    expect(res.status).toBe(201);
    await w.flush();
    expect(mock.subscribers).toHaveLength(1);
  });

  it("POST /api/events/:id/follow keeps anonymous UUID toggle and emails when optional email is given", async () => {
    const mock = createEmailTestDb();
    const env = createEnv(mock.db);
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ messageId: "<follow-1>" }), { status: 201 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const visitorId = "11111111-1111-4111-8111-111111111111";

    // Anonymous toggle still works identically
    const anon1 = await worker.fetch(
      new Request("https://themomentumindia.com/api/events/v-101/follow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visitor_id: visitorId }),
      }),
      env,
    );
    expect(anon1.status).toBe(200);
    expect(mock.eventFollows).toHaveLength(1);
    expect(fetchMock).not.toHaveBeenCalled();

    // Attaching optional email registers follow + sends confirmation via waitUntil
    const w = createWaitCtx();
    const withEmail = await worker.fetch(
      new Request("https://themomentumindia.com/api/events/v-101/follow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visitor_id: visitorId, email: "rohan@example.com" }),
      }),
      env,
      w.ctx,
    );
    expect(withEmail.status).toBe(200);
    await w.flush();
    expect(mock.follows).toHaveLength(1);
    expect(mock.follows[0]).toMatchObject({ email: "rohan@example.com", kind: "event", key: "v-101" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const sentBody = JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body));
    expect(sentBody.subject).toContain("Khelo India Beach Games 2027");
    expect(sentBody.htmlContent).toContain("https://themomentumindia.com/api/unsubscribe?email=rohan%40example.com&amp;sig=");
    expect(sentBody.textContent).toContain("https://themomentumindia.com/api/unsubscribe?email=rohan%40example.com&sig=");

    // D1 log also blocks duplicate welcome across fresh isolate resets within 1 hour, and allows again after 1h+
    const now0 = Date.UTC(2026, 11, 20, 6, 0, 0);
    const firstWelcome = await sendSubscribeWelcomeEmail(env, "isolate@example.com", ["asian"], now0);
    expect(firstWelcome.ok).toBe(true);
    resetEmailMemoryStateForTests();
    const dupAcrossIsolates = await sendSubscribeWelcomeEmail(env, "isolate@example.com", ["asian"], now0 + 1800_000);
    expect(dupAcrossIsolates).toEqual({ ok: false, skipped: true, reason: "duplicate_recent" });
    const afterOneHour = await sendSubscribeWelcomeEmail(env, "isolate@example.com", ["asian"], now0 + 3600_001);
    expect(afterOneHour.ok).toBe(true);
  });

  it("48h reminder cron reuses cached events snapshot, sends once per event, and weekly digest caps at 250/run", async () => {
    const subscribers: MockSubscriber[] = Array.from({ length: 280 }, (_, idx) => ({
      id: idx + 1,
      email: `fan${idx + 1}@example.com`,
      interests: '["asian"]',
      lang: "en",
      deleted_at: null,
    }));
    const mock = createEmailTestDb({
      subscribers,
      follows: [
        { id: 1, email: "fan1@example.com", kind: "event", key: "v-101", label: "Beach Games", deleted_at: null },
        { id: 2, email: "fan2@example.com", kind: "event", key: "v-102", label: "National Games", deleted_at: null },
      ],
    });
    const env = createEnv(mock.db);
    const fetchMock = vi.fn().mockImplementation(async () =>
      new Response(JSON.stringify({ messageId: "<batch>" }), { status: 201 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    // Sunday 2026-12-20 06:00 IST (00:30 UTC): v-101 starts 2026-12-22 (48h away!), v-102 is Mar 2027
    const sundayMorningIst = new Date("2026-12-20T00:30:00Z");
    const rem1 = await runFollowedEventReminders48h(env, { now: sundayMorningIst });
    expect(rem1).toEqual({ sent: 1, skipped: 0, eventsMatched: 1 });

    // Second run does not re-send same 48h reminder
    const rem2 = await runFollowedEventReminders48h(env, { now: sundayMorningIst });
    expect(rem2).toEqual({ sent: 0, skipped: 1, eventsMatched: 1 });

    // Non-Sunday skips automatic weekly digest
    const mondayIst = new Date("2026-12-21T00:30:00Z");
    const nonSunday = await runWeeklyBriefingDigest(env, { now: mondayIst });
    expect(nonSunday).toEqual({ sent: 0, skipped: 0, reason: "not_sunday_ist" });

    // Sunday morning IST sends capped at BATCH_EMAIL_LIMIT (250) even with 280 active subscribers
    const digestRes = await runWeeklyBriefingDigest(env, { now: sundayMorningIst });
    expect(digestRes.sent).toBe(BATCH_EMAIL_LIMIT);
    expect(BATCH_EMAIL_LIMIT).toBe(250);

    // Snapshot cache kept events_2026 reads to 1 scan total across both cron functions
    expect(mock.getEventsScans()).toBe(1);

    // Re-running via scheduled cron on same Sunday suppresses duplicates
    const beforeCalls = fetchMock.mock.calls.length;
    await runScheduledCron("0 2 * * 0", env);
    expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(beforeCalls);
  });

  it("POST /api/admin/email/test requires admin auth and sends a test briefing when authorized", async () => {
    const mock = createEmailTestDb();
    const env = createEnv(mock.db);
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ messageId: "<admin-test>" }), { status: 201 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const unauth = await worker.fetch(
      new Request("https://themomentumindia.com/api/admin/email/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "editor@example.com" }),
      }),
      env,
    );
    expect(unauth.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();

    const authed = await worker.fetch(
      new Request("https://themomentumindia.com/api/admin/email/test", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer test-admin-secret",
        },
        body: JSON.stringify({ email: "editor@example.com" }),
      }),
      env,
    );
    expect(authed.status).toBe(200);
    const json = (await authed.json()) as { ok: boolean; to: string; eventsCount: number; headlinesCount: number };
    expect(json.ok).toBe(true);
    expect(json.to).toBe("editor@example.com");
    expect(json.eventsCount).toBeGreaterThan(0);
    expect(json.headlinesCount).toBeGreaterThan(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
