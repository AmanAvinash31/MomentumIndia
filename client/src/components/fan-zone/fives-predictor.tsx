/**
 * Fives & Predictor (FIFA-13, FIFA-14) — per-fixture prediction with
 * the fans' verdict shown AFTER voting. The verdict percentages come
 * only from GET /api/fan/predict/:fixture_id/verdict — real vote
 * counts. With zero votes the UI shows "No votes yet", never a
 * percentage. The preview's "68% say home gold" was a format sample,
 * not real data, and is not shipped anywhere.
 *
 * Voting needs the Name + Email identity. Anonymous visitors can pick
 * an option locally, but the vote is only submitted after joining.
 */
import { useEffect, useState } from "react";
import { fetchVerdict, submitPredict, useFanIdentity, awardXp, fanApiErrorMessage, type PredictorFixture, type PredictVerdict } from "./fan-api";
import { cn } from "@/lib/utils";

function verdictPct(verdict: PredictVerdict, choice: string): number {
  if (verdict.total <= 0) return 0;
  return Math.round(((verdict.votes_per_choice[choice] ?? 0) / verdict.total) * 100);
}

function FixtureCard({ fixture, onXp }: { fixture: PredictorFixture; onXp: (xp: number) => void }) {
  const { identity } = useFanIdentity();
  const [choice, setChoice] = useState<string | null>(() => {
    try {
      return localStorage.getItem(`mi_fan_predict_${fixture.id}`);
    } catch {
      return null;
    }
  });
  const [verdict, setVerdict] = useState<PredictVerdict | null>(null);
  const [verdictChecked, setVerdictChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  // The verdict is public: fetch it on mount so a returning visitor
  // sees the fans' verdict even before voting again.
  useEffect(() => {
    let alive = true;
    fetchVerdict(fixture.id).then((v) => {
      if (!alive) return;
      setVerdict(v);
      setVerdictChecked(true);
    });
    return () => {
      alive = false;
    };
  }, [fixture.id]);

  const vote = async (opt: string) => {
    setError(null);
    setChoice(opt);
    try {
      localStorage.setItem(`mi_fan_predict_${fixture.id}`, opt);
    } catch {
      /* ignore */
    }
    if (!identity) return; // anonymous: pick kept locally, submit after joining
    setSubmitting(true);
    try {
      const v = await submitPredict(identity.identity_id, fixture.id, opt);
      if (v) setVerdict(v);
      else {
        const fresh = await fetchVerdict(fixture.id);
        if (fresh) setVerdict(fresh);
      }
      setSubmitted(true);
      onXp(awardXp(`predict-${fixture.id}`, 8));
    } catch (err) {
      setError(`${fanApiErrorMessage(err)} Your pick is kept on this device.`);
    } finally {
      setSubmitting(false);
    }
  };

  const showVerdict = submitted || (choice !== null && identity !== null);
  const total = verdict?.total ?? 0;

  return (
    <div className="rounded-xl border border-border bg-card p-5" data-testid={`predictor-${fixture.id}`}>
      <p className="font-display text-lg font-semibold">{fixture.label}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {fixture.options.map((opt) => (
          <button
            key={opt}
            type="button"
            disabled={submitting || (submitted && choice === opt)}
            onClick={() => vote(opt)}
            data-testid={`predictor-${fixture.id}-opt-${opt.replace(/\W+/g, "-")}`}
            aria-pressed={choice === opt}
            className={cn(
              "rounded-full px-5 py-2.5 text-sm font-bold",
              choice === opt ? "bg-primary text-primary-foreground" : "border border-border hover:border-foreground/50",
            )}
          >
            {opt}
          </button>
        ))}
      </div>
      {choice !== null && !identity && (
        <p className="mt-3 text-sm text-muted-foreground" role="status">
          Your pick (<b>{choice}</b>) is saved on this device. Join with your name and email above to
          submit it and see the fans&rsquo; verdict.
        </p>
      )}
      {error && (
        <p className="mt-3 text-sm text-[hsl(2_75%_55%)]" role="alert">
          {error}
        </p>
      )}
      {showVerdict && verdictChecked && (
        <div className="mt-4" data-testid={`predictor-${fixture.id}-verdict`}>
          {total === 0 ? (
            <p className="text-sm font-bold" role="status">
              Fans&rsquo; verdict: No votes yet — be the first.
            </p>
          ) : (
            <>
              <p className="text-sm font-bold" role="status">
                Fans&rsquo; verdict: <span data-testid={`predictor-${fixture.id}-pct`}>{verdictPct(verdict!, fixture.options[0])}%</span> say{" "}
                {fixture.options[0]}
              </p>
              <div className="fz-verdict mt-2" aria-hidden="true">
                <i style={{ width: `${verdictPct(verdict!, fixture.options[0])}%` }} />
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {fixture.options.map((o) => `${o}: ${verdict!.votes_per_choice[o] ?? 0} vote${(verdict!.votes_per_choice[o] ?? 0) === 1 ? "" : "s"} (${verdictPct(verdict!, o)}%)`).join(" · ")}
                {" · "}
                {(Number(total ?? 0) || 0).toLocaleString("en-IN")} total
              </p>
            </>
          )}
        </div>
      )}
      {showVerdict && !verdictChecked && (
        <p className="mt-3 text-sm text-muted-foreground">Loading the fans&rsquo; verdict…</p>
      )}
    </div>
  );
}

export function FivesPredictor({ fixtures, onXp }: { fixtures: PredictorFixture[]; onXp: (xp: number) => void }) {
  return (
    <div data-testid="game-predictor">
      <p className="font-display text-lg font-semibold">Fives &amp; Predictor — the verdict becomes content</p>
      <p className="mt-1 text-sm text-muted-foreground">
        Change your prediction until the event starts. The fans&rsquo; verdict shows after you vote —
        always real votes, never a sample.
      </p>
      <div className="mt-4 grid gap-4">
        {fixtures.map((f) => (
          <FixtureCard key={f.id} fixture={f} onXp={onXp} />
        ))}
      </div>
    </div>
  );
}
