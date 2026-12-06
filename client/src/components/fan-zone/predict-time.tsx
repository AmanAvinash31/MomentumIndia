/**
 * Predict — closeness-scored (F1-17). "Tata Steel World 25K, 20 Dec:
 * predict the winning time." Text input for the predicted winning
 * time, Lock prediction button, entries close 1h before the start,
 * scored after the event on seconds missed by — but only once the
 * verified winning time exists; before that the UI shows "Awaiting
 * verified result".
 *
 * CUTOFF — mirrors the server (routes-fanzone.ts): the directory
 * records this event's date only (2026-12-20, no start time), so the
 * server treats the start as the start of that date in IST and closes
 * entries 1 hour before it — 2026-12-19T23:00:00+05:30. The client
 * enforces the same instant so a lock can never be refused by the
 * server afterwards. If a real start time is ever published for the
 * event, both sides should move to start-minus-1h.
 */
import { useEffect, useState } from "react";
import { formatSeconds, parsePredictedTime, submitPredictTime, useFanIdentity, awardXp, fanApiErrorMessage } from "./fan-api";
import { field } from "@/pages/nation";

export const TATA_EVENT_ID = "v-314"; // directory id for Tata Steel World 25K Kolkata 2026
export const TATA_EVENT_LABEL = "Tata Steel World 25K, 20 Dec";
const CUTOFF_IST = new Date("2026-12-19T23:00:00+05:30");
const STORAGE_KEY = `mi_fan_predicttime_${TATA_EVENT_ID}`;

export function PredictTime({ onXp }: { onXp: (xp: number) => void }) {
  const { identity } = useFanIdentity();
  const [input, setInput] = useState("");
  const [locked, setLocked] = useState<number | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? Number(raw) : null;
    } catch {
      return null;
    }
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  const closed = now >= +CUTOFF_IST;
  const eventOver = now >= +new Date("2026-12-20T23:59:00+05:30");

  const lock = async () => {
    setError(null);
    const seconds = parsePredictedTime(input);
    if (seconds === null || seconds <= 0) {
      setError("Type a time first — format like 1:13:30.");
      return;
    }
    if (closed) {
      setError("Entries closed an hour before the start.");
      return;
    }
    setLocked(seconds);
    try {
      localStorage.setItem(STORAGE_KEY, String(seconds));
    } catch {
      /* ignore */
    }
    if (!identity) return; // anonymous: prediction kept locally, submit after joining
    setBusy(true);
    try {
      await submitPredictTime(identity.identity_id, TATA_EVENT_ID, seconds);
      onXp(awardXp("predict-time", 8));
    } catch (err) {
      setError(`${fanApiErrorMessage(err)} Your time is kept on this device.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div data-testid="game-predict-time">
      <p className="font-display text-lg font-semibold">Predict — scored on closeness, not just right/wrong</p>
      <p className="mt-3 font-bold">{TATA_EVENT_LABEL}: predict the winning time.</p>
      {locked !== null ? (
        <>
          <p className="mt-3 text-sm" role="status" data-testid="predict-time-locked">
            Locked: <b>{formatSeconds(locked)}</b> — scored on closeness after the 20 Dec race.
            {!closed && " Change it any time until one hour before the start."}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            {eventOver
              ? "Awaiting verified result — your score lands once the official winning time is published."
              : "Awaiting verified result — scored on how many seconds you missed by, once the verified winning time exists."}
          </p>
          {!closed && !identity && (
            <p className="mt-2 text-sm text-muted-foreground">
              Join with your name and email above to submit this prediction.
            </p>
          )}
          {!closed && (
            <button
              type="button"
              onClick={() => {
                setLocked(null);
                setInput("");
                try {
                  localStorage.removeItem(STORAGE_KEY);
                } catch {
                  /* ignore */
                }
              }}
              className="mt-3 rounded-full border border-border px-4 py-2 text-sm font-bold hover:border-foreground/50"
            >
              Change prediction
            </button>
          )}
        </>
      ) : (
        <>
          <input
            className={`${field} mt-3`}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="e.g. 1:13:30"
            aria-label="Predicted winning time"
            disabled={closed}
            data-testid="predict-time-input"
          />
          <button
            type="button"
            onClick={lock}
            disabled={closed || busy}
            className="mt-3 rounded-full bg-primary px-6 py-2.5 text-sm font-bold text-primary-foreground disabled:opacity-60"
            data-testid="predict-time-lock"
          >
            {busy ? "Locking…" : "Lock prediction"}
          </button>
          <p className="mt-3 text-sm text-muted-foreground" role="status" data-testid="predict-time-msg">
            {closed
              ? "Entries closed an hour before the start."
              : "Entries close an hour before the start. After the race you're scored on how many seconds you missed by — near misses finally count for something."}
          </p>
        </>
      )}
      {error && (
        <p className="mt-3 text-sm text-[hsl(2_75%_55%)]" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
