/**
 * People counts for one event (v1.3.45) — the Follow and "I'm going" UI.
 * This renders inside the event modal (a Radix portal, outside the
 * page's .pv-events scope) and on the standalone event-detail page, so
 * it uses the canonical --mi-* tokens (defined on :root in both themes)
 * rather than literal hex. The modal carries data-theme="light", so the
 * tokens resolve to their light values there; on the detail page they
 * follow the visitor's theme.
 *
 * Matches the approved preview in its "inline" variant (the event
 * modal footer): "👥 N people following" and "🎟 N going" in a row below
 * the two side-by-side buttons, counts updating live on toggle. The
 * default "stacked" variant (standalone event-detail page) keeps the
 * count beside each button. Counts start at 0 for every event — nothing
 * is ever seeded.
 *
 * The "I'm going" button is rendered ONLY when the server says entries are
 * genuinely open (going_allowed). The server enforces that rule; hiding the
 * button here is presentation, not enforcement. If entries close after the
 * page loads, a going tap comes back 403 and the counts refresh so the
 * button disappears instead of lying.
 *
 * If the counts endpoint fails, the section renders nothing — a counter must
 * never break the event page.
 */
import { useCallback, useEffect, useState } from "react";
import { Bell, BookmarkCheck } from "lucide-react";
import { getVisitorId } from "@/lib/visitor-id";

export interface EventCounts {
  event_id: string;
  following: number;
  going: number;
  following_by_you: boolean;
  going_by_you: boolean;
  going_allowed: boolean;
  going_reason: string;
}

async function fetchCounts(eventId: string, visitorId: string | null): Promise<EventCounts> {
  const qs = visitorId ? `?visitor_id=${encodeURIComponent(visitorId)}` : "";
  const r = await fetch(`/api/events/${encodeURIComponent(eventId)}/counts${qs}`);
  if (!r.ok) throw new Error("counts failed");
  return (await r.json()) as EventCounts;
}

