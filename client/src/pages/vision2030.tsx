import type { CSSProperties, MouseEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import "./vision2030.css";

/* India Sports Vision 2030 — the short version (v1.4.1).
   Ported from the concise page Aman uploaded on 15 Nov 2026
   ("India Sports Vision 2030 — The Short Version"), in the site's
   own design system.
   Audit corrections applied while porting (see PATCH_NOTES.md):
   - the eight priority titles are the verbatim Chapter 4 titles;
   - the Glasgow 2026 programme line was verified against published
     sources (10 sports; no wrestling or shooting) and kept;
   - the rec 8.1 timing was reworded so no literal live-event label string appears;
   - CSR target states its year (by FY2029–30, rec 4.1);
   - Asian Para footnote carries the revised 108 split and status;
   - evidence tags now include [derived] and [general];
   - "36-state" reads "36 states/UTs"; Phase 3 keeps its full
     "Delivery & Competitiveness" name; the four Paris medal sports
     are named. All other figures are as uploaded. */

const NAV = [
  ["argues", "The argument"],
  ["snapshot", "Snapshot"],
  ["trends", "Trends"],
  ["priorities", "Priorities"],
  ["roadmap", "Roadmap"],
  ["aim-pathway", "Government schemes"],
  ["actions", "Big ideas"],
  ["funding", "Funding"],
  ["benchmark", "Benchmark"],
  ["states", "States"],
  ["notes", "About the data"],
  ["start", "Start"],
] as const;

const PRIORITIES = [
  { n: 1, t: "Holistic development of children and youth", d: "Physical literacy, play and multi-sport pathways from childhood." },
  { n: 2, t: "High performance and athlete-centric development", d: "Athlete-centred coaching, welfare and systems." },
  { n: 3, t: "Inclusive sport and access for vulnerable communities", d: "Safer, more accessible sport across gender, disability and geography." },
  { n: 4, t: "Sport, health and corporate wellness", d: "Link sport to healthier lives and wider participation." },
  { n: 5, t: "Active ageing and lifelong participation", d: "Keep people active through adulthood and later life." },
  { n: 6, t: "Developing India's sports industry", d: "Jobs, manufacturing, sponsorship and a stronger sports economy." },
  { n: 7, t: "Reimagining sports infrastructure", d: "Facilities that are accessible, well distributed, sustainable and used." },
  { n: 8, t: "Technology, governance and integrity", d: "Technology, transparent governance and safeguarding to build trust." },
];

const PHASES = [
  { yr: "PHASE 1 · 2027", t: "Foundations", a: "Aim: measure first, fix governance and integrity, and build the systems every later step depends on.", items: ["Set baselines for participation and school PE", "Strengthen governance and safeguarding", "Publish annual data", "Fill critical coaching gaps"] },
  { yr: "PHASE 2 · 2028", t: "Expansion", a: "Aim: switch the systems on and widen delivery, while preparing for Los Angeles and the 2036 dialogue.", items: ["Inclusive pathways and facilities", "Sports science and coach development", "Industry and campus pathways", "Better state-level evidence"] },
  { yr: "PHASE 3 · 2029–30", t: "Delivery & Competitiveness", a: "Aim: show results at Ahmedabad 2030, close the vision period with evidence, and set the post-2030 horizon.", items: ["Ahmedabad 2030 readiness and legacy", "Review results against baselines", "Publish transparent progress reports"] },
];

const TARGETS = [
  ["SAI coach posts vacant", "554 → under 120 (90%+ filled)"],
  ["Women–men inactivity gap", "15.2 → ~10 pts"],
  ["Olympic medal sports", "4 → 5+ (LA 2028)"],
  ["Sports share of CSR", "1.75% → ~3% by FY2029–30"],
  ["Khelo India fund use", "sustained 95%+"],
] as const;

// The five points from "What this report argues" (Draft v0.3, Chapter 1),
// verbatim. The supporting line under each is the approved preview's gloss.
const ARGUES = [
  { t: "Turning the Khelo India Mission into measurable grassroots and pathway outcomes", p: "Grassroots and pathway results you can count — not just money allocated." },
  { t: "Making integrity, safeguarding and athlete welfare a visible foundation", p: "Safeguarding and athlete welfare, out in the open — not an afterthought." },
  { t: "Closing the gender and access gap in participation", p: "Women are 15.2 points more likely to be inactive than men. That gap is the plan's first test." },
  { t: "Managing and tracking facilities, coaches and data through a single national platform", p: "Unique athlete and coach IDs, and one place where participation, facilities and funding are reported together." },
  { t: "Delivering Ahmedabad 2030 as a legacy project, not a one-off event", p: "The centenary Commonwealth Games should leave facilities, systems and participation behind — not just a fortnight of sport." },
];

// Government schemes only, from the Pathway page's support section
// (client/src/data/rise.ts SCHEMES), verbatim. The selection trials from
// that same support section are deliberately NOT included here.
const SCHEMES = [
  { t: "Khelo India Centres", who: "Children and teenagers near home", what: "1,066 centres notified across 36 states and union territories, run with local coaches. 1,020 are operational, covering 759 of 780 districts. (PIB’s 1,067 is the ‘established’ count.)", src: "Khelo India dashboard" },
  { t: "Khelo India athlete support", who: "Talents picked by the selection committee", what: "₹6.28 lakh a year per athlete at accredited academies, including ₹1.20 lakh as a cash allowance.", src: "Lok Sabha reply" },
  { t: "Khelo India Games", who: "School, university and para athletes", what: "Annual national Games. The 2025 youth edition was held in the under-18 category.", src: "Olympics.com" },
  { t: "Target Olympic Podium Scheme", who: "Olympic and Paralympic prospects", what: "Running since September 2014. Pays for coaching and competition, plus a monthly allowance for the core group.", src: "Sports Authority of India" },
  { t: "Khelo Bharat Niti 2025", who: "The whole sports system", what: "National sports policy approved by the Union Cabinet on 1 July 2025 to build a performance-driven, inclusive sports system.", src: "PIB" },
];

const ACTIONS = [
  { id: "2.5", tier: "TIER 2 · 2027–28", t: "Back the near-misses", p: "A near-podium programme for athletes finishing 4th to 8th, with performance analysis and targeted support.", why: "India had six fourth-place finishes at Paris 2024." },
  { id: "6.2", tier: "TIER 3 · 2028–30", t: "Make non-cricket sport a business", p: "Bundle media rights, sponsorship and league formats for other sports.", why: "cricket takes about 88% of commercial sport money." },
  { id: "1.6", tier: "TIER 3 · 2028–29", t: "Don’t lose players after school", p: "Campus and early-career pathways to keep people playing once school ends.", why: "fewer than 1% of Indians played sport on the reference day in the 2024 time-use survey." },
  { id: "7.2", tier: "TIER 2 · 2028", t: "Open idle facilities", p: "A dual-use policy that opens school and institutional facilities to the community out of hours.", why: "mostly an administrative change, so it needs little new money." },
  { id: "3.1", tier: "TIER 2 · 2027–30", t: "Close the women’s gap", p: "A women’s participation target, women-only sessions, female coaches and safe-travel support at centres.", why: "women are 15.2 points more likely to be inactive than men." },
  { id: "2.6", tier: "TIER 2 · 2028", t: "A public coach register", p: "Let anyone check who is qualified to coach, backed by a National Coach Accreditation Board.", why: "no public coach-qualification data was found." },
  { id: "8.1", tier: "TIER 1 · 2028", t: "One national sports data platform", p: "Unique athlete and coach IDs, plus participation, facility and funding data, with a citizen-facing app.", why: "no single source reports all of this together today." },
  { id: "8.3", tier: "TIER 1 · 2027–28", t: "A real safeguarding unit", p: "An independent complaint route under the National Sports Board, with an annual integrity report.", why: "no public safeguarding case data was found." },
];

const BENCH = [
  ["China", 40, 27, 24, 91],
  ["Great Britain", 14, 22, 29, 65],
  ["Australia", 18, 19, 16, 53],
  ["Japan", 20, 12, 13, 45],
  ["Germany", 12, 13, 8, 33],
  ["South Korea", 13, 9, 10, 32],
  ["India", 0, 1, 5, 6],
  ["Singapore", 0, 0, 1, 1],
] as const;

function jump(e: MouseEvent, id: string) {
  // Plain #hash links would be read as routes in the app's
  // hash-location mode, so scroll by hand instead.
  e.preventDefault();
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  revealNavPill(id); // v1.4.155: the tapped pill must stay visible in the row.
}

// v1.4.155 — keep a nav pill visible inside its row. The pills row is
// wider than its wrap at every width (1262px of pills vs a 1040px wrap,
// 358px at 390), so the last pills sit off-screen right — and nothing
// ever moved the row: tapping a pill scrolled the page but left the
// tapped pill invisible (States/Start at 390 stayed at left 1001–1278
// with the row at scrollLeft 0). Scroll the ROW only — never the page.
// (An earlier version used pill.scrollIntoView, which also scrolls the
// document when the nav is not stuck yet: tapping States from the top
// of the page yanked the page scroll back toward the nav instead of
// landing on the section. The tap test caught it; this is the fix.)
// The explicit visibility check means this never fights the user's own
// swipe of the row: a fully visible pill is left exactly where it is.
// v1.4.170 — instant, never smooth: a smooth row scroll re-targets on
// every section change while the page is scrolling (and keeps gliding
// after the page stops) — that is the menu flicker Aman reported.
// Instant positioning puts the pill in view with no in-flight animation
// to fight; the page's own smooth scroll (jump) is untouched.
function revealNavPill(id: string) {
  const row = document.querySelector(".mi2030-nav .mi2030-wrap");
  const pill = row?.querySelector(`a[href="#${id}"]`);
  if (!(row instanceof HTMLElement) || !(pill instanceof HTMLElement)) return;
  const rr = row.getBoundingClientRect();
  const pr = pill.getBoundingClientRect();
  if (pr.left >= rr.left - 1 && pr.right <= rr.right + 1) return;
  const target = pr.left < rr.left
    ? row.scrollLeft + (pr.left - rr.left) - 8
    : row.scrollLeft + (pr.right - rr.right) + 8;
  row.scrollTo({ left: target, behavior: "auto" });
}

/**
 * v1.4.155 — the scroll-spy active section, shared by the dot rail and
 * the nav pills. Previously only the rail tracked it, so the nav pills
 * never highlighted: at every section the rail showed the right dot
 * while no pill had an "on" class or aria-current.
 */
function useVisionActiveSection() {
  const [active, setActive] = useState("snapshot");
  useEffect(() => {
    const sections = NAV.map(([id]) => document.getElementById(id)).filter((el): el is HTMLElement => !!el);
    const obs = new IntersectionObserver(
      (entries) => {
        for (const en of entries) if (en.isIntersecting) setActive(en.target.id);
      },
      { rootMargin: "-15% 0px -75% 0px" },
    );
    sections.forEach((s) => obs.observe(s));
    return () => obs.disconnect();
  }, []);
  return active;
}

/**
 * v1.4.105 — scroll-spy progress rail. A fixed dot-nav (desktop only)
 * that highlights the section in view and fills as the page is read.
 * It builds on the page's existing jump() hash links; no data needed.
 */
function ScrollSpyRail({ active }: { active: string }) {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const h = document.documentElement;
        const max = h.scrollHeight - h.clientHeight;
        setProgress(max > 0 ? Math.min(1, Math.max(0, h.scrollTop / max)) : 0);
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <nav className="mi2030-rail" aria-label="Sections on this page" data-testid="vision-rail">
      <div className="mi2030-rail-track" aria-hidden="true">
        <span className="mi2030-rail-fill" style={{ height: `${progress * 100}%` }} />
      </div>
      {NAV.map(([id, label]) => (
        <a
          key={id}
          href={`#${id}`}
          onClick={(e) => jump(e, id)}
          className={active === id ? "on" : ""}
          aria-current={active === id ? "true" : undefined}
          data-testid={`vision-rail-${id}`}
        >
          <span className="mi2030-rail-label">{label}</span>
          <span className="mi2030-rail-dot" />
        </a>
      ))}
    </nav>
  );
}

