import { coverageOf, medalTallyFor } from "../../shared/coverage";
import type { Source } from "./adapter_registry";
import type { Event } from "./registry";
export function changes(
  e: Event,
  s: Source,
  key: string,
  patch: Record<string, any>,
  now: string,
) {
  const owned: string[] = JSON.parse(s.fields_owned_by_source)[key] || [];
  const fields: string[] = [];
  const values: Record<string, string | null> = {};
  const coverage = { ...coverageOf(e) };
  const current = medalTallyFor(coverage)?.entries || [];
  if (
    owned.includes("medals") &&
    patch.medals &&
    JSON.stringify(current) !== JSON.stringify(patch.medals)
  ) {
    if (
      current.some(
        (x) =>
          !patch.medals.some(
            (y: any) => x.team === y.team && y.total >= x.total,
          ),
      )
    )
      throw Error("incomplete or regressing standings");
    const label =
      new Date(now).toLocaleString("en-GB", {
        timeZone: "Asia/Kolkata",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      }) + " IST";
    coverage.medalTally = { entries: patch.medals, asOfLabel: label };
    coverage.medalTallyAsOf = label;
    fields.push("medals");
  }
  if (owned.includes("score") && patch.score && !coverage.result) {
    coverage.result = patch.score;
    fields.push("score");
  }
  if (owned.includes("results") && patch.results?.length && coverage.schedule) {
    coverage.schedule = coverage.schedule.map((f) => {
      const hit = patch.results.find(
        (item: any) => item.label === f.label && item.date === f.date,
      );
      if (!hit || f.result) return f;
      if (!fields.includes("results")) fields.push("results");
      return { ...f, result: hit.result };
    });
  }
  if (
    owned.includes("fixture") &&
    patch.fixture &&
    !coverage.watch?.some((w) => w.url === patch.fixture.url)
  ) {
    coverage.watch = [
      ...(coverage.watch || []),
      { ...patch.fixture, kind: "boards" },
    ];
    fields.push("fixture");
  }
  if (fields.length) {
    values.coverage_json = JSON.stringify(coverage);
    if (fields.some((k) => k !== "fixture")) values.match_changed_at = now;
  }
  if (
    owned.includes("status") &&
    patch.status === "COMPLETED" &&
    e.event_status === "ONGOING"
  ) {
    values.event_status = patch.status;
    values.status_changed_at = now;
    fields.push("status");
  }
  if (
    owned.includes("dates") &&
    patch.dates &&
    ["UPCOMING", "TBA"].includes(e.event_status) &&
    (patch.dates[0] !== e.start_date || patch.dates[1] !== e.end_date)
  ) {
    [values.start_date, values.end_date] = patch.dates;
    values.date_precision = "EXACT";
    values.date_status = "CONFIRMED";
    fields.push("dates");
  }
  for (const [field, col] of [
    ["organiser", "organizer"],
    ["venue", "venue"],
  ] as const) {
    const value = patch[field];
    if (
      owned.includes(field) &&
      typeof value === "string" &&
      value.trim() &&
      value.length <= 180 &&
      !e[col]
    ) {
      values[col] = value;
      fields.push(field);
    }
  }
  if (fields.length)
    Object.assign(values, {
      data_verified_at: now,
      last_verified_at: now,
      last_checked_at: now,
      last_updated_at: now,
    });
  return { fields, values };
}
