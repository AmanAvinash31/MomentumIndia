/**
 * Members' leaderboard — GET /api/fan/leaderboard, members only.
 * No seeded or demo rows: if the endpoint is not live yet the UI
 * says so instead of inventing a board. v1.4.184 §13: rows carry
 * demo_data (false for every real row); a row with demo_data true
 * renders a Demo pill, so illustrative rows can never pass as real.
 */
import { useEffect, useState } from "react";
import { fetchLeaderboard, useFanIdentity, type LeaderboardRow } from "./fan-api";
import { cn } from "@/lib/utils";

export function FanLeaderboard() {
  const { identity } = useFanIdentity();
  const [rows, setRows] = useState<LeaderboardRow[] | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!identity) return;
    let alive = true;
    fetchLeaderboard().then((r) => {
      if (!alive) return;
      setRows(r);
      setChecked(true);
    });
    return () => {
      alive = false;
    };
  }, [identity]);

  if (!identity) {
    return (
      <div data-testid="fan-leaderboard-gated">
        <p className="font-display text-lg font-semibold">Leaderboard</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Members only — join with your name and email above to see the board and take your place on it.
        </p>
      </div>
    );
  }

  if (!checked) {
    return <p className="text-sm text-muted-foreground">Loading the leaderboard…</p>;
  }

  if (rows === null) {
    return (
      <div data-testid="fan-leaderboard-unavailable">
        <p className="font-display text-lg font-semibold">Leaderboard</p>
        <p className="mt-1 text-sm text-muted-foreground">
          The members&rsquo; leaderboard opens once the fan API is live.
        </p>
      </div>
    );
  }

  if (!Array.isArray(rows) || rows.length === 0) {
    return (
      <div data-testid="fan-leaderboard-empty">
        <p className="font-display text-lg font-semibold">Leaderboard</p>
        <p className="mt-3 rounded-md bg-muted p-4 text-sm">Be the first on the board.</p>
      </div>
    );
  }

  return (
    <div data-testid="fan-leaderboard">
      <p className="font-display text-lg font-semibold">Leaderboard</p>
      <ol className="mt-3 divide-y divide-border">
        {rows.map((r, i) => (
          <li key={`${r.name}-${i}`} className="flex items-center justify-between gap-3 py-2.5 text-sm">
            <span className="flex items-center gap-3">
              <b
                className={cn(
                  "grid h-7 w-7 place-items-center rounded-full text-xs tnum",
                  i === 0 ? "bg-gold text-ink" : i === 1 ? "bg-silver text-ink" : i === 2 ? "bg-bronze text-ink" : "bg-muted",
                )}
              >
                {i + 1}
              </b>
              <span className="font-bold">
                {r.name}
                {r.name === identity.name && " (you)"}
                {r.demo_data ? <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Demo</span> : null}
              </span>
            </span>
            <span className="tnum">
              <b>{r.points}</b> pts
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
