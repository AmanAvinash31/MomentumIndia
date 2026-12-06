/**
 * Trivia (FIFA-13, F1-18) — 60-second daily quiz. The question comes
 * from GET /api/fan/weekly; the Week 1 set in fan-api is the approved
 * preview's Paris 2024 question ("How many medals did India win at
 * Paris 2024?" — 6, verified), used only when the weekly API is not
 * live yet.
 */
import { useEffect, useRef, useState } from "react";
import { awardXp, submitGame, useFanIdentity, type WeeklyTrivia } from "./fan-api";
import { cn } from "@/lib/utils";

export function TriviaQuiz({ game, onXp }: { game: WeeklyTrivia; onXp: (xp: number) => void }) {
  const { identity } = useFanIdentity();
  const [chosen, setChosen] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [timedOut, setTimedOut] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    timerRef.current = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          setTimedOut(true);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (chosen !== null && timerRef.current) clearInterval(timerRef.current);
  }, [chosen]);

  const answered = chosen !== null;
  const correct = answered && chosen === game.answer_index;
  const over = answered || timedOut;

  const answer = (i: number) => {
    if (over) return;
    setChosen(i);
    if (i === game.answer_index) {
      onXp(awardXp("trivia", 10));
      if (identity) void submitGame(identity.identity_id, "trivia");
    }
  };

  return (
    <div data-testid="game-trivia">
      <p className="font-display text-lg font-semibold">Trivia — 60 seconds, no commitment</p>
      <p className="mt-1 text-sm text-muted-foreground">
        <span className={cn("fz-timer", secondsLeft <= 10 && "low")} data-testid="trivia-timer">
          {secondsLeft}s left
        </span>{" "}
        · one question, new quiz every week
      </p>
      <p className="mt-3 font-bold" data-testid="trivia-question">
        {game.question}
      </p>
      <div className="mt-4 grid gap-2">
        {game.options.map((opt, i) => {
          const label = String(opt);
          const isRight = over && i === game.answer_index;
          const isWrongPick = answered && chosen === i && i !== game.answer_index;
          return (
            <button
              key={label}
              type="button"
              disabled={over}
              onClick={() => answer(i)}
              data-testid={`trivia-option-${i}`}
              className={cn("fz-choice", isRight && "right", isWrongPick && "wrong", over && !isRight && !isWrongPick && "dim")}
            >
              {label}
              {isRight && " ✓"}
              {isWrongPick && " ✗"}
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-sm text-muted-foreground" role="status" data-testid="trivia-msg">
        {correct
          ? `Correct — ${String(game.options[game.answer_index])}.`
          : timedOut && !answered
            ? `Time's up — the answer was ${String(game.options[game.answer_index])}.`
            : answered
              ? `Not this time — the answer is ${String(game.options[game.answer_index])}.`
              : "One question from the full quiz — the live version rotates weekly."}
      </p>
    </div>
  );
}
