import { ARTICLES } from "../client/src/data";
import { PUBLIC_ARTICLE_WHERE } from "../shared/article-guards";
import { SITE_NAME, SITE_ORIGIN } from "../shared/brand";
import { eventCanonicalPath } from "../shared/events-directory";
import { todayIst } from "../shared/time-ist";
import { getEventsSnapshot, type RawEventRecord } from "./cache";
import { mergeNews } from "./discovery";
type DigestHeadline = Parameters<typeof mergeNews>[0][number];
import {
  cleanText,
  EMAIL_RE,
  normalizeEmail,
  timingSafeEqualStr,
  type D1Database,
  type Env,
} from "./types";

export const BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";
export const BREVO_SENDER = {
  name: "The Momentum India",
  email: "hello@themomentumindia.com",
} as const;

export const WELCOME_DEDUPE_WINDOW_MS = 60 * 60 * 1000; // 1 hour rolling window
export const WEEKLY_DIGEST_DEDUPE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
export const BATCH_EMAIL_LIMIT = 250; // Safe margin under Brevo Free plan 300/day ceiling

const recentDispatchMs = new Map<string, number>();
let dispatchTableEnsured = false;

export function resetEmailMemoryStateForTests(): void {
  recentDispatchMs.clear();
  dispatchTableEnsured = false;
}

export interface BrevoSendInput {
  toEmail: string;
  toName?: string;
  subject: string;
  htmlContent: string;
  textContent: string;
  unsubscribeUrl?: string;
  timeoutMs?: number;
}

export interface BrevoSendResult {
  ok: boolean;
  skipped: boolean;
  status?: number;
  messageId?: string;
  reason?: string;
  error?: string;
}

const INTEREST_LABELS: Record<string, string> = {
  asian: "Asian Games 2026",
  cwg: "Commonwealth Games",
  oly: "Olympics & LA28",
  para: "Para Sports",
  cricket: "Indian Cricket",
  national: "Khelo India & Nationals",
};

function escapeHtml(raw: unknown): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function resolveUnsubscribeSecret(env: Env): string {
  return (
    (env.EMAIL_UNSUB_SECRET ?? "").trim() ||
    (env.ADMIN_TOKEN ?? "").trim() ||
    (env.MANAGE_SECRET ?? "").trim() ||
    (env.BREVO_API_KEY ?? "").trim() ||
    "momentum-india-local-unsub-secret"
  );
}

