/**
 * FollowIndiaPanel (v1.4.189 §E4).
 *
 * The management UI for the local-only Follow India system: the sports
 * you follow, the athletes you follow, the events you saved — plus
 * export (download JSON) and clear-all. Everything is labelled
 * "Saved on this device"; nothing here makes a server call.
 *
 * Later page workers mount this wherever the Follow India surface
 * lands. It reads the same localStorage keys as the athlete-profile
 * follow toggle, so the two can never disagree.
 */
import { useState } from "react";
import { Download, Trash2, X } from "lucide-react";
import {
  SAVED_ON_THIS_DEVICE,
  clearFollowIndia,
  downloadFollowIndiaExport,
  exportFollowIndia,
  getFollowedAthletes,
  getFollowedSports,
  getSavedEvents,
  toggleAthleteFollow,
  toggleEventSaved,
  toggleSportFollow,
  type SavedEvent,
} from "@/lib/follow-india";

export function FollowIndiaPanel({
  availableSports,
  resolveAthleteLabel,
}: {
  /** Sports offered in the picker. Omit the picker when not supplied. */
  availableSports?: string[];
  /** Optional display label for an athlete slug (defaults to the slug). */
  resolveAthleteLabel?: (slug: string) => string;
}) {
  const [sports, setSports] = useState<string[]>(() => getFollowedSports());
  const [athletes, setAthletes] = useState<string[]>(() => getFollowedAthletes());
  const [events, setEvents] = useState<SavedEvent[]>(() => getSavedEvents());
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [notice, setNotice] = useState("");

  const refresh = () => {
    setSports(getFollowedSports());
    setAthletes(getFollowedAthletes());
    setEvents(getSavedEvents());
  };

  const onExport = () => {
    if (downloadFollowIndiaExport()) {
      setNotice("Downloaded your Follow India data as JSON.");
    } else {
      const data = exportFollowIndia();
      setNotice(
        `Export is ready but the download was blocked in this browser. ${data.athletes.length} athletes, ${data.sports.length} sports, ${data.events.length} saved events.`,
      );
    }
  };

  const onClear = () => {
    if (!confirmingClear) {
      setConfirmingClear(true);
      return;
    }
    clearFollowIndia();
    setConfirmingClear(false);
    setNotice("Cleared everything saved on this device.");
    refresh();
  };

  const empty = sports.length === 0 && athletes.length === 0 && events.length === 0;

  return (
    <section
      data-testid="follow-india-panel"
      aria-label="Follow India — saved on this device"
      className="rounded-[var(--mi-radius-card)] bg-[var(--mi-card)] p-5 shadow-[inset_0_0_0_1px_var(--mi-card-line)]"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-xl font-bold text-[var(--mi-ink)]">Follow India</h2>
        <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--mi-muted)]">
          {SAVED_ON_THIS_DEVICE}
        </span>
      </div>
      <p className="mt-1 text-sm leading-relaxed text-[var(--mi-muted)]">
        Your sports, athletes and saved events live only on this device. No account, nothing leaves this
        browser.
      </p>

      {availableSports && availableSports.length > 0 ? (
        <div className="mt-4">
          <h3 className="text-sm font-bold text-[var(--mi-ink)]">Sports you follow</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {availableSports.map((sport) => {
              const on = sports.includes(sport);
              return (
                <button
                  key={sport}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setSports(toggleSportFollow(sport))}
                  className={
                    on
                      ? "min-h-11 rounded-full bg-[var(--mi-saffron-ui)] px-4 text-sm font-bold text-white"
                      : "min-h-11 rounded-full bg-[var(--mi-surface-2)] px-4 text-sm font-semibold text-[var(--mi-ink)] shadow-[inset_0_0_0_1px_var(--mi-line)]"
                  }
                >
                  {sport}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="mt-4">
          <h3 className="text-sm font-bold text-[var(--mi-ink)]">Sports you follow</h3>
          <p className="mt-1 text-sm text-[var(--mi-muted)]">
            {sports.length === 0 ? "No sports picked yet." : sports.join(" · ")}
          </p>
        </div>
      )}

      <div className="mt-4">
        <h3 className="text-sm font-bold text-[var(--mi-ink)]">Athletes you follow</h3>
        {athletes.length === 0 ? (
          <p className="mt-1 text-sm text-[var(--mi-muted)]">
            No athletes followed yet. Tap Follow on any athlete profile — it is saved here.
          </p>
        ) : (
          <ul className="mt-2 space-y-1">
            {athletes.map((slug) => (
              <li key={slug} className="flex items-center justify-between gap-3 text-sm">
                <span className="font-semibold text-[var(--mi-ink)]">
                  {resolveAthleteLabel ? resolveAthleteLabel(slug) : slug}
                </span>
                <button
                  type="button"
                  aria-label={`Unfollow ${slug}`}
                  onClick={() => setAthletes(toggleAthleteFollow(slug))}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-[var(--mi-muted)] hover:text-[var(--mi-ink)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-4">
        <h3 className="text-sm font-bold text-[var(--mi-ink)]">Events you saved</h3>
        {events.length === 0 ? (
          <p className="mt-1 text-sm text-[var(--mi-muted)]">No events saved yet.</p>
        ) : (
          <ul className="mt-2 space-y-1">
            {events.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 text-sm">
                <span className="font-semibold text-[var(--mi-ink)]">{e.label}</span>
                <button
                  type="button"
                  aria-label={`Remove ${e.label} from saved events`}
                  onClick={() => setEvents(toggleEventSaved(e))}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-[var(--mi-muted)] hover:text-[var(--mi-ink)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {empty && (
        <p className="mt-4 text-sm text-[var(--mi-muted)]">
          Nothing saved on this device yet — follow a sport, an athlete or an event and it will appear here.
        </p>
      )}

      <div className="mt-5 flex flex-wrap gap-3 border-t border-[var(--mi-line)] pt-4">
        <button
          type="button"
          onClick={onExport}
          className="inline-flex min-h-11 items-center gap-2 rounded-[var(--mi-radius-btn)] bg-[var(--mi-saffron-ui)] px-4 text-sm font-bold text-white"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Export my data (.json)
        </button>
        <button
          type="button"
          onClick={onClear}
          className={
            confirmingClear
              ? "inline-flex min-h-11 items-center gap-2 rounded-[var(--mi-radius-btn)] bg-[var(--mi-alert)] px-4 text-sm font-bold text-white"
              : "inline-flex min-h-11 items-center gap-2 rounded-[var(--mi-radius-btn)] bg-[var(--mi-surface-2)] px-4 text-sm font-semibold text-[var(--mi-ink)]"
          }
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          {confirmingClear ? "Tap again to clear everything" : "Clear all"}
        </button>
      </div>
      {notice ? (
        <p role="status" className="mt-3 text-sm text-[var(--mi-muted)]">
          {notice}
        </p>
      ) : null}
    </section>
  );
}
