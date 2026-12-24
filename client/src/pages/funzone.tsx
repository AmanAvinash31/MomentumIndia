import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowUpDown, Award, Check, Flame, ListOrdered, Medal, Share2, Sparkles, Target, Trophy, UserSearch, Zap,
} from "lucide-react";
import { addDaysIso } from "@shared/events-directory";
import { todayIst, formatIstDate } from "@shared/time-ist";
import { buckets, fanQuestion, phase, type CoveredEvent } from "@shared/coverage";
import { INDIA_STATES_AND_UTS } from "@shared/india-cities";
import { loadMergedAthletes } from "@/data/athletes-all-loader";
import { athleteFallbackImg } from "@/data";
import {
  blitzDeck,
  buildArcadeAthleteOptions,
  cleanName,
  combo,
  dealBlindRankFive,
  mysteryFor,
  rankFor,
  rankProgress,
  ranks,
  searchArcadeAthletes,
  showdown,
  type ArcadeAthleteOption,
  type BlindRankAthlete,
  type BlindRankPack,
} from "@/data/arcade";
import { getVisitorId } from "@/lib/visitor-id";
import { useCalendar } from "./live-hub";
import "./funzone.css";

type ArcadeMode = "higher" | "blind5" | "blitz" | "picks" | "mystery";
type Daily = { date: string; used: number; done: boolean; won: boolean; guesses: string[] };
type Profile = {
  xp: number;
  streak: number;
  last: string;
  best: number;
  pickStreak?: number;
  pickedEvents?: string[];
  daily?: Daily;
};
type Save = (change: Partial<Profile>, points?: number, played?: boolean) => void;
type SavedPlayer = { nickname: string; state: string };

interface LeaderboardEntry {
  rank: number;
  nickname: string;
  state: string;
  xp: number;
  rank_label: string;
  streak: number;
  best_streak: number;
  updated_at: string;
  is_me?: boolean;
}

interface LeaderboardPayload {
  leaderboard: LeaderboardEntry[];
  total_players: number;
  me: LeaderboardEntry | null;
}

const PROFILE_KEY = "mi.funzone.v1";
const PLAYER_KEY = "mi.funzone.player.v1";

function readProfile(): Profile {
  const initial: Profile = { xp: 0, streak: 0, last: "", best: 0, pickStreak: 0, pickedEvents: [] };
  try {
    return { ...initial, ...JSON.parse(localStorage.getItem(PROFILE_KEY) || "{}") };
  } catch {
    return initial;
  }
}

function readSavedPlayer(): SavedPlayer {
  try {
    const parsed = JSON.parse(localStorage.getItem(PLAYER_KEY) || "{}");
    return {
      nickname: typeof parsed.nickname === "string" ? parsed.nickname : "",
      state: typeof parsed.state === "string" ? parsed.state : "",
    };
  } catch {
    return { nickname: "", state: "" };
  }
}