/** Generate a hex HMAC-SHA256 signature for 1-click email unsubscribe links. */
export async function signUnsubscribeEmail(email: string, env: Env): Promise<string> {
  const norm = normalizeEmail(email);
  const enc = new TextEncoder();
  const secret = resolveUnsubscribeSecret(env);
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(`mi-unsubscribe-v1|${secret}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sigBuf = await crypto.subtle.sign("HMAC", key, enc.encode(norm));
  return Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Verify a 1-click unsubscribe HMAC signature using constant-time comparison. */
export async function verifyUnsubscribeSignature(
  email: string,
  sig: string,
  env: Env,
): Promise<boolean> {
  const norm = normalizeEmail(email);
  const cleanSig = String(sig ?? "").trim().toLowerCase();
  if (!EMAIL_RE.test(norm) || !/^[0-9a-f]{64}$/.test(cleanSig)) {
    return false;
  }
  const expected = await signUnsubscribeEmail(norm, env);
  return timingSafeEqualStr(cleanSig, expected.toLowerCase());
}

/** Build a signed 1-click unsubscribe URL hosted on Worker /api/unsubscribe. */
export async function buildUnsubscribeUrl(email: string, env: Env): Promise<string> {
  const norm = normalizeEmail(email);
  const sig = await signUnsubscribeEmail(norm, env);
  return `${SITE_ORIGIN}/api/unsubscribe?email=${encodeURIComponent(norm)}&sig=${sig}`;
}

async function ensureEmailDispatchTable(db: D1Database): Promise<void> {
  if (dispatchTableEnsured) return;
  try {
    await db
      .prepare(
        `CREATE TABLE IF NOT EXISTS email_dispatch_log (
           dedupe_key TEXT PRIMARY KEY,
           kind TEXT NOT NULL,
           email TEXT NOT NULL,
           sent_at_ms INTEGER NOT NULL
         )`,
      )
      .run();
    dispatchTableEnsured = true;
  } catch {
    // Allow unit test DB stubs or transient issues to fall back gracefully.
  }
}

async function wasSentWithinWindow(
  db: D1Database,
  dedupeKey: string,
  windowMs: number,
  nowMs = Date.now(),
): Promise<boolean> {
  const memTs = recentDispatchMs.get(dedupeKey);
  if (memTs !== undefined && (windowMs === Infinity || nowMs - memTs < windowMs)) {
    return true;
  }
  await ensureEmailDispatchTable(db);
  try {
    const row = await db
      .prepare("SELECT sent_at_ms FROM email_dispatch_log WHERE dedupe_key = ? LIMIT 1")
      .bind(dedupeKey)
      .first<{ sent_at_ms: number }>();
    if (row && typeof row.sent_at_ms === "number") {
      recentDispatchMs.set(dedupeKey, Number(row.sent_at_ms));
      if (windowMs === Infinity || nowMs - Number(row.sent_at_ms) < windowMs) {
        return true;
      }
    }
  } catch {
    // Ignore DB read errors and rely on isolate cache.
  }
  return false;
}

async function recordEmailDispatched(
  db: D1Database,
  dedupeKey: string,
  kind: string,
  email: string,
  nowMs = Date.now(),
): Promise<void> {
  if (recentDispatchMs.size > 4000) {
    recentDispatchMs.clear();
  }
  recentDispatchMs.set(dedupeKey, nowMs);
  await ensureEmailDispatchTable(db);
  try {
    await db
      .prepare(
        `INSERT INTO email_dispatch_log (dedupe_key, kind, email, sent_at_ms)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(dedupe_key) DO UPDATE SET kind = excluded.kind, email = excluded.email, sent_at_ms = excluded.sent_at_ms`,
      )
      .bind(dedupeKey, kind, email, nowMs)
      .run();
  } catch {
    // Ignore transient log persistence errors.
  }
}

/**
 * Send one transactional email via Brevo v3 SMTP API.
 * Fails gracefully (without throwing) when BREVO_API_KEY is absent or Brevo returns an error.
 */
export async function sendBrevoEmail(
  env: Env,
  input: BrevoSendInput,
): Promise<BrevoSendResult> {
  const apiKey = (env.BREVO_API_KEY ?? "").trim();
  if (!apiKey) {
    return { ok: false, skipped: true, reason: "missing_api_key" };
  }
  const toEmail = normalizeEmail(input.toEmail);
  if (!EMAIL_RE.test(toEmail)) {
    return { ok: false, skipped: true, reason: "invalid_recipient" };
  }

  const headers: Record<string, string> = {};
  if (input.unsubscribeUrl) {
    headers["List-Unsubscribe"] = `<${input.unsubscribeUrl}>`;
    headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";
  }

  const payload = {
    sender: BREVO_SENDER,
    to: [{ email: toEmail, ...(input.toName ? { name: cleanText(input.toName, 80) } : {}) }],
    subject: cleanText(input.subject, 220),
    htmlContent: input.htmlContent,
    textContent: input.textContent,
    ...(Object.keys(headers).length ? { headers } : {}),
  };

  try {
    const res = await fetch(BREVO_API_URL, {
      method: "POST",
      headers: {
        "api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(input.timeoutMs ?? 8000),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error("Brevo send failed", res.status, errText.slice(0, 240));
      return {
        ok: false,
        skipped: false,
        status: res.status,
        reason: "brevo_http_error",
        error: errText.slice(0, 240) || `HTTP ${res.status}`,
      };
    }
    const json = (await res.json().catch(() => ({}))) as { messageId?: string };
    return {
      ok: true,
      skipped: false,
      status: res.status,
      messageId: json.messageId,
    };
  } catch (err) {
    console.error("Brevo request error", err);
    return {
      ok: false,
      skipped: false,
      reason: "brevo_network_error",
      error: String(err).slice(0, 240),
    };
  }
}

function renderEmailShell(params: {
  preheader: string;
  kicker: string;
  title: string;
  intro: string;
  bodyHtml: string;
  ctaLabel: string;
  ctaUrl: string;
  unsubscribeUrl: string;
}): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(params.title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f5f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;-webkit-font-smoothing:antialiased;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(params.preheader)}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f5f7;padding:24px 12px;">
  <tr>
    <td align="center">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0;">
        <tr>
          <td style="background-color:#0f172a;padding:18px 24px;border-bottom:3px solid #f97316;">
            <span style="display:inline-block;font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#fb923c;">${escapeHtml(params.kicker)}</span>
            <div style="margin-top:4px;font-size:18px;font-weight:800;color:#ffffff;letter-spacing:-0.01em;">${escapeHtml(SITE_NAME)}</div>
          </td>
        </tr>
        <tr>
          <td style="padding:28px 24px 20px;">
            <h1 style="margin:0 0 12px;font-size:22px;line-height:1.25;font-weight:800;color:#0f172a;">${escapeHtml(params.title)}</h1>
            <p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#334155;">${escapeHtml(params.intro)}</p>
            ${params.bodyHtml}
            <div style="margin:24px 0 8px;">
              <a href="${escapeHtml(params.ctaUrl)}" style="display:inline-block;background-color:#ea580c;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 22px;border-radius:999px;">${escapeHtml(params.ctaLabel)}</a>
            </div>
          </td>
        </tr>
        <tr>
          <td style="padding:16px 24px 22px;background-color:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;line-height:1.6;color:#64748b;">
            <p style="margin:0 0 6px;">Sent by <strong>${escapeHtml(SITE_NAME)}</strong> (<a href="${SITE_ORIGIN}" style="color:#475569;text-decoration:underline;">themomentumindia.com</a>) from hello@themomentumindia.com.</p>
            <p style="margin:0;">Don't want these emails anymore? <a href="${escapeHtml(params.unsubscribeUrl)}" style="color:#0f172a;font-weight:700;text-decoration:underline;">Unsubscribe in 1 click</a>.</p>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
}

function parseInterestLabels(rawInterests: unknown): string[] {
  let list: string[] = [];
  if (Array.isArray(rawInterests)) {
    list = rawInterests.map((v) => String(v ?? "").trim()).filter(Boolean);
  } else if (typeof rawInterests === "string" && rawInterests.trim()) {
    try {
      const parsed = JSON.parse(rawInterests);
      if (Array.isArray(parsed)) {
        list = parsed.map((v) => String(v ?? "").trim()).filter(Boolean);
      }
    } catch {
      list = rawInterests.split(",").map((s) => s.trim()).filter(Boolean);
    }
  }
  return list.map((code) => INTEREST_LABELS[code.toLowerCase()] ?? code).slice(0, 6);
}

/**
 * Send welcome confirmation email after POST /api/subscribe.
 * Suppresses duplicates to the same email within 1 hour.
 */
export async function sendSubscribeWelcomeEmail(
  env: Env,
  emailRaw: string,
  interestsRaw: unknown,
  nowMs = Date.now(),
): Promise<BrevoSendResult> {
  const email = normalizeEmail(emailRaw);
  if (!EMAIL_RE.test(email)) {
    return { ok: false, skipped: true, reason: "invalid_recipient" };
  }
  if (!(env.BREVO_API_KEY ?? "").trim()) {
    return { ok: false, skipped: true, reason: "missing_api_key" };
  }

  const dedupeKey = `welcome:${email}`;
  if (await wasSentWithinWindow(env.DB, dedupeKey, WELCOME_DEDUPE_WINDOW_MS, nowMs)) {
    return { ok: false, skipped: true, reason: "duplicate_recent" };
  }

  const labels = parseInterestLabels(interestsRaw);
  const topicsLine = labels.length
    ? labels.join(" · ")
    : "Asian Games 2026 · Commonwealth Games · Olympics & LA28";
  const unsubscribeUrl = await buildUnsubscribeUrl(email, env);

  const bodyHtml = `
    <div style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:14px 16px;margin-bottom:16px;">
      <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#64748b;">Your briefing topics</div>
      <div style="margin-top:4px;font-size:14px;font-weight:700;color:#0f172a;">${escapeHtml(topicsLine)}</div>
    </div>
    <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#475569;">Every Sunday morning IST we send the top verified Indian tournaments, confirmed venues, and headline results — zero fluff.</p>
    <p style="margin:0;font-size:14px;line-height:1.6;color:#475569;">Want today's live scoreboard right now? Check our <a href="${SITE_ORIGIN}/live" style="color:#ea580c;font-weight:700;text-decoration:underline;">Live Radar</a> or <a href="${SITE_ORIGIN}/events" style="color:#ea580c;font-weight:700;text-decoration:underline;">Verified Calendar</a>.</p>`;

  const subject = "You're subscribed to The Momentum India briefing";
  const htmlContent = renderEmailShell({
    preheader: "Confirmed: your Sunday morning Indian sports briefing and tournament alerts.",
    kicker: "Subscription Confirmed",
    title: "Welcome to The Momentum India",
    intro: `We've added ${email} to the briefing list. Here is what to expect from us:`,
    bodyHtml,
    ctaLabel: "Explore Live Events →",
    ctaUrl: `${SITE_ORIGIN}/live`,
    unsubscribeUrl,
  });

  const textContent = [
    "THE MOMENTUM INDIA — SUBSCRIPTION CONFIRMED",
    "",
    `We've added ${email} to The Momentum India briefing list.`,
    `Topics: ${topicsLine}`,
    "",
    "Every Sunday morning IST we send top upcoming verified tournaments, venues, and headline results across Indian sport.",
    "",
    `Live Radar: ${SITE_ORIGIN}/live`,
    `Events Directory: ${SITE_ORIGIN}/events`,
    "",
    `Unsubscribe anytime in 1 click: ${unsubscribeUrl}`,
  ].join("\n");

  const res = await sendBrevoEmail(env, {
    toEmail: email,
    subject,
    htmlContent,
    textContent,
    unsubscribeUrl,
  });
  if (res.ok) {
    await recordEmailDispatched(env.DB, dedupeKey, "welcome", email, nowMs);
  }
  return res;
}

function formatEventWindow(ev: Pick<RawEventRecord, "start_date" | "end_date">): string {
  if (!ev.start_date) return "Dates to be announced";
  if (ev.end_date && ev.end_date !== ev.start_date) {
    return `${ev.start_date} to ${ev.end_date} (IST)`;
  }
  return `${ev.start_date} (IST)`;
}

function formatEventPlace(
  ev: Pick<RawEventRecord, "city" | "state_or_union_territory" | "country">,
): string {
  const parts = [ev.city, ev.state_or_union_territory]
    .map((p) => String(p ?? "").trim())
    .filter(Boolean);
  if (parts.length > 0) return parts.join(", ");
  return String(ev.country ?? "India").trim() || "India";
}

function canonicalEventUrl(ev: RawEventRecord): string {
  return `${SITE_ORIGIN}${eventCanonicalPath(ev as any)}`;
}

/**
 * Send confirmation email when a user follows a specific event and gives an email.
 * Deduplicates repeat confirmations for the same (event_id, email) within 1 hour.
 */
export async function sendEventFollowConfirmationEmail(
  env: Env,
  emailRaw: string,
  ev: RawEventRecord,
  nowMs = Date.now(),
): Promise<BrevoSendResult> {
  const email = normalizeEmail(emailRaw);
  if (!EMAIL_RE.test(email)) {
    return { ok: false, skipped: true, reason: "invalid_recipient" };
  }
  if (!(env.BREVO_API_KEY ?? "").trim()) {
    return { ok: false, skipped: true, reason: "missing_api_key" };
  }

  const dedupeKey = `follow:${ev.event_id}:${email}`;
  if (await wasSentWithinWindow(env.DB, dedupeKey, WELCOME_DEDUPE_WINDOW_MS, nowMs)) {
    return { ok: false, skipped: true, reason: "duplicate_recent" };
  }

  const eventUrl = canonicalEventUrl(ev);
  const when = formatEventWindow(ev);
  const where = formatEventPlace(ev);
  const sport = cleanText(ev.sport, 80) || "Indian Sport";
  const unsubscribeUrl = await buildUnsubscribeUrl(email, env);

  const bodyHtml = `
    <div style="background-color:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid #f97316;border-radius:10px;padding:16px;margin-bottom:16px;">
      <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#ea580c;">${escapeHtml(sport)}</div>
      <div style="margin-top:4px;font-size:17px;font-weight:800;color:#0f172a;">${escapeHtml(ev.event_name)}</div>
      <div style="margin-top:8px;font-size:14px;color:#334155;"><strong>Dates:</strong> ${escapeHtml(when)}</div>
      <div style="margin-top:4px;font-size:14px;color:#334155;"><strong>Location:</strong> ${escapeHtml(where)}</div>
    </div>
    <p style="margin:0;font-size:14px;line-height:1.6;color:#475569;">We'll send you a 48-hour reminder before action gets underway, plus key updates if schedule timings or results post.</p>`;

  const subject = `Following: ${ev.event_name}`;
  const htmlContent = renderEmailShell({
    preheader: `You're following ${ev.event_name} (${when}, ${where}).`,
    kicker: "Event Alert Saved",
    title: `You're following ${ev.event_name}`,
    intro: "You're all set for schedule and 48-hour kickoff reminders for this event:",
    bodyHtml,
    ctaLabel: "Open Event Hub →",
    ctaUrl: eventUrl,
    unsubscribeUrl,
  });

  const textContent = [
    `YOU'RE FOLLOWING: ${ev.event_name}`,
    `Sport: ${sport}`,
    `Dates: ${when}`,
    `Location: ${where}`,
    "",
    "We'll send a 48-hour reminder before the event begins.",
    `Event Hub: ${eventUrl}`,
    "",
    `Unsubscribe anytime in 1 click: ${unsubscribeUrl}`,
  ].join("\n");

  const res = await sendBrevoEmail(env, {
    toEmail: email,
    subject,
    htmlContent,
    textContent,
    unsubscribeUrl,
  });
  if (res.ok) {
    await recordEmailDispatched(env.DB, dedupeKey, "follow_confirm", email, nowMs);
  }
  return res;
}

function addDaysYmd(ymd: string, days: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + days));
  return dt.toISOString().slice(0, 10);
}

