/**
 * Poll voting, one vote per IP per poll (v1.4.185 §1.5).
 *
 * The old handler (routes-dynamic.ts) incremented votes_json for
 * any optionIndex >= 0, with no upper bound, no closed-poll check
 * and no voter identity — one client could vote forever. Now:
 * - the option index must be a valid index into the poll's options;
 * - closed polls (status !== "active" or closes_at in the past)
 *   reject with 409;
 * - one vote per IP per poll: the IP is stored only as a SHA-256
 *   hash (salted with MANAGE_SECRET so a database leak does not
 *   expose raw IPs), in poll_votes with a UNIQUE(poll_id, ip_hash)
 *   constraint; a repeat vote is rejected with 409 and the count
 *   is left untouched.
 *
 * The store interface is injected so the route can pass the real
 * SQLite store (server/storage.ts fanInteractiveStorage) while
 * tests use an in-memory fake.
 */
import crypto from "node:crypto";

export interface PollVoteStore {
  hasVoted(pollId: number, ipHash: string): boolean;
  recordVote(pollId: number, ipHash: string, optionIndex: number): boolean;
}

/** SHA-256 of the IP, salted so the stored value is not reversible. */
export function hashVoterIp(ip: string, salt: string): string {
  return crypto.createHash("sha256").update(`${salt}|${ip}`, "utf8").digest("hex");
}

export type VoteOutcome =
  | { ok: true }
  | { ok: false; status: 404 | 409 | 400; message: string };

export interface PollForVote {
  id: number;
  status: string;
  closes_at: string | null;
  options: string[];
}

/**
 * Validates a vote and, when valid, records it. Pure apart from the
 * injected store. `now` is injectable so tests can pin the clock.
 */
export function castVote(
  store: PollVoteStore,
  poll: PollForVote | undefined,
  optionIndex: number,
  ipHash: string,
  now: number = Date.now(),
): VoteOutcome {
  if (!poll) return { ok: false, status: 404, message: "Poll not found" };
  if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex >= poll.options.length) {
    return { ok: false, status: 400, message: "Invalid poll vote selection" };
  }
  if (poll.status !== "active") return { ok: false, status: 409, message: "This poll is closed" };
  if (poll.closes_at && new Date(poll.closes_at).getTime() <= now) {
    return { ok: false, status: 409, message: "Picks for this poll have closed" };
  }
  if (store.hasVoted(poll.id, ipHash)) {
    return { ok: false, status: 409, message: "This connection has already voted in this poll" };
  }
  if (!store.recordVote(poll.id, ipHash, optionIndex)) {
    return { ok: false, status: 409, message: "This connection has already voted in this poll" };
  }
  return { ok: true };
}
