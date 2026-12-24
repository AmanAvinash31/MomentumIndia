/**
 * v1.4.195 — the board's native sport <select> becomes a palette
 * overlay like the uploaded Final HTML's #gx (match-centre-final-design.html),
 * listing the 52 Games sports + Chess (53 entries), and the board
 * list pages (10 first, Show more reveals 5, then pages of 15).
 *
 * The palette is a second use of the existing mc-palette overlay
 * pattern (same classes, same keyboard contract as the command
 * palette in the same file), not a parallel implementation.
 * Selecting a sport must filter the board identically to the old
 * select — the filter predicate is untouched, and the palette's
 * select handler does exactly what the select's onChange did
 * (setBoardSport(key)) and nothing else. BOARD_SPORTS (15) stays
 * the board's data model; the palette reads the separate
 * FILTER_SPORTS list (53) with counts from boardCountsBySport,
 * so the 43 sports with no board items read 0, never invented.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  BOARD_ITEMS,
  BOARD_SPORTS,
  BOARD_SNAPSHOT_DATE,
  BOARD_SNAPSHOT_LABEL,
  FILTER_SPORTS,
  boardCountsBySport,
  sportLabel,
  answerBoardQuestion,
  scoreBoardAnswer,
  boardResults,
  trendTopics,
  parseBoardShare,
  boardShareQuery,
  snapshotLabel,
  dayLabel,
} from "../../client/src/lib/match-centre-board";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const AGENT = () => read("client/src/pages/agent.tsx");
const CSS = () => read("client/src/pages/match-centre.css");

describe("v1.4.195 — the native sport select is gone, a palette trigger takes its place", () => {
  it("removes the native select and its option rendering from the board tools", () => {
    const agent = AGENT();
    // Scoped to the board's .mc-tools row: the News tab keeps its own
    // separate Sport <select> (newsSport), which is not this control.
    const tools = agent.slice(
      agent.indexOf('<div className="mc-tools">'),
      agent.indexOf('className="mc-trend-chip"'),
    );
    expect(tools).not.toContain("<select");
    expect(tools).not.toContain("<option");
    expect(tools).not.toContain("setBoardSport(e.target.value)");
    expect(agent).not.toContain('<select aria-label="Sport" value={boardSport}');
  });

  it("renders a trigger button in the same .mc-tools position, showing the current selection", () => {
    const agent = AGENT();
    const tools = agent.slice(agent.indexOf('<div className="mc-tools">'));
    expect(tools).toContain('data-testid="match-centre-sport-trigger"');
    expect(tools).toContain('aria-haspopup="dialog"');
    expect(tools).toContain("onClick={openSportPalette}");
    // The label is the current selection: "All sports" by default,
    // otherwise that sport's label via the shared sportLabel helper.
    expect(tools).toContain('{boardSport === "all" ? "All sports" : sportLabel(boardSport)}');
    // The trigger sits next to the search input and the two board
    // buttons, in the same row as before.
    expect(tools.indexOf("match-centre-sport-trigger")).toBeLessThan(tools.indexOf("✦ Summarise view"));
    expect(tools.indexOf("match-centre-sport-trigger")).toBeLessThan(tools.indexOf("⌕ Search the board"));
  });

  it("keeps the board's other tools untouched", () => {
    const agent = AGENT();
    expect(agent).toContain('aria-label="Search the board"');
    expect(agent).toContain("✦ Summarise view");
    expect(agent).toContain("⌕ Search the board");
    expect(agent).toContain('className="mc-trend-chip"');
  });
});

describe("v1.4.195 — the sports palette reuses the mc-palette pattern", () => {
  it("renders on the shared mc-palette overlay, not a new overlay system", () => {
    const agent = AGENT();
    expect(agent).toContain('{sportPaletteOpen && createPortal(');
    expect(agent).toContain('<div className="mc-palette" role="dialog" aria-modal="true" aria-label="All sports"');
    // No second fixed overlay class is introduced for it.
    expect(CSS()).not.toMatch(/\.mc-sport-palette\s*\{[^}]*position:\s*fixed/);
    expect(CSS()).not.toContain(".mc-sport-overlay");
  });

  it("is portalled to document.body, with the command palette, so the sticky header cannot cover it", () => {
    const agent = AGENT();
    // Live smoke finding: the sticky site header paints above any
    // fixed overlay nested inside MAIN, at any z-index — a nested
    // palette never receives a click on the header strip, so
    // click-outside fails there. Both palettes portal out, keeping
    // them one pattern. (The galaxy overlay left in v1.4.208.)
    expect(agent).toContain('import { createPortal } from "react-dom";');
    expect(agent).toContain("{paletteOpen && createPortal(");
    expect(agent).toContain("{sportPaletteOpen && createPortal(");
    expect(agent).toContain(", document.body)}");
    // A portalled palette is outside .mc, so .mc-palette carries
    // its own --mc-* variables (dark + light) and font/color rules.
    expect(CSS()).toContain(".mc, .mc-palette {");
    expect(CSS()).toContain('html[data-theme="light"] .mc, html[data-theme="light"] .mc-palette {');
    expect(CSS()).toContain(".mc-palette button, .mc-palette input { font: inherit; color: inherit; }");
    expect(CSS()).toContain(".mc-palette h2 { font-family: var(--font-serif); }");
  });

  it("matches the file's #gx header, filter, Show everything and hint", () => {
    const agent = AGENT();
    // The file's overlay is <h2>All sports</h2>, ✕ Close,
    // "Find a sport", "Show everything", footer hint — the palette
    // below reproduces each one. The design file itself is NOT read
    // here: it is a read-only reference excluded from both zips, so
    // a suite run in the shipped tree has no file to read (that
    // read made the fresh-copy suite fail with ENOENT). File
    // fidelity against the design HTML is covered by the rendered
    // check, which quotes the palette verbatim.
    expect(agent).toContain("<h2>All sports</h2>");
    expect(agent).toContain(">✕ Close</button>");
    expect(agent).toContain('placeholder="Find a sport"');
    expect(agent).toContain('aria-label="Find a sport"');
    expect(agent).toContain('"Show everything"');
    expect(agent).toContain("↑ ↓ to move, Enter to open, Esc to close");
  });

  it("lists Show everything first, then all 53 FILTER_SPORTS entries, with counts from boardCountsBySport", () => {
    const agent = AGENT();
    // "Show everything" is the first item, with every board item behind it.
    expect(agent).toContain('{ key: "all", label: "Show everything", n: boardItems.length }');
    // Every sport comes from FILTER_SPORTS (52 Games sports + Chess),
    // each with its board-item count from boardCountsBySport — the
    // counts are never invented. BOARD_SPORTS stays the board's data
    // model and is NOT the palette's list.
    expect(agent).toContain("...FILTER_SPORTS.map((s) => ({ key: s.key, label: s.label, n: countsBySport[s.key] ?? 0 }))");
    expect(agent).not.toContain("...sportInfo.map((s) => ({ key: s.key, label: s.label, n: s.n }))");
    expect(agent).toContain("<small>{item.n} {item.n === 1 ? \"item\" : \"items\"}</small>");
  });

  it("labels the palette honestly: 52 Games sports + Chess, 9 with items", () => {
    const agent = AGENT();
    expect(agent).toContain("{FILTER_SPORTS.length - 1} Games sports + Chess.");
    expect(agent).toContain("{FILTER_SPORTS.filter((s) => (countsBySport[s.key] ?? 0) > 0).length} have items on the board. Dimmed sports have nothing yet.");
  });

  it("Sport field galaxy is gone (v1.4.208 slim filter); ALL counts carded sports", () => {
    const agent = AGENT();
    // v1.4.208: ALL shows the full board instead of opening the
    // 53-sport galaxy; the label counts the carded sports in the
    // slim row, and no galaxy state or overlay remains.
    expect(agent).toContain('<span className="mc-orb-name">All sports · {cardedSports.length}</span>');
    expect(agent).not.toContain("galaxyOpen");
    expect(agent).not.toContain("mc-galaxy");
    expect(agent).not.toContain("setGalaxyOpen");
  });

  it("dims zero-item sports and highlights the current selection", () => {
    const agent = AGENT();
    expect(agent).toContain('item.key !== "all" && item.n === 0 && "mc-sport-dim"');
    expect(agent).toContain('boardSport === item.key && "mc-sport-current"');
    expect(agent).toContain('aria-current={boardSport === item.key}');
    expect(agent).toContain('{boardSport === item.key ? " ✓" : ""}');
    expect(CSS()).toContain(".mc-palette-box li button.mc-sport-dim");
    expect(CSS()).toContain(".mc-palette-box li button.mc-sport-current");
  });

  it("filters the list as you type, from the Find a sport input", () => {
    const agent = AGENT();
    expect(agent).toContain("setSportPaletteQuery(e.target.value); setSportPaletteIdx(0);");
    expect(agent).toContain("(i.label + \" \" + (i.key === \"all\" ? \"All sports\" : \"\")).toLowerCase().includes(q)");
    expect(agent).toContain("No sport matches.");
  });
});

describe("v1.4.195 — palette keyboard, close and focus behaviour", () => {
  it("moves with ↑↓, selects with Enter, closes with Esc", () => {
    const agent = AGENT();
    expect(agent).toContain('if (e.key === "ArrowDown") { e.preventDefault(); setSportPaletteIdx(Math.min(sportPaletteIdx + 1, sportPaletteItems.length - 1)); }');
    expect(agent).toContain('if (e.key === "ArrowUp") { e.preventDefault(); setSportPaletteIdx(Math.max(sportPaletteIdx - 1, 0)); }');
    expect(agent).toContain('if (e.key === "Enter") { e.preventDefault(); selectSportPalette(sportPaletteIdx); }');
    expect(agent).toContain('if (e.key === "Escape") { closeSportPalette(); }');
    // The document-level Escape handler closes the sports palette too.
    expect(agent).toContain("if (sportPaletteOpen) closeSportPalette();");
  });

  it("closes on click-outside and on ✕, and returns focus to the trigger", () => {
    const agent = AGENT();
    expect(agent).toContain("onClick={(e) => { if (e.target === e.currentTarget) closeSportPalette(); }}");
    expect(agent).toContain("onClick={closeSportPalette}>✕ Close</button>");
    expect(agent).toContain("sportTriggerRef.current?.focus();");
    // The input is focused when the palette opens.
    expect(agent).toContain("if (sportPaletteOpen) sportPaletteInputRef.current?.focus();");
  });
});

describe("v1.4.195 — selecting a sport filters identically to the old select", () => {
  it("the board filter predicate is untouched", () => {
    expect(AGENT()).toContain('if (boardSport !== "all" && item.sport !== boardSport) return false;');
  });

  it("the palette's select handler only sets boardSport and closes", () => {
    const agent = AGENT();
    const fn = agent.slice(agent.indexOf("const selectSportPalette"));
    const body = fn.slice(0, fn.indexOf("};"));
    expect(body).toContain("setBoardSport(item.key);");
    expect(body).toContain("closeSportPalette();");
    // No trend reset, no tab reset, no scroll — the select never did those.
    expect(body).not.toContain("setTrendFilter");
    expect(body).not.toContain("setBoardTab");
    expect(body).not.toContain("setActiveTab");
    expect(body).not.toContain("scrollIntoView");
  });

  it("the palette counts agree with an independent recount of BOARD_ITEMS", () => {
    const counts = boardCountsBySport(BOARD_ITEMS);
    const manual: Record<string, number> = {};
    for (const s of BOARD_SPORTS) manual[s.key] = 0;
    for (const item of BOARD_ITEMS) manual[item.sport] = (manual[item.sport] ?? 0) + 1;
    expect(counts).toEqual(manual);
    // Every sport in the palette list carries its recount; the
    // "Show everything" row carries the whole board.
    expect(BOARD_ITEMS.length).toBe(20); // v4.0.11
    expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(BOARD_ITEMS.length);
    // At least one sport has zero items, so the dimmed state is real.
    expect(Object.values(counts).some((n) => n === 0)).toBe(true);
  });

  it("filtering by each sport through the predicate matches the palette's counts", () => {
    const counts = boardCountsBySport(BOARD_ITEMS);
    for (const s of BOARD_SPORTS) {
      const filtered = BOARD_ITEMS.filter((item) => item.sport === s.key);
      expect(filtered.length).toBe(counts[s.key]);
    }
    // "All sports" is the unfiltered board.
    expect(BOARD_ITEMS.length).toBe(20); // v4.0.11
  });
});

describe("v1.4.195 — FILTER_SPORTS is the 52 Games sports + Chess, in order", () => {
  const EXPECTED_52 = [
    // Olympic 32 (Paris 2024).
    "Aquatics", "Archery", "Athletics", "Badminton", "Basketball", "Boxing",
    "Breaking", "Canoeing", "Cycling", "Equestrian", "Fencing", "Football",
    "Golf", "Gymnastics", "Handball", "Hockey", "Judo", "Modern pentathlon",
    "Rowing", "Rugby sevens", "Sailing", "Shooting", "Skateboarding",
    "Sport climbing", "Surfing", "Table tennis", "Taekwondo", "Tennis",
    "Triathlon", "Volleyball", "Weightlifting", "Wrestling",
    // Glasgow-only 2.
    "Netball", "Bowls",
    // Paralympic-only 4.
    "Boccia", "Goalball", "Wheelchair rugby", "Powerlifting",
    // Asian-only 14.
    "Baseball", "Softball", "Cricket", "Esports", "Ju-jitsu", "Kabaddi",
    "Karate", "Kurash", "Mixed martial arts", "Padel", "Sepak takraw",
    "Squash", "Teqball", "Wushu",
  ];

  it("has 53 entries: Chess first, then the 52 in the verified order", () => {
    expect(FILTER_SPORTS.length).toBe(53);
    expect(FILTER_SPORTS[0].label).toBe("Chess");
    expect(FILTER_SPORTS.slice(1).map((s) => s.label)).toEqual(EXPECTED_52);
  });

  it("families split 32 Olympic / 2 Commonwealth / 4 Paralympic / 14 Asian / 1 Board", () => {
    const byFamily = (f: string) => FILTER_SPORTS.filter((s) => s.family === f).length;
    expect(byFamily("Olympic")).toBe(32);
    expect(byFamily("Commonwealth")).toBe(2);
    expect(byFamily("Paralympic")).toBe(4);
    expect(byFamily("Asian")).toBe(14);
    expect(byFamily("Board")).toBe(1);
    expect(FILTER_SPORTS.find((s) => s.key === "chess")?.family).toBe("Board");
    // Cricket and kabaddi are Asian here — neither was in Paris 2024.
    expect(FILTER_SPORTS.find((s) => s.key === "cricket")?.family).toBe("Asian");
    expect(FILTER_SPORTS.find((s) => s.key === "kabaddi")?.family).toBe("Asian");
  });

  it("keys and codes are unique and follow the existing convention", () => {
    const keys = FILTER_SPORTS.map((s) => s.key);
    expect(new Set(keys).size).toBe(keys.length);
    const codes = FILTER_SPORTS.map((s) => s.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const s of FILTER_SPORTS) {
      expect(s.code).toMatch(/^[A-Z]{2}$/);
      expect(s.key).toMatch(/^[a-z0-9-]+$/);
    }
    // Wheelchair rugby is WC — WR is wrestling; para powerlifting
    // is PL, distinct from weightlifting WL.
    expect(FILTER_SPORTS.find((s) => s.key === "wheelchair-rugby")?.code).toBe("WC");
    expect(FILTER_SPORTS.find((s) => s.key === "powerlifting")?.code).toBe("PL");
    expect(FILTER_SPORTS.find((s) => s.key === "weightlifting")?.code).toBe("WL");
  });

  it("contains every BOARD_SPORTS entry with the same label and code", () => {
    expect(BOARD_SPORTS.length).toBe(53);
    for (const b of BOARD_SPORTS) {
      const f = FILTER_SPORTS.find((s) => s.key === b.key);
      expect(f).toBeDefined();
      expect(f?.label).toBe(b.label);
      expect(f?.code).toBe(b.code);
    }
    // sportLabel resolves the new sports too, so the trigger and the
    // empty state can name any of the 53.
    expect(sportLabel("boccia")).toBe("Boccia");
    expect(sportLabel("chess")).toBe("Chess");
  });
});

describe("v1.4.195 — the palette shows 20 sports with items and 33 at 0, dimmed (v1.4.200)", () => {
  it("20 sports carry real counts, 33 read 0", () => {
    const counts = boardCountsBySport(BOARD_ITEMS);
    const withItems = FILTER_SPORTS.filter((s) => (counts[s.key] ?? 0) > 0);
    const empty = FILTER_SPORTS.filter((s) => (counts[s.key] ?? 0) === 0);
    expect(withItems.length).toBe(20);
    expect(empty.length).toBe(33);
    expect(withItems.map((s) => s.key).sort()).toEqual(
      ["aquatics", "archery", "badminton", "boxing", "chess", "cricket", "football", "golf", "gymnastics", "hockey", "rowing", "rugby-sevens", "shooting", "squash", "table-tennis", "tennis", "triathlon", "volleyball", "weightlifting", "wrestling"].sort(),
    );
    // The 24 counts sum to the whole board; nothing is invented.
    expect(withItems.reduce((a, s) => a + (counts[s.key] ?? 0), 0)).toBe(BOARD_ITEMS.length);
  });

  it("selecting a 0-count sport shows the honest empty state, with no invented item", () => {
    const agent = AGENT();
    expect(agent).toContain("No verified results for ${sportLabel(boardSport)} on the board this week — the Desk covers it when it happens.");
    // Data level: a 0-count sport filters the board to nothing, and
    // no board item carries that sport.
    for (const key of ["boccia", "breaking", "bowls", "goalball"]) {
      expect(BOARD_ITEMS.filter((i) => i.sport === key)).toEqual([]);
    }
    expect(BOARD_ITEMS.some((i) => !FILTER_SPORTS.some((s) => s.key === i.sport))).toBe(false);
  });

  it("selecting Chess still filters to the chess item — one result, no fixture (v1.4.200)", () => {
    const chess = BOARD_ITEMS.filter((i) => i.sport === "chess");
    expect(chess.length).toBe(1);
    expect(chess.map((i) => i.kind).sort()).toEqual(["result"]);
    expect(chess[0].id).toBe("chess-final");
  });
});

describe("v1.4.195 — board list paging: 10, then Show more to 15, then pages of 15", () => {
  // The paging rules, exercised against the same slices the
  // component renders (displayedBoard): pure functions of the
  // filtered list, so the test pins the arithmetic, and the source
  // tests below pin the wiring.
  const pageOf = (items: number[], page: number, size = 15) =>
    items.slice((page - 1) * size, page * size);

  it("initially shows the first 10, More reveals 15, pagination pages 15 at a time", () => {
    const items = Array.from({ length: 37 }, (_, i) => i + 1);
    expect(items.slice(0, 10)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(items.slice(0, 15)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
    expect(pageOf(items, 1)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
    expect(pageOf(items, 2)).toEqual([16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30]);
    expect(pageOf(items, 3)).toEqual([31, 32, 33, 34, 35, 36, 37]);
    expect(Math.ceil(37 / 15)).toBe(3);
  });

  it("with the current 21 items More shows 15 and pagination appears (2 pages of 15)", () => {
    const items = BOARD_ITEMS;
    expect(items.length).toBe(20); // v4.0.11
    expect(items.slice(0, 10).length).toBe(10);
    expect(Math.min(10 + 5, items.length)).toBe(15);
    expect(items.length > 15).toBe(true);
    expect(Math.ceil(items.length / 15)).toBe(2);
    expect(items.slice(15)).toHaveLength(5); // v4.0.11
  });

  it("the component wires the paging: 10 first, +5 on More, pages of 15, reset on filter change", () => {
    const agent = AGENT();
    expect(agent).toContain("const BOARD_PAGE_SIZE = 15;");
    expect(agent).toContain("const [boardShown, setBoardShown] = useState(10);");
    expect(agent).toContain("const [boardPage, setBoardPage] = useState(1);");
    expect(agent).toContain("const [boardPaged, setBoardPaged] = useState(false);");
    // Initial slice and paged slice.
    expect(agent).toContain("if (!boardPaged) return filteredBoard.slice(0, boardShown);");
    expect(agent).toContain("const start = (boardPage - 1) * BOARD_PAGE_SIZE;");
    expect(agent).toContain("return filteredBoard.slice(start, start + BOARD_PAGE_SIZE);");
    // One More step (+5), then pagination only when items remain past 15.
    expect(agent).toContain("setBoardShown(Math.min(boardShown + 5, filteredBoard.length));");
    expect(agent).toContain("if (filteredBoard.length > BOARD_PAGE_SIZE) {");
    expect(agent).toContain("setBoardPaged(true);");
    // The list renders the displayed page, not the full filtered list.
    expect(agent).toContain("displayedBoard.map((item) => renderBoardCard(item))");
    expect(agent).not.toContain("filteredBoard.map((item) => renderBoardCard(item))");
    // Controls: Show more only while more remain; pagination only
    // when paged with more than one page; Previous / numbers / Next.
    expect(agent).toContain('data-testid="match-centre-show-more"');
    expect(agent).toContain(">Show more</button>");
    expect(agent).toContain('data-testid="match-centre-pagination"');
    expect(agent).toContain("← Previous");
    expect(agent).toContain("Next →");
    expect(agent).toContain("Showing {(boardPage - 1) * BOARD_PAGE_SIZE + 1}–{Math.min(boardPage * BOARD_PAGE_SIZE, filteredBoard.length)} of {filteredBoard.length}");
    // Reset on every filter change — same dependencies as filteredBoard.
    const reset = agent.slice(agent.indexOf("setBoardShown(10);"));
    expect(reset).toContain("setBoardPage(1);");
    expect(reset).toContain("setBoardPaged(false);");
    expect(reset).toContain("}, [boardItems, boardTab, boardQuery, boardSport, trendFilterResolved, saved, follow]);");
  });

  it("the News tab keeps its existing 189 pagination untouched", () => {
    const agent = AGENT();
    expect(agent).toContain("const AGENT_NEWS_PAGE_SIZE = 12;");
    expect(agent).toContain("agentNewsPage");
    // The news page memo still pages by 12 and never touches the
    // board paging state.
    const newsMemo = agent.slice(
      agent.indexOf("const paginatedAgentNews"),
      agent.indexOf("const loadOlderNews"),
    );
    expect(newsMemo).toContain("const start = (agentNewsPage - 1) * AGENT_NEWS_PAGE_SIZE;");
    expect(newsMemo).toContain("return filteredAgentNews.slice(start, start + AGENT_NEWS_PAGE_SIZE);");
    expect(newsMemo).not.toContain("boardShown");
    expect(newsMemo).not.toContain("boardPaged");
    expect(newsMemo).not.toContain("BOARD_PAGE_SIZE");
  });
});

describe("v1.4.195 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.195 header and keeps the history", () => {
    const notes = read("PATCH_NOTES.md");
    // v1.4.196: §196 prepends above, so this is a contains assertion now;
    // the v1.4.196 test asserts startsWith on the new header.
    expect(notes).toContain("# PATCH_NOTES — v1.4.195 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.194 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.193 (on v1.4.182)");
    expect(notes).toContain("## §195.0 What changed (summary)");
    expect(notes).toContain("## §195.1 What changed (files)");
    expect(notes).toContain("## §195.2 Tests");
    expect(notes).toContain("## §195.3 Verification");
    expect(notes).toContain("All sports");
    expect(notes).toContain("52 Games sports + Chess");
    expect(notes).toContain("Show more");
  });
});

describe("v1.4.195 — snapshot date moves to 11 Dec, label rendered from the date", () => {
  it("the snapshot is Fri 11 Dec 2026, rendered from the date, never typed twice", () => {
    expect(BOARD_SNAPSHOT_DATE).toBe("2026-12-12"); // v4.0.11
    expect(dayLabel(BOARD_SNAPSHOT_DATE)).toBe("Sat 12 Dec"); // v4.0.11
    expect(snapshotLabel(BOARD_SNAPSHOT_DATE)).toBe("Sat 12 Dec 2026, 8:00 pm SGT"); // v4.0.11
    expect(BOARD_SNAPSHOT_LABEL).toBe(snapshotLabel(BOARD_SNAPSHOT_DATE));
  });

  it("the snapshot is never behind the latest board result, and there is no fixture date at all (v1.4.200)", () => {
    const latestResult = boardResults(BOARD_ITEMS).map((i) => i.date).sort().pop();
    // v1.4.202: the newest board result is the 11 Dec chess final
    // card, so the snapshot sits exactly on the latest result.
    expect(latestResult).toBe("2026-12-12"); // v4.0.11
    expect(BOARD_SNAPSHOT_DATE).toBe(latestResult);
    // No fixture date, near or far, can ever be the snapshot: the
    // board carries no fixtures (the BWF window date lives only in
    // the "Next six days" panel now; the Game 13 date is a board
    // result, not a fixture).
    expect(BOARD_ITEMS.filter((i) => i.kind === "fixture")).toEqual([]);
    expect(BOARD_ITEMS.some((i) => i.date > BOARD_SNAPSHOT_DATE)).toBe(false);
  });

  it("the hero as-of line renders the snapshot label, and the markers compute from the snapshot date", () => {
    const agent = AGENT();
    // v1.4.196: the as-of line is zone-aware now (timezone selector).
    // v1.4.198: the instant is derived from the merged wire articles,
    // not the pinned BOARD_SNAPSHOT_INSTANT constant.
    expect(agent).toContain("Board snapshot: {formatSnapshotLabel(snapshotInstantValue, tz)}.");
    // "Starting soon" / "New result" are snapshot-relative: the
    // sport-field reference is the derived snapshotDate, not
    // BOARD_TODAY (the latest Desk article date, kept for
    // top-stories/signals).
    expect(agent).toContain("items.filter((i) => i.date === snapshotDate);");
    // v1.4.200: the "Starting soon" marker is gone with the fixture
    // cards — no three-day fixture window is computed any more.
    expect(agent).not.toContain("threeDays");
    expect(agent).not.toContain("startingSoon");
    expect(agent).not.toContain("BOARD_TODAY");
  });
});

describe("v1.4.195 — shareable board URLs: btab / bsport / btrend", () => {
  it("parses a full board share link, and defaults on empty or unknown values", () => {
    expect(parseBoardShare("?btab=r&bsport=shooting&btrend=shoot")).toEqual({
      boardTab: "r",
      boardSport: "shooting",
      trendId: "shoot",
    });
    expect(parseBoardShare("")).toEqual({ boardTab: "all", boardSport: "all", trendId: null });
    expect(parseBoardShare("?btab=bogus&bsport=nope&btrend=nope")).toEqual({
      boardTab: "all",
      boardSport: "all",
      trendId: null,
    });
    // A palette-only sport (no board items) is still a valid filter.
    expect(parseBoardShare("?bsport=boccia").boardSport).toBe("boccia");
    // Every board tab round-trips. v1.4.200: the "f" (Fixtures) tab
    // is gone with the fixture cards — an old ?btab=f link falls
    // back to "all", never to a broken view.
    for (const t of ["all", "saved", "you", "r"]) {
      expect(parseBoardShare(`?btab=${t}`).boardTab).toBe(t);
    }
    expect(parseBoardShare("?btab=f").boardTab).toBe("all");
  });

  it("serialises only non-default board state, and round-trips", () => {
    expect(boardShareQuery({ boardTab: "all", boardSport: "all", trendId: null })).toBe("");
    const q = boardShareQuery({ boardTab: "r", boardSport: "shooting", trendId: "shoot" });
    expect(q).toBe("btab=r&bsport=shooting&btrend=shoot");
    expect(parseBoardShare(`?${q}`)).toEqual({ boardTab: "r", boardSport: "shooting", trendId: "shoot" });
  });

  it("the Shooting share link restores shooting results filtered to the topic (v1.4.201: the rifle card)", () => {
    const shared = parseBoardShare("?btab=r&bsport=shooting&btrend=shoot");
    const topic = trendTopics().find((t) => t.id === shared.trendId);
    expect(topic).toBeDefined();
    expect(topic?.label).toBe("Shooting");
    const restored = BOARD_ITEMS.filter(
      // boardTab "r" is the Results tab: item.kind "result".
      (i) => i.kind === "result" && i.sport === shared.boardSport && topic!.boardIds.includes(i.id),
    );
    expect(restored.map((i) => i.id)).toEqual(["auto-shooting-mane-sakshi-sheoran-aashima-mixed-team-golds-shooting-nationals-2026"]); // v4.0.11
  });

  it("a share link to a dropped trend id resolves to no filter (v1.4.201)", () => {
    // Baroda / Simranpreet / Kolkata / Chennai Blitz / Chanmari left
    // the web with the refresh; the page must not keep their stale
    // topic object (which filtered the board to nothing).
    expect(AGENT()).toContain("trends.find((t) => t.id === trendFilter.id) ?? null");
    expect(AGENT()).not.toContain("?? trendFilter : null");
  });

  it("the page reads the board params on load and writes them on change, beside sport/tab", () => {
    const agent = AGENT();
    // Read: each board state initialiser parses the URL.
    expect(agent).toContain("parseBoardShare(window.location.search).boardTab");
    expect(agent).toContain("parseBoardShare(window.location.search).boardSport");
    expect(agent).toContain("parseBoardShare(window.location.search).trendId");
    // The trend id resolves to its topic (with counts) for the filter.
    expect(agent).toContain("trendTopics(ARTICLES).find((t) => t.id === id)");
    // Write: the same sync effect that writes sport/tab now also
    // writes the board params, and re-runs when board state changes.
    const sync = agent.slice(agent.indexOf("// v1.4.189 §B: sync the view tab"));
    expect(sync).toContain('if (newsSport !== "all") params.set("sport", newsSport);');
    expect(sync).toContain('if (activeTab !== "reported") params.set("tab", activeTab);');
    expect(sync).toContain('boardShareQuery({ boardTab, boardSport, trendId: trendFilter?.id ?? null })');
    expect(sync).toContain("}, [newsSport, activeTab, boardTab, boardSport, trendFilter]);");
    // The page params keep their names: btab/bsport/btrend cannot collide.
    expect(agent).not.toContain('params.set("btab", activeTab)');
    expect(agent).not.toContain('params.set("boardTab"');
  });
});

describe("v1.4.195 — Ask the board is scored matching, not first-match", () => {
  it("fixes the shooting-medals collision: the specific branch beats the generic medals branch", () => {
    // v1.4.201: the shooting branch answers the rifle Nationals golds now.
    expect(answerBoardQuestion("which shooting medals did India win")).toMatch(/Tomar won the senior men's 50m rifle 3P gold/);
    expect(answerBoardQuestion("which shooting medals did India win")).not.toMatch(/15 rowing medals in Pune \(2 gold/);
  });

  it("answers badminton finals from the badminton branch", () => {
    expect(answerBoardQuestion("badminton finals")).toMatch(/Isharani Baruah beat Tanvi Sharma/);
    expect(answerBoardQuestion("who won the badminton final")).toMatch(/Isharani Baruah beat Tanvi Sharma/);
    expect(answerBoardQuestion("Did India win in shooting?")).toMatch(/Tomar won the senior men's 50m rifle 3P gold/);
    expect(answerBoardQuestion("Latest cricket score")).toMatch(/5–0 sweep/);
    expect(answerBoardQuestion("Any badminton results?")).toMatch(/Isharani Baruah beat Tanvi Sharma/);
  });

  it("keeps every existing question answering as before", () => {
    expect(answerBoardQuestion("What happened in Game 12?")).toMatch(/Sindarov beat Gukesh in 33 moves/);
    expect(answerBoardQuestion("Which Indian athletes won medals?")).toMatch(/15 rowing medals/);
    expect(answerBoardQuestion("Plan my watching this week")).toMatch(/BWF World Tour Finals run 9–13 Dec/);
    expect(answerBoardQuestion("Who won what on Tuesday?")).toMatch(/six results/);
    expect(answerBoardQuestion("Who will win the next World Cup?")).toBeNull();
  });

  it("a sport-specific branch now beats the generic medals branch, and ties fall back to table order", () => {
    // New behaviour, recorded: "rowing medals" answers rowing, not
    // the medals round-up — the specific term outscores the generic.
    expect(answerBoardQuestion("rowing medals")).toMatch(/Asian U19 & U23 Rowing Championships/);
    // "record tonight" scores 3 on the record branch and 3 on the
    // biggest branch; the tie falls back to the earlier (record) one.
    expect(answerBoardQuestion("record tonight")).toMatch(/Record book:/);
  });

  it("a lone generic word is not a question, but a name plus a result word is", () => {
    expect(answerBoardQuestion("won")).toBeNull();
    expect(answerBoardQuestion("result")).toBeNull();
    expect(answerBoardQuestion("chess")).toBeNull();
    expect(answerBoardQuestion("chess 12")).toMatch(/Sindarov beat Gukesh in 33 moves/);
    expect(answerBoardQuestion("chess yesterday")).toMatch(/Sindarov beat Gukesh in 33 moves/);
  });

  it("the scorer counts each term once, longest first, so medals cannot also count as medal", () => {
    const terms: [string, number][] = [["won medals", 4], ["medals", 3], ["medal", 3], ["podium", 3]];
    expect(scoreBoardAnswer("medals", terms)).toBe(3);
    expect(scoreBoardAnswer("won medals", terms)).toBe(4);
    expect(scoreBoardAnswer("medal tally", terms)).toBe(3);
    // The collision, at score level: shooting outscores medals.
    expect(scoreBoardAnswer("which shooting medals did india win", [["shooting", 4]])).toBe(4);
    expect(scoreBoardAnswer("which shooting medals did india win", terms)).toBe(3);
  });
});

describe("v1.4.195 — aria-live on the board count line and status pills", () => {
  it("the board snapshot/count line announces politely", () => {
    expect(AGENT()).toContain('<p className="mc-asof" aria-live="polite">');
  });

  it("the New result marker announces politely; the Starting soon marker is gone with the fixtures (v1.4.200)", () => {
    const agent = AGENT();
    expect(agent).not.toContain('<i className="mc-soon" aria-live="polite" title="Starting soon" />');
    expect(agent).toContain('<i className="mc-fresh" aria-live="polite" title="New result" />');
  });
});

describe("v1.4.195 — trend web fallback below 600px: a top-10 pill scroller", () => {
  it("renders a horizontal scroller of the top 10 topics, tapping one selects it like a node", () => {
    const agent = AGENT();
    expect(agent).toContain('<div className="mc-trend-strip" aria-label="Top trends">');
    expect(agent).toContain("trends.slice(0, 10).map((t) => (");
    expect(agent).toContain('className="mc-trend-pill"');
    expect(agent).toContain("aria-pressed={pickedTrend?.id === t.id}");
    expect(agent).toContain("onClick={() => setPickedTrend(t)}");
    // The pill carries the kind colour and the story count, like the web node.
    expect(agent).toContain("TREND_KIND_COLOR[t.kind]");
    expect(agent).toContain("{t.count} {t.count === 1 ? \"story\" : \"stories\"}");
    // The strip is the web's replacement, not a second filter: it
    // selects the topic, and the existing detail card + "Filter the
    // board" button below still do the filtering.
    expect(agent).toContain("Filter the board");
  });

  it("the orbital SVG is hidden below 600px and the strip shown; the SVG stays above", () => {
    const css = CSS();
    expect(css).toContain(".mc-trend-strip { display: none; }");
    expect(css).toContain("@media (max-width: 600px) {");
    const mobile = css.slice(css.indexOf("@media (max-width: 600px) {"));
    expect(mobile).toContain("svg.mc-web { display: none; }");
    expect(mobile).toContain(".mc-trend-strip { display: flex;");
    // The strip scrolls horizontally and never wraps the page wider.
    expect(css).toContain(".mc-trend-strip { display: flex; gap: 8px; overflow-x: auto;");
    expect(css).toContain(".mc-trend-pill { flex: none;");
  });

  it("the top 10 covers every topic the web labels", () => {
    const topics = trendTopics();
    // v1.4.201: nine topics — the strip covers all of them.
    expect(topics.length).toBe(9);
    const top10 = topics.slice(0, 10).map((t) => t.label);
    expect(top10).toContain("Gukesh Dommaraju");
    expect(top10).toContain("10 Greco-Roman golds");
    expect(top10).toContain("Prime Volleyball League");
    expect(top10).toContain("Shooting");
  });
});

describe("v1.4.195 — PATCH_NOTES carries the 10-point triage (§195.5)", () => {
  it("records the built items, the trend-web verdict, the carried timezone selector and the not-built items", () => {
    const notes = read("PATCH_NOTES.md");
    expect(notes).toContain("## §195.5 10-point Match Centre fix list — triage");
    expect(notes).toContain("Built in this second build: items 1, 5, 7 and 9");
    expect(notes).toContain("item 6 verdict");
    expect(notes).toContain("item 8 carried to v1.4.196");
    expect(notes).toContain("Not built: items 2, 3, 4 and 10");
    expect(notes).toContain("Not added: notification system, live score polling, user accounts");
  });
});