/**
 * Automated cron helper: send a 48-hour reminder for followed events starting within 48h IST.
 * Uses getEventsSnapshot(env.DB) cleanly with zero uncached full-table scans.
 */
export async function runFollowedEventReminders48h(
  env: Env,
  opts: { now?: Date; remainingQuota?: number } = {},
): Promise<{ sent: number; skipped: number; eventsMatched: number; reason?: string }> {
  if (!(env.BREVO_API_KEY ?? "").trim()) {
    return { sent: 0, skipped: 0, eventsMatched: 0, reason: "missing_api_key" };
  }

  const now = opts.now ?? new Date();
  const nowMs = now.getTime();
  const today = todayIst(now);
  const horizon = addDaysYmd(today, 2);

  const snap = await getEventsSnapshot(env.DB);
  const upcomingMap = new Map<string, RawEventRecord>();
  for (const ev of snap.verifiedRows) {
    const start = String(ev.start_date ?? "").slice(0, 10);
    const status = String(ev.event_status ?? "").toUpperCase();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) continue;
    if (["CANCELLED", "POSTPONED", "COMPLETED"].includes(status)) continue;
    if (start > today && start <= horizon) {
      upcomingMap.set(ev.event_id, ev);
    }
  }

  if (upcomingMap.size === 0) {
    return { sent: 0, skipped: 0, eventsMatched: 0 };
  }

  const cap = Math.max(0, Math.min(BATCH_EMAIL_LIMIT, opts.remainingQuota ?? BATCH_EMAIL_LIMIT));
  if (cap === 0) {
    return { sent: 0, skipped: 0, eventsMatched: upcomingMap.size, reason: "batch_cap_reached" };
  }

  const eventIds = [...upcomingMap.keys()];
  const rows: { email: string; event_id: string; label?: string | null }[] = [];
  for (let i = 0; i < eventIds.length; i += 40) {
    const chunk = eventIds.slice(i, i + 40);
    const placeholders = chunk.map(() => "?").join(", ");
    const chunkRes = await env.DB
      .prepare(
        `SELECT email, key AS event_id, label
         FROM follows
         WHERE kind = 'event' AND deleted_at IS NULL AND key IN (${placeholders})
         ORDER BY id ASC
         LIMIT ?`,
      )
      .bind(...chunk, cap * 2)
      .all<{ email: string; event_id: string; label?: string | null }>()
      .catch(() => ({ results: [] }));
    rows.push(...(chunkRes.results ?? []));
    if (rows.length >= cap * 2) break;
  }

  let sent = 0;
  let skipped = 0;

  for (const row of rows) {
    if (sent >= cap) break;
    const ev = upcomingMap.get(row.event_id);
    if (!ev) continue;
    const email = normalizeEmail(row.email);
    if (!EMAIL_RE.test(email)) {
      skipped += 1;
      continue;
    }

    const dedupeKey = `reminder48h:${ev.event_id}:${email}`;
    if (await wasSentWithinWindow(env.DB, dedupeKey, Infinity, nowMs)) {
      skipped += 1;
      continue;
    }

    const unsubscribeUrl = await buildUnsubscribeUrl(email, env);
    const eventUrl = canonicalEventUrl(ev);
    const when = formatEventWindow(ev);
    const where = formatEventPlace(ev);
    const sport = cleanText(ev.sport, 80) || "Indian Sport";

    const bodyHtml = `
      <div style="background-color:#fff7ed;border:1px solid #fed7aa;border-left:4px solid #ea580c;border-radius:10px;padding:16px;margin-bottom:16px;">
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#c2410c;">Starting Soon · ${escapeHtml(sport)}</div>
        <div style="margin-top:4px;font-size:18px;font-weight:800;color:#0f172a;">${escapeHtml(ev.event_name)}</div>
        <div style="margin-top:8px;font-size:14px;color:#334155;"><strong>Starts:</strong> ${escapeHtml(when)}</div>
        <div style="margin-top:4px;font-size:14px;color:#334155;"><strong>Location:</strong> ${escapeHtml(where)}</div>
      </div>
      <p style="margin:0;font-size:14px;line-height:1.6;color:#475569;">Open the event hub for verified timings, venue directions, and watch details.</p>`;

    const subject = `Starts soon: ${ev.event_name} (${when})`;
    const htmlContent = renderEmailShell({
      preheader: `${ev.event_name} gets underway on ${when} in ${where}.`,
      kicker: "48-Hour Event Reminder",
      title: `${ev.event_name} starts soon`,
      intro: "A tournament you follow is about to begin:",
      bodyHtml,
      ctaLabel: "View Schedule & Venue →",
      ctaUrl: eventUrl,
      unsubscribeUrl,
    });

    const textContent = [
      `48-HOUR REMINDER: ${ev.event_name}`,
      `Sport: ${sport}`,
      `Dates: ${when}`,
      `Location: ${where}`,
      "",
      `View schedule and venue details: ${eventUrl}`,
      "",
      `Unsubscribe in 1 click: ${unsubscribeUrl}`,
    ].join("\n");

    const res = await sendBrevoEmail(env, {
      toEmail: email,
      subject,
      htmlContent,
      textContent,
      unsubscribeUrl,
    });
    if (res.ok) {
      await recordEmailDispatched(env.DB, dedupeKey, "reminder_48h", email, nowMs);
      sent += 1;
    } else {
      skipped += 1;
    }
  }

  return { sent, skipped, eventsMatched: upcomingMap.size };
}

