/**
 * Athlete comparison verdict (v1.4.185 §3.1).
 *
 * Pure module (no React, no data import) so the verdict rule is
 * unit-tested without rendering the page. The page itself lives in
 * client/src/pages/compare.tsx.
 *
 * VERIFIED-ONLY RULE: a medal count is compared only when it is
 * verified (a non-zero site career tally, or a roster count with a
 * non-empty medals_source — see displayMedals in
 * athletes-all-core.ts). An athlete with no verified count shows
 * "Count being verified" on the page, and the verdict says so
 * plainly — a 0 is never rendered as a verified count.
 */
export interface CompareMedals {
  G: number;
  S: number;
  B: number;
}

export function medalTotal(m: CompareMedals): number {
  return m.G + m.S + m.B;
}

/**
 * One-line verdict for two athletes. Golds decide first, then the
 * total; a full tie is a tie. An athlete without a verified count
 * cannot be compared on medals.
 */
export function compareVerdict(
  a: { name: string; medals: CompareMedals | null },
  b: { name: string; medals: CompareMedals | null },
): string {
  if (!a.medals && !b.medals) {
    return "Neither athlete has a verified medal count yet — nothing to compare on medals.";
  }
  if (!a.medals) return `${b.name} has a verified medal count; ${a.name}'s is still being verified.`;
  if (!b.medals) return `${a.name} has a verified medal count; ${b.name}'s is still being verified.`;
  if (a.medals.G !== b.medals.G) {
    const [leader, other] =
      a.medals.G > b.medals.G
        ? [{ name: a.name, medals: a.medals }, { name: b.name, medals: b.medals }]
        : [{ name: b.name, medals: b.medals }, { name: a.name, medals: a.medals }];
    return `${leader.name} leads on gold — ${leader.medals.G} against ${other.medals.G}.`;
  }
  const ta = medalTotal(a.medals);
  const tb = medalTotal(b.medals);
  if (ta !== tb) {
    const leader = ta > tb ? a : b;
    const other = ta > tb ? b : a;
    return `Level on gold (${a.medals.G} each) — ${leader.name} leads on total medals, ${medalTotal(leader.medals!)} against ${medalTotal(other.medals!)}.`;
  }
  return `Dead even on verified medals — ${a.medals.G} gold each, ${ta} medals each.`;
}
