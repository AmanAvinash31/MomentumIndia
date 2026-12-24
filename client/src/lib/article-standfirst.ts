/* Article-page standfirst (v1.4.49).
   Pure text logic, no browser APIs and no page imports — kept in its
   own module so the unit test can import it without pulling in
   news.tsx (which imports home.tsx, which imports leaflet, which
   needs `window` and breaks under vitest's node environment).

   The bug: ArticlePage rendered `body` as the standfirst above the
   photo and then rendered `paras` below it. For the 17 seeds whose
   `paras` joined are the `body` (the v1.4.29+ Desk seeds, single- and
   multi-paragraph alike), the whole story appeared twice — once above
   the image, once below it. The standfirst is the `dek`: short and
   distinct from the article text. When there is no dek, the standfirst
   falls back to `body` — but if that text IS the article (paras
   joined), there is no standfirst to show: the story already renders
   below the image, and rendering it above as well would show it
   twice. */

/** The standfirst text for an article page, or null when showing one
    would duplicate the article text below the photo. */
export function articleStandfirst(a: {
  dek?: string;
  body?: string;
  paras?: string[];
}): string | null {
  const text = ((a.dek && a.dek.trim()) || a.body || "").trim();
  if (!text) return null;
  if ((a.paras ?? []).join(" ") === text) return null;
  return text;
}

/** Labels for the metadata list. The source links are rendered separately. */
export function articleSourceNames(sources: unknown): string[] {
  if (sources === null || sources === undefined) return [];
  let items: unknown[] = [];
  if (typeof sources === "string") {
    const text = sources.trim();
    if (!text) return [];
    try {
      const parsed: unknown = JSON.parse(text);
      items = Array.isArray(parsed) ? parsed : [parsed];
    } catch {
      // Plain text: comma / semicolon / newline separated names.
      items = text.split(/[,;\n]+/);
    }
  } else if (Array.isArray(sources)) {
    items = sources;
  } else {
    items = [sources];
  }
  const names: string[] = [];
  for (const item of items) {
    let name = "";
    if (typeof item === "string") name = item;
    else if (item && typeof item === "object") {
      const o = item as Record<string, unknown>;
      const v = o.name ?? o.source ?? o.title;
      if (typeof v === "string") name = v;
    }
    // Avoid repeating URLs in the label.
    name = name
      .replace(/https?:\/\/\S+/g, "")
      .replace(/www\.\S+/g, "")
      .replace(/[()]/g, "")
      .trim();
    if (name) names.push(name);
  }
  return [...new Set(names)];
}