function getIstClock(now: Date): { weekday: string; dateIso: string; hour: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const byType = new Map(parts.map((p) => [p.type, p.value]));
  return {
    weekday: byType.get("weekday") ?? "",
    dateIso: `${byType.get("year") ?? "2026"}-${byType.get("month") ?? "01"}-${byType.get("day") ?? "01"}`,
    hour: Number(byType.get("hour") ?? 0),
  };
}

function digestEventPriorityScore(ev: RawEventRecord, today: string): number {
  let score = 0;
  const level = String(ev.competition_level ?? "").toLowerCase();
  const tier = String((ev as any).event_tier ?? "").toLowerCase();
  const status = String(ev.event_status ?? "").toUpperCase();
  const start = String(ev.start_date ?? "").slice(0, 10);
  if (start && start <= today && (!ev.end_date || ev.end_date >= today)) score += 30;
  if (status === "ONGOING") score += 25;
  if (ev.verification_status === "CROSS-VERIFIED") score += 15;
  if (tier.includes("tier 1") || level.includes("international") || level.includes("world") || level.includes("olympic") || level.includes("asian")) {
    score += 20;
  } else if (level.includes("national") || /khelo india|national games/i.test(ev.event_name)) {
    score += 12;
  }
  if (ev.coverage_json) score += 8;
  return score;
}

