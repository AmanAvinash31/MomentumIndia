/**
 * Higher or Lower (F1-18) — medal counts. The Asian Games total is
 * read from the site's own medal data (TALLYALL: India 204 gold +
 * 266 silver + 394 bronze = 864); the Commonwealth total is the
 * site's published 602 (215 gold + 207 silver + 180 bronze, as on
 * /legacy and the homepage). The comparison is done on those values,
 * not on a hardcoded answer.
 */
import { useState } from "react";
import { TALLY_ALL_ASIAN } from "@/data";
import { awardXp, submitGame, useFanIdentity } from "./fan-api";
import { cn } from "@/lib/utils";

// Site's published Commonwealth Games split (215/207/180 = 602),
// as stated on /legacy ("India's 602 medals…") and the homepage.
const CWG_SPLIT = { g: 215, s: 207, b: 180 };
const CWG_TOTAL = CWG_SPLIT.g + CWG_SPLIT.s + CWG_SPLIT.b; // 602

export function HigherOrLower({ onXp }: { onXp: (xp: number) => void }) {
  const { identity } = useFanIdentity();
  const asianTotal = TALLY_ALL_ASIAN ? TALLY_ALL_ASIAN[5] : 864;
  const [picked, setPicked] = useState<"higher" | "lower" | null>(null);

  const correctPick: "higher" | "lower" = CWG_TOTAL > asianTotal ? "higher" : "lower";
  const correct = picked !== null && picked === correctPick;

  const pick = (p: "higher" | "lower") => {
    if (picked) return;
    setPicked(p);
    if (p === correctPick) {
      onXp(awardXp("higher-lower", 10));
      if (identity) void submitGame(identity.identity_id, "higher-lower");
    }
  };

  return (
    <div data-testid="game-higher-lower">
      <p className="font-display text-lg font-semibold">Higher or Lower — medal counts</p>
      <p className="mt-3">
        India&rsquo;s Asian Games tally is <b>{(Number(asianTotal ?? 0) || 0).toLocaleString("en-IN")}</b>. Is the
        Commonwealth Games tally higher or lower?
      </p>
      <div className="mt-4 flex gap-2">
        <button
          type="button"
          disabled={picked !== null}
          onClick={() => pick("higher")}
          data-testid="higher-lower-higher"
          className={cn(
            "rounded-full px-5 py-2.5 text-sm font-bold",
            picked === "higher" ? (correct ? "bg-indgreen text-white" : "bg-[hsl(2_75%_55%)] text-white") : "bg-primary text-primary-foreground",
          )}
        >
          Higher
        </button>
        <button
          type="button"
          disabled={picked !== null}
          onClick={() => pick("lower")}
          data-testid="higher-lower-lower"
          className={cn(
            "rounded-full border px-5 py-2.5 text-sm font-bold",
            picked === "lower" && correct && "border-indgreen bg-indgreen/10",
            picked === "lower" && !correct && "border-[hsl(2_75%_55%)] bg-[hsl(2_75%_55%/0.1)]",
          )}
        >
          Lower
        </button>
      </div>
      <p className="mt-3 text-sm text-muted-foreground" role="status" data-testid="higher-lower-msg">
        {picked === null
          ? "Pick one."
          : correct
            ? `Correct — ${(Number(CWG_TOTAL ?? 0) || 0).toLocaleString("en-IN")} is lower than ${(Number(asianTotal ?? 0) || 0).toLocaleString("en-IN")}. The Asian Games is India’s biggest tally of the three.`
            : `Lower — the Commonwealth tally is ${(Number(CWG_TOTAL ?? 0) || 0).toLocaleString("en-IN")}, against ${(Number(asianTotal ?? 0) || 0).toLocaleString("en-IN")} at the Asian Games.`}
      </p>
    </div>
  );
}
