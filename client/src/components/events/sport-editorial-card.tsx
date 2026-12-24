import { MapPin, Newspaper } from "lucide-react";
import { formatCityTierLabel } from "@shared/india-cities";
import { PURGED_FALLBACK_IMAGES } from "@/lib/news-media";
import { sportHeroColor } from "./event-detail-helpers";
import { SportIcon } from "./sport-icons";

/** Return true only for specific, non-generic discipline photos (never stretched stadium/crowd/ceremony fallbacks). */
export function isSpecificSportPhoto(src: string | null | undefined): src is string {
  if (!src) return false;
  const clean = src.trim().toLowerCase();
  if (PURGED_FALLBACK_IMAGES.has(clean)) return false;
  return clean.startsWith("/img/") || clean.startsWith("https://");
}

export function SportEditorialBanner({
  sport,
  city,
  tier,
  variant = "card",
  className = "",
}: {
  sport: string;
  city?: string | null;
  tier?: string | null;
  variant?: "card" | "hero";
  className?: string;
}) {
  const [c1, c2] = sportHeroColor(sport);
  const cleanCity = city && !/^(multiple|tbc|tba|not published)$/i.test(city.trim()) ? city.trim() : null;
  const tierLabel = tier ? (formatCityTierLabel(tier) || tier) : null;

  if (variant === "hero") {
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
        style={{
          background: `radial-gradient(circle at 82% 24%, ${c1}44 0%, transparent 52%), radial-gradient(circle at 18% 82%, ${c2}55 0%, transparent 58%), linear-gradient(135deg, #071028 0%, #0d1a3d 55%, #060c1a 100%)`,
        }}
      >
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)",
            backgroundSize: "38px 38px",
          }}
        />
        <div className="absolute -right-8 top-6 opacity-[0.14]">
          <SportIcon name={sport} className="h-56 w-56 text-white" />
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative flex h-full w-full flex-col justify-between overflow-hidden p-3.5 text-white ${className}`}
      style={{
        background: `radial-gradient(circle at 85% 18%, ${c1}55 0%, transparent 55%), linear-gradient(135deg, ${c2}cc 0%, #09132e 82%)`,
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/25 bg-black/25 backdrop-blur-sm">
          <SportIcon name={sport} className="h-6 w-6 text-white" />
        </span>
        {tierLabel && (
          <span className="rounded-full border border-white/25 bg-black/35 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white/95">
            {tierLabel}
          </span>
        )}
      </div>
      <div className="relative z-10 mt-auto flex items-end justify-between gap-2">
        <div>
          <span className="block text-[10px] font-extrabold uppercase tracking-[0.14em] text-white/80">
            {sport}
          </span>
          {cleanCity && (
            <span className="mt-0.5 inline-flex items-center gap-1 text-xs font-bold text-white">
              <MapPin className="h-3 w-3 shrink-0 opacity-85" aria-hidden="true" />
              {cleanCity}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/** High-contrast dark-navy Momentum Desk Editorial Card for legal, governance, or non-photo stories. */
export function NewsEditorialCard({
  categoryBadge,
  sport,
  headline,
  compact = false,
  className = "",
}: {
  categoryBadge: string;
  sport: string;
  headline?: string;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#0A0F1D] text-white ${compact ? "p-3" : "p-5 sm:p-6"} ${className}`}
      style={{
        background:
          "radial-gradient(circle at 86% 14%, rgba(56,189,248,0.22) 0%, transparent 50%), radial-gradient(circle at 12% 90%, rgba(249,115,22,0.18) 0%, transparent 48%), #0A0F1D",
      }}
    >
      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#38BDF8] via-[#2563EB] to-[#F97316]" />
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/35 bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-sky-300">
          <Newspaper className="h-3 w-3 text-orange-400" aria-hidden="true" />
          {compact ? categoryBadge.split("·").pop()?.trim() || "DESK" : categoryBadge}
        </span>
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/[0.05]">
          <SportIcon name={sport} className="h-4 w-4 text-sky-300" />
        </span>
      </div>
      {!compact && headline ? (
        <div className="my-auto pt-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-orange-400">
            Momentum India Desk · Verified Dispatch
          </p>
          <p className="mt-1.5 line-clamp-2 font-display text-lg font-bold leading-snug text-white sm:text-xl">
            {headline}
          </p>
        </div>
      ) : null}
      <div className="mt-auto flex items-center justify-between gap-2 pt-2 text-[10px] font-semibold uppercase tracking-wider text-slate-300">
        <span>{sport}</span>
        <span className="text-sky-400">Editorial</span>
      </div>
    </div>
  );
}