export async function buildWeeklyDigestContent(
  env: Env,
  now = new Date(),
): Promise<{ events: RawEventRecord[]; headlines: DigestHeadline[]; istDate: string }> {
  const today = todayIst(now);
  const snap = await getEventsSnapshot(env.DB);

  const upcomingEvents = snap.verifiedRows
    .filter((ev) => {
      const status = String(ev.event_status ?? "").toUpperCase();
      if (["CANCELLED", "POSTPONED", "COMPLETED"].includes(status)) return false;
      const start = String(ev.start_date ?? "").slice(0, 10);
      const end = String(ev.end_date ?? start).slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return false;
      return end >= today;
    })
    .sort((a, b) => {
      const diff = digestEventPriorityScore(b, today) - digestEventPriorityScore(a, today);
      if (diff !== 0) return diff;
      return (a.start_date ?? "").localeCompare(b.start_date ?? "");
    })
    .slice(0, 6);

  const articlesRes = await env.DB
    .prepare(
      `SELECT slug, title, published_at, updated_at, image, sport,
              COALESCE(NULLIF(dek, ''), substr(body, 1, 200)) AS dek
       FROM articles
       WHERE ${PUBLIC_ARTICLE_WHERE} AND datetime(published_at) <= datetime('now')
       ORDER BY published_at DESC
       LIMIT 10`,
    )
    .all<DigestHeadline>()
    .catch(() => ({ results: [] }));

  const merged = ARTICLES.length
    ? mergeNews(articlesRes.results ?? [], now.getTime())
    : (articlesRes.results ?? []);

  return {
    events: upcomingEvents,
    headlines: merged.slice(0, 5),
    istDate: today,
  };
}

