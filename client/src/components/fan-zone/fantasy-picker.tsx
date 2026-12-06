/**
 * Fantasy India (F1-16, FIFA-14) — pick up to 5 athletes + 2 sports
 * under a 100-pt budget. The most expensive pick becomes Captain
 * (double points). Athlete buttons show name, sport and cost. The
 * slate comes from GET /api/fan/weekly; the Week 1 slate in fan-api
 * is the approved preview's set, used only when the weekly API is not
 * live yet. Costs are GAME costs, not medal values (said in the UI).
 * Points come only from verified results at the Games.
 *
 * Private leagues run on a code, F1-style — POST /api/fan/league
 * (create), POST /api/fan/league/join, GET /api/fan/league/:code
 * (members, names only). League create/join needs the Name + Email
 * identity, like every other submission.
 */
import { useEffect, useMemo, useState } from "react";
import { createLeague, fetchLeague, joinLeague, submitFantasy, useFanIdentity, awardXp, fanApiErrorMessage, type FanLeague, type WeeklyFantasySlate } from "./fan-api";
import { cn } from "@/lib/utils";

const LEAGUE_KEY = "mi_fan_league_code";

export function FantasyPicker({ slate, onXp }: { slate: WeeklyFantasySlate; onXp: (xp: number) => void }) {
  const { identity } = useFanIdentity();
  const [picked, setPicked] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("mi_fan_fantasy_picks") ?? "[]") as string[];
    } catch {
      return [];
    }
  });
  const [msg, setMsg] = useState("Points come only from verified results at the Games.");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [leagueCode, setLeagueCode] = useState<string | null>(() => {
    try {
      return localStorage.getItem(LEAGUE_KEY);
    } catch {
      return null;
    }
  });
  const [league, setLeague] = useState<FanLeague | null>(null);
  const [leagueError, setLeagueError] = useState<string | null>(null);
  const [leagueBusy, setLeagueBusy] = useState(false);
  const [joinCode, setJoinCode] = useState("");
  const [copied, setCopied] = useState(false);

  // If this browser already has a league code, load its members.
  useEffect(() => {
    if (!leagueCode) return;
    let alive = true;
    fetchLeague(leagueCode).then((l) => {
      if (alive) setLeague(l);
    });
    return () => {
      alive = false;
    };
  }, [leagueCode]);

  const pickedAthletes = useMemo(
    () => slate.athletes.filter((a) => picked.includes(a.slug)),
    [slate, picked],
  );
  const used = pickedAthletes.reduce((s, a) => s + a.cost, 0);
  const sports = [...new Set(pickedAthletes.map((a) => a.sport))];
  const captain = pickedAthletes.length
    ? pickedAthletes.reduce((top, a) => (a.cost > top.cost ? a : top), pickedAthletes[0])
    : null;
  const overBudget = used > slate.budget;

  const persist = (next: string[]) => {
    setPicked(next);
    try {
      localStorage.setItem("mi_fan_fantasy_picks", JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  const toggle = (slug: string) => {
    setError(null);
    setSaved(false);
    if (picked.includes(slug)) {
      const next = picked.filter((s) => s !== slug);
      persist(next);
      // Refresh the status line for the new selection: a stale Captain
      // or cap message would otherwise linger after a deselect. (v1.4.78
      // fix — the line used to recompute the Captain name and swallow
      // cap messages; it now always shows the latest `msg`.)
      const remaining = slate.athletes.filter((a) => next.includes(a.slug));
      setMsg(
        remaining.length === 0
          ? "Points come only from verified results at the Games."
          : `Captain (double points): ${remaining.reduce((t, a) => (a.cost > t.cost ? a : t), remaining[0]).name}`,
      );
      return;
    }
    const athlete = slate.athletes.find((a) => a.slug === slug);
    if (!athlete) return;
    if (picked.length >= 5) {
      setMsg("Five athletes is the cap — drop one first.");
      return;
    }
    if (!sports.includes(athlete.sport) && sports.length >= 2) {
      setMsg("Two sports is the cap — drop a pick from another sport first.");
      return;
    }
    persist([...picked, slug]);
    setMsg(
      used + athlete.cost > slate.budget
        ? "Over budget — drop a pick."
        : `Captain (double points): ${[...pickedAthletes, athlete].reduce((t, a) => (a.cost > t.cost ? a : t), athlete).name}`,
    );
  };

  const submit = async () => {
    setError(null);
    if (picked.length === 0) {
      setError("Pick at least one athlete first.");
      return;
    }
    if (overBudget) {
      setError("Over budget — drop a pick before saving.");
      return;
    }
    if (!identity) {
      setError("Join with your name and email above to submit your team.");
      return;
    }
    setBusy(true);
    try {
      await submitFantasy(identity.identity_id, picked, sports, captain?.slug ?? picked[0]);
      setSaved(true);
      onXp(awardXp("fantasy", 4));
    } catch (err) {
      setError(`${fanApiErrorMessage(err)} Your picks are kept on this device.`);
    } finally {
      setBusy(false);
    }
  };

  const rememberLeague = (code: string) => {
    setLeagueCode(code);
    try {
      localStorage.setItem(LEAGUE_KEY, code);
    } catch {
      /* ignore */
    }
    void fetchLeague(code).then(setLeague);
  };

  const onCreateLeague = async () => {
    setLeagueError(null);
    if (!identity) {
      setLeagueError("Join with your name and email above first — leagues are for members.");
      return;
    }
    setLeagueBusy(true);
    const created = await createLeague(identity.identity_id);
    setLeagueBusy(false);
    if (!created) {
      setLeagueError("We couldn't create a league yet — the fan API isn't live. Try again shortly.");
      return;
    }
    rememberLeague(created.code);
  };

  const onJoinLeague = async () => {
    setLeagueError(null);
    const code = joinCode.trim().toUpperCase();
    if (!code) return;
    if (!identity) {
      setLeagueError("Join with your name and email above first — leagues are for members.");
      return;
    }
    setLeagueBusy(true);
    const ok = await joinLeague(identity.identity_id, code);
    setLeagueBusy(false);
    if (!ok) {
      setLeagueError("That league code doesn't exist — check it and try again.");
      return;
    }
    rememberLeague(code);
  };

  return (
    <div data-testid="game-fantasy">
      <p className="font-display text-lg font-semibold">Fantasy India — pick 5 athletes + 2 sports, under budget</p>
      <p className="mt-1 text-sm text-muted-foreground">
        Budget: <b data-testid="fantasy-budget">{used} / {slate.budget} pts</b> · Pick up to 5 athletes.
        Tap again to drop. Your most expensive pick becomes <b>Captain (double points)</b>. Costs are
        game costs, not medal values.
      </p>
      <div className={cn("fz-meter mt-3", overBudget && "over")} aria-hidden="true">
        <i style={{ width: `${Math.min(100, (used / slate.budget) * 100)}%` }} />
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {slate.athletes.map((a) => {
          const isPicked = picked.includes(a.slug);
          const isCaptain = captain?.slug === a.slug;
          return (
            <button
              key={a.slug}
              type="button"
              onClick={() => toggle(a.slug)}
              aria-pressed={isPicked}
              data-testid={`fantasy-athlete-${a.slug}`}
              className={cn("fz-choice", isPicked && "sel")}
            >
              <span className="flex items-center justify-between gap-2">
                <span>
                  {a.name} · {a.sport}
                  {isCaptain && <span className="ml-2 rounded-full bg-gold px-2 py-0.5 text-[11px] font-extrabold text-ink">Captain ×2</span>}
                </span>
                <span className="tnum shrink-0">{a.cost} pts</span>
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-sm text-muted-foreground" role="status" data-testid="fantasy-msg">
        {msg}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        {picked.length} athlete{picked.length === 1 ? "" : "s"} · {sports.length} sport{sports.length === 1 ? "" : "s"}
        {sports.length > 0 ? ` (${sports.join(", ")})` : ""}
      </p>
      {error && (
        <p className="mt-2 text-sm text-[hsl(2_75%_55%)]" role="alert">
          {error}
        </p>
      )}
      {saved && (
        <p className="mt-2 text-sm font-bold text-indgreen" role="status">
          Team saved — good luck at the Games.
        </p>
      )}
      <button
        type="button"
        onClick={submit}
        disabled={busy || picked.length === 0 || overBudget}
        className="mt-3 rounded-full bg-primary px-6 py-2.5 text-sm font-bold text-primary-foreground disabled:opacity-60"
        data-testid="fantasy-save"
      >
        {busy ? "Saving…" : identity ? "Save my team" : "Save my team — join first"}
      </button>

      <div className="mt-6 rounded-xl border border-border bg-card p-4">
        <p className="font-bold">Private leagues — run on a code, F1-style</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Friends and family, no public money leagues. Share your code with friends; they join
          with the same code.
        </p>
        {leagueError && (
          <p className="mt-2 text-sm text-[hsl(2_75%_55%)]" role="alert">
            {leagueError}
          </p>
        )}
        {leagueCode ? (
          <>
            <p className="mt-3 text-sm" role="status">
              Your league code:{" "}
              <b className="tnum text-base" data-testid="fantasy-league-code">
                {leagueCode}
              </b>{" "}
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(leagueCode);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  } catch {
                    /* clipboard unavailable */
                  }
                }}
                className="ml-2 rounded-full border border-border px-3 py-1 text-xs font-bold hover:border-foreground/50"
              >
                {copied ? "Copied ✓" : "Copy code"}
              </button>
            </p>
            {league && league.members.length > 0 && (
              <p className="mt-2 text-sm text-muted-foreground" data-testid="fantasy-league-members">
                Members ({league.members.length}): {league.members.join(", ")}
              </p>
            )}
          </>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onCreateLeague}
              disabled={leagueBusy}
              className="rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground disabled:opacity-60"
              data-testid="fantasy-league-create"
            >
              {leagueBusy ? "Creating…" : "Create a league"}
            </button>
            <span className="flex gap-2">
              <input
                className="h-9 w-32 rounded-full border border-border bg-background px-3 text-sm font-bold"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                placeholder="ABCDEF"
                aria-label="League code to join"
                data-testid="fantasy-league-join-input"
              />
              <button
                type="button"
                onClick={onJoinLeague}
                disabled={leagueBusy}
                className="rounded-full border border-border px-5 py-2 text-sm font-bold hover:border-foreground/50 disabled:opacity-60"
                data-testid="fantasy-league-join"
              >
                Join league
              </button>
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