function Bar({ label, w, v, green, saffron }: { label: string; w: string; v: string; green?: boolean; saffron?: boolean }) {
  return (
    <div className="mi2030-br">
      <span>{label}</span>
      <i className={green ? "g" : undefined} style={{ width: w, ...(saffron ? { background: "#FF9933" } : {}) }} />
      <em>{v}</em>
    </div>
  );
}

export default function Vision2030() {
  // Menu links point here with a #hash (e.g. #aim-pathway). The router
  // navigates without scrolling, so scroll to the hash target on landing.
  useEffect(() => {
    const go = () => {
      const id = window.location.hash.replace(/^#/, "");
      if (!id) return;
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "start" }));
    };
    go();
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, []);

  // v1.4.155 — the active section, shared by the rail and the nav pills.
  const active = useVisionActiveSection();

  // v1.4.155 — keep the active pill visible when the section in view
  // changes (tap or scroll). revealNavPill is a no-op when the pill is
  // already fully visible.
  useEffect(() => {
    revealNavPill(active);
  }, [active]);

  // v1.4.155 — sticky offset. .mi2030-nav was top: 64px, but the site
  // header is taller than 64px below 1100px (measured: 103px at 320–390,
  // 105px at 480–700, 121px at 768–900, 129px at 1024; 63px at 1100+),
  // so the nav stuck UNDER the header — 39px covered at 390, fully
  // hidden at 1024. No single CSS value fits, so measure the real
  // header height and drive the nav's top (and the sections' scroll
  // margin, via --mi-nav-top) from it. Default 64px is the desktop
  // value, correct at 1100+.
  const [navTop, setNavTop] = useState(64);
  useEffect(() => {
    const measure = () => {
      const h = document.querySelector("header.site") ?? document.querySelector("header");
      if (h) setNavTop(Math.ceil(h.getBoundingClientRect().height));
    };
    measure();
    window.addEventListener("resize", measure);
    if (document.fonts) document.fonts.ready.then(measure).catch(() => {});
    return () => window.removeEventListener("resize", measure);
  }, []);

  // v1.4.155 — the hash landing scrolls with the OLD scroll margin
  // (128px) before the first measurement lands, so a #hash landing on
  // a phone would put the section top 39px under the nav. Re-scroll
  // once when the measured offset first differs from the 64px default.
  const prevNavTop = useRef(64);
  useEffect(() => {
    if (prevNavTop.current === 64 && navTop !== 64) {
      const id = window.location.hash.replace(/^#/, "");
      if (id) requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "start" }));
    }
    prevNavTop.current = navTop;
  }, [navTop]);

  // v1.4.155 — scroll affordance. The row's scrollbar is hidden by
  // design, so nothing said it continued: an edge fade — right edge
  // while pills lie to the right, left edge once scrolled.
  useEffect(() => {
    const row = document.querySelector(".mi2030-nav .mi2030-wrap");
    if (!(row instanceof HTMLElement)) return;
    const update = () => {
      const max = row.scrollWidth - row.clientWidth;
      row.classList.toggle("mi2030-fade-l", row.scrollLeft > 4);
      row.classList.toggle("mi2030-fade-r", row.scrollLeft < max - 4);
    };
    update();
    row.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      row.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  // v1.4.157 — storyboard progress bar. A 4px orange bar at the top of
  // the sticky nav, width = page scroll position (the preview's prog()).
  // Positioned absolute at the nav's top edge so the nav stays 64px
  // tall and the v1.4.155 landing math (scroll-margin = --mi-nav-top
  // + 64px) is untouched. Direct style update, no React state, so
  // scrolling never re-renders the page.
  const progRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const bar = progRef.current;
    if (!bar) return;
    const update = () => {
      const h = document.documentElement;
      const max = h.scrollHeight - h.clientHeight;
      bar.style.width = `${max > 0 ? (h.scrollTop / max) * 100 : 0}%`;
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  return (
    <div className="mi2030" style={{ "--mi-nav-top": `${navTop}px` } as CSSProperties}>
      <ScrollSpyRail active={active} />
      <div className="mi2030-tri" aria-hidden="true" />
      <div className="mi2030-wrap">
        <header className="mi2030-hero">
          <div className="mi2030-hero-top"><span className="mi2030-src">Research cut-off 13 Nov 2026</span></div>
          <div className="mi2030-kick" style={{ marginTop: 10 }}>India Sports Vision 2030</div>
          <h1>India: a <span>sporting nation.</span></h1>
          <p className="mi2030-lead">From grassroots participation to global excellence — where India stands, what has to change, and what success looks like.</p>
          <div className="mi2030-goalband">
            <small>The vision, in two numbers</small>
            <div className="mi2030-goalnums">
              <div className="mi2030-gnum"><b><span className="mi2030-gold">Top 10</span></b><span>sporting nation in the world by 2036</span></div>
              <div className="mi2030-gnum"><b><span className="mi2030-gold">Top 5</span></b><span>by 2047</span></div>
            </div>
            <p>Stated national goals — ministry statements, in the research (Chapter 1). <b>2030 is the deadline that proves it:</b> Ahmedabad hosts the centenary Commonwealth Games in 2030, so the system has four years to show it works.</p>
          </div>
          <div className="mi2030-ladder" aria-label="The road to 2036">
            <div className="mi2030-step"><div className="mi2030-yr">2027</div><h4>Measure first</h4><p>Baselines, governance, data systems.</p></div>
            <div className="mi2030-step"><div className="mi2030-yr">2028</div><h4>Switch on</h4><p>Systems live, delivery widens, LA 2028.</p></div>
            <div className="mi2030-step hot"><div className="mi2030-yr">2030</div><h4>Prove it</h4><p>Ahmedabad Commonwealth Games. Show results.</p></div>
            <div className="mi2030-step"><div className="mi2030-yr">2036</div><h4>Top 10</h4><p>Olympic bid; top-10 sporting nation.</p></div>
            <div className="mi2030-step"><div className="mi2030-yr">2047</div><h4>Top 5</h4><p>Centenary of independence. Top five.</p></div>
          </div>
          <div className="mi2030-herophoto" role="img" aria-label="Crowd at a stadium" />
        </header>
      </div>
      <nav className="mi2030-nav" aria-label="On this page">
        <div className="mi2030-prog" aria-hidden="true"><i ref={progRef} /></div>
        <div className="mi2030-wrap">
          {NAV.map(([id, label]) => (
            <a key={id} href={`#${id}`} onClick={e => jump(e, id)} className={active === id ? "on" : ""} aria-current={active === id ? "true" : undefined}>{label}</a>
          ))}
        </div>
      </nav>

      <main className="mi2030-wrap">
        {/* v1.4.189 (C10): table of contents, chapter progress and the
            short version — the report-microsite layer. No report PDF
            is published (that call is still open), so there is no
            download link here. */}
        <section id="contents" className="mi2030-band mi2030-band-white" aria-label="Contents">
          <div className="mi2030-kick">Contents</div>
          <h2>What this page covers</h2>
          <p className="mi2030-sub">Twelve chapters, in order — the short version of the India Sports Vision 2030 research.</p>
          <ol className="mi2030-toc" data-testid="vision-toc">
            {NAV.map(([id, label], i) => (
              <li key={id}><a href={`#${id}`} onClick={(e) => jump(e, id)}>{i + 1}. {label}</a></li>
            ))}
          </ol>
          <p className="mi2030-note" data-testid="vision-progress">Chapter progress: you are reading “{NAV.find(([id]) => id === active)?.[1] ?? "Snapshot"}” — chapter {Math.max(1, NAV.findIndex(([id]) => id === active) + 1)} of {NAV.length}. The dot rail and the bar at the top of the sticky nav track the same progress.</p>
          <div className="mi2030-grid mi2030-two" style={{ marginTop: 12 }} data-testid="vision-short-version">
            <div className="mi2030-panel"><span className="mi2030-age">Short version · 1 of 5</span><h3 style={{ margin: "2px 0 4px", fontSize: 17 }}>The vision</h3><p style={{ margin: 0, fontSize: 14, color: "var(--mi-muted)" }}>Top 10 sporting nation in the world by 2036, Top 5 by 2047 — with Ahmedabad 2030 as the deadline that proves it.</p></div>
            <div className="mi2030-panel"><span className="mi2030-age">Short version · 2 of 5</span><h3 style={{ margin: "2px 0 4px", fontSize: 17 }}>Where we stand</h3><p style={{ margin: 0, fontSize: 14, color: "var(--mi-muted)" }}>₹36,441 cr approved outlay; 49.4% of adults not active enough; 6 Olympic medals at Paris 2024; 47.2% of SAI coach posts vacant.</p></div>
            <div className="mi2030-panel"><span className="mi2030-age">Short version · 3 of 5</span><h3 style={{ margin: "2px 0 4px", fontSize: 17 }}>The plan</h3><p style={{ margin: 0, fontSize: 14, color: "var(--mi-muted)" }}>Eight priorities, 42 proposed actions, three phases from 2027 to 2030: measure first, switch on, deliver.</p></div>
            <div className="mi2030-panel"><span className="mi2030-age">Short version · 4 of 5</span><h3 style={{ margin: "2px 0 4px", fontSize: 17 }}>The money</h3><p style={{ margin: 0, fontSize: 14, color: "var(--mi-muted)" }}>₹29,054 cr for Khelo India plus ₹7,387 cr in federation assistance — an allocation, not money spent, and back-loaded.</p></div>
            <div className="mi2030-panel"><span className="mi2030-age">Short version · 5 of 5</span><h3 style={{ margin: "2px 0 4px", fontSize: 17 }}>What you can do</h3><p style={{ margin: 0, fontSize: 14, color: "var(--mi-muted)" }}>Cheer, Compete, Climb — pick up sport as a lifestyle, play with passion and respect, and build a sporting culture. See the finale below.</p></div>
          </div>
          <p className="mi2030-note" data-testid="vision-version">Version: short version · Research cut-off 13 November 2026 · Figures re-verified 30 November 2026 · Gates A–F: not yet passed. No full report PDF is published yet.</p>
        </section>

        <div className="mi2030-act"><div className="mi2030-ano">ACT I · THE VISION</div><h2>The vision</h2><p>The vision, stated plainly — top 10 by 2036, top 5 by 2047.</p></div>
        <section id="argues" className="mi2030-band mi2030-band-white">
          <div className="mi2030-kick">The argument</div>
          <h2>Funding is ahead of delivery. The next four years are about proving it.</h2>
          <p className="mi2030-sub">What the research argues — five things to get right before 2030.</p>
          <div className="mi2030-panel mi2030-argue">
            {ARGUES.map((a, i) => (
              <div key={a.t} className="mi2030-aitem"><span className="mi2030-n">{i + 1}</span><div><h3>{a.t}</h3><p>{a.p}</p></div></div>
            ))}
          </div>
        </section>

        <div className="mi2030-act"><div className="mi2030-ano">ACT II · WHERE WE STAND</div><h2>Where we stand</h2><p>Progress is visible. So are the gaps.</p></div>
        <section id="snapshot">
          <div className="mi2030-kick">Where India stands</div>
          <h2>Progress is visible. So are the gaps.</h2>
          <p className="mi2030-sub">Four numbers that frame the case.</p>
          <div className="mi2030-stats">
            <div className="mi2030-panel mi2030-stat"><span className="mi2030-num">₹36,441 cr</span><b>Khelo India + federation support, 2026–31</b><small>Approved outlay · last checked Nov 2026</small></div>
            <div className="mi2030-panel mi2030-stat"><span className="mi2030-num">49.4%</span><b>Adults not active enough</b><small>WHO estimate, 2022 · last checked Nov 2026</small></div>
            <div className="mi2030-panel mi2030-stat"><span className="mi2030-num">6</span><b>Olympic medals at Paris 2024</b><small>0 gold · 1 silver · 5 bronze</small></div>
            <div className="mi2030-panel mi2030-stat"><span className="mi2030-num">47.2%</span><b>SAI coach posts vacant</b><small>554 of 1,174 · 251 regular in position, 369 on contract · as on 1 Apr 2026 (Rajya Sabha UQ 2231, 6 Aug 2026)</small></div>
          </div>
          <div className="mi2030-grid mi2030-two" style={{ marginTop: 12 }}>
            <div className="mi2030-panel">
              <h3 style={{ margin: 0, fontSize: 18 }}>Medals</h3>
              <div className="mi2030-bars">
                <Bar label="Rio 2016" w="29%" v="2" />
                <Bar label="Tokyo 2020" w="100%" v="7" />
                <Bar label="Paris 2024" w="86%" v="6" />
                <Bar label="Asian Games 2023" w="100%" v="106" green />
                <Bar label="Asian Games 2026" w="80%" v="85" green />
              </div>
              <p className="mi2030-note">Olympic bars (orange) and Asian Games bars (green) use separate scales.</p>
            </div>
            <div className="mi2030-panel">
              <h3 style={{ margin: 0, fontSize: 18 }}>The participation gap</h3>
              <div className="mi2030-bars">
                <Bar label="Women" w="57.2%" v="57%" />
                <Bar label="Men" w="42%" v="42%" green />
              </div>
              <p className="mi2030-note" style={{ fontSize: 14, color: "var(--mi-ink)" }}>Women are 15.2 points more likely to be insufficiently active than men (2022) — a point estimate: the WHO uncertainty intervals overlap (women 40.1–73.7, men 27.2–57.8). Adults only for the WHO inactivity estimates. TUS 2024 found only 1.7% of children met WHO’s daily activity guidance, and children aged 6–14 averaged 1h 23m a day in physical activity — but there is no national data on school PE.</p>
            </div>
          </div>
          <div className="mi2030-quote">
            <p>“Success by 2030 should be measured by <span>how many people can play, progress and perform</span>, not only by how many medals India wins.”</p>
            <small>Momentum India framing, not a policy quote.</small>
          </div>
        </section>

        <section id="trends">
          <div className="mi2030-kick">Trends from the 39 charts</div>
          <h2>Six trends that tell the story.</h2>
          <p className="mi2030-sub">Picked from the research data for what they change about the plan.</p>
          <div className="mi2030-panel">
            <h3 style={{ margin: 0, fontSize: 18 }}>Inactivity has more than doubled</h3>
            <p className="mi2030-note" style={{ margin: "2px 0 8px" }}>Adults not meeting WHO activity guidance, %</p>
            <svg className="mi2030-sv" viewBox="0 0 360 190" role="img" aria-label="Insufficient activity rose from 22.3 percent in 2000 to 49.4 percent in 2022, with about 60 percent modelled in 2030">
              <line x1="20" y1="150" x2="350" y2="150" style={{ stroke: "var(--mi-line)" }} />
              <polyline points="30,108.6 80,98.6 130,87.4 180,75.5 230,63.1 243.3,58.3" fill="none" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--mi-or)" }} />
              <polyline points="243.3,58.3 330,38.8" fill="none" strokeWidth="3" strokeDasharray="6 5" strokeLinecap="round" style={{ stroke: "var(--mi-muted)" }} />
              <g style={{ fill: "var(--mi-or)" }}>
                <circle cx="30" cy="108.6" r="4" /><circle cx="80" cy="98.6" r="4" /><circle cx="130" cy="87.4" r="4" />
                <circle cx="180" cy="75.5" r="4" /><circle cx="230" cy="63.1" r="4" /><circle cx="243.3" cy="58.3" r="4" />
              </g>
              <circle cx="330" cy="38.8" r="4" fill="none" strokeWidth="2" style={{ stroke: "var(--mi-muted)" }} />
              <text className="mi2030-u" x="30" y="96">22.3%</text>
              <text className="mi2030-u" x="214" y="46" textAnchor="end">49.4%</text>
              <text x="330" y="28" textAnchor="end">about 60% modelled</text>
              <g textAnchor="middle">
                <text x="30" y="168">2000</text><text x="130" y="168">2010</text><text x="230" y="168">2020</text><text x="330" y="168">2030</text>
              </g>
            </svg>
            {/* v1.4.189 (C10): visible chart alt summary — the same
                figures the SVG's aria-label carries, in text. */}
            <p className="mi2030-note" data-testid="vision-chart-inactivity">Chart summary: insufficient activity rose from 22.3% in 2000 to 49.4% in 2022, with about 60% modelled for 2030 if 2010–22 trends continue.</p>
            <p className="mi2030-tk">Up 27.1 points in 22 years. The 2030 figure is a modelled projection if 2010–22 trends continue, not a government target. The proposed ceiling is to hold it at 49.4%.</p>
          </div>
          <div className="mi2030-grid mi2030-two" style={{ marginTop: 12 }}>
            <div className="mi2030-panel">
              <h3 style={{ margin: 0, fontSize: 18 }}>Medals: strong, then slipping</h3>
              <p className="mi2030-note" style={{ margin: "2px 0 0" }}>Total medals by event</p>
              <div className="mi2030-bars">
                <Bar label="Asian Games 2018" w="60.5%" v="69" />
                <Bar label="Asian Games 2023" w="93.0%" v="106" />
                <Bar label="Asian Games 2026" w="74.6%" v="85" />
                <Bar label="Commonwealth 2022" w="52.6%" v="60" green />
                <Bar label="Commonwealth 2026" w="34.2%" v="39" green />
                <Bar label="Asian Para 2023" w="94.7%" v="108" saffron />
                <Bar label="Asian Para 2026" w="100%" v="114" saffron />
              </div>
              <p className="mi2030-tk">Asian Games medals fell 20% from 2023 to 2026 (106 to 85), while Para sport kept rising. The Commonwealth drop (60 to 39) is not like-for-like: Glasgow 2026 had only 10 sports and no wrestling or shooting. Of India’s corrected 60 at Birmingham, 30 came from sports Glasgow dropped — on the sports both Games held, India went from 30 to 39.</p>
            </div>
            <div className="mi2030-panel">
              <h3 style={{ margin: 0, fontSize: 18 }}>Young talent pays off</h3>
              <p className="mi2030-note" style={{ margin: "2px 0 0" }}>Khelo India athletes at the Asian Games 2023</p>
              <div className="mi2030-bars">
                <Bar label="Share of athletes" w="19.3%" v="19%" />
                <Bar label="Share of medals" w="39.6%" v="40%" green />
              </div>
              <p className="mi2030-tk">124 of 644 athletes came through Khelo India, and they won 42 of 106 medals (Ministry count, corrected after the ITA’s May 2024 decision stripping one bronze; the OCA table records 107). This is the case for backing the pipeline.</p>
            </div>
            <div className="mi2030-panel">
              <h3 style={{ margin: 0, fontSize: 18 }}>Budget swings year to year</h3>
              <p className="mi2030-note" style={{ margin: "2px 0 0" }}>Sports ministry, ₹ crore</p>
              <div className="mi2030-bars">
                <div className="mi2030-br w"><span>2025–26 budget</span><i style={{ width: "84.7%" }} /><em>3,794</em></div>
                <div className="mi2030-br w"><span>2025–26 revised</span><i style={{ width: "74.7%" }} /><em>3,347</em></div>
                <div className="mi2030-br w"><span>2026–27 budget</span><i className="g" style={{ width: "100%" }} /><em>4,480</em></div>
              </div>
              <p className="mi2030-tk">The 2025–26 budget was cut by ₹447 cr during the year. The 2026–27 budget is a record, 34% above the revised figure.</p>
            </div>
            <div className="mi2030-panel">
              <h3 style={{ margin: 0, fontSize: 18 }}>A step change in Khelo India</h3>
              <p className="mi2030-note" style={{ margin: "2px 0 0" }}>Scheme outlay, ₹ crore</p>
              <div className="mi2030-bars">
                <div className="mi2030-br w"><span>2021–26</span><i style={{ width: "13%" }} /><em>3,791</em></div>
                <div className="mi2030-br w"><span>2026–31</span><i className="g" style={{ width: "100%" }} /><em>29,054</em></div>
              </div>
              <p className="mi2030-tk">The new outlay is about 7.7 times the previous five years, so delivery capacity is now the test.</p>
            </div>
            <div className="mi2030-panel">
              <h3 style={{ margin: 0, fontSize: 18 }}>The market is growing, and narrowing</h3>
              <p className="mi2030-note" style={{ margin: "2px 0 0" }}>Commercial sports pool, ₹ crore (secondary estimate)</p>
              <div className="mi2030-bars">
                <div className="mi2030-br w"><span>2024</span><i style={{ width: "88.2%" }} /><em>16,633</em></div>
                <div className="mi2030-br w"><span>2025</span><i className="g" style={{ width: "100%" }} /><em>18,864</em></div>
              </div>
              <p className="mi2030-tk">Up 13.4%, but cricket’s share rose from 85% to 88.5%, so the growth is not reaching other sports.</p>
            </div>
          </div>
          <p className="mi2030-note">Medal bars use one scale across all events (orange: Asian Games, green: Commonwealth, saffron: Asian Para Games). Asian Para 2023 shows the revised total of 108 (27 gold, 32 silver, 49 bronze) after a doping disqualification and medal reallocation; the at-close total was 111 and India was classified sixth. The Khelo India card uses the Ministry count (106 medals), corrected after the ITA’s May 2024 decision stripping one bronze; the OCA table records 107. Commonwealth 2022 shows 60 (21 gold, 16 silver, 23 bronze): the CGF Independent Tribunal disqualified para powerlifter Sudhir on 21 July 2023, his gold was forfeited, and the official record reads 60.</p>
        </section>

        <div className="mi2030-act"><div className="mi2030-ano">ACT III · THE PLAN</div><h2>The plan</h2><p>Eight priorities, one ecosystem, one sequence.</p></div>
        <section id="priorities">
          <div className="mi2030-kick">The strategy</div>
          <h2>Eight priorities, one ecosystem.</h2>
          <p className="mi2030-sub">They link everyday participation to elite performance, and investment to delivery.</p>
          <div className="mi2030-grid mi2030-eight">
            {PRIORITIES.map(p => (
              <div key={p.n} className="mi2030-panel mi2030-pr">
                <span className="mi2030-n">{p.n}</span>
                <div><h3>{p.t}</h3><p>{p.d}</p></div>
              </div>
            ))}
          </div>
          <p className="mi2030-note"><b>42 proposed actions</b> sit behind these: 12 foundations, 16 high-impact, 14 expansion. A number of the 42 still carry a costing flag — count under reconciliation.</p>
        </section>

        <section id="roadmap" className="mi2030-band mi2030-band-white">
          <div className="mi2030-kick">Roadmap 2027–2030</div>
          <h2>Build the base. Scale up. Deliver.</h2>
          <p className="mi2030-sub">A proposed sequence: measure first, then expand, then show results.</p>
          <div className="mi2030-film">
            <div className="mi2030-sprocket" aria-hidden="true" />
            <div className="mi2030-grid mi2030-three mi2030-tl">
              {PHASES.map((ph, i) => (
                <div key={ph.yr} className={`mi2030-panel mi2030-ph${i === 2 ? " mi2030-hot" : ""}`}>
                  <div className="mi2030-yr">{ph.yr}</div>
                  <h3>{ph.t}</h3>
                  <p className="mi2030-aim">{ph.a}</p>
                  <ul>{ph.items.map(i => <li key={i}>{i}</li>)}</ul>
                </div>
              ))}
            </div>
            <div className="mi2030-sprocket" aria-hidden="true" />
          </div>
          <div className="mi2030-panel" style={{ marginTop: 12 }}>
            <h3 style={{ margin: "0 0 4px", fontSize: 18 }}>Proposed 2030 targets</h3>
            <ul className="mi2030-tg">
              {TARGETS.map(([k, v]) => (
                <li key={k}><span>{k}</span><b>{v}</b></li>
              ))}
            </ul>
            <p className="mi2030-note">Momentum India proposals, not government commitments. Targets are to be re-based on 2027 baselines.</p>
          </div>
        </section>

        <section id="aim-pathway">
          <div className="mi2030-kick">Government schemes</div>
          <h2>Schemes worth knowing.</h2>
          <p className="mi2030-sub">The government schemes behind the pathway, from the Pathway page: what each one offers and who it is for. Selection trials are not listed here.</p>
          <div className="mi2030-grid mi2030-two" style={{ marginTop: 12 }}>
            {SCHEMES.map(s => (
              <div key={s.t} className="mi2030-panel">
                <span className="mi2030-age">{s.who}</span>
                <h3 style={{ margin: "2px 0 4px", fontSize: 17 }}>{s.t}</h3>
                <p style={{ margin: 0, fontSize: 14, color: "var(--mi-muted)" }}>{s.what}</p>
                <p className="mi2030-note" style={{ marginTop: 8 }}>Source: {s.src}</p>
              </div>
            ))}
          </div>
          <p className="mi2030-note">See the full <Link href="/pathway">Pathway page</Link>.</p>
        </section>

        <section id="actions">
          <div className="mi2030-kick">Big ideas</div>
          <h2>Eight actions worth a closer look.</h2>
          <p className="mi2030-sub">A hand-picked few from the 42 proposals: the ones that change who gets to play, who wins, and how we know.</p>
          <div className="mi2030-grid mi2030-two">
            {ACTIONS.map(a => (
              <div key={a.id} className="mi2030-panel mi2030-rc">
                <div className="mi2030-top"><span className="mi2030-tag">{a.id}</span><span className="mi2030-t">{a.tier}</span></div>
                <h3>{a.t}</h3>
                <p>{a.p}</p>
                <div className="mi2030-why"><b>Why it matters:</b> {a.why}</div>
              </div>
            ))}
          </div>
        </section>

        <div className="mi2030-act"><div className="mi2030-ano">ACT IV · THE MONEY</div><h2>The money</h2><p>Big numbers only matter if they turn into coaches, facilities and participation.</p></div>
        <section id="funding">
          <div className="mi2030-kick">Funding</div>
          <h2>Follow the money. Measure the outcome.</h2>
          <p className="mi2030-sub">Big headline numbers only matter if they turn into coaches, facilities and participation.</p>
          <div className="mi2030-big">
            <small>2026–27 TO 2030–31 · APPROVED OUTLAY</small>
            <span className="mi2030-num">₹36,441 cr</span>
            <p>₹29,054 cr Khelo India scheme + ₹7,387 cr federation assistance. This is an allocation, not money spent.</p>
          </div>
          <div className="mi2030-grid mi2030-two" style={{ marginTop: 12 }}>
            <div className="mi2030-panel mi2030-stat"><span className="mi2030-num">94.1%</span><b>Khelo India funds used</b><small>₹3,883 cr spent of ₹4,124 cr allocated, 2020–26 · final full-year figures (Rajya Sabha UQ 3031, 13 Aug 2026) · last checked Nov 2026</small></div>
            <div className="mi2030-panel mi2030-stat"><span className="mi2030-num">1.75%</span><b>Sports share of all CSR</b><small>₹526 cr of ₹29,988 cr, FY2022–23 · last checked Nov 2026</small></div>
            <div className="mi2030-panel mi2030-stat"><span className="mi2030-num">88.5%</span><b>Cricket share of commercial sport</b><small>₹18,864 cr pool, 2025 · secondary estimate · last checked Nov 2026</small></div>
            <div className="mi2030-panel mi2030-stat"><span className="mi2030-num">₹4,480 cr</span><b>Sports ministry budget, 2026–27</b><small>vs about ₹7,290 cr a year implied by the package · last checked Nov 2026</small></div>
          </div>
          <p className="mi2030-note">That gap means spending is back-loaded, which the research flags as the biggest delivery risk.</p>
          <div className="mi2030-grid mi2030-two" style={{ marginTop: 12 }}>
            <div className="mi2030-panel">
              <h3 style={{ margin: 0, fontSize: 18 }}>Is the money actually spent?</h3>
              <p className="mi2030-note" style={{ margin: "2px 0 8px" }}>Khelo India, ₹ crore, with % used</p>
              <svg className="mi2030-sv" viewBox="0 0 360 180" role="img" aria-label="Khelo India allocation versus spend by year; utilisation 103, 88, 99, 99, 83 and 99 percent">
                <line x1="10" y1="150" x2="350" y2="150" style={{ stroke: "var(--mi-line)" }} />
                <g style={{ fill: "var(--mi-or)" }}>
                  <rect x="20" y="106.2" width="16" height="43.8" rx="3" /><rect x="76" y="34.1" width="16" height="115.9" rx="3" />
                  <rect x="132" y="70" width="16" height="80" rx="3" /><rect x="188" y="32.7" width="16" height="117.3" rx="3" />
                  <rect x="244" y="50.5" width="16" height="99.5" rx="3" /><rect x="300" y="56.7" width="16" height="93.3" rx="3" />
                </g>
                <g style={{ fill: "var(--mi-gr)" }}>
                  <rect x="38" y="104.9" width="16" height="45.1" rx="3" /><rect x="94" y="48.1" width="16" height="101.9" rx="3" />
                  <rect x="150" y="70.5" width="16" height="79.5" rx="3" /><rect x="206" y="33.7" width="16" height="116.3" rx="3" />
                  <rect x="262" y="67.2" width="16" height="82.8" rx="3" /><rect x="318" y="57.8" width="16" height="92.2" rx="3" />
                </g>
                <g className="mi2030-u" textAnchor="middle">
                  <text className="mi2030-u" x="37" y="98">103%</text><text className="mi2030-u" x="93" y="26">88%</text>
                  <text className="mi2030-u" x="149" y="62">99%</text><text className="mi2030-u" x="205" y="24">99%</text>
                  <text className="mi2030-u" x="261" y="42">83%</text><text className="mi2030-u" x="317" y="48">99%</text>
                </g>
                <g textAnchor="middle">
                  <text x="37" y="166">20–21</text><text x="93" y="166">21–22</text><text x="149" y="166">22–23</text>
                  <text x="205" y="166">23–24</text><text x="261" y="166">24–25</text><text x="317" y="166">25–26</text>
                </g>
              </svg>
              <div className="mi2030-lg"><span><i style={{ background: "var(--mi-or)" }} />Allocated</span><span><i style={{ background: "var(--mi-gr)" }} />Spent</span></div>
              {/* v1.4.189 (C10): visible chart alt summary. */}
              <p className="mi2030-note" data-testid="vision-chart-khelo-spend">Chart summary: Khelo India allocation versus spend by year, 2020–21 to 2025–26 — utilisation 103%, 88%, 99%, 99%, 83% and 99%.</p>
              <p className="mi2030-note">Spending dipped to 88% in 2021–22 and 83% in 2024–25. The 2025–26 figure is the final full-year figure (99%), so the 95%+ target is reframed as sustained 95%+ utilisation.</p>
            </div>
            <div className="mi2030-panel">
              <h3 style={{ margin: 0, fontSize: 18 }}>One sport carries the market</h3>
              <p className="mi2030-note" style={{ margin: "2px 0 0" }}>Measured commercial pool, 2025: ₹18,864 cr</p>
              <div className="mi2030-split"><span style={{ width: "88.5%", background: "var(--mi-bigbg)" }}>Cricket 88.5%</span><span style={{ flex: 1, background: "var(--mi-gr)" }} /></div>
              <div className="mi2030-lg"><span><i style={{ background: "var(--mi-or)" }} />Cricket ₹16,704 cr</span><span><i style={{ background: "var(--mi-gr)" }} />All other sport 11.5%</span></div>
              <p className="mi2030-note">Media, sponsorship and endorsements. A secondary estimate (WPP Media), not GDP or government spend. The proposed goal is to lift the non-cricket share toward 15%.</p>
            </div>
          </div>
        </section>

        <section id="benchmark">
          <div className="mi2030-kick">Global benchmark</div>
          <h2>What comparable systems show.</h2>
          <p className="mi2030-sub">Paris 2024 medals for eight countries. The aim is lessons to adapt, not a ranking.</p>
          <div className="mi2030-tablewrap">
            <table>
              <thead><tr><th>Country</th><th>Gold</th><th>Silver</th><th>Bronze</th><th>Total</th></tr></thead>
              <tbody>
                {BENCH.map(([c, g, s, b, t]) => (
                  <tr key={c} className={c === "India" ? "mi2030-me" : undefined}><td>{c}</td><td>{g}</td><td>{s}</td><td>{b}</td><td>{t}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mi2030-panel" style={{ marginTop: 12 }}>
            <h3 style={{ margin: 0, fontSize: 18 }}>Medals per 100 million people</h3>
            <p className="mi2030-note" style={{ margin: "2px 0 0" }}>Paris 2024 · only four countries have comparable population data</p>
            <div className="mi2030-bars">
              <Bar label="Australia" w="100%" v="198" />
              <Bar label="Great Britain" w="48%" v="95" />
              <Bar label="Japan" w="18.5%" v="37" />
              <div className="mi2030-br"><span>India</span><i className="g" style={{ width: 3 }} /><em>0.4</em></div>
            </div>
            <p className="mi2030-note">Indicative only: population figures come from different years, so this is not a ranking. It shows how much headroom a billion-plus population leaves.</p>
          </div>
          <div className="mi2030-panel" style={{ marginTop: 12 }}>
            <h3 style={{ margin: "0 0 8px", fontSize: 18 }}>Lessons India can adapt</h3>
            <ul className="mi2030-pts">
              <li>Plan across the whole lifespan, as Singapore does, but don’t copy city-state mechanics.</li>
              <li>Identify talent systematically without copying centralised control.</li>
              <li>Give elite funding a stable legal footing.</li>
              <li>Win in more sports: Great Britain medalled in 69% of the sports it entered, Japan in 50%. India’s six medals came from four sports — shooting, hockey, wrestling and athletics.</li>
            </ul>
            <p className="mi2030-note">More money does not reliably mean more medals (indicative only, SPLISS).</p>
          </div>
        </section>

        <div className="mi2030-act"><div className="mi2030-ano">ACT V · THE GAPS</div><h2>The gaps</h2><p>What we don’t know yet — and why it matters.</p></div>
        <section id="states">
          <div className="mi2030-kick">States &amp; UTs</div>
          <h2>Why this section is empty — for now.</h2>
          <p className="mi2030-sub">A national vision that can&rsquo;t be measured state by state isn&rsquo;t a plan yet. This is the honest gap.</p>
          <div className="mi2030-empty">
            <h3>No state rankings are published yet.</h3>
            <p>The 36 states and union territories data matrix has no validated cells. No state-level participation, facility or funding figures in the research passed verification, so nothing is plotted here rather than showing a map with invented numbers.</p>
            <p>What comes first: the <b>State Sports Development Index</b> — a pilot in Phase 2 (2028), with the full composite index in Phase 3 (2029–30), built from the same baselines the national plan measures in 2027.</p>
            <div className="mi2030-statline">
              <div><b>36</b><span>states &amp; UTs in the matrix</span></div>
              <div><b>0</b><span>validated cells so far</span></div>
              <div><b>2028</b><span>Index pilot (Phase 2)</span></div>
            </div>
          </div>
        </section>

        <section id="notes">
          <div className="mi2030-kick">About the data</div>
          <h2>Read this before quoting numbers.</h2>
          <p className="mi2030-sub">The evidence behind it, shown instead of pointed at.</p>
          <div className="mi2030-evgrid">
            <div className="mi2030-panel mi2030-ev"><div className="mi2030-k">Register · 42 items</div><h3>Recommendation register</h3><p>Every proposed action, with its owner, timing and costing status. A number of the 42 still carry a costing flag — count under reconciliation.</p><div className="mi2030-evst">In the research file — full report PDF to be published.</div></div>
            <div className="mi2030-panel mi2030-ev"><div className="mi2030-k">Register · 39 figures</div><h3>Chart register</h3><p>All 39 figures behind the charts on this page, with their sources and status tags.</p><div className="mi2030-evst">In the research file — full report PDF to be published.</div></div>
            <div className="mi2030-panel mi2030-ev"><div className="mi2030-k">Register · 33 sources</div><h3>Source list</h3><p>33 sources, from ministry replies and official tables to secondary estimates — each tagged actual, estimate, proposed or secondary.</p><div className="mi2030-evst">In the research file — full report PDF to be published.</div></div>
            <div className="mi2030-panel mi2030-ev"><div className="mi2030-k">Register</div><h3>Evidence-gap register</h3><p>What the research could not verify — state data, children&rsquo;s activity, school PE, coach qualifications, safeguarding cases.</p><div className="mi2030-evst">In the research file — full report PDF to be published.</div></div>
          </div>
          <details className="mi2030-details"><summary>How to read the evidence tags</summary><div>
            <p><span className="mi2030-tag">A</span>Actual or official figure</p>
            <p><span className="mi2030-tag">E</span>Estimate</p>
            <p><span className="mi2030-tag">P</span>Momentum India proposal, never a government commitment</p>
            <p><span className="mi2030-tag">S</span>Secondary source, needs primary verification</p>
            <p><span className="mi2030-tag">derived</span>Calculated from the figures above</p>
            <p><span className="mi2030-tag">general</span>Background context, not a counted figure</p>
          </div></details>
          <details className="mi2030-details"><summary>Known open questions</summary><div>
            <p><b>Glasgow 2026:</b> India’s total is 39 (13 gold, 17 silver, 9 bronze) by the host and IOA tally. A figure of 29 circulates on some aggregator pages; it is a typo (silver mis-keyed as 7 instead of 17), not a competing official total.</p>
            <p><b>Doha Asian Games:</b> officially scheduled 4–19 Nov 2030, but the OCA is considering moving them to 2031 to align with the Olympic cycle; a decision is due at the OCA General Assembly on 27 Jan 2027.</p>
            <p><b>State data:</b> no state rankings are published yet. The 36 states/UTs data matrix has no validated cells.</p>
            <p><b>Costing:</b> a number of the 42 recommendations still carry a costing flag — count under reconciliation.</p>
          </div></details>
          <details className="mi2030-details"><summary>Verification status — what&rsquo;s still being checked</summary><div>
            <p><b>Research cut-off:</b> 13 November 2026. <b>Figures re-verified:</b> 30 Nov 2026. <b>Gates A&ndash;F:</b> not yet passed.</p>
          </div></details>
        </section>

        {/* v1.4.189 (C10): sources appendix — the registers behind
            the page, and the version metadata. No report PDF is
            published (that call is still open), so there is no
            download link. */}
        <section id="sources-appendix" aria-label="Sources appendix">
          <div className="mi2030-kick">Sources appendix</div>
          <h2>Where every number comes from.</h2>
          <p className="mi2030-sub">33 sources, from ministry replies and official tables to secondary estimates — each tagged actual, estimate, proposed or secondary. The registers below live in the research file.</p>
          <div className="mi2030-evgrid">
            <div className="mi2030-panel mi2030-ev"><div className="mi2030-k">Register · 42 items</div><h3>Recommendation register</h3><p>Every proposed action, with its owner, timing and costing status. A number of the 42 still carry a costing flag — count under reconciliation.</p></div>
            <div className="mi2030-panel mi2030-ev"><div className="mi2030-k">Register · 39 figures</div><h3>Chart register</h3><p>All 39 figures behind the charts on this page, with their sources and status tags.</p></div>
            <div className="mi2030-panel mi2030-ev"><div className="mi2030-k">Register · 33 sources</div><h3>Source list</h3><p>33 sources, from ministry replies and official tables to secondary estimates — each tagged actual, estimate, proposed or secondary.</p></div>
            <div className="mi2030-panel mi2030-ev"><div className="mi2030-k">Register</div><h3>Evidence-gap register</h3><p>What the research could not verify — state data, children&rsquo;s activity, school PE, coach qualifications, safeguarding cases.</p></div>
          </div>
          <p className="mi2030-note" data-testid="vision-sources-meta">Version: short version · Research cut-off 13 November 2026 · Figures re-verified 30 November 2026 · Gates A–F: not yet passed. The full report PDF is not published yet — there is no download on this page.</p>
          <p className="mi2030-note">How to read the evidence tags: <span className="mi2030-tag">A</span> actual or official figure · <span className="mi2030-tag">E</span> estimate · <span className="mi2030-tag">P</span> Momentum India proposal, never a government commitment · <span className="mi2030-tag">S</span> secondary source, needs primary verification · <span className="mi2030-tag">derived</span> calculated from the figures above · <span className="mi2030-tag">general</span> background context, not a counted figure.</p>
        </section>

        <section id="start" className="mi2030-band mi2030-band-navy">
          <div className="mi2030-kick">What you can do</div>
          <h2>The vision starts where you are.</h2>
          <p className="mi2030-sub">Cheer, Compete, Climb — pick up sport as a lifestyle, play with passion and respect, and build a sporting culture.</p>
          <div className="mi2030-cta">
            <Link href="/pathway"><div className="mi2030-panel"><span className="mi2030-age">For athletes &amp; parents</span><h3>See the pathway</h3><p>From school sport to the podium — schemes, trials and the steps in between.</p><span className="mi2030-go">Pathway &rarr;</span></div></Link>
            <Link href="/events"><div className="mi2030-panel"><span className="mi2030-age">For fans &amp; players</span><h3>Find sport near you</h3><p>Browse verified events by sport, city or state.</p><span className="mi2030-go">Events &rarr;</span></div></Link>
            <Link href="/news"><div className="mi2030-panel"><span className="mi2030-age">For everyone</span><h3>Follow the story</h3><p>India&rsquo;s sporting nation, as it happens — results, records and the road to 2030.</p><span className="mi2030-go">News &rarr;</span></div></Link>
          </div>
          <div className="mi2030-pillars"><span>Cheer — celebrate the sweat, the sacrifices and the grit</span><span>Compete — pick up sport as a lifestyle</span><span>Climb — grassroots to podium</span></div>
        </section>
      </main>

      {/* M16 fix (v1.4.74): this was a second footer element in addition
          to the standard site footer, with the 128px page-to-footer gap
          showing as an empty beige band between the two. It is now plain
          page content (same text, same styling) above the single site footer. */}
      <div className="mi2030-foot"><div className="mi2030-wrap">Momentum India Research &amp; Intelligence · Research cut-off 13 November 2026 · All proposed targets are scenarios, not forecasts or commitments.</div></div>
    </div>
  );
}
