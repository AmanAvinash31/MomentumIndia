import type { Network } from "./http";
export async function league(n: Network, id: string, key = "3") {
  return (
    JSON.parse(
      (
        await n.request(
          "tsdb",
          "https://www.thesportsdb.com/api/v1/json/" +
            encodeURIComponent(key) +
            "/eventsnextleague.php?id=" +
            id,
        )
      ).text,
    ).events || []
  );
}
export function football(text: string, id: string) {
  const x = JSON.parse(text).events?.find((v: any) => String(v.idEvent) === id);
  if (!x) throw Error("TSDB event missing");
  if (!["Match Finished", "FT", "AET"].includes(x.strStatus)) return {};
  if (
    ![x.intHomeScore, x.intAwayScore].every((v) =>
      /^\d{1,2}$/.test(String(v)),
    ) ||
    !x.strHomeTeam ||
    !x.strAwayTeam
  )
    throw Error("incomplete final");
  return {
    score:
      x.strHomeTeam +
      " " +
      x.intHomeScore +
      "–" +
      x.intAwayScore +
      " " +
      x.strAwayTeam,
    status: "COMPLETED",
  };
}
