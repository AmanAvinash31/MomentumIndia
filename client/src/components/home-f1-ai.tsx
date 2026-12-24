/* ================================================================== */
/* Homepage v20 — AI modules (v1.4.88).                               */
/* Ported from the approved f1-inspired-homepage-preview (v3).        */
/*                                                                    */
/* HARD RULES (Aman, standing): every AI feature is grounded ONLY in */
/* the site's verified data (directory, ARTICLES, PEOPLE, medal      */
/* totals). Ask Momentum answers ONLY from that dataset and refuses  */
/* to guess — never a prediction, win probability or medal forecast.  */
/* AI-generated text is labelled. No invented scores, dates, results  */
/* or quotes.                                                          */
/* ================================================================== */

import { useMemo, useState } from "react";
import { Link } from "wouter";
import { ARTICLES, PEOPLE, personMedals } from "@/data";
import type { DirectoryPageEvent } from "@/components/events/events-types";
import { eventDateLine } from "@/components/events/events-directory";
import { apiRequest } from "@/lib/queryClient";
import { IDENTITY_KEY } from "@/components/fan-zone/fan-api";

/* ------------------------------------------------------------------ */
/* shared helpers                                                      */
/* ------------------------------------------------------------------ */

type Article = (typeof ARTICLES)[number];

