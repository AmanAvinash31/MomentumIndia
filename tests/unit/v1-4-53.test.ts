import { describe, it, expect, vi, afterEach } from "vitest";
import crypto from "node:crypto";
import {
  generateManageToken,
  verifyManageToken,
  getManageSecret,
  MANAGE_TOKEN_TTL_MS,
} from "../../server/manage-token";
import { maybeSendManageEmail } from "../../server/routes-public"; // v1.4.185 B3: moved out of routes.ts into routes-public.ts.

const EMAIL = "fan.athlete+olympics@example.com";

describe("v1.4.53 — manage tokens expire in 30 days (M2)", () => {
  it("pins the 30-day TTL (Aman's choice, not 90)", () => {
    expect(MANAGE_TOKEN_TTL_MS).toBe(30 * 24 * 60 * 60 * 1000);
  });

  it("a fresh token verifies, and carries an expiry ~30 days out", () => {
    const before = Date.now();
    const token = generateManageToken(EMAIL);
    const after = Date.now();
    expect(verifyManageToken(EMAIL, token)).toBe(true);
    const [expiryStr] = token.split(".");
    const expiry = Number(expiryStr);
    expect(expiry).toBeGreaterThanOrEqual(before + MANAGE_TOKEN_TTL_MS);
    expect(expiry).toBeLessThanOrEqual(after + MANAGE_TOKEN_TTL_MS);
  });

  it("an expired token is rejected", () => {
    const secret = getManageSecret();
    const normalized = EMAIL.trim().toLowerCase();
    const expiry = Date.now() - 1000;
    const mac = crypto.createHmac("sha256", secret).update(`${normalized}|${expiry}`).digest("hex");
    expect(verifyManageToken(EMAIL, `${expiry}.${mac}`)).toBe(false);
  });

  it("the legacy bare-HMAC format (no expiry) is REJECTED, not grandfathered", () => {
    const secret = getManageSecret();
    const normalized = EMAIL.trim().toLowerCase();
    const legacy = crypto.createHmac("sha256", secret).update(normalized).digest("hex");
    expect(legacy).not.toContain(".");
    expect(verifyManageToken(EMAIL, legacy)).toBe(false);
  });

  it("a token for another email, a tampered mac, and malformed tokens are rejected", () => {
    const token = generateManageToken(EMAIL);
    expect(verifyManageToken("someone.else@example.com", token)).toBe(false);
    const [expiry, mac] = token.split(".");
    const tampered = `${expiry}.${mac!.slice(0, -1)}${mac!.endsWith("0") ? "1" : "0"}`;
    expect(verifyManageToken(EMAIL, tampered)).toBe(false);
    expect(verifyManageToken(EMAIL, "")).toBe(false);
    expect(verifyManageToken(EMAIL, null)).toBe(false);
    expect(verifyManageToken(EMAIL, undefined)).toBe(false);
    expect(verifyManageToken(EMAIL, "not-a-token")).toBe(false);
    expect(verifyManageToken(EMAIL, "123.abc.def")).toBe(false);
    expect(verifyManageToken(EMAIL, "notanumber.abcdef")).toBe(false);
  });
});

describe("v1.4.53 — the mailer log line carries no token (M1)", () => {
  const OLD_SMTP = process.env.SMTP_HOST;
  const OLD_RESEND = process.env.RESEND_API_KEY;

  afterEach(() => {
    if (OLD_SMTP === undefined) delete process.env.SMTP_HOST;
    else process.env.SMTP_HOST = OLD_SMTP;
    if (OLD_RESEND === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = OLD_RESEND;
    vi.restoreAllMocks();
  });

  it("logs the notice without the token value", () => {
    process.env.RESEND_API_KEY = "re_test_key";
    delete process.env.SMTP_HOST;
    const spy = vi.spyOn(console, "log").mockImplementation(() => {});
    const token = generateManageToken(EMAIL);
    maybeSendManageEmail(EMAIL, token);
    const logged = spy.mock.calls.map((c) => c.map(String).join(" ")).join("\n");
    expect(logged).toContain(EMAIL);
    expect(logged).not.toContain(token);
    expect(logged).not.toContain("Manage token generated");
  });

  it("logs nothing at all when no mailer is configured", () => {
    delete process.env.SMTP_HOST;
    delete process.env.RESEND_API_KEY;
    const spy = vi.spyOn(console, "log").mockImplementation(() => {});
    maybeSendManageEmail(EMAIL, generateManageToken(EMAIL));
    expect(spy).not.toHaveBeenCalled();
  });
});