function renderDigestBody(digest: { events: RawEventRecord[]; headlines: DigestHeadline[] }): {
  bodyHtml: string;
  textBlock: string;
} {
  const eventItemsHtml = digest.events.length
    ? digest.events
        .map((ev) => {
          const url = canonicalEventUrl(ev);
          return `<tr>
            <td style="padding:10px 0;border-bottom:1px solid #e2e8f0;">
              <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#ea580c;">${escapeHtml(ev.sport)} · ${escapeHtml(formatEventPlace(ev))}</div>
              <a href="${escapeHtml(url)}" style="display:inline-block;margin-top:2px;font-size:15px;font-weight:700;color:#0f172a;text-decoration:none;">${escapeHtml(ev.event_name)}</a>
              <div style="margin-top:2px;font-size:13px;color:#64748b;">${escapeHtml(formatEventWindow(ev))}</div>
            </td>
          </tr>`;
        })
        .join("")
    : `<tr><td style="padding:10px 0;font-size:14px;color:#64748b;">Fresh schedules are updating on the Live Radar.</td></tr>`;

  const headlinesHtml = digest.headlines.length
    ? `<h2 style="margin:22px 0 8px;font-size:15px;font-weight:800;text-transform:uppercase;letter-spacing:0.06em;color:#0f172a;">Latest Headlines</h2>
       <ul style="margin:0;padding:0 0 0 18px;color:#334155;">
         ${digest.headlines
           .map(
             (h) =>
               `<li style="margin:0 0 8px;font-size:14px;line-height:1.5;"><a href="${SITE_ORIGIN}/news/${escapeHtml(h.slug)}" style="color:#0f172a;font-weight:700;text-decoration:underline;">${escapeHtml(h.title)}</a></li>`,
           )
           .join("")}
       </ul>`
    : "";

  const bodyHtml = `
    <h2 style="margin:4px 0 6px;font-size:15px;font-weight:800;text-transform:uppercase;letter-spacing:0.06em;color:#0f172a;">Upcoming Verified Events</h2>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">${eventItemsHtml}</table>
    ${headlinesHtml}`;

  const textEvents = digest.events
    .map((ev) => `- ${ev.event_name} (${ev.sport} · ${formatEventPlace(ev)} · ${formatEventWindow(ev)}): ${canonicalEventUrl(ev)}`)
    .join("\n");
  const textNews = digest.headlines
    .map((h) => `- ${h.title}: ${SITE_ORIGIN}/news/${h.slug}`)
    .join("\n");

  const textBlock = [
    "UPCOMING VERIFIED EVENTS:",
    textEvents || "Check live radar for updated schedules.",
    "",
    digest.headlines.length ? "LATEST HEADLINES:\n" + textNews : "",
  ]
    .filter(Boolean)
    .join("\n");

  return { bodyHtml, textBlock };
}

