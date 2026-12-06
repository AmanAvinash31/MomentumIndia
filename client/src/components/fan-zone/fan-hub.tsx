/**
 * The hub itself (F1-15, FIFA-12) — one front door for every game,
 * with levels, trophies, streaks and the game status table, exactly
 * as previewed (section 8). The level bar moves as the visitor plays
 * (local XP, one award per game per day); members also see their
 * server points in the identity card.
 */
import { useEffect, useState } from "react";
import { levelForXp, loadXp } from "./fan-api";

export function FanHub() {
  const [localXp, setLocalXp] = useState(() => loadXp());

  // The bar moves whenever any game awards XP (awardXp dispatches
  // "mi-fan-xp").
  useEffect(() => {
    const sync = () => setLocalXp(loadXp());
    window.addEventListener("mi-fan-xp", sync);
    return () => window.removeEventListener("mi-fan-xp", sync);
  }, []);

  const { level, name, into, needed } = levelForXp(localXp);
  const pct = needed === 0 ? 100 : Math.min(100, Math.round((into / needed) * 100));

  return (
    <div data-testid="fan-hub">
      <p className="font-display text-2xl font-semibold">The hub itself — levels, trophies, streaks</p>
      <p className="mt-1 text-sm text-muted-foreground">
        One front door, every game. Play any game on this page and the bar moves.
      </p>
      <div className="mt-5 rounded-xl border border-border bg-card p-5">
        <p className="font-bold" data-testid="fan-level-label">
          Your progress: <span>Level {level} · {name}</span>
        </p>
        <div className="fz-meter mt-3" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Level ${level} progress`}>
          <i style={{ width: `${Math.max(pct, localXp > 0 ? 4 : 0)}%` }} />
        </div>
        <p className="mt-2 text-sm text-muted-foreground" data-testid="fan-xp-label">
          {needed === 0
            ? `${localXp} XP — top level reached.`
            : `${localXp} XP · ${needed - into} XP to Level ${level + 1}`}
        </p>
        <table className="mt-4 w-full text-sm" data-testid="fan-status-table">
          <thead>
            <tr className="text-left text-xs font-bold uppercase tracking-[0.1em] text-muted-foreground">
              <th className="py-2 pr-2">Game</th>
              <th className="py-2">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            <tr>
              <td className="py-2 pr-2">Who Am I? — daily athlete</td>
              <td className="py-2 font-bold text-indgreen">New today</td>
            </tr>
            <tr>
              <td className="py-2 pr-2">Trivia</td>
              <td className="py-2 font-bold text-indgreen">New quiz added</td>
            </tr>
            <tr>
              <td className="py-2 pr-2">Pairs · Higher or Lower · Fives</td>
              <td className="py-2 font-bold">Live</td>
            </tr>
            <tr>
              <td className="py-2 pr-2">Fantasy · Predictor</td>
              <td className="py-2 font-bold">Per-Games</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="mt-6 rounded-xl border border-border bg-card p-5">
        <p className="font-display text-xl font-semibold">Momentum Rewards — points for passion</p>
        <p className="mt-1 text-sm text-muted-foreground">
          The honest version: points buy badges and bragging rights first. Anything beyond that gets
          published before it is promised.
        </p>
        <table className="mt-3 w-full text-sm">
          <thead>
            <tr className="text-left text-xs font-bold uppercase tracking-[0.1em] text-muted-foreground">
              <th className="py-2 pr-2">Do this</th>
              <th className="py-2">Earns</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            <tr><td className="py-2 pr-2">Read the daily round-up</td><td className="py-2">Streak day</td></tr>
            <tr><td className="py-2 pr-2">Play Who Am I? / Trivia</td><td className="py-2">Level progress</td></tr>
            <tr><td className="py-2 pr-2">Predict before an event</td><td className="py-2">Leaderboard place</td></tr>
            <tr><td className="py-2 pr-2">Attend a directory event</td><td className="py-2">Badge</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