function Share({ text, label = "Share Result" }: { text: string; label?: string }) {
  const [message, setMessage] = useState("");
  const card = text + "\nhttps://themomentumindia.com/funzone";
  const waHref = `https://wa.me/?text=${encodeURIComponent(card)}`;
  const xHref = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent("https://themomentumindia.com/funzone")}`;

  return (
    <div className="fz-share-box">
      <a href={waHref} target="_blank" rel="noopener noreferrer" className="fz-share-btn is-wa">
        WhatsApp
      </a>
      <a href={xHref} target="_blank" rel="noopener noreferrer" className="fz-share-btn is-x">
        Post on X
      </a>
      <button
        type="button"
        className="fz-main fz-share-copy"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(card);
            setMessage("Copied!");
            setTimeout(() => setMessage(""), 2500);
          } catch {
            setMessage("Select and copy below");
          }
        }}
      >
        <Share2 className="h-4 w-4" aria-hidden="true" />
        {message || label}
      </button>
      {message.startsWith("Select") && (
        <textarea value={card} readOnly onFocus={(e) => e.target.select()} />
      )}
    </div>
  );
}

function formatStatValue(val: number, finalVal: number): string {
  const hasDecimal = Math.round(finalVal * 100) % 100 !== 0;
  if (hasDecimal) return val.toFixed(2);
  return Math.round(val).toLocaleString("en-IN");
}

/* 1. HIGHER OR LOWER (VS SHOWDOWN) */
function Higher({ profile, save }: { profile: Profile; save: Save }) {
  const [round, setRound] = useState(() => showdown());
  const [score, setScore] = useState(0);
  const [result, setResult] = useState<boolean | null>(null);
  const [revealVal, setRevealVal] = useState<number>(0);
  const { metric, a, b } = round;

  useEffect(() => {
    if (result === null) {
      setRevealVal(0);
      return;
    }
    const startMs = performance.now();
    const duration = 420;
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - startMs) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setRevealVal(b.value * eased);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [result, b.value]);

  useEffect(() => {
    if (result !== true) return;
    const id = setTimeout(() => {
      setRound(showdown(metric));
      setResult(null);
    }, 1300);
    return () => clearTimeout(id);
  }, [result, metric]);

  function answer(higher: boolean) {
    if (result !== null) return;
    const ok = b.value > a.value === higher;
    setResult(ok);
    const nextScore = ok ? score + 1 : score;
    if (ok) setScore(nextScore);
    const xpGain = ok ? (nextScore >= 3 ? 15 : 10) : 0;
    save({ best: Math.max(profile.best, nextScore) }, xpGain, true);
  }

  return (
    <section
      className={`fz-panel fz-tone-higher${result === true ? " fz-flash-ok" : result === false ? " fz-flash-bad" : ""}`}
      data-testid="arcade-higher-lower"
    >
      <div className="fz-split">
        <span className="kicker">VS Showdown · 1-Tap Stat Duel</span>
        <div className="fz-stat-pills">
          <span className="fz-vs-streak" data-hot={score >= 2}>
            <Flame className="h-3.5 w-3.5" aria-hidden="true" />
            <b key={score} className="fz-pop">{score} Win Streak</b>
          </span>
          <span className="fz-vs-best">Best {profile.best}</span>
        </div>
      </div>

      <h2>Higher or Lower</h2>
      <p className="fz-metric-label">{metric}</p>

      <div className="fz-vs-stage">
        {[a, b].map((card, i) => {
          const isChallenger = i === 1;
          const cardState =
            isChallenger && result !== null ? (result ? " is-ok" : " is-bad") : "";
          const fallbackImg = athleteFallbackImg(card.slug || card.name, card.sport || "Athletics");
          const shownValue = isChallenger
            ? result === null
              ? "?"
              : formatStatValue(revealVal, b.value)
            : formatStatValue(a.value, a.value);
          return (
            <div key={`${card.name}-${i}`} className={`fz-vs-card${cardState}`}>
              <div className="fz-vs-media">
                <img
                  src={card.photo || fallbackImg}
                  alt={card.name}
                  onError={(e) => {
                    if (e.currentTarget.getAttribute("src") !== fallbackImg) {
                      e.currentTarget.src = fallbackImg;
                    }
                  }}
                />
                <div className="fz-vs-scrim" />
                {card.sport && <span className="fz-vs-sport">{card.sport}</span>}
                <span className="fz-vs-corner">{isChallenger ? "CHALLENGER" : "TARGET"}</span>
              </div>
              <div className="fz-vs-body">
                <p>{card.name}</p>
                <div className="fz-vs-stat">
                  <strong className={isChallenger && result !== null ? "is-revealed" : ""}>
                    {shownValue}
                  </strong>
                  {card.unit && !(isChallenger && result === null) && <small>{card.unit}</small>}
                </div>
              </div>
            </div>
          );
        })}
        <div className="fz-vs-badge" aria-hidden="true">VS</div>
      </div>

      {result === null ? (
        <div className="fz-vs-controls">
          <h3>
            Is <span>{b.name}</span> higher or lower than {a.name} ({formatStatValue(a.value, a.value)})?
          </h3>
          <div className="fz-vs-btns">
            <button type="button" className="fz-tap-higher" onClick={() => answer(true)}>
              ↑ Higher
            </button>
            <button type="button" className="fz-tap-lower" onClick={() => answer(false)}>
              ↓ Lower
            </button>
          </div>
        </div>
      ) : (
        <div role="status" className={`fz-result-banner ${result ? "is-ok" : "is-bad"}`}>
          <div>
            <h3>
              {result
                ? `Spot on! +${score >= 3 ? 15 : 10} XP · Streak ${score}`
                : `Run over · ${score} Win Streak`}
            </h3>
            <p>
              {b.name}: {formatStatValue(b.value, b.value)} {b.unit || ""} vs {a.name}: {formatStatValue(a.value, a.value)} {a.unit || ""}
            </p>
          </div>
          <div className="fz-actions">
            {result ? (
              <button
                type="button"
                className="fz-main"
                onClick={() => {
                  setRound(showdown(metric));
                  setResult(null);
                }}
              >
                Next Duel →
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="fz-main"
                  onClick={() => {
                    setRound(showdown(metric));
                    setScore(0);
                    setResult(null);
                  }}
                >
                  Play Again
                </button>
                {score > 0 && (
                  <Share text={`Higher or Lower · India Sports Arcade\n🔥 ${score} win streak (Best: ${profile.best})`} />
                )}
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

/* 2. BLIND RANK 5 (INDIA SPORTS EDITION) */
const PACK_OPTIONS: { id: BlindRankPack; label: string }[] = [
  { id: "all", label: "All-India Mix" },
  { id: "olympic", label: "Olympic & Para" },
  { id: "cricket_chess", label: "Cricket & Chess" },
  { id: "icons", label: "All-Time Icons" },
];

function BlindRank5({ profile, save }: { profile: Profile; save: Save }) {
  const [pack, setPack] = useState<BlindRankPack>("all");
  const [deck, setDeck] = useState<BlindRankAthlete[]>(() => dealBlindRankFive("all"));
  const [slots, setSlots] = useState<(BlindRankAthlete | null)[]>([null, null, null, null, null]);
  const [step, setStep] = useState(0);
  const [awarded, setAwarded] = useState(false);

  const done = step >= 5 && slots.every(Boolean);
  const current = !done ? deck[step] : null;

  function startNewDeal(nextPack: BlindRankPack = pack) {
    setPack(nextPack);
    setDeck(dealBlindRankFive(nextPack));
    setSlots([null, null, null, null, null]);
    setStep(0);
    setAwarded(false);
  }

  function placeAt(slotIndex: number) {
    if (!current || slots[slotIndex] !== null) return;
    const nextSlots = [...slots];
    nextSlots[slotIndex] = current;
    const nextStep = step + 1;
    setSlots(nextSlots);
    setStep(nextStep);
    if (nextStep === 5 && !awarded) {
      setAwarded(true);
      save({}, 35, true);
    }
  }

  const shareText = done
    ? [
        "🇮🇳 My Blind Rank 5 (India Sports Edition):",
        ...slots.map((a, i) => `${["🥇", "🥈", "🥉", "4️⃣", "5️⃣"][i]} #${i + 1} ${a?.name} (${a?.sport})`),
        `Rank: ${rankFor(profile.xp)}`,
      ].join("\n")
    : "";

  return (
    <section className="fz-panel fz-tone-blind5" data-testid="arcade-blind-rank-5">
      <div className="fz-split">
        <span className="kicker">Blind Rank 5 · India Sports Edition</span>
        <span className="fz-blind-counter">{done ? "5 / 5 Locked · +35 XP" : `Card ${step + 1} of 5`}</span>
      </div>

      <h2>Blind Rank 5</h2>
      <p className="fz-metric-label">
        Five Indian sporting icons dealt one by one. Tap a rank slot <strong>#1–#5</strong> without knowing who comes next!
      </p>

      <div className="fz-pack-row" role="group" aria-label="Choose athlete deck">
        {PACK_OPTIONS.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`fz-pack-pill${pack === p.id ? " is-active" : ""}`}
            onClick={() => startNewDeal(p.id)}
          >
            {p.label}
          </button>
        ))}
        <button type="button" className="fz-pack-pill is-reset" onClick={() => startNewDeal(pack)}>
          New Deal ↻
        </button>
      </div>

      <div className="fz-blind-grid">
        {!done && current ? (
          <div className="fz-dealt-card" data-testid="blind5-current-card">
            <span className="fz-dealt-pill">DEALT #{step + 1} OF 5</span>
            <div className="fz-dealt-photo">
              <img
                src={current.photo}
                alt={current.name}
                onError={(e) => {
                  const fb = athleteFallbackImg(current.slug, current.sport);
                  if (e.currentTarget.getAttribute("src") !== fb) e.currentTarget.src = fb;
                }}
              />
              <span className="fz-vs-sport">{current.sport}</span>
            </div>
            <div className="fz-dealt-info">
              <h3>{current.name}</h3>
              <p>{current.honour}</p>
              <small>Tap an open slot (#1–#5) to lock {current.name}</small>
            </div>
          </div>
        ) : (
          <div className="fz-finish is-win fz-blind-done">
            <span className="kicker">Ranking Complete · +35 XP Earned</span>
            <h3>Your India Top 5 Is Locked!</h3>
            <p>Share your blind ranking on WhatsApp or X and challenge friends to beat it.</p>
            <Share text={shareText} label="Copy Share Card" />
            <div className="fz-actions">
              <button type="button" className="fz-main" onClick={() => startNewDeal(pack)}>
                Deal 5 New Icons
              </button>
            </div>
          </div>
        )}

        <ol className="fz-rank-slots" aria-label="Rank slots 1 to 5">
          {slots.map((filled, idx) => (
            <li key={idx}>
              <button
                type="button"
                disabled={filled !== null || done}
                onClick={() => placeAt(idx)}
                className={`fz-rank-slot${filled ? " is-filled" : " is-open"}`}
                data-testid={`blind5-slot-${idx + 1}`}
              >
                <span className={`fz-slot-num is-pos-${idx + 1}`}>#{idx + 1}</span>
                {filled ? (
                  <>
                    <img
                      src={filled.photo}
                      alt=""
                      onError={(e) => {
                        const fb = athleteFallbackImg(filled.slug, filled.sport);
                        if (e.currentTarget.getAttribute("src") !== fb) e.currentTarget.src = fb;
                      }}
                    />
                    <div className="fz-slot-meta">
                      <strong>{filled.name}</strong>
                      <small>{filled.sport}</small>
                    </div>
                    <Check className="fz-slot-check h-4 w-4" aria-hidden="true" />
                  </>
                ) : (
                  <span className="fz-slot-prompt">
                    Tap to place {current ? current.name : ""} at #{idx + 1}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* 3. RAPID FIRE 60S BLITZ */
function Blitz({ save, profile }: { save: Save; profile: Profile }) {
  const [deck, setDeck] = useState(blitzDeck);
  const [end, setEnd] = useState(0);
  const [left, setLeft] = useState(60);
  const [hits, setHits] = useState(0);
  const [chain, setChain] = useState(0);
  const [earned, setEarned] = useState(0);
  const [picked, setPicked] = useState<{ choice: string; ok: boolean } | null>(null);
  const [last, setLast] = useState<{ text: string; ok: boolean } | null>(null);
  const locked = useRef(false);

  useEffect(() => {
    if (!end) return;
    const id = setInterval(() => {
      const n = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(n);
      if (!n) {
        clearInterval(id);
        save({}, 0, true);
      }
    }, 150);
    return () => clearInterval(id);
  }, [end]);

  function start() {
    setLeft(60);
    setEnd(Date.now() + 60000);
    setDeck(blitzDeck());
    setHits(0);
    setChain(0);
    setEarned(0);
    setPicked(null);
    setLast(null);
    locked.current = false;
  }

  const q = deck[0];
  const mult = combo(chain);

  function answer(choice: string) {
    if (Date.now() >= end || locked.current) return;
    locked.current = true;
    const correct = choice === q.answer;
    const next = correct ? chain + 1 : 0;
    const points = correct ? 5 * combo(next) : 0;
    setPicked({ choice, ok: correct });
    setLast({ text: correct ? `Correct · +${points} XP` : `Answer · ${q.answer}`, ok: correct });
    setChain(next);
    setEarned((e) => e + points);
    setHits((h) => h + Number(correct));
    if (correct) save({}, points, true);
    window.setTimeout(() => {
      setDeck((d) => (d.length === 1 ? blitzDeck() : d.slice(1)));
      setPicked(null);
      locked.current = false;
    }, 260);
  }

  return (
    <section
      className={`fz-panel fz-tone-blitz${last?.ok === true ? " fz-flash-ok" : last?.ok === false ? " fz-flash-bad" : ""}`}
      data-testid="arcade-rapid-fire"
    >
      <div className="fz-split">
        <span className="kicker">60-Second Blitz · Combo Multiplier</span>
        <b>{earned} XP</b>
      </div>
      {!end ? (
        <>
          <h2>Rapid Fire 60s Blitz</h2>
          <p>
            One minute across Indian sport. Tap answers fast to ignite <strong>2×</strong>, <strong>3×</strong>, and{" "}
            <strong>5×</strong> combo flames.
          </p>
          <button type="button" className="fz-main" onClick={start} data-testid="blitz-start">
            Start 60s Blitz ⚡
          </button>
        </>
      ) : left ? (
        <>
          <div className="fz-timer" data-urgent={left <= 15}>
            <span style={{ width: (left / 60) * 100 + "%" }} />
          </div>
          <div className="fz-split">
            <strong className="fz-blitz-clock">
              {left}s left · {q.sport}
            </strong>
            <b className="fz-combo-pill" data-hot={mult >= 2}>
              {mult >= 2 ? "🔥".repeat(mult >= 5 ? 3 : mult >= 3 ? 2 : 1) + " " : ""}
              {chain} streak · {mult}× XP
            </b>
          </div>
          <h3>{q.q}</h3>
          <div className="fz-choices">
            {q.options.map((s) => {
              const cls =
                picked && picked.choice === s
                  ? picked.ok
                    ? "is-choice-ok"
                    : "is-choice-bad"
                  : picked && !picked.ok && s === q.answer
                    ? "is-choice-ok"
                    : "";
              return (
                <button type="button" key={s} className={cls} onClick={() => answer(s)}>
                  {s}
                </button>
              );
            })}
          </div>
          {last && (
            <p aria-live="polite" className={last.ok ? "fz-status-ok" : "fz-status-bad"}>
              {last.text}
            </p>
          )}
        </>
      ) : (
        <>
          <div className="fz-rank">
            <small>BLITZ · TIME UP</small>
            <h2>{rankFor(profile.xp)}</h2>
            <p>
              {hits} correct · {earned} XP earned
            </p>
          </div>
          <div className="fz-actions">
            <button type="button" className="fz-main" onClick={start}>
              Play Again
            </button>
            <Share
              text={
                "Rapid Fire Blitz · " +
                rankFor(profile.xp) +
                "\n⚡ " +
                hits +
                " correct in 60s · " +
                earned +
                " XP"
              }
            />
          </div>
        </>
      )}
    </section>
  );
}

/* 4. LIVE TOURNAMENT PICK'EM */
type VoteTally = { counts: number[]; choice: string | null };

function LivePickemCard({
  event,
  onPickRecorded,
}: {
  event: CoveredEvent;
  onPickRecorded: (eventId: string) => void;
}) {
  const { question, options } = fanQuestion(event);
  const [visitor] = useState(() => getVisitorId() || crypto.randomUUID());
  const endpoint = "/api/fan-vote/" + encodeURIComponent(event.event_id);
  const key = [endpoint, visitor];
  const client = useQueryClient();

  async function request(choice?: string): Promise<VoteTally> {
    const res = await fetch(endpoint, {
      method: "POST",
      body: JSON.stringify({ visitor, choice }),
      headers: { "Content-Type": "application/json" },
    });
    if (!res.ok) throw new Error("Could not load poll");
    return res.json();
  }

  const { data, isError } = useQuery({
    queryKey: key,
    queryFn: () => request(),
    refetchInterval: 15000,
    retry: 1,
  });

  const vote = useMutation({
    mutationFn: request,
    onSuccess: (t) => {
      client.setQueryData(key, t);
      onPickRecorded(event.event_id);
    },
  });

  const total = data?.counts.reduce((a, b) => a + b, 0) || 0;

  return (
    <div className="fz-pickem-card">
      <div className="fz-pickem-head">
        <span>{event.sport} · {event.city || event.state_or_union_territory || "India"}</span>
        <small>{total} crowd {total === 1 ? "pick" : "picks"}</small>
      </div>
      <h3>{question}</h3>
      <div className="fz-pickem-options">
        {options.map((name, i) => {
          const cnt = data?.counts[i] ?? 0;
          const percent = data && total ? Math.round((100 * cnt) / total) : 0;
          const picked = data?.choice === name;
          return (
            <button
              key={name}
              type="button"
              disabled={vote.isPending}
              aria-pressed={picked}
              onClick={() => vote.mutate(name)}
              className={`fz-pick-btn${picked ? " is-picked" : ""}`}
            >
              <span className="fz-pick-bar" style={{ width: `${percent}%` }} aria-hidden="true" />
              <span className="fz-pick-content">
                <strong>
                  {picked && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
                  {name}
                </strong>
                <b>{data && total ? `${percent}%` : "Tap"}</b>
              </span>
            </button>
          );
        })}
      </div>
      <small aria-live="polite" className="fz-pickem-foot">
        {isError || vote.isError
          ? "Live vote unavailable — try again."
          : !data
            ? "Syncing live crowd split…"
            : data.choice
              ? `Pick locked: ${data.choice} · +10 XP on first pick`
              : "Tap a winner card to lock your pick"}
      </small>
    </div>
  );
}

function Picks({ date, profile, save }: { date: string; profile: Profile; save: Save }) {
  const { data, isError } = useCalendar();
  const [selected, setSelected] = useState(() =>
    typeof location !== "undefined" ? new URLSearchParams(location.search).get("event") : null,
  );
  const { live, next } = buckets(data?.events || [], date);
  const events = [...live, ...next];
  const e = events.find((x) => x.event_id === selected) || events[0];
  const pickStreak = profile.pickStreak ?? 0;

  function onPickRecorded(eventId: string) {
    const picked = new Set(profile.pickedEvents ?? []);
    if (!picked.has(eventId)) {
      picked.add(eventId);
      save(
        {
          pickStreak: pickStreak + 1,
          pickedEvents: [...picked].slice(-50),
        },
        10,
        true,
      );
    }
  }

  return (
    <section className="fz-panel fz-tone-picks" data-testid="arcade-live-pickem">
      <div className="fz-split">
        <span className="kicker">Live Tournament Pick’em · /live Events</span>
        <div className="fz-stat-pills">
          <span className="fz-vs-streak" data-hot={pickStreak >= 1}>
            <Target className="h-3.5 w-3.5" aria-hidden="true" />
            <b>{pickStreak} Pick Streak</b>
          </span>
          <span className="fz-vs-best">{events.length} active</span>
        </div>
      </div>
      <h2>Live Tournament Pick’em</h2>

      {e ? (
        <>
          <div className="fz-event-pills" role="tablist" aria-label="Active live tournaments">
            {events.map((row) => {
              const p = phase(row, date);
              const active = row.event_id === e.event_id;
              return (
                <button
                  key={row.event_id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelected(row.event_id)}
                  className={`fz-event-pill${active ? " is-active" : ""}`}
                >
                  <span className={`fz-ep-dot ${p === "ongoing" ? "is-live" : "is-next"}`} />
                  <span>{row.event_name}</span>
                </button>
              );
            })}
          </div>
          <LivePickemCard event={e} key={e.event_id} onPickRecorded={onPickRecorded} />
        </>
      ) : (
        <p>{isError ? "Couldn’t load active tournaments right now." : data ? "No open live tournaments right now." : "Loading live slate…"}</p>
      )}
      <a className="fz-link" href="/live">
        Open full Live &amp; Trending Hub →
      </a>
    </section>
  );
}

/* 5. DAILY BONUS: WHO AM I? (COMPACT MODE) */
function Mystery({
  date,
  profile,
  save,
  athletes,
}: {
  date: string;
  profile: Profile;
  save: Save;
  athletes: ArcadeAthleteOption[];
}) {
  const star = mysteryFor(date);
  const daily: Daily =
    profile.daily?.date === date
      ? profile.daily
      : { date, used: 1, won: false, done: false, guesses: [] };
  const [guess, setGuess] = useState("");
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(0);
  const [note, setNote] = useState("");
  const [flash, setFlash] = useState<"ok" | "bad" | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  const points = (6 - daily.used) * 20;
  const clueLabel = daily.done
    ? daily.won
      ? `Solved on Clue ${daily.used} of 5 · +${points} XP`
      : `Clue 5 of 5 · 0 XP`
    : `Clue ${daily.used} of 5 · ${points} XP`;

  const suggestions = useMemo(
    () => searchArcadeAthletes(athletes, guess, 8),
    [athletes, guess],
  );

  useEffect(() => {
    setHighlightIdx(0);
  }, [guess]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  function triggerFlash(kind: "ok" | "bad") {
    setFlash(null);
    requestAnimationFrame(() => setFlash(kind));
  }

  function pickOption(opt: ArcadeAthleteOption) {
    setGuess(opt.name);
    setSelectedSlug(opt.slug);
    setDropdownOpen(false);
    setNote("");
  }

  function turn(skip: boolean, forcedOption?: ArcadeAthleteOption) {
    const rawName = forcedOption?.name ?? guess;
    const slugGuess = forcedOption?.slug ?? selectedSlug;
    const s = cleanName(rawName);
    if (!skip && (!s || daily.guesses.includes(s))) {
      setNote("Try a different athlete name.");
      triggerFlash("bad");
      return;
    }
    const won =
      !skip &&
      (slugGuess === star.slug ||
        s === cleanName(star.name) ||
        s === cleanName(star.slug));
    const done = won || daily.used === 5;
    save(
      {
        daily: {
          date,
          done,
          won,
          used: daily.used + Number(!done),
          guesses: skip ? daily.guesses : [...daily.guesses, s],
        },
      },
      won ? points : 0,
      done,
    );
    triggerFlash(won ? "ok" : "bad");
    setNote(skip ? "" : won ? `Spot on! +${points} XP` : "Not quite — next clue unlocked.");
    setGuess("");
    setSelectedSlug(null);
    setDropdownOpen(false);
  }

  const grid =
    "🟨".repeat(daily.used - 1) +
    (daily.won ? "🟩" : "🟥") +
    "⬜".repeat(5 - daily.used);

  return (
    <section
      className={`fz-panel fz-tone-mystery fz-panel-compact${flash === "ok" ? " fz-flash-ok" : flash === "bad" ? " fz-flash-bad" : ""}`}
      data-testid="arcade-daily-mystery"
    >
      <div className="fz-split">
        <span className="kicker">Daily Bonus · {formatIstDate(date)}</span>
        <span className="fz-clue-meter" data-testid="mystery-clue-meter">
          <span className="fz-clue-pips" aria-hidden="true">
            {[1, 2, 3, 4, 5].map((n) => (
              <i
                key={n}
                className={
                  n < daily.used
                    ? "is-used"
                    : n === daily.used
                      ? daily.done && daily.won
                        ? "is-won"
                        : "is-current"
                      : ""
                }
              />
            ))}
          </span>
          <b>{clueLabel}</b>
        </span>
      </div>

      <h2>Daily Bonus: Who Am I?</h2>

      <ol className="fz-clues">
        {star.clues.map((clue, i) => (
          <li key={i} data-open={i < daily.used}>
            <small>
              0{i + 1} / {["Sport", "State", "Milestone", "Medal", "Signature stat"][i]}
            </small>
            {i < daily.used ? <strong>{clue}</strong> : <span aria-label="Locked">••••</span>}
          </li>
        ))}
      </ol>

      {daily.done ? (
        <div className={`fz-finish${daily.won ? " is-win" : ""}`}>
          <h3>
            {daily.won ? "Correct! " : "The answer was "}
            <a href={"/athletes/" + star.slug}>{star.name}</a>
          </h3>
          <p>{grid} · New star at midnight IST</p>
          <Share
            text={
              "Who Am I? · " +
              date +
              "\n" +
              grid +
              "\n" +
              (daily.won ? points : 0) +
              " XP · " +
              profile.streak +
              " day streak"
            }
          />
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (dropdownOpen && suggestions[highlightIdx] && !selectedSlug) {
              const chosen = suggestions[highlightIdx];
              turn(false, chosen);
              return;
            }
            turn(false);
          }}
        >
          <div className="fz-ac-wrap" ref={boxRef}>
            <input
              aria-label="Search athlete name"
              aria-autocomplete="list"
              aria-expanded={dropdownOpen && suggestions.length > 0}
              aria-controls="fz-athlete-listbox"
              role="combobox"
              placeholder="Search athlete DB (e.g., pragg, sindhu, neeraj)…"
              value={guess}
              onFocus={() => setDropdownOpen(true)}
              onChange={(e) => {
                setGuess(e.target.value);
                setSelectedSlug(null);
                setDropdownOpen(true);
              }}
              onKeyDown={(e) => {
                if (!dropdownOpen || suggestions.length === 0) return;
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setHighlightIdx((i) => (i + 1) % suggestions.length);
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setHighlightIdx((i) => (i - 1 + suggestions.length) % suggestions.length);
                } else if (e.key === "Escape") {
                  setDropdownOpen(false);
                }
              }}
              autoComplete="off"
              data-testid="mystery-autocomplete-input"
            />
            {dropdownOpen && suggestions.length > 0 && (
              <ul
                id="fz-athlete-listbox"
                role="listbox"
                className="fz-ac-list"
                data-testid="mystery-autocomplete-list"
              >
                {suggestions.map((opt, idx) => (
                  <li
                    key={opt.slug}
                    role="option"
                    aria-selected={idx === highlightIdx}
                    className={idx === highlightIdx ? "is-active" : ""}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      pickOption(opt);
                    }}
                  >
                    <span className="fz-ac-name">{opt.name}</span>
                    <span className="fz-ac-sport">{opt.sport}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="fz-actions">
            <button type="submit" className="fz-main" disabled={!guess.trim()}>
              Guess Athlete
            </button>
            <button type="button" onClick={() => turn(true)}>
              {daily.used === 5 ? "Reveal answer" : "Next clue · −20 XP"}
            </button>
          </div>
          <small role="status" className={flash === "bad" ? "fz-status-bad" : ""}>
            {note || "Search any Indian athlete in our DB — never lose on spelling."}
          </small>
        </form>
      )}
    </section>
  );
}

function LeaderboardCard({
  profile,
  streak,
}: {
  profile: Profile;
  streak: number;
}) {
  const visitorId = useMemo(() => getVisitorId(), []);
  const savedPlayer = useMemo(() => readSavedPlayer(), []);
  const [nickname, setNickname] = useState(savedPlayer.nickname);
  const [state, setState] = useState(savedPlayer.state || "Maharashtra");
  const [savedHandle, setSavedHandle] = useState<SavedPlayer | null>(
    savedPlayer.nickname && savedPlayer.state ? savedPlayer : null,
  );
  const [statusMsg, setStatusMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const client = useQueryClient();

  const { data, isLoading } = useQuery<LeaderboardPayload>({
    queryKey: ["/api/funzone/leaderboard", visitorId],
    queryFn: async () => {
      const qs = visitorId ? `?visitor_id=${encodeURIComponent(visitorId)}` : "";
      const res = await fetch(`/api/funzone/leaderboard${qs}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load leaderboard");
      return res.json();
    },
    staleTime: 20_000,
  });

  const submitScore = useMutation({
    mutationFn: async (payload: { nickname: string; state: string }) => {
      if (!visitorId) throw new Error("Browser storage is required to verify your session.");
      const res = await fetch("/api/funzone/leaderboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          visitor_id: visitorId,
          nickname: payload.nickname,
          state: payload.state,
          xp: profile.xp,
          streak,
          best_streak: profile.best,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || json?.message || "Could not save score");
      return json as LeaderboardPayload;
    },
    onSuccess: (nextData, vars) => {
      client.setQueryData(["/api/funzone/leaderboard", visitorId], nextData);
      const nextSaved = { nickname: vars.nickname.trim(), state: vars.state };
      setSavedHandle(nextSaved);
      try {
        localStorage.setItem(PLAYER_KEY, JSON.stringify(nextSaved));
      } catch {}
      setStatusMsg({ kind: "ok", text: `Saved ${profile.xp} XP to Top Fans board!` });
    },
    onError: (err: unknown) => {
      setStatusMsg({
        kind: "err",
        text: err instanceof Error ? err.message : "Could not save score right now.",
      });
    },
  });

  const rows = data?.leaderboard ?? [];
  const needsSync = Boolean(data?.me && profile.xp > data.me.xp);

  return (
    <section className="fz-board-card" aria-labelledby="fz-board-title" data-testid="funzone-leaderboard">
      <div className="fz-board-head">
        <div>
          <span className="kicker">D1 Live Top Fans · No Login</span>
          <h2 id="fz-board-title">
            <Trophy className="h-5 w-5 text-[#fbbf24]" aria-hidden="true" />
            Top 10 Sports Arcade Fans
          </h2>
        </div>
        <span className="fz-board-count">
          {(data?.total_players ?? rows.length).toLocaleString("en-IN")} ranked fans
        </span>
      </div>

      <form
        className="fz-board-form"
        onSubmit={(e) => {
          e.preventDefault();
          setStatusMsg(null);
          submitScore.mutate({ nickname: nickname.trim(), state });
        }}
      >
        <div className="fz-board-inputs">
          <input
            type="text"
            maxLength={24}
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="Nickname (2–24 chars)"
            aria-label="Your arcade nickname"
            data-testid="leaderboard-nickname"
          />
          <select
            value={state}
            onChange={(e) => setState(e.target.value)}
            aria-label="Your state or Union Territory"
            data-testid="leaderboard-state"
          >
            {INDIA_STATES_AND_UTS.map((s) => (
              <option key={s.name} value={s.name}>
                {s.name}
              </option>
            ))}
            <option value="Outside India">Outside India</option>
          </select>
          <button
            type="submit"
            disabled={submitScore.isPending || nickname.trim().length < 2}
            className="fz-main"
            data-testid="leaderboard-submit"
          >
            {submitScore.isPending
              ? "Saving…"
              : savedHandle
                ? needsSync
                  ? `Sync ${profile.xp} XP`
                  : "Update Board"
                : `Post ${profile.xp} XP`}
          </button>
        </div>
        <div className="fz-board-hint">
          {statusMsg ? (
            <small className={statusMsg.kind === "ok" ? "fz-status-ok" : "fz-status-bad"}>
              {statusMsg.text}
            </small>
          ) : (
            <small>
              Optional · No email or password required. Play locally in your browser or post your XP to the live Top 10.
            </small>
          )}
        </div>
      </form>

      {isLoading ? (
        <p className="fz-board-empty">Loading live leaderboard…</p>
      ) : rows.length === 0 ? (
        <p className="fz-board-empty">
          No scores posted yet — claim the #1 spot on today’s Top Fans Leaderboard!
        </p>
      ) : (
        <ol className="fz-board-list">
          {rows.map((row) => (
            <li
              key={`${row.rank}-${row.nickname}`}
              className={`fz-board-row${row.is_me ? " is-me" : ""}${row.rank <= 3 ? ` is-top-${row.rank}` : ""}`}
            >
              <span className="fz-board-pos">
                {row.rank <= 3 ? <Medal className="h-4 w-4" aria-hidden="true" /> : `#${row.rank}`}
              </span>
              <div className="fz-board-who">
                <strong>
                  {row.nickname}
                  {row.is_me && <span className="fz-me-badge">You</span>}
                </strong>
                <span>
                  {row.state} · {row.rank_label}
                </span>
              </div>
              <div className="fz-board-score">
                {row.streak > 0 && (
                  <span className="fz-mini-flame" title={`${row.streak} day streak`}>
                    🔥 {row.streak}d
                  </span>
                )}
                <b>{row.xp.toLocaleString("en-IN")} XP</b>
              </div>
            </li>
          ))}
        </ol>
      )}

      {data?.me && data.me.rank > 10 && (
        <div className="fz-board-mine">
          Your current rank: <strong>#{data.me.rank}</strong> · {data.me.nickname} ({data.me.state}) ·{" "}
          <b>{data.me.xp.toLocaleString("en-IN")} XP</b>
        </div>
      )}
    </section>
  );
}

const GAMES: {
  id: ArcadeMode;
  num: string;
  label: string;
  hint: string;
  tone: string;
  badge?: string;
  Icon: typeof ArrowUpDown;
}[] = [
  {
    id: "higher",
    num: "01",
    label: "Higher or Lower",
    hint: "VS Showdown · 1-tap duel",
    tone: "higher",
    Icon: ArrowUpDown,
  },
  {
    id: "blind5",
    num: "02",
    label: "Blind Rank 5",
    hint: "India Sports Edition",
    tone: "blind5",
    Icon: ListOrdered,
  },
  {
    id: "blitz",
    num: "03",
    label: "Rapid Fire",
    hint: "60s blitz · 2×/3×/5×",
    tone: "blitz",
    Icon: Zap,
  },
  {
    id: "picks",
    num: "04",
    label: "Live Pick’em",
    hint: "/live winner cards",
    tone: "picks",
    Icon: Flame,
  },
  {
    id: "mystery",
    num: "05",
    label: "Who Am I?",
    hint: "Daily Bonus · +100 XP",
    tone: "mystery",
    badge: "DAILY BONUS",
    Icon: UserSearch,
  },
];

export default function Funzone() {
  const [tab, setTab] = useState<ArcadeMode>(() =>
    typeof location !== "undefined" && location.search.includes("event=") ? "picks" : "higher",
  );
  const [date, setDate] = useState(() => todayIst());
  const [profile, setProfile] = useState(readProfile);
  const [offline, setOffline] = useState(false);
  const [athletes, setAthletes] = useState<ArcadeAthleteOption[]>(() => buildArcadeAthleteOptions());

  useEffect(() => {
    const tick = setInterval(() => setDate(todayIst()), 5000);
    const sync = () => setProfile(readProfile());
    window.addEventListener("storage", sync);
    loadMergedAthletes()
      .then((merged) => {
        setAthletes(
          buildArcadeAthleteOptions(
            merged.map((a) => ({
              slug: a.slug,
              name: a.name,
              sport: a.sport,
              photo: a.img || null,
              isTeam: a.isTeam,
              site_slug: a.roster?.site_slug || undefined,
            })),
          ),
        );
      })
      .catch(() => {});
    return () => {
      clearInterval(tick);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const streak =
    profile.last === date || profile.last === addDaysIso(date, -1) ? profile.streak : 0;

  const save: Save = (change, points = 0, played = false) => {
    const current = offline ? profile : readProfile();
    const next = { ...current, ...change, xp: current.xp + points };
    if (played && current.last !== date) {
      next.last = date;
      next.streak = current.last === addDaysIso(date, -1) ? current.streak + 1 : 1;
    }
    setProfile(next);
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(next));
    } catch {
      setOffline(true);
    }
  };

  const progress = rankProgress(profile.xp);

  return (
    <div className="mi-arcade">
      <div className="fz-shell">
        <header className="fz-hero-hud">
          <div className="fz-hero-title">
            <p className="kicker">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              1-Tap India Sports Arcade
            </p>
            <h1>Funzone</h1>
          </div>

          <div className="fz-hud-stats">
            <div className="fz-streak-pill" data-active={streak > 0} data-testid="funzone-streak-badge">
              <Flame className="h-4 w-4" aria-hidden="true" />
              <span>{streak > 0 ? `${streak}d Streak` : "Start Streak"}</span>
            </div>

            <div className="fz-xp-box" data-testid="funzone-xp-progress">
              <div className="fz-xp-top">
                <span className="fz-rank-badge">
                  <Award className="h-3.5 w-3.5" aria-hidden="true" />
                  {progress.currentRank}
                </span>
                <b>{profile.xp.toLocaleString("en-IN")} XP</b>
              </div>
              <div
                className="fz-xp-track"
                role="progressbar"
                aria-valuenow={progress.pct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="XP progress to next rank"
              >
                <span style={{ width: `${progress.pct}%` }} />
              </div>
              <div className="fz-xp-tiers">
                {ranks.map((r, i) => (
                  <span key={r} className={i <= progress.idx ? "is-unlocked" : ""}>
                    {i <= progress.idx && <Check className="h-2.5 w-2.5" aria-hidden="true" />}
                    {r}
                  </span>
                ))}
              </div>
              <small className="fz-xp-caption">
                {progress.nextRank
                  ? `${progress.xpToNext} XP to ${progress.nextRank}`
                  : "Top Rank Unlocked · Olympian"}
              </small>
            </div>
          </div>
        </header>

        {offline && <p className="fz-offline-note">Storage is off. Progress lasts for this session.</p>}

        <div className="fz-layout">
          <aside aria-label="Arcade games">
            {GAMES.map(({ id, num, label, hint, tone, badge, Icon }) => (
              <button
                key={id}
                type="button"
                className={`fz-tab fz-tab--${tone}`}
                aria-pressed={tab === id}
                onClick={() => setTab(id)}
                data-testid={`funzone-tab-${tone}`}
              >
                <span className="fz-tab-icon" aria-hidden="true">
                  <Icon className="h-5 w-5" />
                </span>
                <div className="fz-tab-meta">
                  <span className="fz-tab-num">
                    {num}
                    {badge && <em className="fz-tab-badge">{badge}</em>}
                  </span>
                  <strong>{label}</strong>
                  <small>{hint}</small>
                </div>
              </button>
            ))}
            <a className="fz-link" href="/live">
              Explore active /live events →
            </a>
          </aside>

          <div className="fz-stage">
            {tab === "higher" ? (
              <Higher profile={profile} save={save} />
            ) : tab === "blind5" ? (
              <BlindRank5 profile={profile} save={save} />
            ) : tab === "blitz" ? (
              <Blitz profile={profile} save={save} />
            ) : tab === "picks" ? (
              <Picks date={date} profile={profile} save={save} />
            ) : (
              <Mystery key={date} date={date} profile={profile} save={save} athletes={athletes} />
            )}

            <LeaderboardCard profile={profile} streak={streak} />
          </div>
        </div>
      </div>
    </div>
  );
}