async function postToggle(
  eventId: string,
  kind: "follow" | "going",
  visitorId: string,
): Promise<{ ok: boolean; status: number; counts: EventCounts | null }> {
  const r = await fetch(`/api/events/${encodeURIComponent(eventId)}/${kind}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ visitor_id: visitorId }),
  });
  if (!r.ok) return { ok: false, status: r.status, counts: null };
  return { ok: true, status: r.status, counts: (await r.json()) as EventCounts };
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/* v1.4.23 (preview change 8): the buttons are full-width 48px targets
 * on phones (min-h-12 w-full). The two layouts differ in where the
 * buttons and counts sit — see `variant` below. */
const followBtn =
  "flex min-h-12 w-full items-center justify-center rounded-full bg-[var(--mi-saffron-text)] px-4 py-2 text-sm font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50";
const goingBtn =
  "flex min-h-12 w-full items-center justify-center rounded-full bg-[var(--mi-green-ui)] px-4 py-2 text-sm font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50";
const activeFollowBtn =
  "flex min-h-12 w-full items-center justify-center rounded-full border border-[var(--mi-saffron-text)] bg-[var(--mi-saffron-text)] px-4 py-2 text-sm font-bold text-white disabled:opacity-50";
const activeGoingBtn =
  "flex min-h-12 w-full items-center justify-center rounded-full border border-[var(--mi-green-soft-line)] bg-[var(--mi-green-soft)] px-4 py-2 text-sm font-bold text-[var(--mi-green-text)] disabled:opacity-50"; /* v1.4.116 (contrast): --mi-green-ui on the soft green was 4.48:1; the text token is 5.90:1. */
/* v1.4.85 ("rail", the event-detail page's Follow card in the approved
 * redesign): white buttons with a border and a grey dot, counts as plain
 * text below ("0 people following" / "0 people going", no emoji) — the
 * preview's styling, same toggle logic and server rule as the other
 * variants. */
const railFollowBtn =
  "flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-[var(--mi-line)] bg-[var(--mi-card)] px-4 py-2 text-sm font-bold text-[var(--mi-ink)] transition-opacity hover:opacity-80 disabled:opacity-50";
const railGoingBtn = railFollowBtn;
const railActiveFollowBtn =
  "flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-[var(--mi-saffron-text)] bg-[var(--mi-saffron-soft)] px-4 py-2 text-sm font-bold text-[var(--mi-saffron-text)] disabled:opacity-50";
const railActiveGoingBtn =
  "flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-[var(--mi-green-soft-line)] bg-[var(--mi-green-soft)] px-4 py-2 text-sm font-bold text-[var(--mi-green-text)] disabled:opacity-50";
/* Width suffix, per layout (v1.4.23 fix round): "stacked" (the standalone
 * event-detail page) keeps the old w-auto buttons beside their counts;
 * "inline" (the modal footer, the approved preview) makes each button
 * flex-1 so Follow and "I'm going" sit side by side at desktop widths
 * with the counts in a row below, and drops the buttons to 44px on short
 * viewports, exactly as the preview does below 520px height. */
const stackedWidth = " sm:w-auto";
const inlineWidth = " sm:flex-1 [@media(max-height:520px)]:min-h-11";

export function EventCounters({
  eventId,
  variant = "stacked",
  goingLabel,
  showGoingWhenUnavailable = false,
  showFollow = true,
  onFollowToggled,
}: {
  eventId: string;
  /** "stacked": two rows, button + count beside it (standalone page).
   * "inline": buttons side by side, counts in a row below (modal footer,
   * the approved preview). "rail": white bordered buttons with plain
   * counts below. "hero": hero actions. "bar": unified single action-bar Follow button. */
  variant?: "stacked" | "inline" | "rail" | "hero" | "bar";
  goingLabel?: string;
  showGoingWhenUnavailable?: boolean;
  showFollow?: boolean;
  onFollowToggled?: (following: boolean) => void;
}) {
  const [counts, setCounts] = useState<EventCounts | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<"follow" | "going" | null>(null);
  const [goingNote, setGoingNote] = useState<string | null>(null);
  const visitorId = getVisitorId();

  useEffect(() => {
    let cancelled = false;
    setCounts(null);
    setFailed(false);
    setGoingNote(null);
    fetchCounts(eventId, visitorId || null)
      .then((c) => {
        if (!cancelled) setCounts(c);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [eventId]);

  // v4.0.3: the event page renders counters twice (hero + rail).
  // A toggle in one instance broadcasts so the other refetches and
  // the two never disagree on screen.
  useEffect(() => {
    const onCounts = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== eventId) return;
      fetchCounts(eventId, visitorId || null)
        .then(setCounts)
        .catch(() => {});
    };
    window.addEventListener("mi-event-counts-changed", onCounts);
    return () => window.removeEventListener("mi-event-counts-changed", onCounts);
  }, [eventId, visitorId]);

  const toggle = useCallback(
    async (kind: "follow" | "going") => {
      if (busy || !visitorId) return;
      setBusy(kind);
      setGoingNote(null);
      try {
        const out = await postToggle(eventId, kind, visitorId);
        if (out.ok && out.counts) {
          setCounts(out.counts);
          if (kind === "follow") onFollowToggled?.(out.counts.following_by_you);
          window.dispatchEvent(
            new CustomEvent("mi-event-counts-changed", { detail: eventId }),
          );
        } else if (kind === "going" && out.status === 403) {
          setGoingNote("Entries for this event are not open.");
          fetchCounts(eventId, visitorId)
            .then(setCounts)
            .catch(() => {});
        }
      } finally {
        setBusy(null);
      }
    },
    [busy, visitorId, eventId],
  );

  if (failed) {
    if (variant === "bar") {
      return (
        <button
          type="button"
          className="evp-bar-btn evp-bar-follow"
          data-testid="action-follow"
          onClick={() => onFollowToggled?.(true)}
        >
          <Bell className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Follow</span>
        </button>
      );
    }
    return null;
  }
  if (!counts) {
    if (variant === "bar") {
      return (
        <button
          type="button"
          className="evp-bar-btn evp-bar-follow"
          data-testid="action-follow"
          disabled
        >
          <Bell className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Follow</span>
        </button>
      );
    }
    if (!showFollow) return null;
    return (
      <div className="text-sm text-[var(--mi-muted)]" aria-live="polite">
        Loading follows…
      </div>
    );
  }
  const noIdentity = !visitorId;
  if (variant === "bar") {
    const active = counts.following_by_you;
    const n = Number(counts.following ?? 0) || 0;
    return (
      <button
        type="button"
        onClick={() => toggle("follow")}
        disabled={busy !== null || noIdentity}
        aria-pressed={active}
        data-testid="action-follow"
        className={`evp-bar-btn evp-bar-follow${active ? " is-active" : ""}`}
      >
        {active ? (
          <BookmarkCheck className="h-4 w-4 shrink-0 evp-bell-pop" aria-hidden="true" />
        ) : (
          <Bell className="h-4 w-4 shrink-0" aria-hidden="true" />
        )}
        <span>{active ? "Following" : "Follow"}</span>
        <span className="evp-bar-count">{n.toLocaleString("en-IN")}</span>
      </button>
    );
  }
  const widthSuffix = variant === "inline" ? inlineWidth : stackedWidth;
  const followCls =
    (counts.following_by_you ? activeFollowBtn : followBtn) + widthSuffix;
  const goingCls =
    (counts.going_by_you ? activeGoingBtn : goingBtn) + widthSuffix;
  if (variant === "hero") {
    // v4.0.3 preview hero actions: "Follow event · N" (primary) and
    // the Going button with its researched label — disabled, not
    // hidden, where the profile says Going is unavailable.
    return (
      <>
        <button
          type="button"
          onClick={() => toggle("follow")}
          disabled={busy !== null || noIdentity}
          className={`evp-follow-btn${counts.following_by_you ? " evp-on" : ""}`}
          aria-live="polite"
        >
          {counts.following_by_you ? "Following" : "Follow event"} · {(Number(counts.following ?? 0) || 0).toLocaleString()}
        </button>
        {counts.going_allowed ? (
          <button
            type="button"
            onClick={() => toggle("going")}
            disabled={busy !== null || noIdentity}
            className="evp-going-btn"
          >
            {counts.going_by_you ? "You're going" : (goingLabel ?? "I'm going")}
            {counts.going > 0 ? ` · ${(Number(counts.going ?? 0) || 0).toLocaleString()}` : ""}
          </button>
        ) : showGoingWhenUnavailable ? (
          <button type="button" disabled className="evp-going-btn">
            {goingLabel ?? "Going unavailable"}
          </button>
        ) : null}
        {goingNote && <span className="text-sm">{goingNote}</span>}
      </>
    );
  }
  if (variant === "rail") {
    const canShowGoing = counts.going_allowed || showGoingWhenUnavailable;
    if (!showFollow && !canShowGoing) {
      return null;
    }
    const railFollowCls = counts.following_by_you ? railActiveFollowBtn : railFollowBtn;
    const railGoingCls = counts.going_by_you ? railActiveGoingBtn : railGoingBtn;
    return (
      <div aria-live="polite">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:gap-3">
          {showFollow && (
            <button
              type="button"
              onClick={() => toggle("follow")}
              disabled={busy !== null || noIdentity}
              className={railFollowCls}
            >
              <span className="h-2 w-2 rounded-full bg-[var(--mi-muted)]" aria-hidden="true" />
              {counts.following_by_you
                ? "Following"
                : showGoingWhenUnavailable
                  ? `Follow · ${(Number(counts.following ?? 0) || 0).toLocaleString()}`
                  : "Follow"}
            </button>
          )}
          {counts.going_allowed ? (
            <button
              type="button"
              onClick={() => toggle("going")}
              disabled={busy !== null || noIdentity}
              className={`${railGoingCls} evp-going-btn`}
            >
              <span className="h-2 w-2 rounded-full bg-[var(--mi-muted)]" aria-hidden="true" />
              {counts.going_by_you ? "You're going" : (goingLabel ?? "I'm going")}
            </button>
          ) : showGoingWhenUnavailable ? (
            <button type="button" disabled className={`${railGoingCls} evp-going-btn`}>
              {goingLabel ?? "Going unavailable"}
            </button>
          ) : null}
        </div>
        <div className="mt-2.5 flex gap-3">
          {showFollow && (
            <span className="flex-1 text-center text-sm text-[var(--mi-muted)]">
              {(Number(counts.following ?? 0) || 0).toLocaleString()} {plural(counts.following, "person", "people")} following
            </span>
          )}
          {canShowGoing && (
            <span className="flex-1 text-center text-sm text-[var(--mi-muted)]">
              {(Number(counts.going ?? 0) || 0).toLocaleString()} {plural(counts.going, "person", "people")} going
            </span>
          )}
        </div>
        {goingNote && <p className="mt-2 text-sm text-[var(--mi-muted)]">{goingNote}</p>}
        {noIdentity && (
          <p className="mt-2 text-xs text-[var(--mi-muted)]">Follow and going need browser storage enabled.</p>
        )}
      </div>
    );
  }
  if (variant === "inline") {
    // v1.4.23 fix round (smoke D1): the approved preview's footer —
    // Follow and "I'm going" side by side, each flex-1 (312px each in
    // the preview at 1440), with the counts in a row below them; on
    // phones the buttons stack full-width and the counts sit left/right
    // below, exactly as the preview does below 480px. The old stacked
    // rows (one button + its count per row) made the footer 55–85px
    // taller than the preview and starved the scrollable body (D2).
    return (
      <div aria-live="polite">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:gap-3">
          <button
            type="button"
            onClick={() => toggle("follow")}
            disabled={busy !== null || noIdentity}
            className={followCls}
          >
            {counts.following_by_you ? "✓ Following" : "Follow"}
          </button>
          {counts.going_allowed && (
            <button
              type="button"
              onClick={() => toggle("going")}
              disabled={busy !== null || noIdentity}
              className={goingCls}
            >
              {counts.going_by_you ? "✓ You're going" : "I'm going"}
            </button>
          )}
        </div>
        <div className="mt-2.5 flex gap-3 [@media(max-height:520px)]:mt-1.5">
          <span className="flex-1 text-left text-sm text-[var(--mi-muted)] sm:text-center">
            👥 {(Number(counts.following ?? 0) || 0).toLocaleString()} {plural(counts.following, "person", "people")} following
          </span>
          {counts.going_allowed && (
            <span className="flex-1 text-right text-sm text-[var(--mi-muted)] sm:text-center">
              🎟 {(Number(counts.going ?? 0) || 0).toLocaleString()} {plural(counts.going, "person", "people")} going
            </span>
          )}
        </div>
        {goingNote && <p className="mt-2 text-sm text-[var(--mi-muted)]">{goingNote}</p>}
        {noIdentity && (
          <p className="mt-2 text-xs text-[var(--mi-muted)]">Follow and going need browser storage enabled.</p>
        )}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-[var(--mi-events-line)] p-4" aria-live="polite">
      <div className="flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
        <button
          type="button"
          onClick={() => toggle("follow")}
          disabled={busy !== null || noIdentity}
          className={followCls}
        >
          {counts.following_by_you ? "✓ Following" : "Follow"}
        </button>
        <span className="text-sm text-[var(--mi-muted)]">
          👥 {(Number(counts.following ?? 0) || 0).toLocaleString()} {plural(counts.following, "person", "people")} following
        </span>
      </div>
      {counts.going_allowed && (
        <div className="flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
          <button
            type="button"
            onClick={() => toggle("going")}
            disabled={busy !== null || noIdentity}
            className={goingCls}
          >
            {counts.going_by_you ? "✓ You're going" : "I'm going"}
          </button>
          <span className="text-sm text-[var(--mi-muted)]">
            🎟 {(Number(counts.going ?? 0) || 0).toLocaleString()} {plural(counts.going, "person", "people")} going
          </span>
        </div>
      )}
      {goingNote && <p className="text-sm text-[var(--mi-muted)]">{goingNote}</p>}
      {noIdentity && (
        <p className="text-xs text-[var(--mi-muted)]">Follow and going need browser storage enabled.</p>
      )}
    </div>
  );
}