/**
 * Automated Sunday morning IST weekly briefing digest of top 5-7 upcoming verified events + headlines.
 * Deduplicates per subscriber per Sunday date and obeys the 250/run cap.
 */
export async function runWeeklyBriefingDigest(
  env: Env,
  opts: { force?: boolean; now?: Date; remainingQuota?: number } = {},
): Promise<{ sent: number; skipped: number; reason?: string }> {
  if (!(env.BREVO_API_KEY ?? "").trim()) {
    return { sent: 0, skipped: 0, reason: "missing_api_key" };
  }

  const now = opts.now ?? new Date();
  const ist = getIstClock(now);
  if (!opts.force && ist.weekday !== "Sun") {
    return { sent: 0, skipped: 0, reason: "not_sunday_ist" };
  }

  const cap = Math.max(0, Math.min(BATCH_EMAIL_LIMIT, opts.remainingQuota ?? BATCH_EMAIL_LIMIT));
  if (cap === 0) {
    return { sent: 0, skipped: 0, reason: "batch_cap_reached" };
  }

  const subsRes = await env.DB
    .prepare("SELECT email, interests, lang FROM subscribers WHERE deleted_at IS NULL ORDER BY id ASC LIMIT ?")
    .bind(cap)
    .all<{ email: string; interests?: string; lang?: string }>()
    .catch(() => ({ results: [] }));

  const subscribers = subsRes.results ?? [];
  if (subscribers.length === 0) {
    return { sent: 0, skipped: 0, reason: "no_subscribers" };
  }

  const digest = await buildWeeklyDigestContent(env, now);
  const { bodyHtml, textBlock } = renderDigestBody(digest);
  const nowMs = now.getTime();
  let sent = 0;
  let skipped = 0;

  for (const sub of subscribers) {
    if (sent >= cap) break;
    const email = normalizeEmail(sub.email);
    if (!EMAIL_RE.test(email)) {
      skipped += 1;
      continue;
    }

    const dedupeKey = `weekly:${ist.dateIso}:${email}`;
    if (await wasSentWithinWindow(env.DB, dedupeKey, WEEKLY_DIGEST_DEDUPE_WINDOW_MS, nowMs)) {
      skipped += 1;
      continue;
    }

    const unsubscribeUrl = await buildUnsubscribeUrl(email, env);
    const subject = `This Week in Indian Sport (${ist.dateIso}) · The Momentum India`;
    const htmlContent = renderEmailShell({
      preheader: `${digest.events.length} verified tournaments and top Indian sport stories this week.`,
      kicker: "Sunday Briefing · IST",
      title: "This week in Indian sport",
      intro: "Your verified Sunday morning briefing: upcoming tournaments across India plus the headlines that matter.",
      bodyHtml,
      ctaLabel: "Open Live Radar →",
      ctaUrl: `${SITE_ORIGIN}/live`,
      unsubscribeUrl,
    });
    const textContent = [
      `THE MOMENTUM INDIA — WEEKLY BRIEFING (${ist.dateIso})`,
      "",
      textBlock,
      "",
      `Live Radar: ${SITE_ORIGIN}/live`,
      `Unsubscribe in 1 click: ${unsubscribeUrl}`,
    ].join("\n");

    const res = await sendBrevoEmail(env, {
      toEmail: email,
      subject,
      htmlContent,
      textContent,
      unsubscribeUrl,
    });
    if (res.ok) {
      await recordEmailDispatched(env.DB, dedupeKey, "weekly_digest", email, nowMs);
      sent += 1;
    } else {
      skipped += 1;
    }
  }

  return { sent, skipped };
}

