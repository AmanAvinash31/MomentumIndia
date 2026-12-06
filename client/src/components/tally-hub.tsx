import { Link } from "wouter";
import { SectionHead } from "@/components/site";
import { DeskArticleCard, isTallyExplainerTitle, useDeskArticles } from "./desk-slots";

/* Tally hub (FIFA-7, FIFA-8, F1-11) on the medals overview page.
   Totals come from the page's own data (the /api/medals/overview rows
   or the bundled fallback) — never hardcoded here — so the hub can
   never drift from the published tally: 1,507 = 41 Olympics + 864
   Asian Games + 602 Commonwealth Games. The movement and next-update
   labels follow the site's own edition data (ASIAN_HISTORY), not the
   preview's snapshot: Aichi-Nagoya 2026 is concluded (85 medals, 4th)
   so it is the latest edition and the movement line, and the next
   update is Doha 2030 (upcoming row) — the preview's "Hangzhou — 107"
   / "next: Aichi-Nagoya 2026" was stale against that data. The contested
   figures (Asian 864-vs-863, Commonwealth 602-vs-603, Birmingham
   60-vs-61) are NOT changed here. */

export type TallyTotals = { oly: number; asian: number; cwg: number; total: number };

/* Movement / next update — Asian row per the site's edition data
   (coordinator correction, see header); CWG/Olympic rows per the
   approved preview (Section 2). */
const HUB_ROWS: {
  key: "asian" | "cwg" | "oly";
  name: string;
  slug: string;
  movement: string;
  next: string;
}[] = [
  { key: "asian", name: "Asian Games", slug: "asian-games", movement: "↑ Aichi-Nagoya 2026 added 85", next: "Doha 2030" },
  { key: "cwg", name: "Commonwealth Games", slug: "commonwealth", movement: "↑ Glasgow 2026 added 39", next: "Ahmedabad 2030 cycle" },
  { key: "oly", name: "Olympic Games", slug: "olympics", movement: "— no change since Paris", next: "LA 2028" },
];

const LATEST: Record<string, string> = {
  asian: "Aichi-Nagoya 2026 — 85",
  cwg: "Glasgow 2026 — 39",
  oly: "Paris 2024 — 6",
};

export function TallyHub({ totals }: { totals: TallyTotals }) {
  const byKey = { asian: totals.asian, cwg: totals.cwg, oly: totals.oly };
  const split = [
    { key: "asian", name: "Asian Games", value: byKey.asian, bar: "bg-saffron" },
    { key: "cwg", name: "Commonwealth Games", value: byKey.cwg, bar: "bg-[hsl(226_80%_60%)]" },
    { key: "oly", name: "Olympic Games", value: byKey.oly, bar: "bg-indgreen" },
  ];
  const max = Math.max(...split.map((s) => s.value), 1);

  return (
    <section aria-label="Medal tally hub" className="mt-16 md:mt-20">
      <SectionHead
        kicker="Tally hub"
        title="Movement, last result, next update"
        dek="The tally only moves when a Games concludes. When it does, the Desk explains why — the number is never silently swapped."
      />

      {/* Competition | Total | Movement | Next update */}
      <div className="overflow-x-auto rounded-2xl border-none bg-[var(--mi-surface-dark)] shadow-xl shadow-black/5">
        <table className="w-full min-w-[620px] text-sm text-slate-100">
          <thead>
            <tr className="text-left text-xs uppercase tracking-[0.1em] text-slate-400">
              <th className="p-4">Competition</th>
              <th className="p-4 text-right">Total</th>
              <th className="p-4">Movement</th>
              <th className="p-4">Next update</th>
            </tr>
          </thead>
          <tbody>
            {HUB_ROWS.map((r) => (
              <tr key={r.key} className="border-t border-white/10">
                <td className="p-4">
                  <Link href={`/medals/${r.slug}`} className="font-bold text-white hover:text-primary">
                    {r.name}
                  </Link>
                  <span className="block text-xs text-slate-400">Latest edition: {LATEST[r.key]}</span>
                </td>
                <td className="p-4 text-right font-display text-2xl font-semibold tnum">{byKey[r.key].toLocaleString("en-IN")}</td>
                <td className="p-4 font-semibold">{r.movement}</td>
                <td className="p-4 text-slate-300">{r.next}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* One-chart explainer (F1-11): where the 1,507 medals come from */}
      <div className="mt-6 rounded-2xl border-none bg-[var(--mi-surface-dark)] p-6 shadow-xl shadow-black/5 md:p-8">
        <h3 className="font-display text-2xl font-bold text-white">
          Where India&rsquo;s {totals.total.toLocaleString("en-IN")} medals come from
        </h3>
        <ul className="mt-6 space-y-4">
          {split.map((s) => (
            <li key={s.key} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 sm:grid-cols-[11rem_1fr_7rem]">
              <span className="truncate text-sm font-bold text-white" title={s.name}>{s.name}</span>
              <span className="h-3 overflow-hidden rounded-full bg-white/10">
                <span
                  className={`block h-full rounded-full ${s.bar}`}
                  style={{ width: `${Math.max(2, Math.round((s.value / max) * 100))}%` }}
                />
              </span>
              <span className="text-right text-sm text-slate-300 tnum">
                <b className="text-white">{s.value.toLocaleString("en-IN")}</b>
                <span className="text-slate-400"> · {Math.round((s.value / totals.total) * 100)}%</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-6 max-w-3xl text-sm leading-relaxed text-slate-400">
          The Asian Games dominate the tally because India has contested every edition since 1951,
          across dozens of sports — {byKey.asian.toLocaleString("en-IN")} medals, more than the
          other two Games combined. The Commonwealth Games add {byKey.cwg.toLocaleString("en-IN")}{" "}
          medals from 19 Games since 1934, while the Olympic tally is the smallest at{" "}
          {byKey.oly.toLocaleString("en-IN")}, won across 125 years since Paris 1900.
        </p>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-300">
          Add India&rsquo;s 4th-place finishes and the story changes —{" "}
          <Link href="/legacy" className="font-bold text-orange-400 hover:underline">
            explore the near misses on the Legacy page →
          </Link>
        </p>
      </div>
    </section>
  );
}

/* ---------- tally explainer slot (FIFA-8) ----------
   Renders the latest Desk piece explaining why a tally reads as it
   does ("Why India's Commonwealth total reads 602") when one exists.
   None exists yet, so this renders nothing until the Desk publishes
   one — the slot stays hidden rather than inventing an article. */
export function TallyExplainerSlot() {
  const articles = useDeskArticles();
  const explainer = articles.find((a) => isTallyExplainerTitle(a.title));
  if (!explainer) return null;
  return (
    <section aria-label="Why the tally reads this way" className="mt-6">
      <DeskArticleCard
        kicker="Tally explainer"
        article={explainer}
        dek="Every time the tally moves, the Desk publishes one short piece explaining the change instead of silently swapping the number."
      />
    </section>
  );
}
