import { Network } from "./http";
import { venueKey, type Event } from "./registry";
import type { D1Database } from "../types";
export async function locate(db: D1Database, n: Network, e: Event) {
  if (e.latitude != null && e.longitude != null && (e.latitude || e.longitude))
    return;
  const key = venueKey(e);
  if (
    await db
      .prepare("SELECT 1 FROM venue_geocodes WHERE venue_key=?")
      .bind(key)
      .first()
  )
    return;
  if (
    !e.city ||
    /multiple|tbc|tba|various|[,/]/i.test(e.city) ||
    !e.country ||
    n.geo >= 10
  )
    return;
  for (const venue of e.venue ? [e.venue, null] : [null]) {
    const q = [venue, e.city, e.state_or_union_territory, e.country]
      .filter(Boolean)
      .join(", ");
    const url =
      "https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=2&q=" +
      encodeURIComponent(q);
    const rows = JSON.parse((await n.request("geo", url)).text);
    const x = rows[0];
    if (
      rows.length === 1 &&
      x.display_name.toLowerCase().includes(e.city.toLowerCase()) &&
      x.address.country.toLowerCase() === e.country.toLowerCase() &&
      Math.abs(+x.lat) <= 90 &&
      Math.abs(+x.lon) <= 180
    ) {
      await db
        .prepare(
          "INSERT OR IGNORE INTO venue_geocodes VALUES(?,?,?,?,'nominatim','© OpenStreetMap contributors',?,NULL)",
        )
        .bind(
          key,
          +x.lat,
          +x.lon,
          venue ? "venue" : "city",
          new Date().toISOString(),
        )
        .run();
      return true;
    }
    if (!venue) break;
  }
  throw Error("No unambiguous geocode: " + key);
}
