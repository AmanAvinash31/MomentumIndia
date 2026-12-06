import crypto from "node:crypto";

export function getManageSecret(): string {
  const secret = process.env.MANAGE_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("MANAGE_SECRET environment variable must be set in production");
    }
    return "dev-manage-secret-change-in-production-min32chars";
  }
  return secret;
}

/** Manage tokens live 30 days (Aman's choice, 19 Nov 2026 — not 90). */
export const MANAGE_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function generateManageToken(email: string): string {
  const secret = getManageSecret();
  const normalized = email.trim().toLowerCase();
  // v1.4.53 (M2): the token carries its own expiry — `expiry.mac`, where
  // mac = HMAC-SHA256(secret, "email|expiry"). Previously the token was a
  // bare HMAC of the email with no timestamp, so it never expired and
  // could never be revoked individually.
  const expiry = Date.now() + MANAGE_TOKEN_TTL_MS;
  const mac = crypto.createHmac("sha256", secret).update(`${normalized}|${expiry}`).digest("hex");
  return `${expiry}.${mac}`;
}

export function verifyManageToken(email: string, token: string | undefined | null): boolean {
  if (!token || typeof token !== "string") return false;
  try {
    // v1.4.53 (M2): the legacy bare-HMAC format (no "." — no expiry) is
    // REJECTED, not grandfathered: a legacy token never expires, so
    // accepting it would silently keep permanent tokens alive. Consequence:
    // subscribers holding a pre-v1.4.53 token lose manage access. There is
    // currently no endpoint that re-issues a token to an existing
    // subscriber (subscribe/follow deliberately withhold tokens for
    // existing records, as an anti-takeover measure), so a re-issue flow
    // is the follow-up if those subscribers need manage access back.
    const parts = token.split(".");
    if (parts.length !== 2) return false;
    const [expiryStr, mac] = parts as [string, string];
    const expiry = Number(expiryStr);
    if (!Number.isInteger(expiry) || expiry <= Date.now()) return false;
    const normalized = email.trim().toLowerCase();
    const expected = crypto.createHmac("sha256", getManageSecret()).update(`${normalized}|${expiry}`).digest("hex");
    const tokenBuf = Buffer.from(mac, "hex");
    const expectedBuf = Buffer.from(expected, "hex");
    if (tokenBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(tokenBuf, expectedBuf);
  } catch {
    return false;
  }
}
