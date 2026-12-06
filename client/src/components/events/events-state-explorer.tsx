/**
 * State Explorer — the preview's State Explorer (exact port).
 *
 * A wrapping row of white chips ("Maharashtra 38", selected = navy)
 * above a white detail panel (radius 18px, padding 20px) with KPI
 * mini-tiles, orange/green/blue horizontal bars for the top sports,
 * and a "Still to come" list (the state's next events to begin).
 */
import React, { useState } from "react";
import { Link } from "wouter";
import { type StateSummary, type SportingEvent } from "./events-types";
import { MapPin, Trophy, ShieldCheck, CheckCircle2, Calendar } from "lucide-react";
import { cn } from "@/lib/utils";
import { focusedHubPath, hubSportOf } from "@shared/events-hubs";

interface StateExplorerProps {
  states: StateSummary[];
  onSelectState?: (state: string) => void;
  onSelectEvent?: (event: SportingEvent) => void;
}

const BAR_COLORS = ["var(--mi-saffron-ui)", "var(--mi-green-ui)", "var(--mi-blue)"];
/* v1.4.116 (contrast): the count text uses the bar colour, but the
   saffron bar colour (#e8590c) is 3.58:1 as text on white. The text
   twin uses --mi-saffron-text (5.18:1); the bars themselves are
   decorative and keep their colours. Green (#15803d, 5.02) and blue
   already pass as text. */
const BAR_TEXT_COLORS = ["var(--mi-saffron-text)", "var(--mi-green-ui)", "var(--mi-blue)"];

