/**
 * Identity form — Name + Email ID only. No password, no OAuth, no
 * accounts. Completing it gates fantasy picks, predictor votes,
 * predict-the-time entries and leaderboard entry; every game is still
 * playable locally without it.
 */
import { useState } from "react";
import { Check } from "lucide-react";
import { field, Err } from "@/pages/nation";
import { cn } from "@/lib/utils";
import { useFanIdentity, fanApiErrorMessage } from "./fan-api";

const FAVOURITE_SPORTS = ["Badminton", "Hockey", "Shooting", "Athletics", "Cricket", "Wrestling"];

export function IdentityForm({ onJoined }: { onJoined?: () => void }) {
  const { identity, apiAvailable, loading, join, setFavourite, signOut } = useFanIdentity();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [favSaved, setFavSaved] = useState(false);
  const [favBusy, setFavBusy] = useState(false);

  if (loading) {
    return <p className="text-sm text-muted-foreground">Checking your membership…</p>;
  }

  // A stored identity whose GET 404s: the fan API is not live yet. Say so
  // plainly instead of asking for the name and email again.
  if (apiAvailable === false && identity === null) {
    return (
      <div className="rounded-xl border border-border bg-card p-5" data-testid="fan-identity-unavailable">
        <p className="font-display text-xl font-semibold">Join the Fan Zone</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Membership sign-up is not live yet — the fan API for this page is still being built.
          You can play every game below right now; your votes and picks will be saved once you join.
        </p>
      </div>
    );
  }

  if (identity) {
    return (
      <div className="rounded-xl border border-border bg-card p-5" data-testid="fan-identity-member">
        <p className="font-display text-xl font-semibold" role="status">
          Playing as <b>{identity.name}</b>
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {typeof identity.points === "number" ? `${identity.points} member points` : "Member points update after each Games"}
          {identity.level !== undefined && identity.level !== null && identity.level !== ""
            ? ` · ${typeof identity.level === "string" ? identity.level : `Level ${identity.level}`}`
            : ""}
          {identity.favourite_sport ? ` · Favourite sport: ${identity.favourite_sport}` : ""}
        </p>
        <p className="mt-3 text-sm font-bold">Pick a favourite sport:</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {FAVOURITE_SPORTS.map((s) => (
            <button
              key={s}
              type="button"
              disabled={favBusy}
              onClick={async () => {
                setFavBusy(true);
                const ok = await setFavourite(s);
                setFavSaved(ok);
                setFavBusy(false);
                if (!ok) setError("Couldn't save your favourite sport yet — try again shortly.");
              }}
              aria-pressed={identity.favourite_sport === s}
              data-testid={`fan-fav-${s.toLowerCase()}`}
              className={cn(
                "rounded-full border px-4 py-2 text-sm font-bold",
                identity.favourite_sport === s
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background hover:border-foreground/50",
              )}
            >
              {identity.favourite_sport === s && <Check className="mr-1 inline h-4 w-4" />}
              {s}
            </button>
          ))}
        </div>
        {favSaved && (
          <p className="mt-2 text-sm text-muted-foreground" role="status">
            Done — {identity.favourite_sport} leads your Fan Zone from now on.
          </p>
        )}
        <Err msg={error} />
        <button
          type="button"
          onClick={signOut}
          className="mt-3 text-xs font-bold text-muted-foreground underline hover:text-foreground"
        >
          Not {identity.name}? Switch member
        </button>
      </div>
    );
  }

  return (
    <form
      className="rounded-xl border border-border bg-card p-5"
      data-testid="fan-identity-form"
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        if (name.trim().length < 2) {
          setError("Tell us your name — at least 2 characters.");
          return;
        }
        if (!/\S+@\S+\.\S+/.test(email.trim())) {
          setError("That email doesn't look right — check it and try again.");
          return;
        }
        setBusy(true);
        try {
          await join(name.trim(), email.trim().toLowerCase());
          onJoined?.();
        } catch (err) {
          setError(`${fanApiErrorMessage(err)} You can still play every game below.`);
        } finally {
          setBusy(false);
        }
      }}
    >
      <p className="font-display text-xl font-semibold">Join the Fan Zone — free</p>
      <p className="mt-1 text-sm text-muted-foreground">
        Just a name and an email ID — no password, no account. Joining lets you submit fantasy
        picks, predictor votes and time predictions, and puts you on the members&rsquo; leaderboard.
        Your email is only used to keep your picks; it is never shown.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label className="text-sm">
          <span className="mb-1 block font-bold">Name</span>
          <input className={field} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Your name" data-testid="fan-identity-name" />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-bold">Email ID</span>
          <input type="email" className={field} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" data-testid="fan-identity-email" />
        </label>
        <button
          type="submit"
          disabled={busy}
          className="h-11 rounded-full bg-primary px-6 font-bold text-primary-foreground disabled:opacity-60"
          data-testid="fan-identity-join"
        >
          {busy ? "Joining…" : "Join free"}
        </button>
      </div>
      <Err msg={error} />
    </form>
  );
}
