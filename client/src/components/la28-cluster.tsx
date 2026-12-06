/**
 * Themed Desk cluster (preview §6, F1-13) — "Road to LA 2028": three
 * real, existing destinations on the site, no invented articles.
 *
 *  1. The qualification timeline, sport by sport — the "The road, step
 *     by step" section of /next-major.
 *  2. India's medal watchlist — the "India's medal hopes by sport"
 *     section of the same /next-major page.
 *  3. What Glasgow 2026 told us — the Glasgow 2026 results hub at
 *     /medals/commonwealth (India's 39 medals: 13 gold, 17 silver,
 *     9 bronze), the last completed Commonwealth Games.
 *
 * v1.4.102: the old /road-to-la-2028 page was merged into /next-major,
 * so items 1–2 and the "full road" link now point at /next-major.
 * The component itself stays — it renders on the homepage.
 */
import { Link } from "wouter";

const ITEMS = [
  {
    n: "01",
    title: "The qualification timeline, sport by sport",
    dek: "The road to Los Angeles, step by step — how Indian athletes qualify for LA 2028.",
    href: "/next-major",
  },
  {
    n: "02",
    title: "India's medal watchlist",
    dek: "The sports — and the names — to follow on the road to LA 2028, based on the last two Olympics and the 2026 Asian and Commonwealth Games.",
    href: "/next-major",
  },
  {
    n: "03",
    title: "What Glasgow 2026 told us",
    dek: "India's 39 medals at the last Commonwealth Games — 13 gold, 17 silver, 9 bronze — and what they say about the road ahead.",
    href: "/medals/commonwealth",
  },
];

export function RoadToLACluster() {
  return (
    <section className="block mi-reveal" aria-label="Road to LA 2028" id="road-to-la-2028" data-testid="la28-cluster">
      <div className="wrap">
        <div className="sec-head">
          <div>
            <p className="pv-kicker">Cluster · Road to LA 2028</p>
            <h2 className="pv-h2">Road to LA 2028</h2>
          </div>
          <div className="sec-tools">
            <Link href="/next-major" className="sec-link">
              The full road →
            </Link>
          </div>
        </div>
        <div className="mi-cluster-grid">
          {ITEMS.map((it) => (
            <article key={it.n} className="mi-cluster-card">
              <p className="mi-cluster-num">{it.n}</p>
              <h3>
                <Link href={it.href}>{it.title}</Link>
              </h3>
              <p className="mi-cluster-dek">{it.dek}</p>
              <Link href={it.href} className="mi-cluster-go">
                Read →
              </Link>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
