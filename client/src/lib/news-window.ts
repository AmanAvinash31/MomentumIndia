/* News windows (v1.3.71, folded into v1.4.1).
   Pure date logic, no browser APIs and no page imports — kept in its
   own module so the unit test can import it without pulling in
   news.tsx (which imports home.tsx, which imports leaflet, which
   needs `window` and breaks under vitest's node environment). */

function localDateStr(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Which News list a story dated `date` belongs to, relative to `today`. */
export function storyWindow(date: string, today: Date = new Date()): "desk" | "archive" | "dropped" {
  const d = (daysAgo: number) => {
    const t = new Date(today);
    t.setDate(t.getDate() - daysAgo);
    return localDateStr(t);
  };
  const ds = String(date ?? "");
  if (ds >= d(7)) return "desk";
  if (ds >= d(30)) return "archive";
  return "dropped";
}
