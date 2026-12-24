import { useState, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "wouter";
import { facilityStateQueryName } from "@shared/khelo-india";
import {
  eventLabel,
  filters,
  levels,
  medals,
  normal,
  resultSlice,
  selectResults,
  sportPath,
  tournamentUrl,
  youthGames,
  type Edition,
  type ResultRow,
  type Slice,
  type Level,
} from "@shared/tournament";

export function useResults(edition: Edition) {
  return useQuery<ResultRow[]>({
    queryKey: ["/api/khelo-india/results/" + edition.key],
    enabled: edition.hasResults !== false,
    staleTime: 120000,
    refetchInterval: 300000,
  });
}
export function useTournament(edition: Edition) {
  const [params, setParams] = useSearchParams();
  const query = useResults(edition);
  const slice = filters(params);
  const change = (next: Slice, focus = false) => {
    const q = tournamentUrl(edition, next).split("?")[1];
    setParams(new URLSearchParams(q));
    if (focus)
      requestAnimationFrame(() =>
        document.getElementById("results")?.scrollIntoView({ block: "start" }),
      );
  };
  function pivot(key: Level, value: string) {
    const next = { ...slice, athlete: undefined, [key]: value };
    if (key === "sport" && value) delete next.event;
    change(next, true);
  }
  return {
    edition,
    query,
    slice,
    change,
    pivot,
    invalid: params.has("edition") && params.get("edition") !== edition.key,
  };
}
const colors = { gold: "#f4bd55", silver: "#d5dfeb", bronze: "#e8a574" };
const cap = (v: string) => v.charAt(0).toUpperCase() + v.slice(1);

export function TournamentResults({
  model,
}: {
  model: ReturnType<typeof useTournament>;
}) {
  const { edition, query, slice, change, pivot, invalid } = model;
  const initial = useRef(Object.keys(slice).length > 0);
  useEffect(() => {
    if (initial.current && query.data) {
      initial.current = false;
      requestAnimationFrame(() =>
        document.getElementById("results")?.scrollIntoView({ block: "start" }),
      );
    }
  }, [query.data]);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState("");
  if (edition.hasResults === false) {
    return (
      <section
        id="results"
        aria-label="Tournament medal explorer"
        className="mt-6 scroll-mt-24 rounded-2xl border border-[#2a3157] bg-[#0e1738] p-4 text-[#eef1fb] sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#ffb866]">
              Medal Explorer · Upcoming
            </p>
            <h2 className="mt-0.5 font-display text-xl font-bold text-white">
              {edition.label} results &amp; drilldowns
            </h2>
          </div>
          <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-bold text-slate-300">
            Medals not started
          </span>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-[#a8b1c7]">
          {edition.upcomingSummary ||
            "Official medal standings and state/sport/athlete drilldowns unlock once competition begins."}
        </p>
      </section>
    );
  }
  const rows = query.data || [];
  const selected = selectResults(rows, slice);
  const values = (key: Level, source: ResultRow[]) =>
    [...new Set(source.map((r) => String(r[key])))].sort((a, b) =>
      a.localeCompare(b),
    );
  const label = (key: Level, value: string) =>
    key === "event"
      ? eventLabel(rows.find((r) => String(r.event) === value)!)
      : cap(value);
  const showLabel = (key: Level, v: string) =>
    key === "event" && !rows.some((r) => String(r.event) === v)
      ? v
      : label(key, v);
  const states = values("state", rows),
    sports = values("sport", rows);
  const available = selectResults(rows, {
    sport: slice.sport,
    state: slice.state,
  });
  const events = values("event", available);
  const athletes = values(
    "athlete",
    selectResults(rows, { ...slice, athlete: undefined }),
  ).filter((a) => a !== "Team");
  const medalRows = selectResults(rows, { ...slice, medal: undefined });
  const visible = selected.filter((r) =>
    normal(r.athlete + " " + r.name).includes(normal(search)),
  );
  const group =
    slice.sport && !slice.state
      ? "state"
      : slice.state && !slice.sport
        ? "sport"
        : null;
  const counts = new Map<string, number>();
  if (group)
    for (const r of visible)
      counts.set(r[group], (counts.get(r[group]) || 0) + 1);
  const rankedGroup = [...counts].sort((a, b) => b[1] - a[1]);
  const reset = () => {
    setSearch("");
    setLimit(10);
    change({});
  };
  const field = (key: Level, choices: string[]) => {
    const raw = slice[key] || "";
    const value = choices.find((x) => normal(x) === normal(raw)) || raw;
    return (
      <label className="block min-w-0 text-xs font-semibold text-[#a8b1c7]">
        {cap(key)}
        <select
          className="mt-1.5 block h-10 w-full min-w-0 truncate rounded-xl border border-[#2a3157] bg-[#050d29] px-3 text-sm text-white outline-none focus:border-[#ffac52]"
          value={value}
          onChange={(e) => {
            setSearch("");
            setLimit(10);
            pivot(key, e.target.value);
          }}
        >
          <option value="">
            All {key === "state" ? "states & UTs" : key + "s"}
          </option>
          {value && !choices.includes(value) && (
            <option value={value}>{showLabel(key, value)}</option>
          )}
          {choices.map((x) => (
            <option key={x} value={x}>
              {showLabel(key, x)}
              {key === "event" && !slice.sport
                ? " · " + rows.find((r) => String(r.event) === x)?.sport
                : ""}
            </option>
          ))}
        </select>
      </label>
    );
  };
  const activeMedal = slice.medal?.toLowerCase() || "";
  return (
    <section
      id="results"
      aria-label="Medal explorer"
      className="mt-6 scroll-mt-24 rounded-2xl border border-[#2a3157] bg-[#0e1738] p-4 text-[#eef1fb] sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#ffb866]">
            Bidirectional Explorer
          </p>
          <h2 className="mt-0.5 font-display text-2xl font-bold text-white">
            Medal results explorer
          </h2>
        </div>
        <Link
          className="text-sm font-semibold text-[#ffb866] hover:underline"
          href={edition.eventPath}
        >
          Tournament hub ↗
        </Link>
      </div>
      <nav
        aria-label="Selected medal filters"
        className="my-3.5 flex flex-wrap items-center gap-1.5 text-xs font-bold"
      >
        <button
          type="button"
          className="rounded-full bg-[#f97316] px-3 py-1.5 text-[#081028]"
          onClick={reset}
        >
          {edition.label}
        </button>
        {levels.map(
          (k) =>
            slice[k] && (
              <span key={k} className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="text-white/40">→</span>
                <button
                  type="button"
                  className="rounded-full border border-white/20 bg-white/5 px-3 py-1.5 text-white hover:border-[#ffac52]"
                  aria-label={"Remove " + k}
                  onClick={() => {
                    setSearch("");
                    setLimit(10);
                    change({ ...slice, [k]: undefined });
                  }}
                >
                  {showLabel(k, slice[k]!)} ×
                </button>
              </span>
            ),
        )}
        {Object.values(slice).some(Boolean) && (
          <button type="button" className="ml-auto text-[#ffb866] underline" onClick={reset}>
            Clear filters
          </button>
        )}
      </nav>
      {invalid ? (
        <p className="text-sm text-[#a8b1c7]">Edition unavailable. Select {edition.label} above.</p>
      ) : query.isError && !query.data ? (
        <button type="button" className="rounded-lg border border-white/20 px-4 py-2 text-sm font-semibold" onClick={() => query.refetch()}>
          Results unavailable · Retry
        </button>
      ) : !query.data ? (
        <p className="text-sm text-[#a8b1c7]">Loading medal results…</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {field("state", states)}
            {field("sport", sports)}
            {field("event", events)}
            {field("athlete", athletes)}
          </div>
          <div className="my-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={!activeMedal}
              onClick={() => {
                setSearch("");
                setLimit(10);
                change({ ...slice, medal: undefined });
              }}
              className="rounded-full border border-[#2a3157] bg-[#050d29] px-3.5 py-1.5 text-xs font-bold text-white aria-pressed:border-[#ffac52] aria-pressed:bg-[#f97316]/20 aria-pressed:text-[#ffcf87]"
            >
              All · {medalRows.length}
            </button>
            {medals.map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={activeMedal === m}
                onClick={() => {
                  setSearch("");
                  setLimit(10);
                  change({
                    ...slice,
                    medal: activeMedal === m ? undefined : m,
                  });
                }}
                style={{ color: colors[m] }}
                className="rounded-full border border-[#2a3157] bg-[#050d29] px-3.5 py-1.5 text-xs font-bold aria-pressed:border-current aria-pressed:bg-white/10"
              >
                {cap(m)} · {medalRows.filter((r) => r.medal === m).length}
              </button>
            ))}
          </div>
          {group && rankedGroup.length > 1 && (
            <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-[#2a3157] bg-[#050d29]/60 p-3 text-xs">
              <span className="font-bold text-[#a8b1c7]">Top {group}s:</span>
              {rankedGroup.slice(0, 5).map(([value, n]) => (
                <button
                  key={value}
                  type="button"
                  className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 font-semibold text-white hover:border-[#ffac52]"
                  onClick={() => {
                    setSearch("");
                    setLimit(10);
                    pivot(group, value);
                  }}
                >
                  {value} · {n}
                </button>
              ))}
              {rankedGroup.length > 5 && (
                <select
                  aria-label={`Jump to ${group}`}
                  value=""
                  onChange={(e) => {
                    if (!e.target.value) return;
                    setSearch("");
                    setLimit(10);
                    pivot(group, e.target.value);
                  }}
                  className="ml-auto h-8 rounded-lg border border-[#2a3157] bg-[#050d29] px-2.5 text-xs text-white"
                >
                  <option value="">All {rankedGroup.length} {group}s…</option>
                  {rankedGroup.map(([value, n]) => (
                    <option key={value} value={value}>
                      {value} ({n})
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
          {slice.state && (
            <Link
              href={
                "/facilities?state=" +
                encodeURIComponent(facilityStateQueryName(slice.state))
              }
              className="inline-block text-xs font-semibold text-[#ffb866] hover:underline"
            >
              SAI &amp; Khelo India facilities in {slice.state} ↗
            </Link>
          )}
          <div className="my-3 flex flex-wrap items-center justify-between gap-2">
            <strong aria-live="polite" className="text-sm text-white">
              Showing {Math.min(limit, visible.length)} of {visible.length} medal{" "}
              {visible.length === 1 ? "result" : "results"}
            </strong>
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setLimit(10);
              }}
              placeholder="Search athlete or event"
              aria-label="Find athlete or event"
              className="h-10 w-full rounded-xl border border-[#2a3157] bg-[#050d29] px-3 text-sm text-white placeholder-[#7f90a8] outline-none focus:border-[#ffac52] sm:w-64"
            />
          </div>
          {!visible.length && (
            <p className="py-4 text-sm text-[#a8b1c7]">
              {edition.demonstrations?.some(
                (s) => normal(s) === normal(slice.sport || ""),
              ) ? (
                <>
                  {slice.sport} was a demonstration sport at {edition.label}. It
                  does not count towards the medal standings.{" "}
                  <button type="button" className="underline text-[#ffb866]" onClick={reset}>
                    View medal events
                  </button>
                </>
              ) : (
                "No medals match these filters. Remove a filter or clear your search."
              )}
            </p>
          )}
          {visible.slice(0, limit).map((r, i) => (
            <article
              key={i}
              className="grid items-center gap-2 border-t border-white/10 py-3 text-sm md:grid-cols-[1fr_1.3fr_1fr]"
            >
              <div>
                <button
                  type="button"
                  className="font-bold text-white hover:underline"
                  onClick={() => pivot("state", r.state)}
                >
                  {r.state}
                </button>
                <div>
                  <button
                    type="button"
                    className="text-[#a8b1c7] hover:underline"
                    onClick={() => pivot("sport", r.sport)}
                  >
                    {r.sport}
                  </button>{" "}
                  <Link aria-label={r.sport + " hub"} href={sportPath(r.sport)} className="text-[#ffb866]">
                    ↗
                  </Link>
                </div>
              </div>
              <div>
                <button
                  type="button"
                  className="text-left font-semibold text-white hover:underline"
                  onClick={() =>
                    change({ ...slice, sport: r.sport, event: String(r.event) })
                  }
                >
                  {eventLabel(r)}
                </button>{" "}
                <Link
                  aria-label={r.name + " event hub"}
                  href={edition.sportEvents[r.sport] || edition.eventPath}
                  className="text-[#ffb866]"
                >
                  ↗
                </Link>
                <div className="text-xs text-[#8b9ab0]">
                  {r.date}
                  {r.team ? " · Team event" : ""}
                </div>
              </div>
              <div>
                <button
                  type="button"
                  className="font-bold"
                  style={{ color: colors[r.medal] }}
                  onClick={() => change({ ...slice, medal: r.medal })}
                >
                  {cap(r.medal)}
                </button>
                <div>
                  {r.profile ? (
                    <Link className="underline text-[#d5dfeb]" href={"/athletes/" + r.profile}>
                      {r.athlete} ↗
                    </Link>
                  ) : r.athlete === "Team" ? (
                    "Team"
                  ) : (
                    <button
                      type="button"
                      className="text-left text-[#d5dfeb] hover:underline"
                      onClick={() => {
                        setSearch("");
                        change(resultSlice(r));
                      }}
                    >
                      {r.athlete}
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
          {limit < visible.length && (
            <button
              type="button"
              className="mt-3 w-full rounded-xl border border-[#2a3157] bg-white/5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
              onClick={() => setLimit((n) => n + 25)}
            >
              Show more results ({visible.length - limit} remaining)
            </button>
          )}
        </>
      )}
    </section>
  );
}

export function TournamentLinks({
  sport,
  slug,
}: {
  sport: string;
  slug?: string;
}) {
  const { data } = useResults(youthGames);
  const rows =
    data?.filter((r) =>
      slug ? r.profile === slug : normal(r.sport) === normal(sport),
    ) || [];
  const matching = data?.find((r) => normal(r.sport) === normal(sport));
  if (!rows.length && !matching) return null;
  return (
    <aside className="mx-auto my-5 max-w-6xl rounded-xl border border-border bg-card p-4 text-sm">
      <Link
        className="font-bold text-primary hover:underline"
        href={tournamentUrl(youthGames, {
          sport: matching?.sport || rows[0].sport,
        })}
      >
        KIYG 2026 · {matching?.sport || rows[0].sport} medal results →
      </Link>
      {slug ? (
        rows.map((r, i) => (
          <Link
            key={i}
            className="mt-2 block underline"
            href={tournamentUrl(youthGames, resultSlice(r))}
          >
            {r.state} · {eventLabel(r)} · {cap(r.medal)}
          </Link>
        ))
      ) : (
        <details className="mt-2">
          <summary className="cursor-pointer">
            {rows.length} medals by state
          </summary>
          {[...new Set(rows.map((r) => r.state))].map((state) => (
            <div key={state} className="flex flex-wrap gap-3 border-b py-2">
              <Link
                href={tournamentUrl(youthGames, {
                  sport: rows[0].sport,
                  state,
                })}
              >
                {state}
              </Link>
              {medals.map((m) => {
                const n = rows.filter(
                  (r) => r.state === state && r.medal === m,
                ).length;
                return n ? (
                  <Link
                    key={m}
                    className="underline"
                    href={tournamentUrl(youthGames, {
                      sport: rows[0].sport,
                      state,
                      medal: m,
                    })}
                  >
                    {cap(m)} {n}
                  </Link>
                ) : null;
              })}
            </div>
          ))}
        </details>
      )}
    </aside>
  );
}
