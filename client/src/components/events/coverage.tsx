import React, { useState } from "react";
import { buckets,clockLabel,coverageOf,dates,diffDays,eventBrief,isMajorIndianMultiSport,medalTallyFor,phase,startStamp,summarizeLiveEvents,updatedLabel,type Coverage,type CoveredEvent,type Fixture } from "@shared/coverage";
import { eventFaqsFor } from "@shared/event-faqs";
import { dedupePlaceParts, eventCanonicalPath } from "@shared/events-directory";
import { eventPhoto,safePhoto } from "@shared/event-photo";
import { formatIstDate } from "@shared/time-ist";

type PhotoEvent=Pick<CoveredEvent,"sport"|"event_name"|"event_id"|"gender_category"|"age_category">;
export function SportPhoto({event,variant,eager=false,className=""}:{event:PhotoEvent;variant?:number;eager?:boolean;className?:string}) {
  return <img alt="" width={1280} height={720} {...(eager && variant == null ? { fetchpriority: "high" } : {})} loading={eager?"eager":"lazy"} className={"object-cover "+className}
    src={eventPhoto(event,variant)} onError={e=>{if(e.currentTarget.getAttribute("src")!==safePhoto)e.currentTarget.src=safePhoto}}/>;
}
export function CardPhoto({event,status,variant,eager=false}:{event:PhotoEvent;status?:string;variant?:number;eager?:boolean}) {
  return <div className="mi-photo relative h-full w-full overflow-hidden">
    <SportPhoto event={event} eager={eager} variant={variant} className="absolute inset-0 h-full w-full transition duration-500 group-hover:scale-105"/>
    <div className="absolute inset-0 bg-gradient-to-t from-[#0A0F1D]/90 via-[#0A0F1D]/25 to-transparent"/>
    {status && <span className={"mi-photo-status "+(/live|on now/i.test(status)?"mi-active":"")}>{status}</span>}
    <span className="mi-photo-sport absolute bottom-3 left-3">{event.sport}</span>
  </div>;
}
function Contenders({event}:{event:CoveredEvent}) {
  const c=coverageOf(event);
  return <>{c.team}{c.team && c.contenders?.length?" · ":""}{c.contenders?.map((name,i)=><React.Fragment key={name}>
    {i>0?", ":""}{c.profiles?.[name]?<a href={"/athletes/"+c.profiles[name]}>{name}</a>:name}
  </React.Fragment>)}{!c.team&&!c.contenders?.length?"No confirmed Indian entries listed yet.":""}</>;
}
function PinIcon({className="mi-pin-icon"}:{className?:string}) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/>
    <circle cx="12" cy="10" r="3"/>
  </svg>;
}
type FixtureTone = "live" | "next" | "upcoming" | "final" | "muted";
function fixturePhase(row: Fixture, eventStatus: string, today: string): {
  label: string;
  tone: FixtureTone;
  detail: string | null;
  category: "upcoming" | "results";
  isFutureCandidate: boolean;
} {
  const rowEnd = row.end || row.date;
  if (row.result) return { label: "FINAL", tone: "final", detail: row.result, category: "results", isFutureCandidate: false };
  if (eventStatus === "postponed") return { label: "POSTPONED", tone: "muted", detail: null, category: "results", isFutureCandidate: false };
  if (eventStatus === "cancelled") return { label: "CANCELLED", tone: "muted", detail: null, category: "results", isFutureCandidate: false };
  if (row.date <= today && today <= rowEnd && eventStatus === "ongoing") {
    return { label: "LIVE", tone: "live", detail: "Session underway", category: "upcoming", isFutureCandidate: false };
  }
  if (rowEnd < today || eventStatus === "completed") {
    return { label: "FINAL", tone: "final", detail: "Result pending", category: "results", isFutureCandidate: false };
  }
  return { label: "UPCOMING", tone: "upcoming", detail: null, category: "upcoming", isFutureCandidate: true };
}
function fixtureCountdown(row: Fixture, today: string, nowMs: number): string {
  if (row.date === today) {
    if (row.time) {
      const target = Date.parse(`${row.date}T${row.time}:00+05:30`);
      const mins = Math.max(0, Math.ceil((target - nowMs) / 60000));
      if (mins === 0) return "Starting now";
      const h = Math.floor(mins / 60);
      const m = mins % 60;
      return h > 0 ? `Starts in ${h}h ${m}m` : `Starts in ${m}m`;
    }
    return "Today";
  }
  const d = diffDays(today, row.date);
  if (d === 1) return row.time ? `Tomorrow · ${clockLabel(row.time)}` : "Tomorrow";
  if (d > 1 && d <= 30 && row.time) {
    const target = Date.parse(`${row.date}T${row.time}:00+05:30`);
    const mins = Math.max(0, Math.ceil((target - nowMs) / 60000));
    const days = Math.floor(mins / 1440);
    const hrs = Math.floor((mins % 1440) / 60);
    return days > 0 ? `In ${days}d ${hrs}h` : `In ${hrs}h`;
  }
  return d > 1 ? `In ${d} days` : "Next match";
}
function shortPlace(e: Pick<CoveredEvent, "city" | "state_or_union_territory" | "country">) {
  return dedupePlaceParts(e.city, e.state_or_union_territory, e.country).slice(0, 2).join(", ") || "India";
}
export function QuickFactsSummary({event,today}:{event:CoveredEvent;today:string}) {
  if (!isMajorIndianMultiSport(event)) return null;
  const { quickFacts } = eventBrief(event, today);
  return <section className="mi-quick-facts" aria-label="Quick Facts Summary" data-testid="quick-facts-summary">
    <div className="mi-qf-head">
      <h2>Quick Facts Summary</h2>
      {quickFacts.edition && <span className="mi-qf-edition">{quickFacts.edition}</span>}
    </div>
    {quickFacts.statusSummary && <p className="mi-qf-status">{quickFacts.statusSummary}</p>}
    <dl className="mi-qf-grid">
      <div><dt>Host State</dt><dd>{quickFacts.hostState}</dd></div>
      <div><dt>Host Cities / Venues</dt><dd>{quickFacts.hostCities}</dd></div>
      <div><dt>Dates</dt><dd>{quickFacts.datesLabel}</dd></div>
      <div><dt>Total Sports / Disciplines</dt><dd>{quickFacts.totalSports}</dd></div>
      <div className="mi-qf-wide"><dt>Defending Champion / Broadcast</dt><dd>{quickFacts.defendingOrBroadcast}</dd></div>
    </dl>
    {quickFacts.sportsList.length > 0 && (
      <div className="mi-qf-sports">
        <h3>Sports &amp; Disciplines ({quickFacts.sportsList.length})</h3>
        <ul className="mi-qf-chips">
          {quickFacts.sportsList.map((sp) => <li key={sp}>{event.event_id==="v-302"?<a href={tournamentUrl(youthGames,{sport:sp})}>{sp}</a>:sp}</li>)}
        </ul>
      </div>
    )}
  </section>;
}
import {tournamentUrl,youthGames} from "@shared/tournament";
export function DailySnapshotSection({coverage,compact=false,kiyg=false}:{coverage:Coverage;compact?:boolean;kiyg?:boolean}) {
  const [showAllRows, setShowAllRows] = useState(false);
  const ds=coverage.dailyScoreSummary;
  const tally=medalTallyFor(coverage);
  if(!ds?.seriesStatus && !ds?.latestScoreline && !tally?.entries.length) return null;
  if(compact){
    const top3=tally?.entries.slice(0,3) ?? [];
    return <>
      {(ds?.seriesStatus || ds?.latestScoreline) && (
        <div className="mi-daily-score" data-testid="live-daily-score">
          <div className="mi-ds-top">
            {ds.seriesStatus && <span className="mi-ds-pill">{ds.seriesStatus}</span>}
            {ds.asOfLabel && <span className="mi-ds-asof">{ds.asOfLabel}</span>}
          </div>
          {ds.latestScoreline && <p className="mi-ds-line">{ds.latestScoreline}</p>}
        </div>
      )}
      {top3.length > 0 && (
        <div className="mi-medal-mini" data-testid="live-medal-leaders">
          <div className="mi-mm-head">
            <span>Medal Leaders</span>
            {tally?.asOfLabel && <small>{tally.asOfLabel}</small>}
          </div>
          <ul className="mi-mm-list">
            {top3.map((r)=>(
              <li key={r.team}>
                <span className="mi-mm-team"><b>#{r.rank}</b> {r.team}</span>
                <span className="mi-mm-badges">
                  <em className="mi-m-g">{r.gold}G</em>
                  <em className="mi-m-s">{r.silver}S</em>
                  <em className="mi-m-b">{r.bronze}B</em>
                  <strong className="mi-m-t">{r.total}</strong>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>;
  }
  const isFinal = Boolean(ds?.seriesStatus && /completed|final/i.test(ds.seriesStatus));
  const displayedEntries = tally ? (showAllRows ? tally.entries : tally.entries.slice(0, 10)) : [];
  return <>
    {(ds?.seriesStatus || ds?.latestScoreline) && (
      <section className="mi-event-daily-score" aria-label="Latest daily score summary" data-testid="event-daily-score">
        <div className="mi-eds-head">
          {ds.seriesStatus && <span className="mi-ds-pill">{ds.seriesStatus}</span>}
          {ds.asOfLabel && <span className="mi-ds-asof">{ds.asOfLabel}</span>}
        </div>
        {ds.latestScoreline && <p className="mi-eds-line">{ds.latestScoreline}</p>}
      </section>
    )}
    {tally && tally.entries.length > 0 && (
      <details className="mi-medal-tally" open data-testid="event-medal-tally">
        <summary>
          <span className="mi-mt-title">
            <strong>{kiyg?<a href={youthGames.route}>{isFinal?"Final Medal Tally · Explore KIYG 2026 →":"Explore KIYG 2026 medal results →"}</a>:(isFinal?"Final Medal Tally":"Current Medal Tally")}</strong>
            <small>{tally.entries[0].team} {isFinal?"#1":"lead"} ({tally.entries[0].gold}G, {tally.entries[0].silver}S, {tally.entries[0].bronze}B — {tally.entries[0].total} total){tally.asOfLabel ? ` · ${tally.asOfLabel}` : ""}</small>
          </span>
          <span className="mi-faq-chevron" aria-hidden="true"/>
        </summary>
        <div className="mi-mt-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Team / State</th>
                <th>G</th>
                <th>S</th>
                <th>B</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {displayedEntries.map((r)=>(
                <tr key={r.team}>
                  <td>{r.rank}</td>
                  <td>{kiyg?<a href={tournamentUrl(youthGames,{state:r.team})}>{r.team}</a>:r.team}</td>
                  <td className="mi-mt-g">{kiyg&&r.gold?<a href={tournamentUrl(youthGames,{state:r.team,medal:"gold"})}>{r.gold}</a>:r.gold}</td>
                  <td className="mi-mt-s">{kiyg&&r.silver?<a href={tournamentUrl(youthGames,{state:r.team,medal:"silver"})}>{r.silver}</a>:r.silver}</td>
                  <td className="mi-mt-b">{kiyg&&r.bronze?<a href={tournamentUrl(youthGames,{state:r.team,medal:"bronze"})}>{r.bronze}</a>:r.bronze}</td>
                  <td><strong>{r.total}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
          {tally.entries.length > 10 && (
            <button
              type="button"
              onClick={() => setShowAllRows((v) => !v)}
              className="mt-3 w-full rounded-xl border border-white/15 bg-white/5 py-2 text-xs font-bold text-white transition hover:bg-white/10"
            >
              {showAllRows ? "Show top 10 only" : `Show all ${tally.entries.length} teams / states`}
            </button>
          )}
        </div>
      </details>
    )}
  </>;
}
export function EventFacts({event,today,ssr=false,nowMs,nextEdition}:{event:CoveredEvent;today:string;ssr?:boolean;nowMs?:number;nextEdition?:{label:string;href:string}}) {
  const [filterTab, setFilterTab] = useState<"all" | "upcoming" | "results">("all");
  const b=eventBrief(event,today);
  const now=nowMs ?? Date.parse(`${today}T12:00:00+05:30`);
  const resolvedRows=b.rows.map((r,idx)=>{
    const st=fixturePhase(r, b.status, today);
    return {
      ...r,
      idx,
      venueLabel:dedupePlaceParts(r.venue || b.place).join(", ") || b.place,
      ...st,
    };
  });
  const nextUpIdx=resolvedRows.find(r=>r.isFutureCandidate)?.idx ?? -1;
  const enrichedRows=resolvedRows.map(r=>{
    const isNextUp=r.idx===nextUpIdx;
    return {
      ...r,
      isNextUp,
      tone: (isNextUp ? "next" : r.tone) as FixtureTone,
      labelBadge: isNextUp ? "NEXT UP" : r.label,
      countdown: isNextUp ? fixtureCountdown(r, today, now) : null,
    };
  });
  const priority=(r:typeof enrichedRows[number])=>r.tone==="live"?0:r.isNextUp?1:r.category==="upcoming"?2:3;
  const orderedRows=[...enrichedRows].sort((a,b)=>priority(a)-priority(b)||a.idx-b.idx);
  const upcomingCount=orderedRows.filter(r=>r.category==="upcoming").length;
  const resultsCount=orderedRows.filter(r=>r.category==="results").length;
  const showFilterTabs=orderedRows.length>4;
  const visibleRows=filterTab==="all" ? orderedRows : orderedRows.filter(r=>r.category===filterTab);
  const uniqueVenues=new Set(resolvedRows.map(r=>r.venueLabel).filter(Boolean));
  const singleVenue=uniqueVenues.size<=1 ? ([...uniqueVenues][0] || b.place) : null;
  const c=coverageOf(event);
  const isConcluded = b.status === "completed";
  return <>
    {isConcluded && (
      <div className="mi-archive-banner" role="note" data-testid="event-archive-banner" style={{ margin: "0 0 1rem", padding: "0.75rem 1rem", borderRadius: "0.75rem", border: "1px solid rgba(148,163,184,0.35)", background: "rgba(15,23,42,0.06)" }}>
        <strong>Concluded / Final Results</strong>
        {nextEdition && (
          <>
            {" · "}
            <a href={nextEdition.href} style={{ fontWeight: 700, textDecoration: "underline" }}>
              See next edition: {nextEdition.label} →
            </a>
          </>
        )}
      </div>
    )}
    <QuickFactsSummary event={event} today={today}/>
    <DailySnapshotSection coverage={c} kiyg={event.event_id==="v-302"}/>
    <section className="mi-facts" aria-label="India quick facts">
      {ssr && <p className="mi-facts-banner">{b.banner}</p>}
      <dl>
        <div><dt>Start in IST</dt><dd>{b.start}</dd></div>
        <div><dt>Venue / City</dt><dd>{b.place}</dd></div>
        <div><dt>Format / Prize pool</dt><dd>{b.format}</dd></div>
        <div>
          <dt>Where to watch in India</dt>
          <dd>
            {b.watchItems.length ? (
              <span className="mi-watch-links">
                {b.watchItems.map((w, i) => (
                  <React.Fragment key={w.url + w.label}>
                    {i > 0 && <span className="mi-watch-sep" aria-hidden="true"> · </span>}
                    <a href={w.url} target="_blank" rel="noopener noreferrer">{w.label}</a>
                  </React.Fragment>
                ))}
              </span>
            ) : b.watch}
          </dd>
        </div>
      </dl>
      <p className="mi-contenders-row"><strong>Indian contenders and teams</strong> <Contenders event={event}/></p>
      <div className="mi-sched-head">
        <div className="mi-sched-title-row">
          <h3>Schedule &amp; results · IST</h3>
          {singleVenue && resolvedRows.length > 0 && (
            <span className="mi-venue-banner">
              <PinIcon />
              <span>{singleVenue}</span>
            </span>
          )}
        </div>
        {showFilterTabs && (
          <div className="mi-sched-tabs" role="tablist" aria-label="Filter schedule">
            <button type="button" role="tab" aria-selected={filterTab==="all"} className={filterTab==="all"?"is-active":""} onClick={()=>setFilterTab("all")}>All ({orderedRows.length})</button>
            <button type="button" role="tab" aria-selected={filterTab==="upcoming"} className={filterTab==="upcoming"?"is-active":""} onClick={()=>setFilterTab("upcoming")}>Upcoming ({upcomingCount})</button>
            <button type="button" role="tab" aria-selected={filterTab==="results"} className={filterTab==="results"?"is-active":""} onClick={()=>setFilterTab("results")}>Results ({resultsCount})</button>
          </div>
        )}
      </div>
      <div className="mi-fixture-list" role="region" aria-label="Matchday schedule and results" data-testid="schedule-fixture-cards">
        {visibleRows.map((r)=>(
          <article key={r.idx} className={`mi-fixture-card is-${r.tone}${r.isNextUp?" is-next-up":""}${r.date===today?" is-today":""}`} data-testid={r.isNextUp?"next-upcoming-fixture":"fixture-card"}>
            <span className="mi-fixture-bar" aria-hidden="true"/>
            <div className="mi-fixture-main">
              <div className="mi-fixture-meta">
                <span className="mi-sched-date">{dates(r.date,r.end)}</span>
                <span className="mi-time-badge">{clockLabel(r.time)}</span>
                {r.countdown && <span className="mi-countdown-pill">{r.countdown}</span>}
              </div>
              <h4 className="mi-fixture-title">{r.label}</h4>
              {!singleVenue && r.venueLabel && (
                <p className="mi-fixture-venue">
                  <PinIcon />
                  <span>{r.venueLabel}</span>
                </p>
              )}
            </div>
            <div className="mi-fixture-right">
              <span className={"mi-res-pill is-"+r.tone}>{r.labelBadge}</span>
              {r.detail && <span className="mi-res-detail">{r.detail}</span>}
            </div>
          </article>
        ))}
        {!visibleRows.length && (
          <p className="mi-fixture-empty">
            {resolvedRows.length ? "No sessions match this filter." : "The organiser has yet to publish confirmed dates."}
          </p>
        )}
      </div>
    </section>
  </>;
}
export function EventFaqsSection({event,today}:{event:CoveredEvent;today:string}) {
  const b=eventBrief(event,today);
  if(!b.faq.length) return null;
  const curated=eventFaqsFor(event.event_id);
  return <section className="mi-faq-section mi-faq-bottom" aria-label="Event FAQs" data-testid="event-faqs">
    <div className="mi-faq-head">
      <h3>Event FAQs</h3>
      <span>{b.faq.length} answered</span>
    </div>
    <div className="mi-faq-list">
      {b.faq.map(([q,a])=>(
        <details key={q} className="mi-faq-card">
          <summary>
            <span>{q}</span>
            <span className="mi-faq-chevron" aria-hidden="true"/>
          </summary>
          <div className="mi-faq-body">{a}</div>
        </details>
      ))}
    </div>
    {curated && (curated.links.length>0 || curated.athleteNames.length>0) && (
      <div className="mi-faq-links">
        {curated.links.map((l)=>(
          <a key={l.href} href={l.href}>{l.label}</a>
        ))}
        {curated.athleteNames.map((a)=>(
          <a key={a.slug} href={`/athletes/${a.slug}`}>{a.name}</a>
        ))}
      </div>
    )}
  </section>;
}
function badge(e:CoveredEvent,today:string){
  const p=phase(e,today);
  return p==="ongoing"?"Day "+(1+diffDays(e.start_date!,today))+" Live":p==="completed"?"CONCLUDED":formatIstDate(e.start_date);
}
export function Spotlight({events,today}:{events:CoveredEvent[];today:string}){
  const {spotlight}=buckets(events,today);
  if(!spotlight.length) return null;
  return <section className="mi-spot" aria-label="Spotlight"><header><h2>Spotlight <span>/ Trending now</span></h2><a href="/live">All live events →</a></header>
    <div>{spotlight.map((e,i)=><a key={e.event_id} href={eventCanonicalPath(e)} className="group">
      <div className="aspect-video"><CardPhoto event={e} status={badge(e,today)} variant={i === 0 ? undefined : i} eager={i === 0}/></div>
      <h3>{e.event_name}</h3><p>{formatIstDate(e.start_date)} · {shortPlace(e)}</p></a>)}</div>
  </section>;
}
export type Calendar={events:CoveredEvent[];today:string};
type Controls={now:number;tracked:string[];track:(id:string)=>void;pick:(id:string)=>void};
function countdown(e:CoveredEvent,now:number,today:string) {
  const start=startStamp(e);
  if(!start) return "In "+diffDays(today,e.start_date!)+" days · Time TBA";
  const minutes=Math.max(0,Math.ceil((Date.parse(start)-now)/60000));
  return Math.floor(minutes/1440)+"d "+Math.floor(minutes/60)%24+"h "+minutes%60+"m";
}
export function LiveBoard({calendar,controls}:{calendar:Calendar;controls?:Controls}) {
  const {events,today}=calendar;
  const {live,next,recent}=summarizeLiveEvents(events,today);
  const sections=[["now","Live right now",live],["next","Starting next",next],["recent","Recently concluded",recent]] as const;
  return <div className="mi-live">
    <nav aria-label="Live sections">{sections.map(([id,title])=><a href={"#"+id} key={id}>{title}</a>)}</nav>
    {sections.map(([id,title,list])=>{
      const rows=list;
      return <section id={id} key={id}><h2>{title}{id==="next"?" · Next 14 days":""} <small>{rows.length}</small></h2>
        {!rows.length && <p>No competitions listed for this period.</p>}
        <div className="mi-live-grid">{rows.map((e,i)=>{
          const data=coverageOf(e);
          const session=data.schedule?.find(s=>s.date>=today);
          const tracked=controls?.tracked.includes(e.event_id);
          const tally=medalTallyFor(data);
          const hasSnapshot=Boolean(data.dailyScoreSummary?.seriesStatus||data.dailyScoreSummary?.latestScoreline||tally?.entries.length);
          const liveDay=e.start_date?Math.max(1,1+diffDays(e.start_date,today)):1;
          const totalDays=e.start_date&&e.end_date&&e.end_date>=e.start_date?1+diffDays(e.start_date,e.end_date):null;
          const fallbackPlace=shortPlace(e);
          const liveStageLabel=totalDays&&totalDays>=liveDay
            ? `Day ${liveDay} of ${totalDays} · Active in ${fallbackPlace}`
            : `Day ${liveDay} · Active in ${fallbackPlace}`;
          return <article key={e.event_id} data-live-event-id={e.event_id}>
            <a href={eventCanonicalPath(e)} className="group block aspect-video"><CardPhoto event={e} variant={i} status={badge(e,today)} eager={id==="now"&&i<3}/></a>
            <div>
              <h3><a href={eventCanonicalPath(e)}>{e.event_name}</a></h3>
              <p>{dates(e.start_date!,e.end_date)} · {fallbackPlace}</p>
              {id==="now"&&<p className="mi-stamp">{updatedLabel(e,today,controls?.now)}</p>}
              {id==="next" && <p className="mi-stamp">Starts in {countdown(e,controls?.now??Date.now(),today).replace(/^In /,"")}</p>}
              {(id==="now" || id==="recent") && <DailySnapshotSection coverage={data} compact/>}
              {id==="now" && !hasSnapshot && (
                <div className="mi-live-stage" data-testid="live-stage-pill">
                  <span className="mi-ls-dot" aria-hidden="true" />
                  <span>{liveStageLabel}</span>
                </div>
              )}
              {id==="recent"?<p>{data.result||"Final result awaiting verification."}</p>:<>
                {session && <p><b>{formatIstDate(session.date)} · {clockLabel(session.time)}</b> · {session.label}{session.venue?" · "+session.venue:""}</p>}
                {(data.contenders?.length||data.team||id==="next")?<p className="mi-names"><Contenders event={e}/></p>:null}
                <footer>{controls?<><button aria-pressed={!!tracked} onClick={()=>controls.track(e.event_id)}>{tracked?"✓ Tracking":"+ Track"}</button>
                  <button onClick={()=>controls.pick(e.event_id)}>Pick Winner</button></>:<a href={"/funzone?event="+encodeURIComponent(e.event_id)}>Pick Winner</a>}</footer>
              </>}
            </div></article>
        })}</div></section>
    })}
  </div>;
}
