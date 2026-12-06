/**
 * Pairs (FIFA-13) — match the medallist to the moment. 8 cards, 4
 * pairs, Shuffle & restart. Every pairing is a verified fact from the
 * site's own data — nothing invented:
 *   Neeraj Chopra — Tokyo 2020 javelin gold (India's only athletics gold)
 *   P. T. Usha — 0.01s, 4th place, Los Angeles 1984
 *   P. V. Sindhu — World No. 5, November 2026
 *   Milkha Singh — 0.1s, 4th place, Rome 1960
 */
import { useMemo, useState } from "react";
import { awardXp, submitGame, useFanIdentity } from "./fan-api";
import { cn } from "@/lib/utils";

const PAIRS: { id: string; athlete: string; moment: string }[] = [
  { id: "neeraj", athlete: "Neeraj Chopra", moment: "Tokyo 2020 gold" },
  { id: "usha", athlete: "P. T. Usha", moment: "0.01s — LA 1984" },
  { id: "sindhu", athlete: "P. V. Sindhu", moment: "World No. 5 — Nov 2026" },
  { id: "milkha", athlete: "Milkha Singh", moment: "0.1s — Rome 1960" },
];

type Card = { key: string; pairId: string; label: string };

function shuffledDeck(): Card[] {
  const cards: Card[] = [];
  for (const p of PAIRS) {
    cards.push({ key: `${p.id}-a`, pairId: p.id, label: p.athlete });
    cards.push({ key: `${p.id}-m`, pairId: p.id, label: p.moment });
  }
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

export function PairsGame({ onXp }: { onXp: (xp: number) => void }) {
  const { identity } = useFanIdentity();
  const [deck, setDeck] = useState<Card[]>(() => shuffledDeck());
  const [open, setOpen] = useState<string[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [locked, setLocked] = useState(false);
  const [msg, setMsg] = useState("Tap two cards: an athlete and their moment.");
  const [round, setRound] = useState(0);

  const matchedCount = useMemo(() => matched.length, [matched]);
  const done = matchedCount === PAIRS.length;

  const flip = (card: Card) => {
    if (locked || done) return;
    if (open.includes(card.key) || matched.includes(card.pairId)) return;
    const next = [...open, card.key];
    setOpen(next);
    if (next.length < 2) return;
    const [a, b] = next.map((k) => deck.find((c) => c.key === k)!);
    if (a.pairId === b.pairId) {
      const total = matchedCount + 1;
      setMatched((m) => [...m, a.pairId]);
      setOpen([]);
      setMsg(total === PAIRS.length ? "All four matched — every one a Legacy story." : `Matched! ${total} of 4 pairs.`);
      if (total === PAIRS.length) {
        onXp(awardXp("pairs", 16));
        if (identity) void submitGame(identity.identity_id, "pairs");
      }
    } else {
      setMsg("Not a pair — try again.");
      setLocked(true);
      setTimeout(() => {
        setOpen([]);
        setLocked(false);
      }, 700);
    }
  };

  const restart = () => {
    setDeck(shuffledDeck());
    setOpen([]);
    setMatched([]);
    setLocked(false);
    setMsg("Tap two cards: an athlete and their moment.");
    setRound((r) => r + 1);
  };

  return (
    <div data-testid="game-pairs" key={round}>
      <p className="font-display text-lg font-semibold">Pairs — match the medallist to the moment</p>
      <div className="fz-pairs mt-4">
        {deck.map((card) => {
          const isOpen = open.includes(card.key);
          const isDone = matched.includes(card.pairId);
          return (
            <button
              key={card.key}
              type="button"
              disabled={isDone}
              onClick={() => flip(card)}
              data-testid={`pairs-card-${card.key}`}
              aria-label={isOpen || isDone ? card.label : "Hidden card"}
              className={cn("fz-pair", (isOpen || isDone) && "open", isDone && "done")}
            >
              {isOpen || isDone ? card.label : "?"}
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-sm text-muted-foreground" role="status" data-testid="pairs-msg">
        {msg}
      </p>
      <button
        type="button"
        onClick={restart}
        className="mt-2 rounded-full border border-border px-4 py-2 text-sm font-bold hover:border-foreground/50"
        data-testid="pairs-restart"
      >
        Shuffle &amp; restart
      </button>
    </div>
  );
}
