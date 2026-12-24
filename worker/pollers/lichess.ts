import type { Network } from "./http";
export async function broadcasts(n: Network) {
  const { text } = await n.request(
    "lichess",
    "https://lichess.org/api/broadcast/top",
    { Accept: "application/json" },
  );
  const j = JSON.parse(text);
  return [...(j.active || []), ...(j.upcoming || [])].map((x) => ({
    ...x.tour,
    group: x.group,
  }));
}
