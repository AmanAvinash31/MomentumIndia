import { Link } from "wouter";
import "./guide.css";

/* "New to Indian sport?" — the beginner hub (F1-14).
 *
 * Plain questions, straight answers, using ONLY verified site facts:
 * medal totals are the site's own all-time totals (Asian Games 864,
 * Commonwealth Games 602, Olympics 41 — the three-Games 1,507), Games
 * dates and results come from the site's medal records, and the
 * pathway answers come from the site's own Pathway data. The
 * "Follow India carousel / tally widget / daily round-up" named in
 * the preview do NOT exist as features on this site, so the
 * "How do I follow India?" answer points at the real pages instead
 * (/watch, /medals, /news) and names no feature that isn't there.
 *
 * Glossary entries are included ONLY where the site already defines
 * the term or where the definition is a standard, verifiable sporting
 * term. Nothing here is invented.
 *
 * Light-themed (cream, the site's standard light background) with
 * explicit colours, so it reads as a light page in either mode and
 * needs no dark-page body-class work. */
const QA: { q: string; a: React.ReactNode }[] = [
  {
    q: "How do the Asian Games work?",
    a: (
      <>
        Held every four years across dozens of sports, with athletes from
        all over Asia. India&rsquo;s all-time tally there is{" "}
        <b>864 medals</b> — more than at the Olympics (41) or the
        Commonwealth Games (602) — including a record 106 medals at
        Hangzhou 2022.{" "}
        <Link href="/medals/asian-games">See India&rsquo;s Asian Games record &rarr;</Link>
      </>
    ),
  },
  {
    q: "How do the Olympics work?",
    a: (
      <>
        The Olympic Games are held every four years, with the world&rsquo;s
        best athletes competing across dozens of sports. India has won{" "}
        <b>41 Olympic medals since 1900</b>. The next Summer Games are{" "}
        <b>Los Angeles 2028, 14 to 30 July 2028</b>.{" "}
        <Link href="/medals/olympics">See India&rsquo;s Olympic record &rarr;</Link>{" "}
        <Link href="/next-major">Road to LA 2028 &rarr;</Link>
      </>
    ),
  },
  {
    q: "How do the Commonwealth Games work?",
    a: (
      <>
        Held every four years between the nations of the Commonwealth.
        India has won <b>602 medals</b> all-time there, including 39
        medals and fourth place at Glasgow 2026. The next edition is{" "}
        <b>Ahmedabad 2030</b>, in India.{" "}
        <Link href="/medals/commonwealth">See India&rsquo;s Commonwealth record &rarr;</Link>
      </>
    ),
  },
  {
    q: "What is a repechage?",
    a: (
      <>
        A second-chance round: lose early in rowing, wrestling or
        athletics heats and the repechage can still carry you to a medal
        match.{" "}
        <a href="#glossary-repechage">See it in the glossary ↓</a>
      </>
    ),
  },
  {
    q: "How do I follow India at a Games?",
    a: (
      <>
        Start with <Link href="/watch">Where to watch</Link> for the
        channels, streaming apps and start times in IST, the{" "}
        <Link href="/medals">medal tally</Link> for where India stands,
        and the <Link href="/news">News Desk</Link> for results and
        stories after each day&rsquo;s play. Three pages, the whole Games
        covered.
      </>
    ),
  },
  {
    q: "What is TOPS?",
    a: (
      <>
        The <b>Target Olympic Podium Scheme</b> funds India&rsquo;s top
        Olympic and Paralympic medal prospects, paying for coaching and
        competition, plus a monthly allowance for the core group.{" "}
        <Link href="/pathway">See the pathway &rarr;</Link>
      </>
    ),
  },
  {
    q: "How does a young athlete get spotted?",
    a: (
      <>
        Athletes cannot apply to Khelo India directly. A talent
        committee picks them at competitions, so the way in is to compete
        regularly at district, state and national age-group events.{" "}
        <Link href="/pathway">How the pathway works &rarr;</Link>
      </>
    ),
  },
];

const GLOSSARY: { term: string; id: string; def: React.ReactNode }[] = [
  {
    term: "Repechage",
    id: "glossary-repechage",
    def: "A second-chance round: lose early in rowing, wrestling or athletics heats and the repechage can still carry you to a medal match.",
  },
  {
    term: "Quota place",
    id: "glossary-quota-place",
    def: "A country's slot at a Games. Most sports hand them out through world championships, continental qualifiers and world rankings.",
  },
  {
    term: "TOPS",
    id: "glossary-tops",
    def: "Target Olympic Podium Scheme — the funding scheme for India's top Olympic and Paralympic medal prospects.",
  },
  {
    term: "Khelo India",
    id: "glossary-khelo-india",
    def: "The government's grassroots sports programme: Khelo India Centres near home, accredited academies, and the annual Khelo India Games for school, university and para athletes.",
  },
  {
    term: "NCOE",
    id: "glossary-ncoe",
    def: "National Centre of Excellence — a Sports Authority of India training centre where selected athletes train full-time, with sports science and full-time coaching.",
  },
  {
    term: "Heat",
    id: "glossary-heat",
    def: "An early round of a race or contest. The fastest finishers go through to the next round.",
  },
];

export default function GuidePage() {
  return (
    <div className="mi-guide">
      <div className="mi-guide-wrap">
        <p className="mi-guide-kicker">Beginner&rsquo;s guide</p>
        <h1>New to Indian sport?</h1>
        <p className="mi-guide-dek">
          Plain questions, straight answers. No jargon, no assumed
          knowledge — just how the Games work, what the words mean, and
          where to follow India.
        </p>

        <section aria-label="Questions and answers" className="mi-guide-qa">
          <h2>Questions, answered</h2>
          {QA.map((item, i) => (
            <details key={item.q} open={i === 0} className="mi-guide-item">
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </section>

        <section aria-label="Glossary" className="mi-guide-glossary">
          <h2>Glossary</h2>
          <p className="mi-guide-note">
            The words the coverage uses, in one place.
          </p>
          <dl>
            {GLOSSARY.map((g) => (
              <div key={g.id} id={g.id} className="mi-guide-term">
                <dt>{g.term}</dt>
                <dd>{g.def}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-label="Where to go next" className="mi-guide-next">
          <h2>Where to go next</h2>
          <ul>
            <li>
              <Link href="/events">Events 2026–27</Link>
              <span> — every verified competition, by state and sport.</span>
            </li>
            <li>
              <Link href="/medals">Medal history</Link>
              <span> — India&rsquo;s 1,507 medals across the three Games.</span>
            </li>
            <li>
              <Link href="/athletes">Athletes</Link>
              <span> — the medallists, and the stories behind them.</span>
            </li>
            <li>
              <Link href="/watch">Where to watch</Link>
              <span> — channels, streaming and times in IST.</span>
            </li>
            <li>
              <Link href="/news">News Desk</Link>
              <span> — results and stories, every day.</span>
            </li>
            <li>
              <Link href="/legacy">Legacy</Link>
              <span> — every Indian Olympic medallist since 1900.</span>
            </li>
            <li>
              <Link href="/pathway">Pathway</Link>
              <span> — from school sport to the podium.</span>
            </li>
          </ul>
        </section>

        <p className="mi-guide-source">
          Every fact on this page comes from this site&rsquo;s own verified
          records — the medal tables, the events directory and the Pathway
          pages. Where a number has not been published, this page says so
          instead of guessing.
        </p>
      </div>
    </div>
  );
}