function titleCase(s: string): string {
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

function shortDate(iso: string): string {
  const d = new Date(iso + "T00:00:00+05:30");
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
}

function sortedArticles(): Article[] {
  return [...ARTICLES].map((a, i) => ({ a, i })).sort((x, y) =>
    y.a.date.localeCompare(x.a.date) || y.i - x.i,
  ).map(({ a }) => a);
}

/** The story's sport, by keyword on slug + title (mirrors the
    sportLabelFor rule in home.tsx — the content.json `g` field is a
    section tag, not a sport, so it is not used here). */
function storySport(a: Article): string {
  const t = `${a.slug} ${a.title}`.toLowerCase();
  if (t.includes("cricket") || t.includes("mushtaq") || t.includes("u19") || t.includes("ranji")) return "Cricket";
  if (t.includes("football") || t.includes("saff") || t.includes("iwl") || t.includes("ifl")) return "Football";
  if (t.includes("badminton") || t.includes("lakshya") || t.includes("sindhu") || t.includes("satwik") || t.includes("chirag")) return "Badminton";
  if (t.includes("hockey") || t.includes("asian champions trophy")) return "Hockey";
  if (t.includes("boxing")) return "Boxing";
  if (t.includes("shooting") || t.includes("bhaker") || t.includes("issf")) return "Shooting";
  if (t.includes("archery") || t.includes("sheetal")) return "Archery";
  if (t.includes("weightlift") || t.includes("mirabai")) return "Weightlifting";
  if (t.includes("kabaddi")) return "Kabaddi";
  if (t.includes("table tennis")) return "Table Tennis";
  if (t.includes("tennis")) return "Tennis";
  if (t.includes("chess")) return "Chess";
  if (t.includes("athlet") || t.includes("javelin") || t.includes("marathon") || t.includes("steeplechase") || t.includes("sprinter")) return "Athletics";
  if (t.includes("wrestl")) return "Wrestling";
  if (t.includes("golf")) return "Golf";
  if (t.includes("swim")) return "Swimming";
  if (t.includes("squash")) return "Squash";
  if (t.includes("triathlon") || t.includes("ironman")) return "Triathlon";
  if (t.includes("snooker")) return "Snooker";
  return "";
}

const PICKER_SPORTS = ["All", "Badminton", "Cricket", "Hockey", "Shooting", "Athletics"] as const;
export type PickerSport = (typeof PICKER_SPORTS)[number];

/* ------------------------------------------------------------------ */
/* For you — client-side filter over the real directory, PEOPLE and    */
/* ARTICLES. The membership form re-orders this picker.                */
/* ------------------------------------------------------------------ */

export function ForYou({ events, today, sport, onSportChange }: {
  events: DirectoryPageEvent[] | undefined;
  today: string;
  sport: PickerSport;
  onSportChange: (s: PickerSport) => void;
}) {
  const cols = useMemo(() => {
    const list = events ?? [];
    const matchSport = (s: string) => sport === "All" || s.toLowerCase() === sport.toLowerCase();
    const evs = list
      .filter((e) => (e.end_date ?? "") >= today && matchSport(e.sport))
      .sort((a, b) => (a.start_date ?? "").localeCompare(b.start_date ?? "") || a.event_name.localeCompare(b.event_name))
      .slice(0, 3);
    const athletes = [...PEOPLE]
      .filter((p) => matchSport(p.sport))
      .sort((a, b) => {
        const ma = personMedals(a); const mb = personMedals(b);
        return (mb.G + mb.S + mb.B) - (ma.G + ma.S + ma.B) || a.name.localeCompare(b.name);
      })
      .slice(0, 3);
    const latestSix = sortedArticles().slice(0, 6);
    const stories = latestSix.filter((a) => matchSport(storySport(a))).slice(0, 3);
    return { evs, athletes, stories, latestSix };
  }, [events, today, sport]);

  return (
    <section className="f1-block mi-reveal" id="for-you" aria-label="For you">
      <div className="f1-wrap">
        <div className="f1-sec-head">
          <div>
            <p className="f1-kicker"><span className="f1-slash" />For you <span className="f1-ai-tag">Curated by AI</span></p>
            <h2 className="f1-h2">Your India, <em>your sport.</em></h2>
          </div>
        </div>
        <div className="f1-foryou-picker" role="group" aria-label="Pick a sport">
          {PICKER_SPORTS.map((s) => (
            <button key={s} type="button" aria-pressed={sport === s} onClick={() => onSportChange(s)}>{s}</button>
          ))}
        </div>
        <div className="f1-foryou-grid">
          <div className="f1-glass f1-foryou-col">
            <h3>Events</h3>
            {cols.evs.length === 0 ? (
              <p className="f1-foryou-note">No upcoming {sport === "All" ? "" : `${sport} `}events in the directory right now.</p>
            ) : (
              <ul>
                {cols.evs.map((e) => (
                  <li key={e.event_id}>
                    <Link href={`/events/${e.event_id}`}>{e.event_name}</Link>
                    <span className="f1-fy-meta">{eventDateLine(e, today)} · {e.city}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="f1-glass f1-foryou-col">
            <h3>Athletes &amp; names in form</h3>
            {cols.athletes.length === 0 ? (
              <p className="f1-foryou-note">No athlete profile in this sport yet. <Link href="/athletes">Browse all athletes →</Link></p>
            ) : (
              <ul>
                {cols.athletes.map((p) => {
                  const m = personMedals(p);
                  return (
                    <li key={p.slug}>
                      <Link href={`/athletes/${p.slug}`}>{p.name}</Link>
                      <span className="f1-fy-meta">{p.sport} · {m.G + m.S + m.B} medals ({m.G}G {m.S}S {m.B}B)</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <div className="f1-glass f1-foryou-col">
            <h3>Stories</h3>
            {cols.stories.length === 0 ? (
              <p className="f1-foryou-note">No {sport === "All" ? "" : `${sport} `}story in the latest six Desk stories — the Desk covers it when it happens. <Link href="/news">All the latest news →</Link></p>
            ) : (
              <ul>
                {cols.stories.map((a) => (
                  <li key={a.slug}>
                    <Link href={`/news/${a.slug}`}>{a.title}</Link>
                    <span className="f1-fy-meta">{shortDate(a.date)} · {storySport(a)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Play teaser — the Fan Zone games, compact, on the homepage. The    */
/* full games live in Fan Zone (v1.4.78); this is the teaser only.    */
/* No fabricated percentages anywhere.                                 */
/* ------------------------------------------------------------------ */

export function PlayTeaser() {
  const [who, setWho] = useState<string | null>(null);
  const [quiz, setQuiz] = useState<string | null>(null);
  const [higher, setHigher] = useState<"asian" | "cwg" | null>(null);
  const [predict, setPredict] = useState<string | null>(null);
  const [fantasy, setFantasy] = useState<string[]>([]);

  const toggleFantasy = (name: string) =>
    setFantasy((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : prev.length >= 5 ? prev : [...prev, name],
    );

  return (
    <section className="f1-block mi-reveal" id="play" aria-label="Play — Fan Zone games teaser">
      <div className="f1-wrap">
        <div className="f1-sec-head">
          <div>
            <p className="f1-kicker"><span className="f1-slash" />Play</p>
            <h2 className="f1-h2">Test yourself, <em>fan.</em></h2>
          </div>
          <Link href="/fan-zone" className="f1-sec-link">Fan Zone →</Link>
        </div>
        <div className="f1-play-grid">
          <div className="f1-glass f1-game">
            <span className="f1-game-tag">Who Am I?</span>
            <h3>Guess the athlete</h3>
            <p className="f1-clue">Tokyo gold, Paris silver — javelin. Who am I?</p>
            <div className="f1-game-opts">
              {["Manu Bhaker", "Neeraj Chopra", "Mirabai Chanu"].map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={who === name}
                  disabled={who === "Neeraj Chopra"}
                  className={who === name ? (name === "Neeraj Chopra" ? "f1-correct" : "f1-wrong") : ""}
                  onClick={() => setWho(name)}
                >
                  {name}
                </button>
              ))}
            </div>
            {who === "Neeraj Chopra" && <p className="f1-game-verdict">Correct — Neeraj Chopra.</p>}
            {who && who !== "Neeraj Chopra" && <p className="f1-game-verdict f1-miss">Not that one — try again.</p>}
            <Link href="/fan-zone" className="f1-game-cta">Play the full game →</Link>
          </div>

          <div className="f1-glass f1-game">
            <span className="f1-game-tag">Quiz of the day</span>
            <h3>One question, one answer</h3>
            <p className="f1-clue">Who scored in all three matches of the hockey Centenary Series against New Zealand?</p>
            <div className="f1-game-opts">
              {["Sanjay", "Rishabh Pant", "Lakshya Sen"].map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={quiz === name}
                  disabled={quiz === "Sanjay"}
                  className={quiz === name ? (name === "Sanjay" ? "f1-correct" : "f1-wrong") : ""}
                  onClick={() => setQuiz(name)}
                >
                  {name}
                </button>
              ))}
            </div>
            {quiz === "Sanjay" && <p className="f1-game-verdict">Correct — Sanjay, in all three matches.</p>}
            {quiz && quiz !== "Sanjay" && <p className="f1-game-verdict f1-miss">Not that one — try again.</p>}
            <Link href="/fan-zone" className="f1-game-cta">More trivia →</Link>
          </div>

          <div className="f1-glass f1-game">
            <span className="f1-game-tag">Higher or Lower</span>
            <h3>Which total is bigger?</h3>
            <p>India&apos;s Asian Games medal total, or its Commonwealth Games total?</p>
            <div className="f1-game-opts">
              <button type="button" aria-pressed={higher === "asian"} disabled={higher !== null} className={higher === "asian" ? "f1-correct" : ""} onClick={() => setHigher("asian")}>Asian Games</button>
              <button type="button" aria-pressed={higher === "cwg"} disabled={higher !== null} className={higher === "cwg" ? "f1-wrong" : ""} onClick={() => setHigher("cwg")}>Commonwealth Games</button>
            </div>
            {higher && (
              <p className={higher === "asian" ? "f1-game-verdict" : "f1-game-verdict f1-miss"}>
                {higher === "asian" ? "Correct — Asian Games 864 vs Commonwealth Games 602." : "Not quite — Asian Games 864 vs Commonwealth Games 602."}
              </p>
            )}
            <Link href="/fan-zone" className="f1-game-cta">Play Higher or Lower →</Link>
          </div>

          <div className="f1-glass f1-game">
            <span className="f1-game-tag">Predictor</span>
            <h3>Wellington Test, day 5</h3>
            <p>Who takes the final day? No percentages, no odds — just your call.</p>
            <div className="f1-game-opts">
              {["India win", "Draw", "New Zealand win"].map((choice) => (
                <button key={choice} type="button" aria-pressed={predict === choice} disabled={predict !== null} className={predict === choice ? "f1-correct" : ""} onClick={() => setPredict(choice)}>{choice}</button>
              ))}
            </div>
            {predict && <p className="f1-game-verdict">Your pick is in for this session: {predict}.</p>}
            <Link href="/fan-zone" className="f1-game-cta">Full predictor in Fan Zone →</Link>
          </div>

          <div className="f1-glass f1-game f1-game-wide">
            <span className="f1-game-tag">Build your five · Fantasy teaser</span>
            <h3>Pick your five Indian stars</h3>
            <p>Choose up to five — your captain is picked in Fan Zone. Session only; nothing is saved until you join.</p>
            <div className="f1-fantasy-picks">
              {["Neeraj Chopra", "P. V. Sindhu", "Manu Bhaker", "Mirabai Chanu", "Lakshya Sen"].map((name) => (
                <button key={name} type="button" aria-pressed={fantasy.includes(name)} onClick={() => toggleFantasy(name)}>{name}</button>
              ))}
            </div>
            <p className="f1-game-note">{fantasy.length} of 5 picked{fantasy.length === 5 ? " — your five is set. Pick a captain in Fan Zone." : "."}</p>
            <Link href="/fan-zone" className="f1-game-cta">Build your team in Fan Zone →</Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Start here — beginner hub + membership (Name + Email, no accounts, */
/* no passwords). The Fan Zone identity flow is reused exactly:       */
/* POST /api/fan/identity, then POST /api/fan/identity/favourite,    */
/* stored under mi_fan_identity. On success it re-orders For you.    */
/* ------------------------------------------------------------------ */

export function StartHere({ onSportChosen }: { onSportChosen: (s: PickerSport) => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [sport, setSport] = useState<PickerSport>("All");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ name: string; sport: PickerSport } | null>(null);

  const submit = async () => {
    setErr(null);
    if (!name.trim()) { setErr("Tell us your name."); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setErr("That email doesn't look right — check it and try again."); return; }
    setBusy(true);
    try {
      const res = await apiRequest("POST", "/api/fan/identity", { name: name.trim(), email: email.trim() });
      if (!res.ok) throw new Error(`identity ${res.status}`);
      const data = await res.json() as { identity_id?: string };
      if (!data.identity_id) throw new Error("no identity_id");
      try { window.localStorage.setItem(IDENTITY_KEY, data.identity_id); } catch {}
      if (sport !== "All") {
        const fav = await apiRequest("POST", "/api/fan/identity/favourite", { identity_id: data.identity_id, sport });
        if (!fav.ok) throw new Error(`favourite ${fav.status}`);
      }
      setDone({ name: name.trim(), sport });
      onSportChosen(sport);
    } catch {
      setErr("Couldn't save — check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="f1-block mi-reveal" id="start-here" aria-label="Start here">
      <div className="f1-wrap">
        <div className="f1-sec-head">
          <div>
            <p className="f1-kicker"><span className="f1-slash" />Start here</p>
            <h2 className="f1-h2">New to Indian sport? <em>Start here.</em></h2>
          </div>
        </div>
        <div className="f1-start-grid">
          <div className="f1-glass f1-start-panel">
            <h3>How it all <em>works</em></h3>
            <p>India&apos;s medal story runs through three Games. Here is the count, verified:</p>
            <div className="f1-start-facts">
              <span className="f1-sf"><b>41</b>Olympic medals</span>
              <span className="f1-sf"><b>864</b>Asian Games medals</span>
              <span className="f1-sf"><b>602</b>Commonwealth Games medals</span>
            </div>
            <p className="f1-glossary"><b>What is a repechage?</b> A second-chance round: athletes who lose early get another route to a medal — common in wrestling, judo and rowing.</p>
            <div className="f1-start-links">
              <Link href="/legacy" className="f1-btn f1-btn-ghost">Medal totals</Link>
              <Link href="/legacy" className="f1-btn f1-btn-ghost">The legacy</Link>
              <Link href="/events" className="f1-btn f1-btn-ghost">Find an event</Link>
            </div>
          </div>
          <div className="f1-glass f1-start-panel">
            <h3>Follow a sport, <em>follow an athlete</em></h3>
            {done ? (
              <p className="f1-member-done"><b>Welcome, {done.name}.</b> You&apos;re following {done.sport === "All" ? "all sports" : done.sport} — your For you picks above are re-ordered around it. <Link href="#for-you">See your For you →</Link></p>
            ) : (
              <>
                <p>Your name and email, nothing more — no accounts, no passwords. We&apos;ll keep your picks and your sport with you.</p>
                <form className="f1-member-form" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
                  <label htmlFor="f1-member-name">Name</label>
                  <input id="f1-member-name" type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="name" />
                  <label htmlFor="f1-member-email">Email</label>
                  <input id="f1-member-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
                  <label htmlFor="f1-member-sport">Favourite sport</label>
                  <select id="f1-member-sport" value={sport} onChange={(e) => setSport(e.target.value as PickerSport)}>
                    {PICKER_SPORTS.map((s) => <option key={s} value={s}>{s === "All" ? "All sports" : s}</option>)}
                  </select>
                  {err && <p className="f1-form-err" role="alert">{err}</p>}
                  <button type="submit" className="f1-btn f1-btn-solid" disabled={busy}>{busy ? "Saving…" : "Join — it's free"}</button>
                </form>
                <p className="f1-member-note">Joining re-orders the For you picker above around your sport.</p>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* AI Desk — Ask Momentum (client-side matcher over the verified      */
/* dataset) + smart search (natural-language filter over the real     */
/* directory and Desk stories). The header search is untouched.       */
/* ------------------------------------------------------------------ */

interface AskAnswer { text: string; source: string; href?: string }

const PREDICTION_RE = /\b(predict|prediction|forecast|future|will win|who will|will india|will neeraj|next gold|medal forecast)\b/i;

export function askAnswer(question: string, events: DirectoryPageEvent[] | undefined, today: string): AskAnswer | null {
  const q = question.toLowerCase().trim();
  if (!q) return null;
  // Predictions and the future are always refused — never guessed.
  if (PREDICTION_RE.test(q)) return null;

  const has = (...words: string[]) => words.some((w) => q.includes(w));

  if (has("how many medals", "medal total", "total medals", "how many medal", "medal tally", "tally")) {
    return { text: "India has won <b>1,507 medals</b> across the three Games — <b>41</b> Olympic, <b>864</b> Asian Games and <b>602</b> Commonwealth Games.", source: "Verified data · Medal totals", href: "/legacy" };
  }
  if (has("olympic")) {
    return { text: "India has won <b>41 Olympic medals</b>, including Neeraj Chopra's javelin gold at Tokyo 2020 and Manu Bhaker's two bronzes at Paris 2024.", source: "Verified data · Medal totals", href: "/legacy" };
  }
  if (has("asian games", "asian")) {
    return { text: "India has won <b>864 Asian Games medals</b> — 57.3% of the 1,507 total. The latest edition is Aichi-Nagoya 2026.", source: "Verified data · Medal totals", href: "/legacy" };
  }
  if (has("commonwealth", "cwg")) {
    return { text: "India has won <b>602 Commonwealth Games medals</b> — 39.9% of the 1,507 total. The latest edition is Glasgow 2026 (39 medals).", source: "Verified data · Medal totals", href: "/legacy" };
  }
  if (has("near miss", "fourth place", "fourth", "what if")) {
    return { text: "India has <b>155 fourth-place finishes</b> across the Games. Count them and the total becomes <b>1,662</b> — the What-If figure, led by Milkha Singh (Rome 1960) and P. T. Usha (Los Angeles 1984).", source: "Verified data · Near misses", href: "/legacy" };
  }
  if (has("syed modi", "syed")) {
    const e = (events ?? []).find((ev) => ev.event_name.toLowerCase().includes("syed modi"));
    if (e) return { text: `The <b>Syed Modi India International</b> (badminton) runs <b>${eventDateLine(e, today)}</b> at ${e.venue ?? e.city}, ${e.city}.`, source: "Verified data · Events directory", href: `/events/${e.event_id}` };
  }
  if (has("tata steel", "25k", "world 25k")) {
    const e = (events ?? []).find((ev) => ev.event_name.toLowerCase().includes("tata steel"));
    if (e) return { text: `The <b>Tata Steel World 25K</b> (road running) is on <b>${eventDateLine(e, today)}</b> in ${e.city}.`, source: "Verified data · Events directory", href: `/events/${e.event_id}` };
  }
  if (has("wellington", "test", "pant", "rahul", "gill", "new zealand")) {
    return { text: "India declared on <b>720 for 9</b> in the Wellington Test — the highest Test total ever made on New Zealand soil. Pant 128, Rahul 136, Gill 98; New Zealand 368 &amp; 119/2, following on, trail by 233.", source: "Verified data · Desk story, 22 Nov 2026", href: "/news/india-declare-720-9-wellington-day-4-pant-sena-2026" };
  }
  if (has("hong kong", "lakshya")) {
    return { text: "Lakshya Sen's <b>13-match winning run</b> ended in the Hong Kong Open semi-final, losing to Denmark's Anders Antonsen 21–13, 21–13.", source: "Verified data · Desk story, 21 Nov 2026", href: "/news/lakshya-sen-loses-antonsen-hong-kong-open-semi-final-2026" };
  }
  if (has("hockey", "centenary")) {
    return { text: "India won the <b>hockey Centenary Series 1–0</b> in New Zealand — the decider in Auckland finished 2–2, and Sanjay scored in all three matches.", source: "Verified data · Desk story, 22 Nov 2026", href: "/news/india-win-hockey-centenary-series-new-zealand-2026" };
  }
  if (has("jamshed", "smat", "railways", "saurashtra")) {
    return { text: "<b>Jamshed Alam</b> took four wickets in four balls on his Twenty20 debut as Railways beat Saurashtra by 29 runs in round five of the Syed Mushtaq Ali Trophy.", source: "Verified data · Desk story, 22 Nov 2026", href: "/news/jamshed-alam-four-in-four-railways-smat-round-5-2026" };
  }
  if (has("neeraj", "chopra", "javelin")) {
    return { text: "<b>Neeraj Chopra</b> has <b>5 gold and 2 silver</b> medals — Olympic gold at Tokyo 2020, silver at Paris 2024, and the 2023 World Championships title.", source: "Verified data · Athlete record", href: "/athletes/neeraj-chopra" };
  }
  if (has("sindhu")) {
    return { text: "<b>P. V. Sindhu</b> won Olympic silver at Rio 2016 and bronze at Tokyo 2020, and is the 2019 World Champion.", source: "Verified data · Athlete record", href: "/athletes/pv-sindhu" };
  }
  if (has("manu", "bhaker")) {
    return { text: "<b>Manu Bhaker</b> has <b>4 gold, 3 silver and 2 bronze</b> medals — including two bronzes at Paris 2024.", source: "Verified data · Athlete record", href: "/athletes/manu-bhaker" };
  }
  if (has("mirabai", "chanu")) {
    return { text: "<b>Mirabai Chanu</b> won Olympic silver at Tokyo 2020 and Commonwealth golds in 2018, 2022 and 2026.", source: "Verified data · Athlete record", href: "/athletes/mirabai-chanu" };
  }
  if (has("on now", "what's on", "what is on", "happening", "today")) {
    const onNow = (events ?? []).filter((e) => e.live_status === "ongoing");
    if (onNow.length === 0) return { text: "Nothing is on right now in the directory — the next events are in the Follow India carousel above.", source: "Verified data · Events directory", href: "/events" };
    return { text: `<b>${onNow.length} event${onNow.length === 1 ? " is" : "s are"} on now</b>: ${onNow.slice(0, 3).map((e) => e.event_name).join("; ")}.`, source: "Verified data · Events directory", href: "/events" };
  }
  if (has("next major", "what's next", "what is next", "next event")) {
    const next = (events ?? []).filter((e) => (e.end_date ?? "") >= today).sort((a, b) => (a.start_date ?? "").localeCompare(b.start_date ?? ""))[0];
    if (next) return { text: `The next major is the <b>${next.event_name}</b> — ${eventDateLine(next, today)} in ${next.city}.`, source: "Verified data · Events directory", href: `/events/${next.event_id}` };
  }
  if (has("event", "events", "calendar", "how many")) {
    const sports = new Set((events ?? []).map((e) => e.sport.toLowerCase()));
    return { text: `The directory holds <b>${(events ?? []).length} verified events</b> for 2026–27 across <b>${sports.size} sports</b>.`, source: "Verified data · Events directory", href: "/events" };
  }
  // Latest-story fallback: a story whose title/dek shares a word.
  const words = q.split(/[^a-z0-9]+/).filter((w) => w.length > 3);
  for (const a of sortedArticles()) {
    const hay = `${a.title} ${a.dek ?? ""}`.toLowerCase();
    if (words.some((w) => hay.includes(w))) {
      return { text: `<b>${a.title}</b> — ${a.dek ?? ""}`, source: `Verified data · Desk story, ${shortDate(a.date)}`, href: `/news/${a.slug}` };
    }
  }
  return null;
}

const ASK_CHIPS = [
  "Who is Neeraj Chopra?",
  "What's on now?",
  "When is Syed Modi?",
  "How many medals has India won?",
  "What happened in Hong Kong?",
];

const REFUSAL = "I can only answer from Momentum India's verified data — medals, events, athletes and Desk stories — and there's no verified answer to that. I won't guess. Try a medal total, an event, an athlete, or a recent result.";

function AiAsk({ events, today }: { events: DirectoryPageEvent[] | undefined; today: string }) {
  const [input, setInput] = useState("");
  const [log, setLog] = useState<{ q: string; a: AskAnswer | null }[]>([]);
  const ask = (question: string) => {
    const q = question.trim();
    if (!q) return;
    setLog((prev) => [...prev.slice(-5), { q, a: askAnswer(q, events, today) }]);
    setInput("");
  };
  return (
    <div className="f1-glass f1-ai-panel">
      <span className="f1-ai-label">AI · Answers only from verified data</span>
      <h3>Ask <em>Momentum</em></h3>
      <p className="f1-ai-sub">Ask about a medal total, an event, an athlete, or a recent result. If the verified data doesn&apos;t have the answer, I&apos;ll say so — I never guess, and I never predict.</p>
      <div className="f1-ask-log" aria-live="polite">
        {log.length === 0 && <p className="f1-ask-msg f1-a">Try one of the questions below — or ask your own.</p>}
        {log.map((m, i) => (
          <div key={i} style={{ display: "contents" }}>
            <p className="f1-ask-msg f1-q">{m.q}</p>
            {m.a ? (
              <p className="f1-ask-msg f1-a">
                <span dangerouslySetInnerHTML={{ __html: m.a.text }} />{" "}
                {m.a.href && <Link href={m.a.href}>Read more →</Link>}
                <span className="f1-ask-src">{m.a.source}</span>
              </p>
            ) : (
              <p className="f1-ask-msg f1-a">{REFUSAL}</p>
            )}
          </div>
        ))}
      </div>
      <div className="f1-ask-row">
        <input type="text" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") ask(input); }} placeholder="Ask about Indian sport…" aria-label="Ask Momentum" />
        <button type="button" className="f1-btn f1-btn-solid" onClick={() => ask(input)}>Ask</button>
      </div>
      <div className="f1-ask-chips">
        {ASK_CHIPS.map((c) => (
          <button key={c} type="button" onClick={() => ask(c)}>{c}</button>
        ))}
      </div>
    </div>
  );
}

/* ------------------------- smart search ------------------------- */

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const SPORT_WORDS = ["badminton", "cricket", "hockey", "shooting", "athletics", "football", "tennis", "kabaddi", "wrestling", "boxing", "weightlifting", "archery", "swimming", "table tennis", "squash", "golf", "chess", "handball", "volleyball", "basketball", "triathlon", "snooker", "rowing", "cycling", "gymnastics", "judo", "fencing", "skating", "motorsport"];

function smartSearch(query: string, events: DirectoryPageEvent[] | undefined, today: string) {
  const q = query.toLowerCase().trim();
  if (!q) return { events: [] as DirectoryPageEvent[], stories: [] as Article[] };
  const month = MONTHS.find((m) => q.includes(m));
  const monthNum = month ? MONTHS.indexOf(month) + 1 : null;
  const sport = SPORT_WORDS.find((s) => q.includes(s));
  const women = q.includes("women") || q.includes("women's") || q.includes("girls");
  const cities = new Set((events ?? []).map((e) => e.city.toLowerCase()));
  const city = [...cities].find((c) => c && q.includes(c));
  const tokens = q.split(/[^a-z0-9]+/).filter((t) => t.length > 2 && !MONTHS.includes(t) && !SPORT_WORDS.includes(t) && t !== "events" && t !== "event");

  const evHits = (events ?? [])
    .filter((e) => {
      if (sport && !e.sport.toLowerCase().includes(sport)) return false;
      // v1.4.161: a dateless row has no month, so it never matches a
      // month pick ("" slices to 0, which no month equals).
      if (monthNum && Number((e.start_date ?? "").slice(5, 7)) !== monthNum && Number((e.end_date ?? "").slice(5, 7)) !== monthNum) return false;
      if (women && !(e.gender_category || "").toLowerCase().includes("women") && !(e.gender_category || "").toLowerCase().includes("female") && !e.event_name.toLowerCase().includes("women") && !e.event_name.toLowerCase().includes("girls")) return false;
      if (city && e.city.toLowerCase() !== city) return false;
      return true;
    })
    .map((e) => {
      const hay = `${e.event_name} ${e.sport} ${e.city} ${e.venue ?? ""}`.toLowerCase();
      const score = tokens.reduce((n, t) => n + (hay.includes(t) ? 1 : 0), 0);
      return { e, score };
    })
    .filter(({ score }) => tokens.length === 0 || score > 0)
    // v1.4.161: a dateless row sorts as "" (it carries no date to order by).
    .sort((a, b) => b.score - a.score || (a.e.start_date ?? "").localeCompare(b.e.start_date ?? ""))
    .slice(0, 4)
    .map(({ e }) => e);

  const storyHits = sortedArticles()
    .map((a) => {
      const hay = `${a.title} ${a.dek ?? ""}`.toLowerCase();
      const score = tokens.reduce((n, t) => n + (hay.includes(t) ? 1 : 0), 0) + (sport && storySport(a).toLowerCase().includes(sport) ? 1 : 0);
      return { a, score };
    })
    .filter(({ score }) => score > 0)
    .slice(0, 2)
    .map(({ a }) => a);

  return { events: evHits, stories: storyHits };
}

const SEARCH_CHIPS = ["Badminton events in November", "Cricket in Vadodara", "Events in December", "Women's hockey"];

function AiSearch({ events, today }: { events: DirectoryPageEvent[] | undefined; today: string }) {
  const [input, setInput] = useState("");
  const [ran, setRan] = useState(false);
  const results = useMemo(() => (ran ? smartSearch(input, events, today) : { events: [], stories: [] }), [ran, input, events, today]);
  const total = results.events.length + results.stories.length;
  return (
    <div className="f1-glass f1-ai-panel">
      <span className="f1-ai-label">AI · Smart search</span>
      <h3>Search in <em>plain words</em></h3>
      <p className="f1-ai-sub">Type a sport, a month, a city — or all three. It filters the real directory and the Desk stories, nothing else.</p>
      <div className="f1-ask-row">
        <input type="text" value={input} onChange={(e) => { setInput(e.target.value); setRan(false); }} onKeyDown={(e) => { if (e.key === "Enter") setRan(true); }} placeholder="Badminton events in November…" aria-label="Smart search" />
        <button type="button" className="f1-btn f1-btn-solid" onClick={() => setRan(true)}>Search</button>
      </div>
      <div className="f1-ask-chips">
        {SEARCH_CHIPS.map((c) => (
          <button key={c} type="button" onClick={() => { setInput(c); setRan(true); }}>{c}</button>
        ))}
      </div>
      {ran && (
        <div className="f1-search-results" aria-live="polite">
          {total === 0 && <p className="f1-search-empty">Nothing in the directory or the Desk stories matches that. Try a sport, a month or a city — or browse the <Link href="/events">full calendar</Link>.</p>}
          {results.events.map((e) => (
            <Link key={e.event_id} href={`/events/${e.event_id}`} className="f1-search-hit">
              <b>{e.event_name}</b><span>{eventDateLine(e, today)} · {e.city}</span>
            </Link>
          ))}
          {results.stories.map((a) => (
            <Link key={a.slug} href={`/news/${a.slug}`} className="f1-search-hit">
              <b>{a.title}</b><span>Desk · {shortDate(a.date)}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function AiDesk({ events, today }: { events: DirectoryPageEvent[] | undefined; today: string }) {
  return (
    <section className="f1-block mi-reveal" id="ai-desk" aria-label="AI Desk">
      <div className="f1-wrap">
        <div className="f1-sec-head">
          <div>
            <p className="f1-kicker"><span className="f1-slash" />AI Desk <span className="f1-ai-tag">Curated by AI</span></p>
            <h2 className="f1-h2">Ask. Search. <em>Find it.</em></h2>
          </div>
        </div>
        <div className="f1-ai-grid">
          <AiAsk events={events} today={today} />
          <AiSearch events={events} today={today} />
        </div>
      </div>
    </section>
  );
}
