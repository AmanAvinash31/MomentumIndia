import "./mobile-nav-196.css";
import "./tab-bar-203.css";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { usePrefs } from "@/lib/prefs";
import {
  TAB_ITEMS,
  MENU_ITEMS,
  ARCHIVE_MENU_ITEMS,
  dockCompact,
  tabKeyForLocation,
  type TabKey,
} from "@/lib/tab-bar-203";

function TabIcon({ k }: { k: TabKey }) {
  switch (k) {
    case "home":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path className="draw" d="M4 11.5L12 4l8 7.5" />
          <path d="M6.5 9.5V20h11V9.5" />
          <path d="M10 20v-5h4v5" />
        </svg>
      );
    case "events":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
          <rect className="draw" x="3.5" y="5" width="17" height="16" rx="3" />
          <path d="M3.5 10h17M8 3v4M16 3v4" />
        </svg>
      );
    case "athletes":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle className="draw" cx="12" cy="8" r="3.6" />
          <path d="M5 20a7 7 0 0 1 14 0" />
        </svg>
      );
    case "news":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path className="draw" d="M4 5h13v14H6a2 2 0 0 1-2-2V5z" />
          <path d="M17 9h2.5A1.5 1.5 0 0 1 21 10.5V17a2 2 0 0 1-2 2" />
          <path d="M7.5 9h6M7.5 12.5h6" />
        </svg>
      );
    case "menu":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path className="draw" d="M4.5 7h15" />
          <path d="M4.5 12h15M4.5 17h9" />
        </svg>
      );
  }
}

function MenuIcon({ k }: { k: string }) {
  const p = {
    width: 19,
    height: 19,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.9,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
  } as const;
  switch (k) {
    case "major-events":
      return (
        <svg {...p}>
          <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z" />
          <path d="M7 6H4a1 1 0 0 0-1 1c0 2 1.6 3.5 4 3.5M17 6h3a1 1 0 0 1 1 1c0 2-1.6 3.5-4 3.5" />
        </svg>
      );
    case "events":
      return (
        <svg {...p}>
          <rect x="3.5" y="5" width="17" height="16" rx="3" />
          <path d="M3.5 10h17M8 3v4M16 3v4" />
        </svg>
      );
    case "news":
      return (
        <svg {...p}>
          <path d="M4 5h13v14H6a2 2 0 0 1-2-2V5z" />
          <path d="M17 9h2.5A1.5 1.5 0 0 1 21 10.5V17a2 2 0 0 1-2 2" />
          <path d="M7.5 9h6M7.5 12.5h6M7.5 16h4" />
        </svg>
      );
    case "athletes":
      return (
        <svg {...p}>
          <circle cx="12" cy="8" r="3.5" />
          <path d="M5 20a7 7 0 0 1 14 0" />
        </svg>
      );
    case "legacy":
      return (
        <svg {...p}>
          <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z" />
          <path d="M7 6H4a1 1 0 0 0-1 1c0 2 1.6 3.5 4 3.5M17 6h3a1 1 0 0 1 1 1c0 2-1.6 3.5-4 3.5" />
        </svg>
      );
    case "vision":
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="8.5" />
          <circle cx="12" cy="12" r="4.5" />
          <circle cx="12" cy="12" r="1" fill="currentColor" />
        </svg>
      );
    case "fun":
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M8.5 14.5a4.5 4.5 0 0 0 7 0" />
          <path d="M9 9.5h.01M15 9.5h.01" strokeWidth="2.6" />
        </svg>
      );
    case "archives":
      return (
        <svg {...p}>
          <rect x="3" y="4" width="18" height="4" rx="1" />
          <path d="M5 8v11a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19V8" />
          <path d="M10 12h4" />
        </svg>
      );
    case "theme":
      return (
        <svg {...p}>
          <path d="M20 13.5A8.5 8.5 0 1 1 10.5 4a7 7 0 0 0 9.5 9.5z" />
        </svg>
      );
    default:
      return null;
  }
}

