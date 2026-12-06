/**
 * Who Am I? (FIFA-13) — daily athlete guessing game. 3 clues revealed
 * one at a time, 3 lives, 3 options. Athlete, clues and options come
 * from GET /api/fan/weekly (rotates weekly); the Week 1 set in fan-api
 * is the approved preview's Neeraj Chopra game, used only when the
 * weekly API is not live yet.
 */
import { useState } from "react";
import { awardXp, submitGame, useFanIdentity, type WeeklyWhoAmI } from "./fan-api";
import { cn } from "@/lib/utils";

export function WhoAmI({ game, onXp }: { game: WeeklyWhoAmI; onXp: (xp: number) => void }) {
  const { identity } = useFanIdentity();
  const [clueIdx, setClueIdx] = useState(0);
  const [lives, setLives] = useState(3);
  const [picked, setPicked] = useState<string | null>(null);
  const [wrong, setWrong] = useState<string[]>([]);
  const [done, setDone] = useState(false);

  const correct = picked === game.answer;
  const outOfLives = lives <= 0 && !correct;

  const guess = (opt: string) => {
    if (done || wrong.includes(opt)) return;
    if (opt === game.answer) {
      setPicked(opt);
      setDone(true);
      onXp(awardXp("whoami", 14));
      if (identity) void submitGame(identity.identity_id, "whoami");
    } else {
      const left = lives - 1;
      setWrong((w) => [...w, opt]);
      setLives(left);
      if (left <= 0) setDone(true);
    }
  };

  const reset = () => {
    setClueIdx(0);
    setLives(3);
    setPicked(null);
    setWrong([]);
    setDone(false);
  };

  return (
    <div data-testid="game-whoami">
      <p className="font-display text-lg font-semibold">Who Am I? — guess the athlete</p>
      <p className="mt-1 text-sm text-muted-foreground">
        {lives} {lives === 1 ? "life" : "lives"} left · a new athlete every week
      </p>
      <p className="mt-3 font-bold" data-testid="whoami-clue">
        Clue {clueIdx + 1}: {game.clues[clueIdx]}
      </p>
      {clueIdx < game.clues.length - 1 && !done && (
        <button
          type="button"
          onClick={() => setClueIdx((i) => Math.min(game.clues.length - 1, i + 1))}
          className="mt-2 rounded-full border border-border px-4 py-2 text-sm font-bold hover:border-foreground/50"
          data-testid="whoami-next-clue"
        >
          Reveal next clue
        </button>
      )}
      <div className="mt-4 grid gap-2">
        {game.options.map((opt) => {
          const isWrong = wrong.includes(opt);
          const isRight = done && opt === game.answer;
          return (
            <button
              key={opt}
              type="button"
              disabled={done || isWrong}
              onClick={() => guess(opt)}
              data-testid={`whoami-option-${opt.replace(/\W+/g, "-")}`}
              className={cn(
                "fz-choice",
                picked === opt && correct && "right",
                isWrong && "wrong",
                done && !isRight && !isWrong && "dim",
              )}
            >
              {opt}
              {isRight && " ✓"}
              {isWrong && " ✗"}
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-sm text-muted-foreground" role="status" data-testid="whoami-msg">
        {correct
          ? `Correct — ${game.answer}. Streak +1; a new athlete lands next week.`
          : outOfLives
            ? `Out of lives — it was ${game.answer}.`
            : done
              ? `It was ${game.answer}.`
              : "Three lives. Guess from the clues — each wrong guess costs a life."}
      </p>
      {done && (
        <button
          type="button"
          onClick={reset}
          className="mt-2 rounded-full border border-border px-4 py-2 text-sm font-bold hover:border-foreground/50"
        >
          Play again
        </button>
      )}
    </div>
  );
}
