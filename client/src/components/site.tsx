import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { ChevronUp, Trophy, type LucideIcon, Search, ArrowRight, Check, Loader2, Feather, Globe2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { usePrefs } from "@/lib/prefs";
import { IMG, ATHLETE_PHOTOS, type MedalCode } from "@/data";
import { apiRequest } from "@/lib/queryClient";
import { ThemeToggle3Way } from "./theme-toggle";
import { cn } from "@/lib/utils";
import { responsiveSrcSet } from "@/lib/image-fit";
import { prefersReducedMotion, useInViewOnce } from "@/lib/motion";
import "../mi-site-v18.css";

/* ---------------- primitives ---------------- */
export const Container = ({ className, children }: { className?: string; children: ReactNode }) => (
  <div className={cn("mx-auto w-full max-w-[1320px] px-4 sm:px-6 lg:px-10", className)}>{children}</div>
);

export function Logo({ className, animated = true }: { className?: string; animated?: boolean }) {
  const id = useId().replace(/:/g, "");
  const spokes = Array.from({ length: 24 }, (_, i) => i * 15);
  return (
    <svg viewBox="0 0 40 40" className={cn("mi-logo overflow-visible", animated && "mi-logo--anim", className)} aria-hidden="true" fill="none">
      <defs>
        <linearGradient id={`tri-${id}`} x1="0" y1="0" x2="40" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FF9933" /><stop offset=".36" stopColor="#FF9933" />
          <stop offset=".36" stopColor="#F7F7F2" /><stop offset=".64" stopColor="#F7F7F2" />
          <stop offset=".64" stopColor="#1DB954" /><stop offset="1" stopColor="#138808" />
        </linearGradient>
        <linearGradient id={`glint-${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".5" stopColor="#fff" stopOpacity=".9" /><stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`clip-${id}`}><rect x="1" y="1" width="38" height="38" rx="9" /></clipPath>
      </defs>
      <rect x="1" y="1" width="38" height="38" rx="9" fill="#0A1226" />
      <rect x="1.5" y="1.5" width="37" height="37" rx="8.5" stroke="rgba(255,255,255,0.16)" />
      <g clipPath={`url(#clip-${id})`}>
        <rect className="mi-logo-glint" x="-20" y="-4" width="14" height="48" fill={`url(#glint-${id})`} opacity=".22" transform="skewX(-18)" />
      </g>
      <path className="mi-logo-pulse" pathLength={100} d="M5 23h7l3.5-11 6 17 3.5-10 2.5 4H30" stroke={`url(#tri-${id})`} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      <g className="mi-logo-chakra">
        <circle cx="33.5" cy="23" r="4.2" fill="#F7F7F2" />
        <circle cx="33.5" cy="23" r="3.5" stroke="#0A2A8C" strokeWidth=".7" />
        {spokes.map(a => <line key={a} x1="33.5" y1="23" x2={33.5 + 3.3 * Math.cos((a * Math.PI) / 180)} y2={23 + 3.3 * Math.sin((a * Math.PI) / 180)} stroke="#0A2A8C" strokeWidth=".32" />)}
        <circle cx="33.5" cy="23" r=".9" fill="#0A2A8C" />
      </g>
    </svg>
  );
}

export const TAGLINE = "The pulse of Indian sport.";

export function Kicker({ children, className, color }: { children: ReactNode; className?: string; color?: string }) {
  return (
    <span className={cn("mi-eyebrow inline-flex items-center gap-2 font-mono text-[0.72rem] font-semibold uppercase tracking-[0.18em]", className)} style={color ? { color } : undefined}>
      <span className="inline-block h-1.5 w-3.5 shrink-0 rounded-full bg-current opacity-85" aria-hidden="true" />
      {children}
    </span>
  );
}

const slug = (n: ReactNode) => typeof n === "string" ? n.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) : undefined;

export function SectionHead({ kicker, title, action, className, dek }: { kicker?: string; title: ReactNode; action?: ReactNode; className?: string; dek?: ReactNode }) {
  const id = slug(title);
  return (
    <div id={id ? `s-${id}` : undefined} className={cn("mi-section-head mb-7 scroll-mt-36 md:mb-10", className)}>
      <div className="mi-sh-grid grid gap-4">
      <div className="min-w-0">
        {kicker && <Kicker className="mb-3 text-gold-ink">{kicker}</Kicker>}
        <h2 className="text-balance font-display text-[clamp(1.7rem,1.1rem+2vw,2.9rem)] font-bold leading-[1.02] text-foreground">{title}</h2>
      </div>
      {(dek || action) && <div className="mi-sh-side flex flex-col items-start gap-3">
        {dek && <p className="max-w-xl text-pretty text-muted-foreground">{dek}</p>}
        {action}
      </div>}
      </div>
    </div>
  );
}

export function ScrollButtons() {
  const [y, setY] = useState(0);
  const [scrollingDown, setScrollingDown] = useState(false);
  const prevY = useRef(0);

  useEffect(() => {
    const on = () => {
      const currentY = window.scrollY;
      setScrollingDown(currentY > prevY.current && currentY > 600);
      prevY.current = currentY;
      setY(currentY);
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  if (y < 600 || scrollingDown) return null;

  return (
    <div className="fixed bottom-6 right-5 z-40 hidden lg:block">
      <button
        data-testid="button-scroll-top"
        aria-label="Back to top"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        className="mi-fab grid h-10 w-10 place-items-center rounded-full shadow-lg transition-transform hover:scale-105 active:scale-95"
      >
        <ChevronUp className="h-5 w-5" />
      </button>
    </div>
  );
}

export const MoreLink = ({ href, children, testid }: { href: string; children: ReactNode; testid?: string }) => (
  <Link href={href} data-testid={testid} className="group inline-flex items-center gap-1.5 text-sm font-bold text-foreground hover:text-primary">
    {children}<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
  </Link>
);

export const MEDAL_CLS: Record<MedalCode, string> = { G: "bg-gold", S: "bg-silver", B: "bg-bronze" };
export const MedalDot = ({ m, className }: { m: MedalCode; className?: string }) => (
  <span role="img" className={cn("inline-block h-3 w-3 shrink-0 rounded-full ring-2 ring-background", MEDAL_CLS[m], className)} aria-label={{ G: "Gold", S: "Silver", B: "Bronze" }[m]} />
);

export function MedalTriplet({ g, s, b, size = "md", className }: { g: number; s: number; b: number; size?: "sm" | "md" | "lg"; className?: string }) {
  const num = size === "lg" ? "text-3xl md:text-4xl" : size === "md" ? "text-xl" : "text-base";
  return (
    <div className={cn("flex items-center gap-4 tnum", className)}>
      {([["G", g], ["S", s], ["B", b]] as [MedalCode, number][]).map(([m, v]) => (
        <span key={m} className="flex items-center gap-1.5"><MedalDot m={m} /><span className={cn("font-display font-semibold", num)}>{v}</span></span>
      ))}
    </div>
  );
}

/** Stacked gold/silver/bronze bar — v1.4.175: the bar grows from 0 to its
 * final widths on scroll into view (staggered via delayMs), and renders
 * full width immediately under reduced motion or without
 * IntersectionObserver. The widths are always the final widths — only
 * the reveal is animated. Totals are facts, not decoration. */
export function StackBar({ g, s, b, max, className, delayMs = 0 }: { g: number; s: number; b: number; max?: number; className?: string; delayMs?: number }) {
  const [ref, inView] = useInViewOnce<HTMLDivElement>(0.2);
  const t = g + s + b; const m = max ?? t;
  const w = (v: number) => (m > 0 ? `${(v / m) * 100}%` : "0%");
  return (
    <div ref={ref} className={cn("mi-bar-grow flex h-2.5 w-full overflow-hidden rounded-full bg-muted", className)} role="img" aria-label={`${g} gold, ${s} silver, ${b} bronze`}>
      {t > 0 && <><span className="bg-gold" style={{ width: inView ? w(g) : "0%", transitionDelay: `${delayMs}ms` }} /><span className="bg-silver" style={{ width: inView ? w(s) : "0%", transitionDelay: `${delayMs}ms` }} /><span className="bg-bronze" style={{ width: inView ? w(b) : "0%", transitionDelay: `${delayMs}ms` }} /></>}
    </div>
  );
}

export function CountUp({ to, className, duration = 900 }: { to: number; className?: string; duration?: number }) {
  // v1.4.175: counts 0 → to over ~900ms when the total scrolls into view.
  // The value starts at 0, so a below-fold total never flashes its final
  // value before counting up; a total already in view on mount is set to
  // its final value in a layout effect, before paint, so it never flashes
  // 0 next to its breakdown. The aria-label always carries the final
  // value, so screen readers (and the "totals are facts" rule) never see
  // an intermediate number; reduced motion / no IntersectionObserver
  // renders the final value immediately.
  const [ref, inView, scrolledIn] = useInViewOnce<HTMLSpanElement>(0.15);
  const [value, setValue] = useState(0);
  const settled = useRef(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof window === "undefined") return;
    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) {
      settled.current = true;
      setValue(to);
    }
  }, [to]);
  useEffect(() => {
    if (!inView || settled.current) return;
    if (!scrolledIn || prefersReducedMotion()) {
      settled.current = true;
      setValue(to);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      setValue(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, scrolledIn, to, duration]);
  return <span ref={ref} className={cn("tnum", className)} aria-label={(Number(to ?? 0) || 0).toLocaleString("en-IN")}>{(Number(value ?? 0) || 0).toLocaleString("en-IN")}</span>;
}

export function Reveal({ children, className }: { children: ReactNode; className?: string; delay?: number }) {
  return <div className={className}>{children}</div>;
}

export function Img({
  src,
  srcSet,
  sizes,
  alt,
  className,
  eager,
  fit = "cover",
  width = 800,
  height = 600,
  fallbackIcon: FallbackIcon = Trophy,
}: {
  src?: string | null;
  srcSet?: string;
  sizes?: string;
  alt: string;
  className?: string;
  eager?: boolean;
  /** "cover" (default) fills the frame; "contain" shows the whole photo — v1.4.82 verified athlete photos are never cropped. */
  fit?: "cover" | "contain";
  width?: number;
  height?: number;
  fallbackIcon?: LucideIcon;
}) {
  const { lite } = usePrefs();
  const [error, setError] = useState(!src);
  const cleanSrc = src ? (src.startsWith("./") ? src.slice(1) : src) : "";

  if (lite) return <div role={alt ? "img" : undefined} aria-label={alt || undefined} className={cn("lite-ph h-full w-full", className)} />;

  // Responsive WebP variants (v1.4.116): the shared map in @/lib/image-fit
  // covers every photo that has right-sized variants on disk (the two
  // largest photos from v1.4.16 plus the full v1.4.116 set — stock photos
  // and the 60 v1.4.82 library photos (57 athletes + 3 teams). The 1,039
  // v1.4.125 converted photos have no variants by design (roster
  // profiles render a plain <img>); responsiveSrcSet returns undefined for
  // them and callers keep the original as src. Browsers that support srcSet
  // download the 400/800/1200w WebP instead of the full-size file; an
  // explicit srcSet prop always wins over the map.
  const effectiveSrcSet = srcSet ?? responsiveSrcSet(cleanSrc);
  const effectiveSizes = sizes ?? (effectiveSrcSet ? "(max-width: 480px) 400px, (max-width: 768px) 800px, 1200px" : undefined);

  if (error || !cleanSrc) {
    return (
      <div
        role="img"
        aria-label={alt || "Sport illustration"}
        className={cn(
          "relative flex h-full w-full items-center justify-center overflow-hidden bg-[var(--surface-2)] border border-[var(--border)]",
          className
        )}
        style={{
          background: "linear-gradient(135deg, var(--surface-2) 0%, var(--surface) 100%)",
        }}
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(255,138,43,0.12),transparent_70%)] pointer-events-none" />
        <FallbackIcon className="h-8 w-8 text-[var(--accent)] opacity-70" strokeWidth={1.5} />
      </div>
    );
  }

  return (
    <img
      src={cleanSrc}
      srcSet={effectiveSrcSet}
      sizes={effectiveSizes}
      alt={alt}
      width={width}
      height={height}
      {...(eager ? { fetchpriority: "high" } : {})}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      onError={() => setError(true)}
      className={cn(fit === "contain" ? "h-full w-full object-contain object-center" : "h-full w-full object-cover object-center", className)}
    />
  );
}

export function useCountdown(at: string | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { if (!at) return; const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, [at]);
  if (!at) return null;
  const ms = Math.max(0, new Date(at).getTime() - now);
  return { d: Math.floor(ms / 864e5), h: Math.floor(ms / 36e5) % 24, m: Math.floor(ms / 6e4) % 60, s: Math.floor(ms / 1e3) % 60, done: ms === 0 };
}

export function ThemeToggle({ compact, className }: { compact?: boolean; className?: string }) {
  return <ThemeToggle3Way compact={compact} className={className} />;
}

export function Header({ onSearch, miniTitle }: {
  onSearch: () => void;
  miniTitle?: string;
}) {
  const { t, language, setLanguage, translationUnavailable } = usePrefs();
  const brandRef = useRef<HTMLAnchorElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const [loc] = useLocation();

  const isActive = (href: string) =>
    href === "/" ? loc === "/" : loc === href || loc.startsWith(href + "/");

  const majorEventsActive =
    isActive("/major-events") || isActive("/next-major") || isActive("/games/ahmedabad-2030");
  const eventsActive = isActive("/events") || isActive("/local-events");
  const newsActive = isActive("/news") || isActive("/match-centre");
  const athletesActive = isActive("/athletes");
  const moreActive =
    isActive("/legacy") ||
    isActive("/india-sports-vision-2030") ||
    isActive("/facilities") ||
    isActive("/fan-zone") ||
    isActive("/faq") ||
    isActive("/games");

  useEffect(() => {
    document.querySelectorAll<HTMLDetailsElement>("[data-nav-drop][open]").forEach((d) => { d.open = false; });
  }, [loc]);

  useEffect(() => {
    const drops = Array.from(document.querySelectorAll<HTMLDetailsElement>("[data-nav-drop]"));
    const onToggle = (e: Event) => {
      const d = e.target as HTMLDetailsElement;
      if (!d.open) return;
      drops.forEach((o) => { if (o !== d) o.open = false; });
    };
    const onClick = (e: MouseEvent) => {
      drops.forEach((d) => { if (d.open && !d.contains(e.target as Node)) d.open = false; });
    };
    const focusables = (d: HTMLDetailsElement): HTMLElement[] => {
      const summary = d.querySelector<HTMLElement>("summary");
      const links = Array.from(d.querySelectorAll<HTMLElement>(".drop-panel a[href]"));
      return [summary, ...links].filter((el): el is HTMLElement => !!el);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") drops.forEach((d) => { d.open = false; });
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Home" && e.key !== "End") return;
      const target = e.target as HTMLElement | null;
      const drop = target?.closest?.("[data-nav-drop]") as HTMLDetailsElement | null;
      if (!drop) return;
      const items = focusables(drop);
      if (items.length === 0) return;
      if (!drop.open) {
        if (e.key === "ArrowDown" && target?.tagName === "SUMMARY") {
          e.preventDefault();
          drop.open = true;
          items[1]?.focus();
        }
        return;
      }
      const idx = items.indexOf(document.activeElement as HTMLElement);
      if (idx === -1) return;
      e.preventDefault();
      let next = idx;
      if (e.key === "ArrowDown") next = (idx + 1) % items.length;
      else if (e.key === "ArrowUp") next = (idx - 1 + items.length) % items.length;
      else if (e.key === "Home") next = 0;
      else if (e.key === "End") next = items.length - 1;
      items[next]?.focus();
    };
    drops.forEach((d) => d.addEventListener("toggle", onToggle));
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      drops.forEach((d) => d.removeEventListener("toggle", onToggle));
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const replayLogo = () => {
    const brand = brandRef.current;
    if (!brand || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    brand.classList.remove("logo-play");
    void brand.offsetWidth;
    brand.classList.add("logo-play");
    window.setTimeout(() => brand.classList.remove("logo-play"), 1300);
  };

  const hoverOpen = (e: React.MouseEvent<HTMLDetailsElement>) => {
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches && !e.currentTarget.open) {
      e.currentTarget.open = true;
    }
  };
  const hoverClose = (e: React.MouseEvent<HTMLDetailsElement>) => {
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches && e.currentTarget.open) {
      e.currentTarget.open = false;
    }
  };

  return (
    <header className="site mi-site-v18 sticky top-0 z-50">
      <div className="wrap header-in">
        <Link href="/" ref={brandRef} data-testid="link-home" className="brand" aria-label="The Momentum India home" id="brand-logo" onClick={replayLogo}>
          <Logo className="h-9 w-9" />
          <span className="wordmark">
            <span className="wm-name" aria-label="The Momentum India" data-no-translate>
              <span className="wm-part">The</span>
              <span className="wm-gap" aria-hidden="true"> </span>
              <span className="wm-part">Momentu</span>
              <span className="wm-seam"><span className="wm-m">m</span><span className="wm-gap" aria-hidden="true"> </span><span className="wm-I">I</span></span>
              <span className="wm-part wm-part--rest">ndia</span>
            </span>
            <span className="wm-tag">{TAGLINE}</span>
          </span>
        </Link>

        {miniTitle && (
          <span className="mi-196-mini-title" aria-hidden="true">{miniTitle}</span>
        )}

        <nav className="primary" aria-label="Primary" ref={navRef}>
          <Link href="/" data-testid="nav-home" className={cn(isActive("/") && "is-active")}>Home</Link>

          <Link href="/live" data-testid="nav-live" className={cn(isActive("/live") && "is-active")}>Live</Link>
          <Link href="/major-events" data-testid="nav-events-major" className={cn(majorEventsActive && "is-active")}>Major Events</Link>

          <Link href="/events" data-testid="nav-events" className={cn(eventsActive && "is-active")}>Events</Link>

          <Link href="/athletes" data-testid="nav-athletes" className={cn(athletesActive && "is-active")}>Athletes</Link>

          <details className={cn("nav-drop", newsActive && "is-active")} data-nav-drop onMouseEnter={hoverOpen} onMouseLeave={hoverClose}>
            <summary data-testid="nav-news">News <span className="chev" aria-hidden="true">▾</span></summary>
            <div className="drop-panel">
              <p className="drop-cat">Desk &amp; Live</p>
              <Link href="/news" data-testid="nav-news-latest">Latest News<span className="drop-sub">Momentum India Desk stories</span></Link>
              <Link href="/match-centre" data-testid="nav-news-match-centre">Match Centre<span className="drop-sub">Live results, fixtures &amp; the Desk board</span></Link>
            </div>
          </details>

          <Link href="/funzone" data-testid="nav-funzone" className={cn(isActive("/funzone") && "is-active")}>Funzone</Link>
          <details className={cn("nav-drop nav-more relative", moreActive && "is-active")} data-nav-drop onMouseEnter={hoverOpen} onMouseLeave={hoverClose}>
            <summary data-testid="nav-more">More <span className="chev" aria-hidden="true">▾</span></summary>
            <div className="drop-panel drop-right right-0 top-[calc(100%+10px)] z-50 shadow-2xl">
              <p className="drop-cat">Discover</p>
              <Link href="/khelo-india-medal-tally" data-testid="nav-kiyg-tally">KIYG 2026 Medal Tally<span className="drop-sub">Live state &amp; sport standings</span></Link>
              <Link href="/legacy" data-testid="nav-legacy">Legacy<span className="drop-sub">India's Olympic, Asian &amp; CWG medal history</span></Link>
              <Link href="/india-sports-vision-2030">Vision 2030<span className="drop-sub">Research &amp; India's sporting roadmap</span></Link>
              <Link href="/facilities">Training Facilities<span className="drop-sub">SAI centres &amp; Khelo India academies</span></Link>
              <Link href="/faq">Sports Desk Q&amp;A<span className="drop-sub">Your questions, answered</span></Link>
              <div className="drop-sep" aria-hidden="true" />
              <p className="drop-cat">Past Games &amp; Archives</p>
              <Link href="/games/asian-games/aichi-nagoya-2026" data-testid="nav-archives-aichi">Aichi-Nagoya 2026<span className="drop-sub">Asian Games archive</span></Link>
              <Link href="/games/commonwealth-games/glasgow-2026" data-testid="nav-archives-glasgow">Glasgow 2026<span className="drop-sub">Commonwealth Games archive</span></Link>
              <Link href="/games/ahmedabad-2030" data-testid="nav-next-major-ahmedabad">Ahmedabad 2030<span className="drop-sub">Commonwealth Games · Oct 2030</span></Link>
            </div>
          </details>
        </nav>

        <button type="button" data-testid="header-search-bar" onClick={onSearch} className="mi-hdr-search hidden xl:flex">
          <Search className="h-4 w-4 shrink-0 text-[var(--mi-saffron-text)]" />
          <span className="min-w-0 flex-1 truncate">{t("search")}</span>
          <kbd className="mi-hdr-kbd hidden 2xl:inline">⌘K</kbd>
        </button>

        <div className="ml-auto flex items-center gap-1.5 lg:ml-2">
          <button
            type="button"
            data-testid="button-language"
            data-no-translate
            onClick={() => setLanguage(language === "en" ? "hi" : "en")}
            aria-label={translationUnavailable
              ? "Hindi translation unavailable; switch language to retry"
              : language === "en" ? "Switch to Hindi" : "Switch to English"}
            title={translationUnavailable ? "Hindi translation is temporarily unavailable." : language === "en" ? "हिंदी" : "English"}
            className="mi-hdr-iconbtn flex items-center gap-1"
          >
            <Globe2 className="h-[18px] w-[18px]" />
            <span className="hidden text-xs font-bold sm:inline">{language === "en" ? "हिंदी" : "EN"}</span>
          </button>
          {translationUnavailable && <span role="status" className="sr-only">Hindi translation is temporarily unavailable; some text remains in English.</span>}
          <button type="button" data-testid="button-search" onClick={onSearch} aria-label={t("search")} className="mi-hdr-iconbtn xl:hidden">
            <Search className="h-[18px] w-[18px]" />
          </button>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

/* ---------------- newsletter ---------------- */
const INTERESTS = [["asian", "Asian Games"], ["cwg", "Commonwealth Games"], ["oly", "Olympics"]] as const;
export function NewsletterForm({ tone = "dark", id = "nl" }: { tone?: "dark" | "light"; id?: string }) {
  const lang = "en";
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [picks, setPicks] = useState<string[]>(["asian", "cwg", "oly"]);
  const [state, setState] = useState<{ s: "idle" | "busy" | "ok" | "err"; msg?: string }>({ s: "idle" });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) { setState({ s: "err", msg: "Enter a valid email address, like name@example.com." }); return; }
    setState({ s: "busy" });
    try {
      const r = await apiRequest("POST", "/api/subscribe", { email, interests: JSON.stringify(picks), lang, website });
      const j = await r.json();
      if (j.manage_token) {
        try {
          localStorage.setItem("mi_manage_token", j.manage_token);
          localStorage.setItem(`mi_manage_token_${j.email.toLowerCase()}`, j.manage_token);
        } catch {}
      }
      setState({
        s: "ok",
        msg: j.existed
          ? `${j.email} was already subscribed — preferences updated. Check your inbox — confirmation sent from hello@themomentumindia.com.`
          : `You're in (${j.email}). Check your inbox — confirmation sent from hello@themomentumindia.com.`,
      });
    } catch (err) {
      const m = String((err as Error).message);
      setState({ s: "err", msg: m.startsWith("400") ? "That email doesn't look right. Check it and try again." : "We couldn't reach the newsletter service. Try again in a moment." });
    }
  };
  const dark = tone === "dark";
  if (state.s === "ok") return (
    <div role="status" className={cn("flex items-start gap-3 rounded-lg border p-4", dark ? "border-white/15 bg-white/5 text-paper" : "border-border bg-card")}>
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-indgreen text-white"><Check className="h-4 w-4" /></span>
      <p className="text-sm">{state.msg}</p>
    </div>
  );
  return (
    <form onSubmit={submit} noValidate className="space-y-3" aria-describedby={`${id}-msg`}>
      {/* Honeypot: hidden from humans, filled by bots; the server rejects it. */}
      <input type="text" name="website" value={website} onChange={e => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <div className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor={`${id}-email`} className="sr-only">Email address</label>
        <input id={`${id}-email`} type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" data-testid={`input-${id}-email`}
          aria-invalid={state.s === "err"}
          className={cn("h-12 min-w-0 flex-1 rounded-full border px-5 text-base outline-none transition focus:ring-2 focus:ring-primary", dark ? "border-white/20 bg-white/5 text-paper placeholder:text-paper/50" : "border-input bg-background")} />
        <button type="submit" disabled={state.s === "busy"} data-testid={`button-${id}-submit`} className="flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 font-bold text-primary-foreground hover:brightness-110 disabled:opacity-70">
          {state.s === "busy" ? <><Loader2 className="h-4 w-4 animate-spin" />Subscribing</> : <>Get the briefing<ArrowRight className="h-4 w-4" /></>}
        </button>
      </div>
      <fieldset className="flex flex-wrap gap-2">
        <legend className="sr-only">Topics</legend>
        {INTERESTS.map(([k, l]) => {
          const on = picks.includes(k);
          /* v1.4.116 (contrast): the selected toggle's text-primary
             (#c2410c) is 3.00:1 on the dark footer's #2b2031. In the dark
             tone it uses #f97316 (5.53:1) for border, tint and text; the
             light tone keeps text-primary (5.18:1 on white). */
          return <button type="button" key={k} aria-pressed={on} data-testid={`toggle-${id}-${k}`} onClick={() => setPicks(on ? picks.filter(x => x !== k) : [...picks, k])}
            className={cn("min-h-[38px] rounded-full border px-3.5 py-1.5 text-xs font-bold transition", on ? (dark ? "border-[#f97316] bg-[#f97316]/15 text-[#f97316]" : "border-primary bg-primary/15 text-primary") : dark ? "border-white/20 text-paper/70" : "border-border text-muted-foreground")}>{on && "✓ "}{l}</button>;
        })}
      </fieldset>
      <p id={`${id}-msg`} role={state.s === "err" ? "alert" : undefined} className={cn("min-h-5 text-sm", state.s === "err" ? "text-[hsl(2_80%_62%)]" : dark ? "text-paper/60" : "text-muted-foreground")}>
        {state.s === "err" ? state.msg : "One email after each big day. No spam, unsubscribe anytime."}
      </p>
    </form>
  );
}

export function SubscribeDialog({ open, setOpen }: { open: boolean; setOpen: (v: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">The Momentum briefing</DialogTitle>
          <DialogDescription>Results, medal counts and the stories behind them, after every big day of competition.</DialogDescription>
        </DialogHeader>
        <NewsletterForm tone="light" id="dlg" />
      </DialogContent>
    </Dialog>
  );
}

export function LiteToggle({ dark }: { dark?: boolean }) {
  const { lite, setLite } = usePrefs();
  return (
    <button role="switch" aria-checked={lite} data-testid="button-lite" onClick={() => setLite(!lite)}
      className={cn("flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left text-sm", dark ? "border-white/15 text-paper hover:border-white/40" : "border-border hover:border-foreground")}>
      <Feather className="h-4 w-4 shrink-0" />
      <span className="flex-1"><b className="block">Lite mode</b> <span className={cn("text-xs", dark ? "text-paper/60" : "text-muted-foreground")}>No photos or animation. Saves data on slow connections.</span></span>
      <span className={cn("relative h-5 w-9 shrink-0 rounded-full transition-colors", lite ? "bg-primary" : dark ? "bg-white/20" : "bg-muted")}><span className={cn("absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all", lite ? "left-[18px]" : "left-0.5")} /></span>
    </button>
  );
}

/* ---------------- footer ---------------- */
export function Footer() {
  return (
    <footer className="site mi-site-v18 pb-[96px] lg:pb-0">
      <div className="tricolour" aria-hidden="true" />
      <div className="wrap foot-grid">
        <div className="foot-brand">
          <span className="wordmark">
            <span className="wm-name">The Momentum <em>India</em></span>
            <span className="wm-tag">{TAGLINE}</span>
          </span>
          <p className="foot-desc">
            Verified Indian sports directory, athlete profiles, major tournament coverage, and live Desk reporting.
          </p>
        </div>

        <nav className="foot-col" aria-label="Core sections">
          <p className="foot-col-head">Core</p>
          <Link href="/">Home</Link>
          <Link href="/major-events">Major Tournaments</Link>
          <Link href="/events">City &amp; Local Events</Link>
          <Link href="/athletes">Athletes</Link>
          <Link href="/news">Latest News</Link>
          <Link href="/match-centre">Match Centre</Link>
        </nav>

        <nav className="foot-col" aria-label="Explore Indian sport">
          <p className="foot-col-head">Explore</p>
          <Link href="/legacy">Legacy &amp; Medals</Link>
          <Link href="/india-sports-vision-2030">Vision 2030</Link>
          <Link href="/facilities">Training Facilities</Link>
          <Link href="/sports">Sports Directory</Link>
          <Link href="/fan-zone">Funzone</Link>
          <Link href="/faq">Sports Desk Q&amp;A</Link>
          <Link href="/guide">New to Indian Sport?</Link>
        </nav>

        <nav className="foot-col" aria-label="Archives and info">
          <p className="foot-col-head">Archives</p>
          <Link href="/games/asian-games/aichi-nagoya-2026">Aichi-Nagoya 2026</Link>
          <Link href="/games/commonwealth-games/glasgow-2026">Glasgow 2026</Link>
          <Link href="/games/ahmedabad-2030">Ahmedabad 2030</Link>
          <Link href="/sporting-nation">Sporting Nation</Link>
          <p className="foot-col-head foot-col-head--sub">Info</p>
          <Link href="/submit-event">Submit an event</Link>
          <Link href="/support">Support grassroots sport</Link>
          <Link href="/funzone">Funzone</Link>
          <Link href="/about/standards">Editorial standards</Link>
          <Link href="/about/sources">Data Sources</Link>
          <Link href="/privacy">Privacy Policy</Link>
          <Link href="/contact">Contact</Link>
        </nav>
      </div>

      <div className="wrap">
        <div className="foot-news">
          <div className="foot-news-copy">
            <p className="foot-news-title">The Momentum briefing</p>
            <p className="foot-news-dek">Results, medal counts and the stories behind them, after every big day of competition.</p>
          </div>
          <div className="foot-news-form">
            <NewsletterForm tone="dark" id="footer" />
          </div>
        </div>
        <div className="h-px bg-white/10" aria-hidden="true" />
        <div className="flex flex-col gap-4 py-5 text-xs text-white/55 md:flex-row md:items-center md:justify-between">
          <p className="max-w-2xl">Independent reporting &amp; archival records on Indian sport. Sourced from the Sports Authority of India (SAI), Indian Olympic Association (IOA), and official federation records; medal history is archival and is updated when a Games concludes.</p>
          <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center">
            <div className="w-full max-w-md"><LiteToggle dark /></div>
          </div>
        </div>
        <p className="pb-5 text-xs leading-relaxed text-white/50">
          Athlete photos: {(Number(new Set(Object.values(ATHLETE_PHOTOS)).size ?? 0) || 0).toLocaleString("en-IN")} verified photos from Wikimedia Commons — Press Information Bureau and Government of India photographs and individual photographers under free licences (GODL-India / CC BY / CC BY-SA / CC0 / public domain).{" "}
          <Link href="/about/sources" className="underline hover:text-white">Full photo credits</Link>
        </p>
      </div>
    </footer>
  );
}

/* ---------------- page hero ---------------- */
export function PageHero({ kicker, title, dek, img, children, accent }: { kicker: string; title: ReactNode; dek?: ReactNode; img: string; children?: ReactNode; accent?: string }) {
  return (
    <section className="grain mi-hero relative isolate overflow-hidden bg-ink text-paper">
      <div className="absolute inset-0 -z-10 overflow-hidden"><Img src={img} alt="" eager className="object-center scale-105" /></div>
      <div className="scrim-l absolute inset-0 -z-10" /><div className="scrim-b absolute inset-0 -z-10 opacity-80" />
      <div className="mi-hero-glow absolute inset-0 -z-10" aria-hidden="true" />
      <Container className="flex min-h-[320px] flex-col justify-end pb-10 pt-20 sm:min-h-[380px] md:min-h-[480px] md:pb-16 md:pt-24">
        <span className="mi-glass inline-flex w-fit max-w-full items-center rounded-2xl px-3.5 py-1.5 sm:rounded-full"><Kicker color={accent ?? "hsl(var(--gold-bright))"} className="text-[0.66rem] leading-snug sm:text-[0.72rem]">{kicker}</Kicker></span>
        <h1 className="mt-4 max-w-4xl text-balance font-display text-[clamp(1.9rem,1.05rem+4vw,5.2rem)] font-bold leading-[1.02] sm:mt-5 sm:leading-[0.95]">{title}</h1>
        <span className="mi-swoosh mt-4 block h-[3px] w-28 rounded-full sm:mt-5" aria-hidden="true" />
        {dek && <p className="mt-4 max-w-2xl text-pretty text-base text-paper/85 sm:mt-5 sm:text-lg">{dek}</p>}
        {children}
      </Container>
    </section>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange, className }: { tabs: [T, string][]; value: T; onChange: (v: T) => void; className?: string }) {
  return (
    <div role="tablist" className={cn("no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:px-0", className)}>
      {tabs.map(([k, l]) => (
        <button key={k} role="tab" aria-selected={value === k} data-testid={`tab-${k}`} onClick={() => onChange(k)}
          className={cn("relative shrink-0 whitespace-nowrap px-4 py-3 text-sm font-bold transition-colors", value === k ? "text-foreground after:absolute after:inset-x-2 after:-bottom-px after:h-[3px] after:rounded-t after:bg-primary" : "text-muted-foreground hover:text-foreground")}>{l}</button>
      ))}
    </div>
  );
}