function Chev() {
  return (
    <svg className="chev" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <path d="M9 5l7 7-7 7" />
    </svg>
  );
}

export function MobileTabBar({
  searchOpen,
  onSearchClose,
}: {
  searchOpen: boolean;
  onSearchOpen: () => void;
  onSearchClose: () => void;
}) {
  const [loc] = useLocation();
  const { theme, setTheme } = usePrefs();
  const [menuOpen, setMenuOpen] = useState(false);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [compact, setCompact] = useState(false);
  const [pop, setPop] = useState<{ key: TabKey; n: number } | null>(null);

  const overlaysOpen = menuOpen || searchOpen;
  const routeActive = tabKeyForLocation(loc);
  const active: TabKey | null = searchOpen ? null : menuOpen ? "menu" : routeActive;
  const activeIndex = TAB_ITEMS.findIndex(t => t.key === active);
  const isLight = theme === "light";

  const stateRef = useRef({ compact: false, lastY: 0, overlaysOpen: false });
  stateRef.current.overlaysOpen = overlaysOpen;
  useEffect(() => {
    stateRef.current.lastY = window.scrollY;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        const s = stateRef.current;
        const next = dockCompact(s.compact, y, s.lastY, s.overlaysOpen);
        if (next !== s.compact) {
          s.compact = next;
          setCompact(next);
        }
        s.lastY = y;
        ticking = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => { setMenuOpen(false); setExpandedKey(null); }, [loc]);
  useEffect(() => { if (!menuOpen) setExpandedKey(null); }, [menuOpen]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);
  useEffect(() => {
    const onResize = () => { if (window.innerWidth >= 1024) setMenuOpen(false); };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const popTab = (key: TabKey) => setPop(p => ({ key, n: (p?.n ?? 0) + 1 }));

  const onNavTab = (key: TabKey, href: string) => (e: React.MouseEvent) => {
    popTab(key);
    setMenuOpen(false);
    if (searchOpen) onSearchClose();
    const path = (loc.split(/[?#]/)[0] || "/").replace(/\/+$/, "") || "/";
    if (path === href) {
      e.preventDefault();
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    }
  };

  const onMenuTab = () => {
    popTab("menu");
    if (searchOpen) onSearchClose();
    setMenuOpen(v => !v);
  };

  const panelTabIndex = menuOpen ? 0 : -1;
  const archivesExpanded = expandedKey === "archives";

  return (
    <div className="lg:hidden">
      <div
        className={cn("mi-203-backdrop", menuOpen && "show")}
        data-testid="tabbar-backdrop"
        aria-hidden="true"
        onClick={() => setMenuOpen(false)}
      />
      <div
        className={cn("mi-203-dock", compact && !overlaysOpen && "compact", menuOpen && "menu-open")}
        data-testid="tabbar-dock"
      >
        <div className="mi-203-pill">
          <nav className="mi-203-menu-panel" aria-label="Site menu" aria-hidden={!menuOpen} data-testid="tabbar-menu-panel">
            <div className="mi-203-menu-inner">
              <div className="mi-203-menu-head">
                <b>Momentum India</b>
                <span>Navigate</span>
              </div>
              {MENU_ITEMS.map(m => {
                if (!m.children?.length) {
                  return (
                    <Link
                      key={m.key}
                      href={m.href}
                      data-testid={m.testid}
                      tabIndex={panelTabIndex}
                      onClick={() => setMenuOpen(false)}
                      className="mi-203-menu-item"
                    >
                      <span className="mi" aria-hidden="true"><MenuIcon k={m.key} /></span>
                      <span>
                        {m.label}
                        <span className="sub">{m.sub}</span>
                      </span>
                      <Chev />
                    </Link>
                  );
                }
                const isExpanded = expandedKey === m.key;
                return (
                  <div key={m.key} className={cn("mi-203-menu-group", isExpanded && "expanded")}>
                    <button
                      type="button"
                      data-testid={m.testid}
                      tabIndex={panelTabIndex}
                      aria-expanded={isExpanded}
                      onClick={() => setExpandedKey(isExpanded ? null : m.key)}
                      className="mi-203-menu-item"
                    >
                      <span className="mi" aria-hidden="true"><MenuIcon k={m.key} /></span>
                      <span>
                        {m.label}
                        <span className="sub">{m.sub}</span>
                      </span>
                      <Chev />
                    </button>
                    {isExpanded && (
                      <div className="mi-203-submenu" data-testid={m.testid + "-submenu"}>
                        {m.children.map(child => (
                          <Link
                            key={child.href}
                            href={child.href}
                            data-testid={child.testid}
                            tabIndex={panelTabIndex}
                            onClick={() => { setMenuOpen(false); setExpandedKey(null); }}
                            className="mi-203-submenu-item"
                          >
                            <span>
                              {child.label}
                              <span className="sub">{child.sub}</span>
                            </span>
                            <Chev />
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              <div className="mi-203-menu-sep" aria-hidden="true" />
              <div className={cn("mi-203-menu-group", archivesExpanded && "expanded")}>
                <button
                  type="button"
                  data-testid="tabmenu-archives"
                  tabIndex={panelTabIndex}
                  aria-expanded={archivesExpanded}
                  onClick={() => setExpandedKey(archivesExpanded ? null : "archives")}
                  className="mi-203-menu-item mi-203-menu-item--muted"
                >
                  <span className="mi" aria-hidden="true"><MenuIcon k="archives" /></span>
                  <span>
                    Past Games &amp; Archives
                    <span className="sub">2026 recaps &amp; future bids</span>
                  </span>
                  <Chev />
                </button>
                {archivesExpanded && (
                  <div className="mi-203-submenu" data-testid="tabmenu-archives-submenu">
                    {ARCHIVE_MENU_ITEMS.map(child => (
                      <Link
                        key={child.href}
                        href={child.href}
                        data-testid={child.testid}
                        tabIndex={panelTabIndex}
                        onClick={() => { setMenuOpen(false); setExpandedKey(null); }}
                        className="mi-203-submenu-item"
                      >
                        <span>
                          {child.label}
                          <span className="sub">{child.sub}</span>
                        </span>
                        <Chev />
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              <div className="mi-203-menu-sep" aria-hidden="true" />
              <button
                type="button"
                data-testid="tabmenu-theme"
                tabIndex={panelTabIndex}
                aria-pressed={isLight}
                className="mi-203-menu-item"
                onClick={() => setTheme(isLight ? "dark" : "light")}
              >
                <span className="mi" aria-hidden="true"><MenuIcon k="theme" /></span>
                <span>
                  Light mode
                  <span className="sub">Switch site appearance</span>
                </span>
                <span className={cn("mi-203-switch", isLight && "on")} aria-hidden="true" />
              </button>
            </div>
          </nav>

          <div className="mi-203-tabbar" role="tablist" aria-label="Main">
            <div
              className="mi-203-indicator"
              aria-hidden="true"
              style={{
                transform: "translateX(" + Math.max(activeIndex, 0) * 100 + "%)",
                opacity: activeIndex === -1 ? 0 : 1,
              }}
            />
            {TAB_ITEMS.map(item => {
              const isActive = active === item.key;
              const cls = cn("mi-203-tab", isActive && "active", pop?.key === item.key && "pop");
              const inner = (
                <>
                  <TabIcon key={pop?.key === item.key ? pop.n : 0} k={item.key} />
                  <span className="lbl">{item.label}</span>
                </>
              );
              if (item.href) {
                return (
                  <Link
                    key={item.key}
                    href={item.href}
                    role="tab"
                    aria-selected={isActive}
                    aria-current={isActive ? "page" : undefined}
                    data-testid={item.testid}
                    className={cls}
                    onClick={onNavTab(item.key, item.href)}
                  >
                    {inner}
                  </Link>
                );
              }
              return (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-expanded={menuOpen}
                  data-testid={item.testid}
                  className={cls}
                  onClick={onMenuTab}
                >
                  {inner}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
