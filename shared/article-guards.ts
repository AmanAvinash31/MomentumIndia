/**
 * Shared publication, RSS-draft exclusion, and HTML entity normalization helpers.
 * Used identically across Cloudflare Worker routes, cron ingestor, Express server,
 * and Admin Desk client checks so unedited RSS wire drafts never leak publicly.
 */

export const RSS_PLACEHOLDER_MARKERS = [
  "source draft wired from",
  "review facts and add desk reporting",
] as const;

/** SQL WHERE fragment for publicly visible articles (never expose raw/empty RSS drafts). */
export const PUBLIC_ARTICLE_WHERE =
  "deleted_at IS NULL AND status = 'published' " +
  "AND COALESCE(reporting_mode, '') != 'rss-draft' " +
  "AND LOWER(COALESCE(body, '')) NOT LIKE '%source draft wired from%' " +
  "AND LOWER(COALESCE(body, '')) NOT LIKE '%review facts and add desk reporting%'";

/** SQL status predicate for Desk drafts awaiting editorial review. */
export const PENDING_DRAFT_STATUS_WHERE = "status IN ('pending', 'draft')";

export function normDraftText(s: string): string {
  return String(s ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function hasRssPlaceholderText(text: string | null | undefined): boolean {
  const lower = String(text ?? "").toLowerCase();
  if (!lower.trim()) return true;
  return RSS_PLACEHOLDER_MARKERS.some((marker) => lower.includes(marker));
}

export function isPublicArticleRow(row: {
  status?: unknown;
  reporting_mode?: unknown;
  body?: unknown;
  deleted_at?: unknown;
} | null | undefined): boolean {
  if (!row || row.deleted_at != null) return false;
  if (String(row.status ?? "") !== "published") return false;
  if (String(row.reporting_mode ?? "") === "rss-draft") return false;
  if (hasRssPlaceholderText(String(row.body ?? ""))) return false;
  return true;
}

export function validatePublishBody(params: {
  body: string;
  title?: string | null;
  dek?: string | null;
  reportingMode?: string | null;
  feedTexts?: ReadonlySet<string>;
}): string | null {
  const trimmed = params.body.trim();
  if (!trimmed) return "No written body — add real Desk reporting before publishing.";
  if (hasRssPlaceholderText(trimmed)) {
    return "Draft still contains RSS placeholder copy — replace it with real Desk reporting before publishing.";
  }
  const normalizedBody = normDraftText(trimmed);
  if (!normalizedBody) return "Body cannot be empty.";
  if (params.feedTexts?.has(normalizedBody)) {
    return "Body merely copies a feed summary or headline. Write original Desk reporting before publishing.";
  }
  if (String(params.reportingMode ?? "") === "rss-draft") {
    const titleNorm = normDraftText(String(params.title ?? ""));
    const dekNorm = normDraftText(String(params.dek ?? ""));
    if (normalizedBody === titleNorm || (dekNorm && normalizedBody === dekNorm)) {
      return "RSS draft body must be expanded into full Desk reporting before publishing.";
    }
  }
  return null;
}

const NAMED_HTML_ENTITIES: Record<string, string> = {
  nbsp: " ",
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  rsquo: "’",
  lsquo: "‘",
  rdquo: "”",
  ldquo: "“",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  middot: "·",
  bull: "•",
  copy: "©",
  reg: "®",
  trade: "™",
  euro: "€",
  pound: "£",
  yen: "¥",
  inr: "₹",
};

function decodeEntityPass(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return " ";
      return code === 160 ? " " : String.fromCodePoint(code);
    })
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
      const code = parseInt(hex, 16);
      if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return " ";
      return code === 160 ? " " : String.fromCodePoint(code);
    })
    .replace(/&([a-z0-9]+);/gi, (m, name) => NAMED_HTML_ENTITIES[name.toLowerCase()] ?? m);
}

/** Decode HTML/XML entities (including double-encoded &amp;nbsp; / &#8217;) and strip markup cleanly. */
export function decodeHtmlEntities(raw: string): string {
  const unwrapped = decodeEntityPass(String(raw ?? "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1"));
  const stripped = unwrapped.replace(/<[^>]+>/g, " ");
  return decodeEntityPass(stripped)
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
