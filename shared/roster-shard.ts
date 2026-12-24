// Pages for the long tail of the roster are generated at build time. A profile
// request needs just one small asset, not the entire multi-megabyte roster.
export function rosterShard(slug: string) {
  let h = 0;
  for (const letter of slug) h = (h * 31 + letter.charCodeAt(0)) & 127;
  return "/roster-meta/" + h + ".json";
}
