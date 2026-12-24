/**
 * Mobile tab bar logic — Phase 2.
 * 5-slot dock: Home · Events · Athletes · News · Menu.
 */

export const DOCK_SHRINK_Y_PX = 140;
export const DOCK_SCROLL_DELTA_PX = 4;
export const DOCK_RESTORE_Y_PX = 90;

export function dockCompact(
  compact: boolean,
  y: number,
  lastY: number,
  overlaysOpen: boolean,
): boolean {
  if (overlaysOpen) return compact;
  if (y > DOCK_SHRINK_Y_PX && y > lastY + DOCK_SCROLL_DELTA_PX) return true;
  if (y < lastY - DOCK_SCROLL_DELTA_PX || y < DOCK_RESTORE_Y_PX) return false;
  return compact;
}

export type TabKey = "home" | "events" | "athletes" | "news" | "menu";

export interface TabItem {
  key: TabKey;
  label: string;
  href: string | null;
  testid: string;
}

export const TAB_ITEMS: TabItem[] = [
  { key: "home", label: "Home", href: "/", testid: "tab-home" },
  { key: "events", label: "Events", href: "/events", testid: "tab-events" },
  { key: "athletes", label: "Athletes", href: "/athletes", testid: "tab-athletes" },
  { key: "news", label: "News", href: "/news", testid: "tab-news" },
  { key: "menu", label: "Menu", href: null, testid: "tab-menu" },
];

export interface MenuSubItem {
  label: string;
  sub: string;
  href: string;
  testid: string;
}

export interface MenuItem {
  key: string;
  label: string;
  sub: string;
  href: string;
  testid: string;
  children?: MenuSubItem[];
}

export const MENU_ITEMS: MenuItem[] = [
  { key: "major-events", label: "Major Tournaments", sub: "Big upcoming Games & championships to follow", href: "/major-events", testid: "tabmenu-events-major" },
  { key: "events", label: "City & Local Events", sub: "Search competitions near you to enter or follow", href: "/events", testid: "tabmenu-events" },
  {
    key: "news",
    label: "News & Match Centre",
    sub: "Desk stories · Live results & fixtures",
    href: "/news",
    testid: "tabmenu-news",
    children: [
      { label: "Latest News", sub: "Momentum India Desk stories", href: "/news", testid: "tabmenu-news-latest" },
      { label: "Match Centre", sub: "Results, fixtures & live Desk board", href: "/match-centre", testid: "tabmenu-news-match-centre" },
    ],
  },
  { key: "athletes", label: "Athletes", sub: "Profiles, medals & Indian champions", href: "/athletes", testid: "tabmenu-athletes" },
  { key: "legacy", label: "Legacy", sub: "India's Olympic, Asian & CWG history", href: "/legacy", testid: "tabmenu-legacy" },
  {
    key: "vision",
    label: "Vision 2030",
    sub: "Research · SAI & Khelo India facilities",
    href: "/india-sports-vision-2030",
    testid: "tabmenu-vision",
    children: [
      { label: "Vision 2030 Research", sub: "India Sports Vision 2030 roadmap", href: "/india-sports-vision-2030", testid: "tabmenu-vision-research" },
      { label: "Training Facilities", sub: "SAI centres & Khelo India academies", href: "/facilities", testid: "tabmenu-vision-facilities" },
    ],
  },
  {key:"faq",label:"Sports Desk Q&A",sub:"Questions answered by the Desk",href:"/faq",testid:"tabmenu-fun-faq"},
];

export const ARCHIVE_MENU_ITEMS: MenuSubItem[] = [
  { label: "Aichi-Nagoya 2026 Asian Games", sub: "Completed Games archive", href: "/games/asian-games/aichi-nagoya-2026", testid: "tabmenu-archives-aichi" },
  { label: "Glasgow 2026 Commonwealth Games", sub: "Completed Games archive", href: "/games/commonwealth-games/glasgow-2026", testid: "tabmenu-archives-glasgow" },
  { label: "Ahmedabad 2030 Bid & Plans", sub: "Commonwealth Games · Oct 2030", href: "/games/ahmedabad-2030", testid: "tabmenu-archives-ahmedabad" },
];

export const SEARCH_QUICK_CHIPS = ["Neeraj Chopra", "ISL", "Asian Games", "Lakshya Sen"];

export function tabKeyForLocation(loc: string): TabKey | null {
  const path = (loc.split(/[?#]/)[0] || "/").replace(/\/+$/, "") || "/";
  if (path === "/") return "home";
  if (
    path === "/events" || path.startsWith("/events/") ||
    path === "/major-events" || path.startsWith("/major-events/") ||
    path === "/local-events" || path === "/next-major"
  ) return "events";
  if (path === "/athletes" || path.startsWith("/athletes/")) return "athletes";
  if (
    path === "/news" || path.startsWith("/news/") ||
    path === "/match-centre" || path.startsWith("/match-centre/")
  ) return "news";
  const menuPaths = [
    "/legacy",
    "/india-sports-vision-2030",
    "/facilities",
    "/games",
    "/fan-zone",
    "/polls",
    "/faq",
    "/schedule",
    "/sports",
    "/pathway",
    "/women",
    "/para",
  ];
  if (menuPaths.some(p => path === p || path.startsWith(p + "/"))) return "menu";
  return null;
}
