// npx tsx scripts/seed-pollers.ts < snapshot.json > seed.sql
import { readFileSync } from "node:fs";
import { mapping, type Event } from "../worker/pollers/registry";
import { todayIst } from "../shared/time-ist";
import { resolveRadarCoords } from "../client/src/components/events/live-radar-utils";
const rows: Event[] = JSON.parse(
  JSON.parse(readFileSync(0, "utf8"))[0]
    .results.map((p: { payload: string }) => p.payload)
    .join(""),
);
function insert(table: string, row: Record<string, unknown>) {
  const values = Object.values(row).map((x) =>
    x == null ? "NULL" : "'" + String(x).replaceAll("'", "''") + "'",
  );
  console.log(
    "INSERT OR IGNORE INTO " +
      table +
      "(" +
      Object.keys(row) +
      ") VALUES(" +
      values +
      ");",
  );
}
const today = todayIst();
for (const e of rows.filter((x) => x.event_id.startsWith("v-"))) {
  const m = mapping(e, today);
  insert("event_sources", m);
  const inline =
    e.latitude != null && e.longitude != null && (e.latitude || e.longitude);
  const coords = inline ? [e.latitude, e.longitude] : resolveRadarCoords(e);
  if (coords)
    insert("venue_geocodes", {
      venue_key: m.venue_key,
      lat: coords[0],
      lng: coords[1],
      precision: inline
        ? e.coordinate_source === "venue"
          ? "venue"
          : "city"
        : resolveRadarCoords({ ...e, state_or_union_territory: "" })
          ? "city"
          : "state",
      provider: "existing",
      attribution: "Momentum India directory",
      resolved_at: new Date().toISOString(),
    });
}
