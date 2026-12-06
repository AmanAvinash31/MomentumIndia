/**
 * Category explorer — the Option B chip strip (v1.4.33, port of the
 * approved preview's latest build).
 *
 * A compact white card directly under the KPI band and above the map:
 * "EXPLORE BY SPORT" kicker inline beside a wrapping row of pill chips
 * (All sports + top 8 + "View all 49 →"), with a live result line
 * underneath. No search input in the strip — the hero search is the
 * page's search (the directory's filter panel shares the same state).
 *
 * Picking a category filters the whole page's explore surfaces (This
 * Week, map, calendar, directory) — the Follow / Participate lists
 * stay curated, and On now / Next 3 stay unfiltered. Clicking the
 * selected chip again (or All sports) reverts everything.
 *
 * Result line (live values): every category shows the four splits —
 * "Directory N · This Week N · Map N plotted · Calendar N in
 * <Month>" — computed on the filtered set. "View all" expands the
 * site's real full 49-category A–Z list.
 */
import React, { useState } from "react";
import {
  Trophy, Target, Brain, Flag, Footprints, Zap,
  Accessibility, Medal, Waves, Bike, Dumbbell, Mountain, LayoutGrid, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface CategoryEntry {
  name: string;
  count: number;
  sports: string[];
}

interface SportChipEntry {
  name: string;
  count: number;
}

interface CategoryGridProps {
  top8: CategoryEntry[];
  all: CategoryEntry[];
  totalCategories: number;
  totalEvents: number;
  selectedCategory: string | null;
  onSelectCategory: (category: string | null) => void;
  /** M10: the sport inside the selected group (null = whole group). */
  selectedSport: string | null;
  /** M10: raw sports filed under the selected group, with counts. */
  sportChips: SportChipEntry[];
  onSelectSport: (sport: string | null) => void;
  directoryCount: number;
  weekCount: number;
  plottedCount: number;
  calendarCount: number;
  calendarMonthName: string;
}

/** Icon per category, by keyword; the preview shows a saffron-soft icon tile. */
function categoryIcon(name: string): LucideIcon {
  const n = name.toLowerCase();
  if (n.includes("chess") || n.includes("mind")) return Brain;
  if (n.includes("para")) return Accessibility;
  if (n.includes("marathon") || n.includes("running") || n.includes("endurance")) return Footprints;
  if (n.includes("racquet") || n.includes("cue") || n.includes("shoot") || n.includes("archery")) return Target;
  if (n.includes("combat") || n.includes("wrestl") || n.includes("box") || n.includes("judo") || n.includes("karate")) return Dumbbell;
  if (n.includes("traditional") || n.includes("indigenous") || n.includes("kabaddi") || n.includes("kho")) return Flag;
  if (n.includes("athletic")) return Zap;
  if (n.includes("swim") || n.includes("aquatic") || n.includes("sail") || n.includes("row")) return Waves;
  if (n.includes("cycl") || n.includes("motor")) return Bike;
  if (n.includes("mountain") || n.includes("trek") || n.includes("climb")) return Mountain;
  if (n.includes("cricket") || n.includes("hockey") || n.includes("football") || n.includes("league")) return Trophy;
  return Medal;
}

/** Every category shows its four splits (M11): the counts passed in
 * are already computed on the filtered set (directory / This Week /
 * map / calendar), so there is no per-category verification gap — the
 * old "only All sports and Cricket" gate hid live numbers. */

const chipBase =
  "inline-flex min-h-9 items-center gap-1.5 rounded-full border-[1.5px] px-3 py-[5px] text-[13.5px] font-semibold transition-colors cursor-pointer";
const chipIdle = "border-[var(--mi-events-line)] bg-white text-[var(--mi-ink)] hover:border-[var(--mi-saffron-ui)]";
/* v1.4.116 (contrast): the active chip's --mi-saffron-ui bg was 3.58:1
   under white text (and the count span's text-white/85 was 4.17:1 on
   it); --mi-saffron-text is 5.18:1 and the count now uses solid white. */
const chipActive = "border-[var(--mi-saffron-text)] bg-[var(--mi-saffron-text)] text-white";

export function EventsCategoryGrid({
  top8,
  all,
  totalCategories,
  totalEvents,
  selectedCategory,
  onSelectCategory,
  selectedSport,
  sportChips,
  onSelectSport,
  directoryCount,
  weekCount,
  plottedCount,
  calendarCount,
  calendarMonthName,
}: CategoryGridProps) {
  const [showAll, setShowAll] = useState(false);
  const selectedEntry = selectedCategory ? all.find((c) => c.name === selectedCategory) : undefined;
  const showSplits = true;
  // M10: a sport selection names the sport and the group it sits in,
  // so "Badminton · in Racquet & Cue Sports" can never be mistaken
  // for a standalone top-level category.
  const resultName = selectedSport
    ? `${selectedSport} · in ${selectedCategory}`
    : selectedCategory ?? "All sports";

  return (
    <section aria-label="Explore by sport" className="pv-wrap pb-1 pt-4">
      <div className="rounded-xl border border-[var(--mi-events-line)] bg-white px-4 pb-[9px] pt-[11px] shadow-[0_1px_3px_rgba(var(--mi-navy-rgb),0.08),0_6px_18px_rgba(var(--mi-navy-rgb),0.05)] max-[560px]:px-3.5 max-[560px]:pb-2.5 max-[560px]:pt-3">
        <div className="flex flex-col gap-[7px] min-[561px]:flex-row min-[561px]:items-start min-[561px]:gap-3.5">
          <span className="shrink-0 pt-0 font-['Barlow_Condensed'] text-xs font-semibold uppercase tracking-[0.18em] text-[var(--mi-saffron-text)] min-[561px]:pt-2.5">
            Explore by sport
          </span>
          <div className="flex flex-wrap gap-[7px]" role="group" aria-label="Sport categories" id="chipRow">
            <button
              type="button"
              aria-pressed={selectedCategory === null}
              onClick={() => onSelectCategory(null)}
              className={cn(chipBase, selectedCategory === null ? chipActive : chipIdle)}
            >
              All sports
              <span className={cn("text-[13px] font-medium", selectedCategory === null ? "text-white" : "text-[var(--mi-muted)]")}>
                {totalEvents}
              </span>
            </button>
            {top8.map((c) => {
              const active = selectedCategory === c.name;
              return (
                <button
                  key={c.name}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectCategory(active ? null : c.name)}
                  title={`${c.count} events`}
                  className={cn(chipBase, active ? chipActive : chipIdle)}
                >
                  {c.name}
                  <span className={cn("text-[13px] font-medium", active ? "text-white" : "text-[var(--mi-muted)]")}>
                    {c.count}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              aria-expanded={showAll}
              aria-controls="allPanel"
              onClick={() => setShowAll((v) => !v)}
              className={cn(
                chipBase,
                "border-dashed border-[var(--mi-saffron-text)] bg-white font-bold text-[var(--mi-saffron-text)] hover:border-[var(--mi-saffron-ui)] hover:bg-[var(--mi-saffron-soft)]",
              )}
            >
              {showAll ? "Hide full list ↑" : `View all ${totalCategories} →`}
            </button>
          </div>
        </div>

        {/* M10: sport chips inside the selected group. A grouped
            category (Racquet & Cue Sports, Combat Sports, Water
            Sports, …) shows one chip per sport it contains, with the
            same pill styling, counts and toggle behaviour as the
            category chips above — clicking the active sport chip (or
            another category, or All sports) clears it. Single-sport
            groups show no second row: the category chip already is
            that sport. The row only appears once a group is picked,
            so Badminton is one tap past its group chip. */}
        {selectedCategory && sportChips.length > 1 && (
          <div className="mt-[7px] flex flex-col gap-[7px] min-[561px]:flex-row min-[561px]:items-start min-[561px]:gap-3.5">
            <span className="shrink-0 pt-0 font-['Barlow_Condensed'] text-xs font-semibold uppercase tracking-[0.18em] text-[var(--mi-saffron-text)] min-[561px]:pt-2.5">
              In {selectedCategory}
            </span>
            <div className="flex flex-wrap gap-[7px]" role="group" aria-label={`Sports in ${selectedCategory}`} id="sportChipRow">
              {sportChips.map((s) => {
                const active = selectedSport === s.name;
                return (
                  <button
                    key={s.name}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelectSport(active ? null : s.name)}
                    title={`${s.count} events`}
                    className={cn(chipBase, active ? chipActive : chipIdle)}
                  >
                    {s.name}
                    {/* v1.4.116 (contrast): the count span on an active
                        sport chip was text-white/85 on the saffron chip
                        (4.17:1) — solid white passes (5.18:1). */}
                    <span className={cn("text-[13px] font-medium", active ? "text-white" : "text-[var(--mi-muted)]")}>
                      {s.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <p id="resultLine" aria-live="polite" className="mb-px mt-[7px] min-h-5 text-[13.5px] text-[var(--mi-ink-2)]">
          <strong className="font-bold text-[var(--mi-ink)]">{resultName}</strong>
          {showSplits
            ? ` — Directory ${directoryCount} · This Week ${weekCount} · Map ${plottedCount} plotted · Calendar ${calendarCount} in ${calendarMonthName}`
            : ` — ${selectedEntry?.count ?? 0} events`}
        </p>

        {showAll && (
          <div id="allPanel" className="mt-2.5 border-t border-dashed border-[var(--mi-events-line)] pt-3">
            <div className="grid grid-cols-1 gap-2 min-[900px]:grid-cols-3">
              {all.map((c) => {
                const active = selectedCategory === c.name;
                const Icon = categoryIcon(c.name);
                return (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => onSelectCategory(active ? null : c.name)}
                    className={cn(
                      "flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer",
                      active ? "border-[var(--mi-navy)] bg-[var(--mi-navy)] text-white" : "border-[var(--mi-events-line)] bg-white text-[var(--mi-ink)] hover:border-[var(--mi-saffron-ui)]",
                    )}
                  >
                    <span className={cn(
                      "grid h-8 w-8 shrink-0 place-items-center rounded-lg",
                      active ? "bg-white/15 text-white" : "bg-[var(--mi-saffron-soft)] text-[var(--mi-saffron-text)]",
                    )}>
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="flex-1 text-sm font-bold leading-tight">{c.name}</span>
                    <span className={cn("text-sm font-bold", active ? "text-white/70" : "text-[var(--mi-muted)]")}>
                      {c.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