/** Manual admin helper for POST /api/admin/email/test. */
export async function sendTestBriefingEmail(
  env: Env,
  emailRaw: string,
  now = new Date(),
): Promise<BrevoSendResult & { eventsCount: number; headlinesCount: number }> {
  const email = normalizeEmail(emailRaw);
  const digest = await buildWeeklyDigestContent(env, now);
  if (!EMAIL_RE.test(email)) {
    return {
      ok: false,
      skipped: true,
      reason: "invalid_recipient",
      eventsCount: digest.events.length,
      headlinesCount: digest.headlines.length,
    };
  }
  const { bodyHtml, textBlock } = renderDigestBody(digest);
  const unsubscribeUrl = await buildUnsubscribeUrl(email, env);
  const subject = `[Test] This Week in Indian Sport (${digest.istDate}) · The Momentum India`;
  const htmlContent = renderEmailShell({
    preheader: `Admin test briefing with ${digest.events.length} verified events and ${digest.headlines.length} headlines.`,
    kicker: "Admin Test Briefing",
    title: "This week in Indian sport",
    intro: "Test delivery of The Momentum India weekly briefing digest from live verified data:",
    bodyHtml,
    ctaLabel: "Open Live Radar →",
    ctaUrl: `${SITE_ORIGIN}/live`,
    unsubscribeUrl,
  });
  const textContent = [
    `ADMIN TEST BRIEFING (${digest.istDate})`,
    "",
    textBlock,
    "",
    `Live Radar: ${SITE_ORIGIN}/live`,
    `Unsubscribe in 1 click: ${unsubscribeUrl}`,
  ].join("\n");

  const res = await sendBrevoEmail(env, {
    toEmail: email,
    subject,
    htmlContent,
    textContent,
    unsubscribeUrl,
  });
  return {
    ...res,
    eventsCount: digest.events.length,
    headlinesCount: digest.headlines.length,
  };
}

function renderUnsubscribeHtml(title: string, message: string, ok: boolean): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<meta name="robots" content="noindex, nofollow" />
<title>${escapeHtml(title)} · ${escapeHtml(SITE_NAME)}</title>
<style>
  body{margin:0;padding:24px;background:#0b1220;color:#e2e8f0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;box-sizing:border-box}
  .card{max-width:460px;width:100%;background:#111827;border:1px solid #334155;border-radius:16px;padding:28px;box-shadow:0 18px 40px rgba(0,0,0,0.4)}
  .badge{display:inline-block;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:${ok ? "#34d399" : "#f87171"}}
  h1{margin:8px 0 12px;font-size:22px;color:#fff}
  p{margin:0 0 20px;line-height:1.6;color:#cbd5e1;font-size:15px}
  a.btn{display:inline-block;background:#ea580c;color:#fff;text-decoration:none;font-weight:700;font-size:14px;padding:11px 20px;border-radius:999px}
</style>
</head>
<body>
  <main class="card">
    <span class="badge">${ok ? "Email Preferences Updated" : "Invalid Request"}</span>
    <h1>${escapeHtml(title)}</h1>
    <p>${escapeHtml(message)}</p>
    <a class="btn" href="${SITE_ORIGIN}">Return to The Momentum India →</a>
  </main>
</body>
</html>`;
}

/** Handle GET/POST /api/unsubscribe with signed HMAC verification. */
export async function handleUnsubscribeRequest(
  request: Request,
  env: Env,
  url: URL,
): Promise<Response> {
  const email = normalizeEmail(url.searchParams.get("email"));
  const sig = cleanText(url.searchParams.get("sig"), 128);
  const headers = {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
  };

  if (!EMAIL_RE.test(email) || !sig) {
    return new Response(
      renderUnsubscribeHtml(
        "Unsubscribe link incomplete",
        "This unsubscribe link is missing required verification details.",
        false,
      ),
      { status: 400, headers },
    );
  }

  const valid = await verifyUnsubscribeSignature(email, sig, env);
  if (!valid) {
    return new Response(
      renderUnsubscribeHtml(
        "Could not verify unsubscribe link",
        "The signature on this unsubscribe link is invalid or corrupted. Use the link directly from your latest Momentum India email.",
        false,
      ),
      { status: 403, headers },
    );
  }

  await Promise.allSettled([
    env.DB
      .prepare("UPDATE subscribers SET deleted_at = datetime('now') WHERE lower(email) = ?")
      .bind(email)
      .run(),
    env.DB
      .prepare("UPDATE follows SET deleted_at = datetime('now') WHERE lower(email) = ?")
      .bind(email)
      .run(),
  ]);

  if (request.method === "POST") {
    return new Response(JSON.stringify({ ok: true, unsubscribed: email }), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }

  return new Response(
    renderUnsubscribeHtml(
      "You've been unsubscribed",
      `${email} has been unsubscribed from The Momentum India briefings and event alert emails.`,
      true,
    ),
    { status: 200, headers },
  );
}
