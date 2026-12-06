/**
 * v1.4.95 — Ahmedabad 2030 page redesign port + Next Major menu submenu.
 *
 * Page port (Aman approved the preview, 23 Nov 2026; "Go ahead for all"):
 * the approved ahmedabad-2030-page-redesign-preview, updated with fresh
 * research, ported into client/src/pages/games.tsx Ahmedabad2030(),
 * mirroring the Road to LA 2028 page section by section. NO countdown
 * anywhere — the exact dates are not announced, so the hero carries a
 * static "October 2030 · Exact dates to be announced" panel instead.
 *
 * Menu submenu (Aman, 23 Nov 2026 ~10:37 SGT: "Ahmedabad should be in
 * next major menu", corrected ~10:40 SGT: "I meant menu"): the nav's
 * "Next Major" item becomes a dropdown with exactly two entries —
 * "Road to LA 2028" → /next-major and "Ahmedabad 2030" →
 * /games/ahmedabad-2030. The top-level "Next Major" title is unchanged.
 * Desktop: the same native <details> dropdown pattern as Vision2030
 * and Fun (click to open; hover opens on fine-pointer devices only).
 * Mobile: the Top 8 "Next Major" tile expands in place to show both
 * entries. The /next-major PAGE is untouched — no section 06, no
 * Ahmedabad entry there (the page-entry reading was retracted).
 *
 * What is pinned:
 * - Every preview section renders in order, with the verified copy:
 *   hero + Oct 2030 panel, 4-stat strip, centenary, eight confirmed
 *   sports with CWG totals, 12-entry timeline, sports programme
 *   (confirmed / likely / under consideration / host's additional),
 *   dark organisation panel, India at the Games (602/101/2nd/39),
 *   bottom links, six venues, city guide, tickets/volunteers +
 *   alerts, FAQ (the site's 8 FAQS).
 * - Sport-card CWG totals agree with CWG_SPORTS (computed, not copied).
 * - All six "Names to follow" athlete links resolve to real profiles.
 * - The old tabbed page is gone (no Tabs, no guide/venues/city/tickets
 *   tab state); venues/city/tickets/FAQ survive as stacked sections.
 * - Redirects /cwg-2030, /tickets, /volunteers, /venues, /city →
 *   /games/ahmedabad-2030 stay in seo.ts LEGACY.
 * - Known flags, kept as in the preview and NOT silently fixed here:
 *   badminton.webp illustrates the Table tennis card and Sabarmati
 *   Riverfront (the library holds no table-tennis photo; sportImage
 *   maps "table" to badminton.webp); T20 cricket and Hockey appear
 *   in both the "Likely" and "Under consideration" programme groups.
 *   (The old flag — the FAQ's Birmingham answer said 61 while the
 *   site's standing figure rests on 60 after Sudhir's voiding — is
 *   gone: v1.4.148 replaced the whole standing FAQ set with the
 *   approved brand set, so no Birmingham-61 answer remains.)
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { CWG_SPORTS, findPerson } from "@/data";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");

const cwgTotal = (name: string) => {
  const row = CWG_SPORTS.find((r) => r[0] === name);
  expect(row, `CWG_SPORTS row missing: ${name}`).toBeDefined();
  return row!.slice(1).reduce((a, b) => a + (b as number), 0);
};

describe("v1.4.95 — Ahmedabad 2030 page port", () => {
  const games = read("client/src/pages/games.tsx");

  it("hero keeps the preview title/dek and carries the static October 2030 panel, not a countdown", () => {
    expect(games).toContain("The Games are");
    expect(games).toContain("coming home.");
    expect(games).toContain("Ahmedabad hosts the 2030 Commonwealth Games, 100 years after the first edition in Hamilton.");
    expect(games).toContain('data-testid="ahm-date-panel"');
    expect(games).toContain("October 2030");
    expect(games).toContain("Exact dates to be announced");
    // No countdown anywhere on this page: no countdown hook, no timer
    // tiles, no invented date. The only "countdown" text is the bottom
    // link label "All countdowns" → /schedule.
    expect(games).not.toContain("useCountdown");
    expect(games.match(/countdown/gi)?.length).toBe(1);
    expect(games).toContain("All countdowns");
    expect(games).toContain('href="/schedule"');
  });

  it("4-stat strip and centenary section carry the verified copy", () => {
    for (const s of ["Oct 2030", "Centenary Games, Ahmedabad (exact dates TBA)", "2nd", "Commonwealth Games in India", "101", "India's medals at Delhi 2010", "15–17", "sports planned, eight confirmed"]) {
      expect(games).toContain(s);
    }
    expect(games).toContain("Sources: Commonwealth Sport · Reuters");
    expect(games).toContain("A hundred years in the making");
    expect(games).toContain("Amdavad 2030 is the 24th edition of the Games");
    expect(games).toContain("The first Games — the British Empire Games — were held in Hamilton, Ontario, Canada, from 16 to 23 August 1930: 11 nations, 400 athletes, 6 sports");
    expect(games).toContain("A century on, Amdavad 2030 brings together 74 Commonwealth Games Associations.");
    expect(games).toContain("the start of a new golden era");
    expect(games).toContain("20 Garba dancers and 30 dhol drummers performed in the hall.");
  });

  it("eight confirmed sports render with CWG totals that agree with CWG_SPORTS", () => {
    expect(cwgTotal("Weightlifting")).toBe(141);
    expect(cwgTotal("Boxing")).toBe(54);
    expect(cwgTotal("Athletics")).toBe(52);
    expect(cwgTotal("Table tennis")).toBe(28);
    expect(cwgTotal("Gymnastics")).toBe(3);
    expect(cwgTotal("Lawn bowls")).toBe(2);
    expect(cwgTotal("Swimming")).toBe(1);
    for (const s of [
      "52 Commonwealth medals (9 gold, 21 silver, 22 bronze)",
      "India has won a single Commonwealth Games swimming medal — one bronze.",
      "28 Commonwealth medals (10 gold, 5 silver, 13 bronze), led by Sharath Kamal’s 13",
      "First lawn bowls gold at Birmingham 2022 — the women’s fours. Two Commonwealth medals in all (1 gold, 1 silver).",
      "141 Commonwealth medals (47 gold, 57 silver, 37 bronze) — India’s richest sport at the Games.",
      "Three Commonwealth medals in gymnastics (0 gold, 1 silver, 2 bronze)",
      "India has yet to win a Commonwealth Games medal in netball.",
      "54 Commonwealth medals (18 gold, 16 silver, 20 bronze). Ten at Glasgow 2026",
    ]) {
      expect(games).toContain(s);
    }
    expect(games).toContain("Five of the eight confirmed sports have para versions: athletics, swimming, table tennis, bowls and weightlifting (para powerlifting).");
  });

  it("all six 'Names to follow' athlete links resolve to real profiles", () => {
    const slugs: [string, string][] = [
      ["neeraj-chopra", "Neeraj Chopra"],
      ["srihari-nataraj", "Srihari Nataraj"],
      ["diya-parag-chitale", "Diya Parag Chitale"],
      ["manush-utpalbhai-shah", "Manush Utpalbhai Shah"],
      ["mirabai-chanu", "Mirabai Chanu"],
      ["lovlina-borgohain", "Lovlina Borgohain"],
    ];
    for (const [slug, name] of slugs) {
      expect(games).toContain(`href: "/athletes/${slug}"`);
      const p = findPerson(slug);
      expect(p, `no profile resolves for /athletes/${slug}`).toBeDefined();
      expect(p!.name).toBe(name);
    }
    expect(games).toContain("No bowler has a profile page yet");
    expect(games).toContain("No gymnast has a profile page yet");
    expect(games).toContain("No netball profile yet");
  });

  it("timeline has the 12 verified milestones, Oct 2025 to Oct 2030", () => {
    for (const t of [
      "Executive Board recommends Amdavad",
      "Ahmedabad confirmed as host",
      "Commonwealth Sport delegation visits Ahmedabad",
      "Games flag handed over",
      "Organising Company constituted",
      "Amdavad 2030 Organising Company incorporated",
      "First board meeting",
      "Athlete representatives nominated",
      "Full sports programme to be announced",
      "Karai athletics stadium due",
      "Key enclave venues ready",
      "The Games",
    ]) {
      expect(games).toContain(t);
    }
    expect(games).toContain("At the Commonwealth Sport General Assembly in Glasgow; delegates from 74 Commonwealth nations and territories approved, unanimous per Commonwealth Sport.");
    expect(games).toContain("Rahul Dravid and Saina Nehwal are nominated as the athlete representatives on the board");
    expect(games).toContain("Sep 2028 · planned");
    expect(games).toContain("2029 · planned");
  });

  it("sports programme groups and honesty notes are present, with the Minister's statement labelled as his", () => {
    for (const g of ["Confirmed", "Likely to join — per the Sports Minister", "Under consideration — not confirmed", "Host’s additional sports — two to be chosen"]) {
      expect(games).toContain(g);
    }
    for (const s of ["Kabaddi", "Mallakhamb", "Kho-kho", "Yoga", "Rugby sevens", "3x3 basketball + wheelchair", "Triathlon + para"]) {
      expect(games).toContain(s);
    }
    expect(games).toContain("That is the Minister’s statement, not a Commonwealth Sport confirmation.");
    expect(games).toContain("Kabaddi is a named candidate — not confirmed, not ruled out.");
    expect(games).toContain("The full programme was expected to be announced in 2026 but had not been finalised as of mid-November 2026.");
    // T20 cricket and Hockey appear in both the Likely group and the
    // Under consideration group, as in the approved preview.
    expect(games.match(/"T20 cricket"/g)?.length).toBe(2);
    expect(games.match(/"Hockey"/g)?.length).toBe(2);
  });

  it("dark organisation panel carries the OC facts and funding", () => {
    expect(games).toContain("How Ahmedabad is building the Games");
    expect(games).toContain("incorporated on 31 August 2026");
    expect(games).toContain("sunset clause to wind up by 31 March 2032");
    expect(games).toContain("Chair: Harsh Sanghavi");
    expect(games).toContain("Chief executive: M Thennarasan, senior IAS officer (2000 batch)");
    expect(games).toContain("Vice-chairs: Hari Ranjan Rao, Union Sports Secretary, and P. T. Usha");
    expect(games).toContain("Funding: Gujarat has allocated Rs 301 crore, including Rs 200 crore for the host fee");
    expect(games).toContain("operational spending is estimated at Rs 3,000–5,000 crore");
  });

  it("India at the Commonwealth Games: 602/101/2nd/39 with the Delhi and Glasgow copy", () => {
    expect(games).toContain("India has won 602 Commonwealth Games medals in all — 215 gold, 207 silver, 180 bronze — 4th on the all-time table after Glasgow 2026.");
    expect(games).toContain("Commonwealth medals in all (215 G · 207 S · 180 B)");
    expect(games).toContain("medals at Delhi 2010 — India's best ever Games");
    expect(games).toContain("India's finish at Delhi 2010, its only home Games so far");
    expect(games).toContain("medals at Glasgow 2026, led by boxing's 10");
    expect(games).toContain("Delhi 2010 was India’s best ever Games: 101 medals — 38 gold, 27 silver and 36 bronze");
    expect(games).toContain("Saina Nehwal’s singles gold on the final day pushed India past England into second.");
    expect(games).toContain("Rashid Anwar won the first medal — a wrestling bronze in the 74kg freestyle.");
    expect(games).toContain("How young athletes get here");
    expect(games).toContain("Track every athlete");
  });

  it("six venue cards, city guide, tickets/volunteers and FAQ survive as stacked sections; the old tabs are gone", () => {
    for (const v of ["Narendra Modi Stadium", "Sardar Vallabhbhai Patel Sports Enclave", "Naranpura Sports Complex", "Gujarat Police Academy, Karai", "Sabarmati Riverfront", "EKA Arena by TransStadia"]) {
      expect(games).toContain(v);
    }
    expect(games).toContain("132,000 seats — the world’s largest stadium (opened 2020).");
    expect(games).toContain("about 350 acres around the Narendra Modi Stadium");
    expect(games).toContain("Enclave cost Rs 4,600 crore; construction started in 2026; key venues ready by 2029.");
    expect(games).toContain("Badminton is the one sport both bid sources agree on; the sources differ on the rest, so no other allocation is stated here.");
    expect(games).toContain("The venue list is provisional until organisers confirm it — Commonwealth Sport has not published an official venue list.");
    expect(games).toContain("Ahmedabad, the host city");
    expect(games).toContain("Tickets and volunteers");
    expect(games).toContain("No ticket-sale dates and no volunteer registration have been announced (confirmed as of 11 November 2026)");
    expect(games).toContain("Get Ahmedabad 2030 ticket and volunteer alerts");
    expect(games).toContain("<NewsletterForm id=\"tickets\"");
    expect(games).toContain("Questions, answered");
    expect(games).not.toContain("Tabs");
    expect(games).not.toContain('useState<"guide"');
    expect(games).not.toContain("VENUES[");
  });

  it("redirects to the page stay in seo.ts LEGACY and the route stays wired", () => {
    const seo = read("client/src/lib/seo.ts");
    for (const from of ["/cwg-2030", "/tickets", "/volunteers", "/venues", "/city"]) {
      expect(seo).toContain(`["${from}", "/games/ahmedabad-2030"]`);
    }
    expect(read("client/src/App.tsx")).toContain('path="/games/ahmedabad-2030"');
  });
});

describe("v1.4.95 — Next Major menu submenu", () => {
  it("desktop: Next Major is a dropdown with exactly Road to LA 2028 and Ahmedabad 2030, title unchanged", () => {
    const site = read("client/src/components/site.tsx");
    const nav = site.slice(site.indexOf('<nav className="primary"'), site.indexOf("</nav>", site.indexOf('<nav className="primary"')));
    // Order preserved: Legacy, Events, News, Vision2030, Next Major, Fun.
    const order = ['data-testid="nav-legacy"', 'data-testid="nav-events"', 'data-testid="nav-news"', "Vision2030 <span", 'data-testid="nav-next-major"', "Fun <span"];
    let prev = -1;
    for (const m of order) {
      const i = nav.indexOf(m);
      expect(i, `missing marker ${m}`).toBeGreaterThan(prev);
      prev = i;
    }
    // The dropdown itself (same native <details> pattern as Vision2030/Fun).
    expect(nav).toContain('data-testid="nav-next-major-drop"');
    expect(nav).toContain("nextMajorActive");
    expect(site).toContain('const nextMajorActive = isActive("/next-major") || isActive("/games/ahmedabad-2030")');
    expect(nav).toContain("Next Major <span");
    expect(nav).toContain('<Link href="/next-major" data-testid="nav-next-major">Road to LA 2028');
    expect(nav).toContain('<Link href="/games/ahmedabad-2030" data-testid="nav-next-major-ahmedabad">Ahmedabad 2030');
    expect(nav).toContain("Commonwealth Games · October 2030");
    // Hover opens on fine-pointer devices only; touch stays click-only.
    expect(nav).toContain('(hover: hover) and (pointer: fine)');
    // Footer nav and foot-tag keep the plain Next Major link.
    expect(site).toContain('<Link href="/next-major">Next Major</Link>');
    expect(site).toContain("Legacy · Events · News · Vision2030 · Next Major · Fun");
  });

  it("mobile: the Top 8 stays 8, and Next Major expands to the two entries", () => {
    const mobile = read("client/src/components/mobile-nav.tsx");
    const grid = mobile.slice(mobile.indexOf("TOP_8_DESTINATIONS"), mobile.indexOf("];", mobile.indexOf("TOP_8_DESTINATIONS")));
    const hrefs = [...grid.matchAll(/href: "([^"]+)"/g)].map((m) => m[1]);
    expect(hrefs).toHaveLength(8);
    expect(hrefs[4]).toBe("/next-major");
    // The submenu lives outside the TOP_8 literal.
    expect(mobile).toContain("NEXT_MAJOR_SUBS");
    const subs = mobile.slice(mobile.indexOf("NEXT_MAJOR_SUBS"), mobile.indexOf("];", mobile.indexOf("NEXT_MAJOR_SUBS")));
    expect(subs).toContain('href: "/next-major"');
    expect(subs).toContain('title: "Road to LA 2028"');
    expect(subs).toContain('href: "/games/ahmedabad-2030"');
    expect(subs).toContain('title: "Ahmedabad 2030"');
    expect(mobile).toContain('buttonTestid="top8-next-major"');
    expect(mobile).toContain("data-testid={buttonTestid}");
    expect(mobile).toContain('testid: "top8-next-major-la28"');
    expect(mobile).toContain('testid: "top8-next-major-ahmedabad"');
    expect(mobile).toContain("data-testid={s.testid}");
    expect(mobile).toContain("nextMajorOpen");
  });

  it("the /next-major page itself is untouched — no section 06, no Ahmedabad", () => {
    const nm = read("client/src/pages/next-major.tsx");
    expect(nm).not.toContain("Ahmedabad");
    expect(nm).not.toContain("sec-06");
    expect(nm).not.toContain("ahmedabad-2030");
    expect(read("client/src/pages/rise.tsx")).not.toContain("Ahmedabad 2030");
  });
});