export function EventsStateExplorer({ states, onSelectState }: StateExplorerProps) {
  const [selectedStateName, setSelectedStateName] = useState<string>(states[0]?.state || "Maharashtra");

  const currentState = states.find((s) => s.state === selectedStateName) || states[0];
  // v1.4.21: the headline counts Indian states & UTs only; the explorer
  // still lists every host region, including Chungcheong, South Korea
  // (v-366). Computed here so the kicker and the note can never drift
  // from the data (a region with no country recorded counts as Indian,
  // matching countIndianStates in shared/events-directory).
  const indianCount = states.filter((s) => s.country == null || s.country === "India").length;
  const foreignRegions = states.filter((s) => s.country != null && s.country !== "India");

  const sportsChartData = currentState
    ? Object.entries(currentState.sports)
        .map(([sport, count]) => ({ sport, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 6)
    : [];

  return (
    <section aria-label="State explorer" className="pv-wrap pv-section">
      <div className="mb-4">
        <span className="pv-kicker text-[var(--mi-saffron-text)]">{indianCount} States &amp; Union Territories</span>
        <h2 className="pv-h2 mt-1 text-[var(--mi-ink)]">Regional Sports Explorer</h2>
        <p className="mt-1 text-sm text-[var(--mi-muted)]">
          Pick a state to see its events, top sports and what is still to come. The explorer lists{" "}
          {states.length} host regions in all — the {indianCount} Indian states &amp; UTs
          {foreignRegions.length > 0 && (
            <>
              {" "}plus {foreignRegions.map((s) => `${s.state}, ${s.country}`).join(" and ")}, host
              {foreignRegions.length === 1 ? "" : "s"} of an event held abroad
            </>
          )}
          .
        </p>
      </div>

      {/* Wrapping row of white state chips (preview); selected = navy */}
      <div className="flex flex-wrap gap-2">
        {states.map((s) => {
          const active = s.state === selectedStateName;
          return (
            <button
              key={s.state}
              type="button"
              onClick={() => {
                setSelectedStateName(s.state);
                onSelectState?.(s.state);
              }}
              className={cn(
                "rounded-[10px] border px-3 py-2 text-sm font-bold transition-colors cursor-pointer",
                active
                  ? "border-[var(--mi-navy)] bg-[var(--mi-navy)] text-white"
                  : "border-[var(--mi-events-line)] bg-white text-[var(--mi-ink)] hover:border-[var(--mi-saffron-ui)]",
              )}
            >
              {s.state}{" "}
              <span className={active ? "text-[var(--mi-saffron-300)]" : "text-[var(--mi-saffron-text)]"}>{s.count}</span>
            </button>
          );
        })}
      </div>

      {/* White detail panel (preview) */}
      {currentState && (
        <div className="mt-4 rounded-[18px] border border-[var(--mi-events-line)] bg-white p-5 shadow-[0_10px_30px_rgba(var(--mi-navy-rgb),0.12)]">
          <div className="flex flex-wrap items-center gap-2">
            <MapPin className="h-5 w-5 text-[var(--mi-saffron-text)]" />
            <h3 className="font-['Barlow_Condensed'] text-2xl font-bold uppercase text-[var(--mi-ink)]">
              {currentState.state}
            </h3>
            <span className="text-sm text-[var(--mi-muted)]">
              {currentState.count} {currentState.count === 1 ? "event" : "events"} in 2026–27
              {/* v1.4.21: a host region abroad shows its country, so
                  Chungcheong is never mistaken for an Indian state. */}
              {currentState.country && currentState.country !== "India" ? ` · ${currentState.country}` : ""}
            </span>
            {/* v1.4.54: the selected state's hub page.
                v1.4.60: state hubs are shelved, so the link hides
                unless the state hub is in the focused set. */}
            {(() => {
              const href = focusedHubPath({ state: currentState.state });
              return href ? (
                <Link href={href} className="ml-auto text-sm font-bold text-[var(--mi-saffron-text)] underline decoration-[var(--mi-saffron-text)] underline-offset-2 hover:text-[var(--mi-saffron-deep)]">
                  View all {currentState.state} events →
                </Link>
              ) : null;
            })()}
          </div>

          {/* KPI mini-tiles */}
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-[14px] bg-[var(--mi-events-bg)] p-4">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--mi-muted)]">Total Events</span>
              <p className="mt-1 font-['Barlow_Condensed'] text-2xl font-bold text-[var(--mi-ink)]">{currentState.count}</p>
              <span className="text-[10px] text-[var(--mi-muted)]">In the 2026–27 calendar</span>
            </div>
            <div className="rounded-[14px] bg-[var(--mi-events-bg)] p-4">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--mi-muted)]">Coverage</span>
              <p className="mt-1 font-['Barlow_Condensed'] text-2xl font-bold text-[var(--mi-green-ui)]">{currentState.completeness}%</p>
              <span className="flex items-center gap-1 text-[10px] text-[var(--mi-muted)]">
                <CheckCircle2 className="h-3 w-3 text-[var(--mi-green-ui)]" /> Research verified
              </span>
            </div>
            <div className="rounded-[14px] bg-[var(--mi-events-bg)] p-4">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--mi-muted)]">Key Host Cities</span>
              <p className="mt-1 truncate font-['Barlow_Condensed'] text-lg font-bold text-[var(--mi-ink)]">
                {currentState.cities.length === 0
                  ? "Statewide"
                  : currentState.cities.slice(0, 2).map((city, i) => {
                      // v1.4.60: a focused city links to its city hub;
                      // any other city stays plain text.
                      const href = focusedHubPath({ city });
                      return (
                        <React.Fragment key={city}>
                          {i > 0 ? ", " : ""}
                          {href ? (
                            <Link href={href} className="underline decoration-[var(--mi-saffron-text)] underline-offset-2 hover:text-[var(--mi-saffron-text)]">{city}</Link>
                          ) : (
                            city
                          )}
                        </React.Fragment>
                      );
                    })}
              </p>
              <span className="text-[10px] text-[var(--mi-muted)]">{currentState.cities.length} verified cities</span>
            </div>
            <div className="rounded-[14px] bg-[var(--mi-events-bg)] p-4">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--mi-muted)]">Top Discipline</span>
              <p className="mt-1 truncate font-['Barlow_Condensed'] text-lg font-bold text-[var(--mi-saffron-text)]">
                {sportsChartData[0]?.sport || "Multi-Discipline"}
              </p>
              <span className="text-[10px] text-[var(--mi-muted)]">
                {sportsChartData[0]?.count || currentState.count} competitions
              </span>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Top sports — orange/green/blue horizontal bars */}
            <div>
              <h4 className="flex items-center gap-2 font-['Barlow_Condensed'] text-lg font-bold uppercase text-[var(--mi-ink)]">
                <Trophy className="h-4 w-4 text-[var(--mi-saffron-text)]" />
                Leading sports hosted in {currentState.state}
              </h4>
              <div className="mt-3 space-y-2.5">
                {sportsChartData.map((s, idx) => {
                  const pct = Math.round((s.count / Math.max(1, currentState.count)) * 100);
                  const color = BAR_COLORS[idx % BAR_COLORS.length];
                  const textColor = BAR_TEXT_COLORS[idx % BAR_TEXT_COLORS.length];
                  return (
                    <div key={s.sport} className="space-y-1">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        {/* v1.4.54: each leading sport links to its sport-in-this-state hub.
                            v1.4.60: sport–state hubs are shelved, so the
                            sport renders as plain text unless its hub
                            is in the focused set (it never is now). */}
                        {(() => {
                          const href = focusedHubPath({ sport: hubSportOf(s.sport), state: currentState.state });
                          return href ? (
                            <Link href={href} className="text-[var(--mi-ink)] underline decoration-transparent underline-offset-2 hover:text-[var(--mi-saffron-text)] hover:decoration-[var(--mi-saffron-text)]">{s.sport}</Link>
                          ) : (
                            <span className="text-[var(--mi-ink)]">{s.sport}</span>
                          );
                        })()}
                        <span className="font-bold" style={{ color: textColor }}>{s.count} ({pct}%)</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--mi-events-surface-2)]">
                        <div className="h-full rounded-full transition-all duration-300" style={{ width: `${pct}%`, backgroundColor: color }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Still to come */}
            <div>
              <h4 className="flex items-center gap-2 font-['Barlow_Condensed'] text-lg font-bold uppercase text-[var(--mi-ink)]">
                <Calendar className="h-4 w-4 text-[var(--mi-saffron-text)]" />
                Still to come ({currentState.upcomingCount})
              </h4>
              {currentState.majorEvents.length > 0 ? (
                <ul className="mt-3 space-y-2">
                  {currentState.majorEvents.map((name) => (
                    <li key={name} className="flex items-start gap-2 rounded-xl bg-[var(--mi-events-bg)] px-3 py-2.5 text-sm font-semibold text-[var(--mi-ink)]">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--mi-green-ui)]" />
                      {name}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-[var(--mi-muted)]">
                  No upcoming events in {currentState.state} — the finished ones are in the directory.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
