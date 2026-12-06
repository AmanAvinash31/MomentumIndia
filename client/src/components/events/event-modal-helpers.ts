/**
 * Event detail panel helpers (v1.4.23) — pure functions behind the
 * approved redesign preview (~/workspace/event-detail-redesign-preview/).
 *
 * Presentation only: same event data, same facts, same order. These
 * helpers fix three content blemishes the preview called out:
 *  - the organiser line duplicated the federation ("…(IHAI) · …(IHAI)");
 *  - the refresh stamp showed a raw ISO timestamp;
 *  - the source list showed raw URLs instead of source names.
 */
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * "2026-11-16T00:00:00.000Z" -> "16 Nov 2026". A plain "2026-11-16"
 * formats the same way, and the day is taken from the date itself
 * (never shifted by the visitor's timezone). A value that is not a
 * date at all is returned untouched — never hidden. Falsy input
 * keeps the panel's existing "Recent Telemetry" fallback.
 */
export function formatRefreshDate(value: string | null | undefined): string {
  if (!value) return "Recent Telemetry";
  const v = value.trim();
  if (!v) return "Recent Telemetry";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      return `${d} ${MONTHS_SHORT[mo - 1]} ${y}`;
    }
    return v;
  }
  const parsed = new Date(v);
  if (!Number.isNaN(parsed.getTime())) {
    return `${parsed.getUTCDate()} ${MONTHS_SHORT[parsed.getUTCMonth()]} ${parsed.getUTCFullYear()}`;
  }
  return v;
}

const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
/** Strip a trailing "(ABBR)" so "Ice Hockey Association of India (IHAI)"
 *  matches a bare "Ice Hockey Association of India". */
const withoutParen = (s: string) => norm(s).replace(/\s*\([^)]*\)\s*$/, "").trim();

/**
 * The organiser line, shown once. When the federation is the same body
 * as the organiser (exact match, or one contains the other once the
 * "(ABBR)" suffix is ignored) the name appears a single time; when
 * they are genuinely different bodies the old "A · B" form is kept.
 * Both inputs are the already-defaulted display strings, so the
 * "National Organizing Committee" / "Sanctioned Body" fallbacks behave
 * exactly as before.
 */
export function dedupeOrganiser(organizer: string, federation: string): string {
  const a = organizer.trim();
  const b = federation.trim();
  if (!a) return b;
  if (!b) return a;
  if (norm(a) === norm(b)) return a;
  const aBase = withoutParen(a);
  const bBase = withoutParen(b);
  if (aBase && aBase === bBase) return a.length >= b.length ? a : b;
  if (aBase && bBase && (aBase.includes(bBase) || bBase.includes(aBase))) {
    return a.length >= b.length ? a : b;
  }
  return `${a} · ${b}`;
}

export interface SourceLabel {
  /** Human-readable name shown as the link text (never the raw URL). */
  title: string;
  /** Host shown underneath, e.g. "facebook.com/ihaindia". */
  host: string;
}

/**
 * Named sources for the two URLs the redesign preview calls out by
 * name, keyed on the exact URL. Anything else is named from its host
 * (a known host gets a plain name, any other host is shown as its
 * hostname) — the link text is never the raw URL.
 */
const NAMED_SOURCES: Record<string, SourceLabel> = {
  "https://www.facebook.com/ihaindia/posts/pfbid02GYrVHEF5bKCP2WHh2oLeKTkqgQeQmS7ZbypAvowpBgsQ15jU4pFvVumMVGrGeaJhl": {
    title: "IHAI on Facebook — League & selection trials post",
    host: "facebook.com/ihaindia",
  },
  "https://thebridge.in/others/ioa-elections-pt-usha-nominated-ice-hockey-association-hope-alive-58352": {
    title: "The Bridge — IOA elections: PT Usha nominated, IHAI hope alive",
    host: "thebridge.in",
  },
};

const KNOWN_HOSTS: Record<string, string> = {
  "facebook.com": "Facebook",
  "thebridge.in": "The Bridge",
  "olympics.com": "Olympics.com",
  "pib.gov.in": "Press Information Bureau",
  "hockeyindia.org": "Hockey India",
  "thehindu.com": "The Hindu",
  "indianexpress.com": "The Indian Express",
  "timesofindia.indiatimes.com": "The Times of India",
  "espn.in": "ESPN India",
  "sportstar.thehindu.com": "Sportstar",
};

export function sourceLabel(url: string): SourceLabel {
  const exact = NAMED_SOURCES[url.trim()];
  if (exact) return exact;
  let host = "";
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    host = url.replace(/^https?:\/\//, "").split("/")[0].replace(/^www\./, "");
  }
  return { title: KNOWN_HOSTS[host] ?? host, host };
}
