/**
 * The People's Verdict — /polls (v1.4.24).
 *
 * Port of the approved preview (~/workspace/polls-redesign/preview.html,
 * 16 Nov 2026): dark navy, tricolour topline, hero, featured spotlight,
 * explore grid + filters, insights, archive. The site's own Header /
 * Footer chrome is kept — the preview's standalone header, nav and footer
 * are not duplicated (the site already has them); only the page content
 * carries the preview design.
 *
 * REAL vs DEMO (plan.md): the featured poll and the LA 2028 poll read
 * their counts live from GET /api/fan/polls (the same seed/API as the Fan
 * Zone) — no counts are hardcoded here. The five event polls' totals and
 * the archive rows' fan-vote winners are DEMO and labelled so in the UI.
 *
 * THE RENDER BUG THAT MUST NOT COME BACK: Aman's uploaded HTML shipped
 * voting broken — its render() set `.leading-label` text on every option
 * but only option 1 had that span, so it threw on first run and the
 * Submit vote button never enabled. The preview fixed it with no visual
 * change, and this port carries the fixed version: EVERY option button
 * renders its own <span className="leading-label"> (empty when the
 * option is not leading), and there is no imperative querySelector
 * render — React renders the labels declaratively.
 */
import { useEffect, useState } from "react";
import { Link } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { cn } from "@/lib/utils";
import "./polls.css";
import {
  ARCHIVE_ROWS,
  EVENT_POLLS,
  FEATURED_OPTION_EMOJI,
  FEATURED_OPTION_LABELS,
  FEATURED_POLL,
  FEATURED_POLL_MATCH,
  LA28_GRID_CARD,
  LA28_OPTION_LABELS,
  LA28_OPTION_SHORT_LABELS,
  LA28_POLL,
  LA28_POLL_MATCH,
  POLL_FILTERS,
  formatClosedDate,
  formatShareOneDecimal,
  isEventPollClosed,
  matchesFilter,
  realVotesTotal,
  shareOneDecimal,
  shareWhole,
  type EventPoll,
  type PollFilterId,
} from "@/data/polls";

interface ApiPoll {
  id: number;
  question: string;
  options: string[];
  votes: Record<string, number>;
  total_votes: number;
}

const totalOf = (p?: ApiPoll) => p?.total_votes ?? 0;
const countOf = (p: ApiPoll | undefined, i: number) =>
  p?.votes?.[String(i)] ?? 0;

/* v1.4.75 (B45/B39/M50): poll votes persist per browser in localStorage
   (no login, same key on /polls and /fan-zone, so a vote cast on either
   page shows on both). Keyed by the poll question — the stable identity
   across re-seeds — not by the numeric poll id. totalAtVote is the
   fetched total at vote time: while the fetched total is still at/below
   it the vote is not yet in the fetched counts, so the UI shows the
   optimistic +1; once the fetched total passes it, the +1 drops away.
   Never a seeded or fake vote — only the visitor's own. */
const POLL_VOTES_KEY = "mi_poll_votes_v1";
type StoredPollVote = { option: number; totalAtVote: number };
function loadStoredPollVotes(): Record<string, StoredPollVote> {
  try {
    const raw = localStorage.getItem(POLL_VOTES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: Record<string, StoredPollVote> = {};
    for (const [q, v] of Object.entries(parsed)) {
      const o = (v as StoredPollVote)?.option;
      const t = (v as StoredPollVote)?.totalAtVote;
      if (typeof o === "number" && typeof t === "number") out[q] = { option: o, totalAtVote: t };
    }
    return out;
  } catch {
    return {};
  }
}
function saveStoredPollVote(question: string, vote: StoredPollVote) {
  try {
    localStorage.setItem(POLL_VOTES_KEY, JSON.stringify({ ...loadStoredPollVotes(), [question]: vote }));
  } catch {
    /* storage unavailable — the vote still landed server-side */
  }
}

export default function PollsPage() {
  // White-stripe fix (v1.4.75, same option-(a) pattern as v1.4.32's
  // /next-major fix and v1.4.46's /legacy fix): while on /polls the body
  // behind the page-to-footer gap is the page's own dark tone (#081426)
  // in both themes. The gap is 84px .pb-safe-bottom padding + 44px footer
  // margin-top; both are transparent, so the light theme's cream body
  // (#FBF8F3) showed through as a white band. Spacing is untouched;
  // the class is removed on unmount so no other page is affected.
  useEffect(() => {
    document.body.classList.add("polls-page");
    return () => document.body.classList.remove("polls-page");
  }, []);

  const [filter, setFilter] = useState<PollFilterId>("All");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [selected, setSelected] = useState(-1);
  const [hasVoted, setHasVoted] = useState(false);
  const [shared, setShared] = useState(false);
  // v1.4.75 (B44): the LA28 poll is votable here now, so it carries its
  // own selection / voted / optimistic-base state, mirroring the
  // featured poll above instead of deferring to the Fan Zone.
  const [la28Selected, setLa28Selected] = useState(-1);
  const [la28HasVoted, setLa28HasVoted] = useState(false);
  const [la28VoteBase, setLa28VoteBase] = useState<{ option: number; total: number } | null>(null);
  // Optimistic vote display: GET /api/fan/polls is served with
  // `Cache-Control: public, max-age=10` (pre-existing, same as the Fan
  // Zone), so a refetch inside that window returns the pre-vote counts
  // and the vote would look lost for up to 10s. The vote DID land (the
  // POST response + the next fresh fetch confirm it), so once the vote
  // succeeds we show +1 on the chosen option until the fetched totals
  // have caught up (fetched total > the total at vote time).
  const [voteBase, setVoteBase] = useState<{ option: number; total: number } | null>(null);

  const { data, isLoading, isError, refetch } = useQuery<{
    polls: ApiPoll[];
    /** v1.4.189 (#24): the server's real-poll count — demo event
        polls are rendered client-side and are never counted here. */
    active_real_polls?: number;
    demo_polls?: number;
  }>({
    queryKey: ["/api/fan/polls"],
    queryFn: async () => (await apiRequest("GET", "/api/fan/polls")).json(),
    staleTime: 15000,
  });

  const featured = data?.polls.find((p) =>
    p.question.includes(FEATURED_POLL_MATCH),
  );
  const la28 = data?.polls.find((p) => p.question.includes(LA28_POLL_MATCH));

  // v1.4.75 (B45): restore this browser's votes from localStorage once
  // each real poll loads, so a reload shows the visitor's pick (and the
  // optimistic base, so the total is never briefly stale — M50).
  useEffect(() => {
    if (!featured) return;
    const stored = loadStoredPollVotes()[featured.question];
    if (stored) {
      setSelected(stored.option);
      setHasVoted(true);
      setVoteBase({ option: stored.option, total: stored.totalAtVote });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [featured?.id]);
  useEffect(() => {
    if (!la28) return;
    const stored = loadStoredPollVotes()[la28.question];
    if (stored) {
      setLa28Selected(stored.option);
      setLa28HasVoted(true);
      setLa28VoteBase({ option: stored.option, total: stored.totalAtVote });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [la28?.id]);

  const voteMutation = useMutation({
    mutationFn: async ({ pollId, optionIndex }: { pollId: number; optionIndex: number; which: "featured" | "la28"; question: string; totalAtVote: number }) => {
      const res = await apiRequest("POST", `/api/fan/polls/${pollId}/vote`, { optionIndex });
      return res.json();
    },
    onSuccess: (_, vars) => {
      // v1.4.75 (B45/B44): persist this browser's vote so a reload shows
      // the visitor's pick on both /polls and /fan-zone.
      saveStoredPollVote(vars.question, { option: vars.optionIndex, totalAtVote: vars.totalAtVote });
      if (vars.which === "featured") setHasVoted(true);
      else setLa28HasVoted(true);
      queryClient.invalidateQueries({ queryKey: ["/api/fan/polls"] });
      refetch();
    },
  });

  const featuredTotal = totalOf(featured);
  const la28Total = totalOf(la28);
  // Shown totals: the optimistic +1 while the cached fetch catches up.
  const voteCountedInFetch = voteBase !== null && featuredTotal > voteBase.total;
  const featuredTotalShown =
    hasVoted && voteBase !== null && !voteCountedInFetch ? featuredTotal + 1 : featuredTotal;
  const featuredCountShown = (i: number) =>
    countOf(featured, i) +
    (hasVoted && voteBase !== null && !voteCountedInFetch && voteBase.option === i ? 1 : 0);
  // v1.4.75 (B44): same optimistic rule for the LA28 poll now that it is
  // votable here — its total never reads stale right after voting.
  const la28CountedInFetch = la28VoteBase !== null && la28Total > la28VoteBase.total;
  const la28TotalShown =
    la28HasVoted && la28VoteBase !== null && !la28CountedInFetch ? la28Total + 1 : la28Total;
  const la28CountShown = (i: number) =>
    countOf(la28, i) +
    (la28HasVoted && la28VoteBase !== null && !la28CountedInFetch && la28VoteBase.option === i ? 1 : 0);
  const realTotal = realVotesTotal(featuredTotalShown, la28TotalShown);
  const featuredLeader = featured
    ? featured.options.reduce(
        (best, _, i) => (featuredCountShown(i) > featuredCountShown(best) ? i : best),
        0,
      )
    : 0;
  const featuredLeaderShare = featured
    ? shareWhole(featuredCountShown(featuredLeader), featuredTotalShown)
    : 0;

  // Lifecycle: event polls whose end date has passed leave the grid and
  // join the archive. Standing polls (featured, LA28) never close here.
  const liveEventPolls = EVENT_POLLS.filter((p) => !isEventPollClosed(p.endDate));
  const closedEventPolls = EVENT_POLLS.filter((p) => isEventPollClosed(p.endDate));
  // v1.4.189 (#24): the hero "Active polls" count is the server's
  // active_real_polls (2 — the featured poll and the LA 2028 poll).
  // The demo event polls are illustrative and are never counted as
  // active polls; the old sum added the open demo polls on top.
  // While the fetch is in flight the stat shows "…" like the votes
  // stat beside it; activePollCount() in data/polls.ts is kept for
  // its unit tests but no longer drives this count.
  const activeCount = data?.active_real_polls;

  const gridCards: (
    | { kind: "event"; poll: EventPoll }
    | { kind: "la28" }
  )[] = [
    ...liveEventPolls.map((poll) => ({ kind: "event" as const, poll })),
    { kind: "la28" as const },
  ];
  // v1.4.75 (B43): "Badminton" and "Athletics" chips did nothing — the
  // grid kept all 6 cards and "All polls" stayed active. A card now
  // matches a filter by its filter list OR by its sport name, so a card
  // can never silently fall out of its own sport's filter again; the
  // count line below makes the filtered result visible on the page.
  const cardMatchesFilter = (
    c: { kind: "event"; poll: EventPoll } | { kind: "la28" },
    f: PollFilterId,
  ): boolean => {
    if (f === "All") return true;
    if (c.kind === "la28") return f === "Olympics";
    return matchesFilter(c.poll.filters, f) || c.poll.sport === f;
  };
  const visibleCards = gridCards.filter((c) => cardMatchesFilter(c, filter));
  // v1.4.75 (M47): "Indian athletes" read as a mystery category — the
  // note under the chips now says what each filter means.
  const FILTER_NOTES: Record<PollFilterId, string> = {
    All: "Every live poll — the two real site polls and the demo event polls.",
    Olympics: "Polls about the Olympic Games — the featured poll and the LA 2028 medal-count poll.",
    Cricket: "Polls about cricket — the 2027 Cricket World Cup.",
    Athletes: "Polls about Indian athletes and teams — Hockey, Syed Modi, Tata Steel 25K and India Open.",
    Badminton: "Polls about badminton — Syed Modi 2026 and India Open 2027.",
    Hockey: "Polls about hockey — the Women's Asian Champions Trophy.",
    Athletics: "Polls about athletics — the Tata Steel World 25K in Kolkata.",
  };

  const sharePoll = async () => {
    const url = `${window.location.origin}/polls`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: "The People's Verdict — Momentum India",
          text: "Have your say on the future of Indian sport — Momentum India",
          url,
        });
        return;
      }
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        setShared(true);
      }
    } catch {
      /* share cancelled — nothing to do */
    }
  };

  return (
    <div className="bg-[#081426] text-[#f7f8fb]">
      <div
        className="h-[5px] bg-[linear-gradient(90deg,#f47735_0_33.33%,#f5f5f5_33.33%_66.66%,#16853d_66.66%)]"
        aria-hidden="true"
      />
      {/* Hero */}
      <section className="bg-[radial-gradient(ellipse_at_80%_15%,rgba(244,119,53,0.15),transparent_38%),linear-gradient(180deg,#0d1e37,#0b1930)] px-5 py-10 sm:px-7 md:py-14">
        <div className="mx-auto w-full max-w-[1180px]">
          <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[2px] text-[#ff9a65]">
            <span className="h-2 w-2 rounded-full bg-[#ff554b] shadow-[0_0_0_5px_rgba(255,85,75,0.13)]" aria-hidden="true" />
            India&rsquo;s sports conversation, live
          </p>
          <h1 className="mt-4 max-w-[760px] text-[clamp(36px,5vw,60px)] font-extrabold leading-[1.04] tracking-[-2.6px]">
            The People&rsquo;s <span className="text-[#f47735]">Verdict.</span>
          </h1>
          <p className="mt-3 max-w-[590px] text-[16px] text-[#b5c3d6]">
            Big questions. Real fan opinions. Have your say on the future of
            Indian sport — and see where the nation stands.
          </p>
          <div className="mt-8 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap gap-2.5">
              <div className="min-w-[125px] rounded-xl border border-white/10 bg-white/[0.055] px-4 py-3">
                <strong className="block text-[22px] leading-[1.2]">{activeCount ?? "…"}</strong>
                <span className="text-[11px] text-[#9fb0c7]">Active polls</span>
              </div>
              <div className="min-w-[125px] rounded-xl border border-white/10 bg-white/[0.055] px-4 py-3">
                <strong className="block text-[22px] leading-[1.2]">
                  {isLoading ? "…" : (Number(realTotal ?? 0) || 0).toLocaleString("en-IN")}
                </strong>
                <span className="text-[11px] text-[#9fb0c7]">Real votes on the two site polls</span>
              </div>
              <div className="min-w-[125px] rounded-xl border border-white/10 bg-white/[0.055] px-4 py-3">
                <strong className="block text-[22px] leading-[1.2]">8</strong>
                <span className="text-[11px] text-[#9fb0c7]">Sports covered</span>
              </div>
            </div>
            <p className="text-[12px] text-[#9fb0c7]">Your voice is part of India&rsquo;s sporting story.</p>
          </div>
          {/* v1.4.75 (M48): "08 Sports covered" had no visible basis —
              the eight are the sports the polls actually ask about. */}
          <p className="mt-4 text-[12px] text-[#9fb0c7]">
            Sports covered: Shooting · Athletics · Wrestling · Boxing ·
            Badminton · Archery · Hockey · Cricket.
          </p>
          <p className="mt-4 text-[12px] text-[#9fb0c7]">
            Polls refresh from upcoming events — each live poll closes when its event ends.
          </p>
        </div>
      </section>

      <main className="mx-auto w-[min(1180px,calc(100%-40px))] pb-[70px] pt-[34px]">
        {/* Featured poll */}
        <section id="featured" aria-label="Featured poll">
          <div className="mb-[18px] flex items-end justify-between gap-5">
            <div>
              <h2 className="text-[24px] font-bold tracking-[-0.7px]">In the spotlight</h2>
              <p className="mt-1 text-[13px] text-[#a8b7cb]">The question Indian sports fans are debating right now.</p>
            </div>
            <span className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[2px] text-[#ff9a65]">
              <span className="h-2 w-2 rounded-full bg-[#ff554b]" aria-hidden="true" /> Live poll
            </span>
          </div>
          <div className="grid gap-[18px] lg:grid-cols-[minmax(0,1.65fr)_minmax(250px,0.75fr)]">
            <div className="rounded-[20px] border border-[#294365] bg-[linear-gradient(145deg,#142b49,#10233d)] p-[25px] shadow-[0_18px_55px_rgba(0,0,0,0.24)] max-sm:p-[17px]">
              <div className="flex items-center justify-between gap-3">
                <span className="rounded-full bg-[rgba(45,155,88,0.15)] px-[10px] py-[6px] text-[10px] font-extrabold tracking-[1.2px] text-[#75d69b]">
                  ● VOTING OPEN
                </span>
                <span className="text-[10px] font-extrabold tracking-[1.4px] text-[#9fb0c7]">
                  OLYMPICS · FUTURE CHAMPIONS
                </span>
              </div>
              <h3 className="mb-2 mt-5 max-w-[650px] text-[clamp(22px,3vw,32px)] font-bold leading-[1.2] tracking-[-0.8px]">
                {FEATURED_POLL.question}
              </h3>
              <p className="mb-[21px] text-[13px] text-[#9fb0c7]">{FEATURED_POLL.sub}</p>
              {isError || (!isLoading && !featured) ? (
                <p className="rounded-lg border border-dashed border-[#294365] p-6 text-sm text-[#a8b7cb]" role="status">
                  Live polls are updating — please try again shortly. The
                  explore polls and archive below are still available.
                </p>
              ) : isLoading ? (
                <p className="rounded-lg border border-dashed border-[#294365] p-6 text-sm text-[#a8b7cb]" role="status">
                  Loading the featured poll…
                </p>
              ) : (
                <>
                  <div className="grid gap-[10px]">
                    {FEATURED_OPTION_LABELS.map((label, i) => {
                      const count = featuredCountShown(i);
                      const pct = shareWhole(count, featuredTotalShown);
                      const isLeading = i === featuredLeader && featuredTotal > 0;
                      const isSelected = selected === i;
                      return (
                        <button
                          key={label}
                          type="button"
                          disabled={hasVoted || voteMutation.isPending}
                          onClick={() => setSelected(i)}
                          aria-pressed={isSelected}
                          className={cn(
                            "relative w-full overflow-hidden rounded-[13px] border bg-[#10223c] p-[13px_15px] text-left text-[#f7f8fb] transition",
                            isSelected
                              ? "border-[#f47735] bg-[#26384e]"
                              : "border-[#2b4568] hover:-translate-y-[1px] hover:border-[#f47735]",
                            isLeading && "leading",
                          )}
                        >
                          <span className="relative z-[1] flex items-center justify-between gap-3">
                            <span className={cn("flex items-center gap-[11px] text-[15px] font-bold", isLeading && "text-[#ff9a65]")}>
                              <span className="grid h-[35px] w-[35px] flex-none place-items-center rounded-[10px] bg-[#1a3454] text-[18px]" aria-hidden="true">
                                {FEATURED_OPTION_EMOJI[i]}
                              </span>
                              {label}
                            </span>
                            <span className="flex shrink-0 items-baseline gap-2 text-right">
                              <span className={cn("pct text-[22px] font-extrabold tracking-[-0.7px]", isLeading && "text-[#ff9a65]")}>{pct}%</span>
                              <span className="votes text-[11px] text-[#a8b7cb]">{count} votes</span>
                            </span>
                          </span>
                          <span className="mt-[10px] block h-1 overflow-hidden rounded-[9px] bg-[#2b4261]">
                            <span
                              className={cn("block h-full rounded-[9px] transition-[width] duration-500", isLeading || isSelected ? "bg-[#f47735]" : "bg-[#a9b8cc]")}
                              style={{ width: `${pct}%` }}
                            />
                          </span>
                          <span className="mt-[6px] flex items-center justify-between text-[10px] text-[#9fb0c7]">
                            <span>Option {i + 1}</span>
                            {/* FIXED (v1.4.24): every option renders its own
                                .leading-label span — Aman's HTML only had it
                                on option 1, so its render() threw and the
                                Submit button never enabled. */}
                            <span className="leading-label font-extrabold tracking-[0.8px] text-[#ff9a65]">
                              {isLeading ? "LEADING" : ""}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-[19px] flex flex-col items-start justify-between gap-3 border-t border-[#29415f] pt-[17px] sm:flex-row sm:items-center">
                    <span className="text-[12px] text-[#9fb0c7]" id="voteHint" role="status">
                      {hasVoted
                        ? "Vote recorded — thank you. The counts above include your vote."
                        : voteMutation.isError
                          ? "We couldn't save that vote. Try again."
                          : "Select an option to cast your vote."}
                    </span>
                    <button
                      type="button"
                      className="rounded-[10px] bg-[#f47735] px-[17px] py-[10px] font-extrabold text-white hover:bg-[#ff8748] disabled:cursor-not-allowed disabled:opacity-45 max-sm:w-full"
                      disabled={selected < 0 || hasVoted || voteMutation.isPending || !featured}
                      onClick={() => {
                        if (!featured) return;
                        setVoteBase({ option: selected, total: featuredTotal });
                        voteMutation.mutate({ pollId: featured.id, optionIndex: selected, which: "featured", question: featured.question, totalAtVote: featuredTotal });
                      }}
                    >
                      Submit vote →
                    </button>
                  </div>
                </>
              )}
            </div>
            <aside className="grid gap-[14px] max-lg:grid-cols-2 max-sm:grid-cols-1">
              <div className="rounded-[18px] border border-[#294365] bg-[#122743] p-5">
                <p className="text-[10px] font-extrabold tracking-[1.4px] text-[#9fb0c7]">COMMUNITY PARTICIPATION</p>
                <p className="mt-[7px] text-[32px] font-extrabold leading-none text-[#ff9254]">
                  {isLoading ? "…" : (Number(featuredTotalShown ?? 0) || 0).toLocaleString("en-IN")}
                </p>
                <h4 className="mt-[7px] text-[16px] font-bold">voices and counting</h4>
                <p className="mt-1 text-[12px] text-[#a8b7cb]">Every vote adds to the conversation. Real votes on this poll.</p>
              </div>
              <div className="rounded-[18px] border border-[#294365] bg-[#122743] p-5">
                <p className="text-[10px] font-extrabold tracking-[1.4px] text-[#9fb0c7]">STANDING POLL</p>
                <p className="mt-[7px] text-[32px] font-extrabold leading-none text-[#ff9254]">LA 2028</p>
                <h4 className="mt-[7px] text-[16px] font-bold">Open until the Games begin</h4>
                <p className="mt-1 text-[12px] text-[#a8b7cb]">This question is tied to no single event. The Desk reviews it each quarter.</p>
              </div>
            </aside>
          </div>
        </section>

        {/* Explore grid */}
        <section id="explore" aria-label="Explore polls">
          <div className="mb-[18px] mt-[38px] flex items-end justify-between gap-5">
            <div>
              <h2 className="text-[24px] font-bold tracking-[-0.7px]">Explore the conversation</h2>
              <p className="mt-1 text-[13px] text-[#a8b7cb]">
                Find a poll across the sports and events you follow. New polls go up before every big event and move to the archive when the event ends.
              </p>
            </div>
          </div>
          <div className="mb-8 flex flex-wrap gap-[9px]" role="group" aria-label="Filter polls">
            {POLL_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                data-filter={f.id}
                data-testid={`poll-filter-${f.id.toLowerCase()}`}
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={cn(
                  "rounded-full border px-[15px] py-[9px] text-[12px] font-bold",
                  filter === f.id
                    ? "border-[#f47735] bg-[#f47735] text-white"
                    : "border-[#2b4568] bg-[#102440] text-[#b8c6d8] hover:border-[#f47735] hover:bg-[#f47735] hover:text-white",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
          <p className="mb-6 -mt-4 text-[12px] text-[#9fb0c7]" role="status">
            Showing {visibleCards.length} of {gridCards.length} polls · {FILTER_NOTES[filter]}
          </p>
          {visibleCards.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#294365] p-8 text-center text-sm text-[#a8b7cb]">
              No polls in this filter yet. New polls go up before every big event.
            </p>
          ) : (
            <div className="grid gap-[14px] md:grid-cols-2 lg:grid-cols-3">
              {visibleCards.map((card) =>
                card.kind === "la28" ? (
                  <La28Card
                    key="la28"
                    poll={la28}
                    loading={isLoading}
                    open={expanded === LA28_GRID_CARD.id}
                    onToggle={() => setExpanded(expanded === LA28_GRID_CARD.id ? null : LA28_GRID_CARD.id)}
                    totalShown={la28TotalShown}
                    countShown={la28CountShown}
                    selected={la28Selected}
                    hasVoted={la28HasVoted}
                    voting={voteMutation.isPending}
                    onSelect={setLa28Selected}
                    onSubmit={() => {
                      if (!la28 || la28Selected < 0) return;
                      setLa28VoteBase({ option: la28Selected, total: la28Total });
                      voteMutation.mutate({ pollId: la28.id, optionIndex: la28Selected, which: "la28", question: la28.question, totalAtVote: la28Total });
                    }}
                  />
                ) : (
                  <EventPollCard
                    key={card.poll.id}
                    poll={card.poll}
                    open={expanded === card.poll.id}
                    onToggle={() => setExpanded(expanded === card.poll.id ? null : card.poll.id)}
                  />
                ),
              )}
            </div>
          )}
        </section>

        {/* Insights */}
        <section
          id="insights"
          aria-label="Fan insights"
          className="mt-[38px] grid items-center gap-[25px] rounded-[18px] border border-[#2b4568] bg-[linear-gradient(110deg,#172f4e,#10233d)] p-[23px] lg:grid-cols-[1.3fr_1fr] max-sm:p-[17px]"
        >
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[2px] text-[#ff9a65]">Beyond the vote</p>
            <h3 className="my-2 text-[21px] font-bold">What the fans are thinking.</h3>
            <p className="text-[12px] text-[#a8b7cb]">
              Turn poll participation into useful community insight. Highlight leading choices, participation patterns and how opinions shift over time — always clearly labelled as fan sentiment.
            </p>
          </div>
          <div className="flex gap-3">
            <div className="flex-1 rounded-xl bg-white/5 p-[14px]">
              <strong className="block text-[22px]">{featuredLeaderShare}%</strong>
              <span className="text-[10px] text-[#a8b7cb]">Leading choice</span>
            </div>
            <div className="flex-1 rounded-xl bg-white/5 p-[14px]">
              <strong className="block text-[22px]">4</strong>
              <span className="text-[10px] text-[#a8b7cb]">Options debated</span>
            </div>
            <div className="flex-1 rounded-xl bg-white/5 p-[14px]">
              <strong className="block text-[22px]">{isLoading ? "…" : (Number(featuredTotalShown ?? 0) || 0).toLocaleString("en-IN")}</strong>
              <span className="text-[10px] text-[#a8b7cb]">Votes recorded</span>
            </div>
          </div>
        </section>

        {/* Archive */}
        <section id="archive" aria-label="Results archive" className="mt-[38px]">
          <div className="mb-[18px] flex items-end justify-between gap-5">
            <div>
              <h2 className="text-[24px] font-bold tracking-[-0.7px]">From the archive</h2>
              <p className="mt-1 text-[13px] text-[#a8b7cb]">Keep past conversations discoverable after voting closes.</p>
            </div>
          </div>
          <div className="space-y-[9px]">
            {ARCHIVE_ROWS.map((row) => (
              <div
                key={row.id}
                className="flex flex-col gap-3 rounded-xl border border-[#263f60] bg-[#10223c] p-[15px_17px] sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <Link href={row.href} className="text-[13px] font-bold hover:text-[#ff9a65] hover:underline">
                    {row.question}
                  </Link>
                  <br />
                  <span className="text-[11px] text-[#9fb0c7]">{row.sportLabel} · Closed {row.closedDate}</span>
                  <br />
                  <span className="text-[11px] text-[#b8c6d8]">Event result: {row.eventResult}</span>
                  <br />
                  <span className="text-[11px] text-[#9fb0c7]">Fan result (DEMO): {row.fanResult}</span>
                </div>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="whitespace-nowrap rounded-full border border-[rgba(244,119,53,0.5)] px-[7px] py-[3px] text-[9px] font-extrabold tracking-[1px] text-[#ff9a65]">DEMO</span>
                  <span className="text-[9px] font-extrabold tracking-[1px] text-[#83d5a0]">RESULTS PUBLISHED</span>
                </span>
              </div>
            ))}
            {closedEventPolls.map((p) => (
              <div
                key={`closed-${p.id}`}
                className="flex flex-col gap-3 rounded-xl border border-[#263f60] bg-[#10223c] p-[15px_17px] sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <Link href={`/events/${p.eventId}`} className="text-[13px] font-bold hover:text-[#ff9a65] hover:underline">
                    {p.question}
                  </Link>
                  <br />
                  <span className="text-[11px] text-[#9fb0c7]">{p.sport} · Closed {formatClosedDate(p.endDate)}</span>
                  <br />
                  <span className="text-[11px] text-[#b8c6d8]">Voting closed when the event ended — final result to be published by the Desk.</span>
                </div>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="whitespace-nowrap rounded-full border border-[rgba(244,119,53,0.5)] px-[7px] py-[3px] text-[9px] font-extrabold tracking-[1px] text-[#ff9a65]">DEMO</span>
                  <span className="text-[9px] font-extrabold tracking-[1px] text-[#83d5a0]">VOTING CLOSED</span>
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Page footer note + share */}
        <div className="mt-[38px] flex flex-wrap items-center justify-between gap-4 border-t border-[#233b5a] pt-6 text-[11px] text-[#8294ad]">
          <p>
            Poll responses represent community opinion, not verified sporting predictions. Vote counts marked DEMO are illustrative.
          </p>
          <button
            type="button"
            onClick={sharePoll}
            className="rounded-full border border-[#355173] bg-[#263f60] px-4 py-2 text-[12px] font-bold text-white hover:border-[#f47735]"
          >
            {shared ? "Poll link copied ✓" : "Share poll ↗"}
          </button>
        </div>
        <p className="mt-4 text-[11px] text-[#8294ad]">
          The two site polls also live in the <a href="/fan-zone#live-polls" className="font-bold text-[#ff9a65] hover:underline">Fan Zone Live Polls</a>, where you can vote alongside predictions and the quiz.
        </p>
      </main>
    </div>
  );
}

/* ------------------------------------------------ explore cards */

function tagPill(tag: "CLOSING SOON" | "TRENDING" | null, isDemo: boolean) {
  if (tag === "CLOSING SOON")
    return <span className="rounded-full bg-[rgba(255,85,75,0.16)] px-[10px] py-[6px] text-[10px] font-extrabold tracking-[1.2px] text-[#ff8d84]">CLOSING SOON</span>;
  if (tag === "TRENDING")
    return <span className="rounded-full bg-[rgba(244,119,53,0.18)] px-[10px] py-[6px] text-[10px] font-extrabold tracking-[1.2px] text-[#ff9a65]">TRENDING</span>;
  return (
    <span className="rounded-full bg-white/10 px-[10px] py-[6px] text-[10px] font-extrabold tracking-[1.2px] text-[#c2cddd]">
      {isDemo ? "DEMO" : "REAL VOTES"}
    </span>
  );
}

function EventPollCard({
  poll,
  open,
  onToggle,
}: {
  poll: EventPoll;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <article
      data-category={poll.filters.join(" ")}
      data-event-id={poll.eventId}
      className="rounded-2xl border border-[#294365] bg-[#112541] p-[19px] transition hover:-translate-y-[2px] hover:border-[#f47735]"
    >
      <div className="flex items-center justify-between text-[10px] font-extrabold tracking-[1px] text-[#9fb0c7]">
        <span>{poll.sport.toUpperCase()}</span>
        {tagPill(poll.tag, true)}
      </div>
      <h3 className="mb-[17px] mt-[14px] text-[17px] font-bold leading-[1.3]">{poll.question}</h3>
      <p className="mb-3 text-[11px] text-[#9fb0c7]">{poll.closeLine}</p>
      {open && (
        <ul className="mb-3 space-y-2">
          {poll.options.map((o, i) => (
            <li key={o} className="rounded-lg border border-[#2b4568] bg-[#10223c] px-3 py-2 text-[13px] font-semibold">
              <span className="mr-2 text-[#9fb0c7]">Option {i + 1}</span>
              {o}
            </li>
          ))}
          <li className="pt-1 text-[11px] text-[#9fb0c7]">
            Demo poll — these options are illustrative and the vote total below is not real.
          </li>
        </ul>
      )}
      <div className="flex items-center justify-between text-[11px] text-[#a8b7cb]">
        <span>
          <strong className="text-white">{poll.demoVotes}</strong> demo votes
        </span>
        <button type="button" onClick={onToggle} className="bg-none p-0 font-extrabold text-[#ff9a65]" aria-expanded={open}>
          {open ? "Hide poll ↑" : "View poll ↗"}
        </button>
      </div>
    </article>
  );
}

function La28Card({
  poll,
  loading,
  open,
  onToggle,
  totalShown,
  countShown,
  selected,
  hasVoted,
  voting,
  onSelect,
  onSubmit,
}: {
  poll?: ApiPoll;
  loading: boolean;
  open: boolean;
  onToggle: () => void;
  totalShown: number;
  countShown: (i: number) => number;
  selected: number;
  hasVoted: boolean;
  voting: boolean;
  onSelect: (i: number) => void;
  onSubmit: () => void;
}) {
  const total = totalShown;
  const leader = poll
    ? poll.options.reduce(
        (best, _, i) => (countShown(i) > countShown(best) ? i : best),
        0,
      )
    : 0;
  return (
    <article
      data-category="Olympics"
      id="la28-poll"
      className="rounded-2xl border border-[#294365] bg-[#112541] p-[19px] transition hover:-translate-y-[2px] hover:border-[#f47735]"
    >
      <div className="flex items-center justify-between text-[10px] font-extrabold tracking-[1px] text-[#9fb0c7]">
        <span>OLYMPICS</span>
        <span className="rounded-full bg-[rgba(45,155,88,0.15)] px-[10px] py-[6px] text-[10px] font-extrabold tracking-[1.2px] text-[#75d69b]">REAL VOTES</span>
      </div>
      <h3 className="mb-[17px] mt-[14px] text-[17px] font-bold leading-[1.3]">{LA28_POLL.question}</h3>
      {loading ? (
        <p className="mb-3 text-[11px] text-[#a8b7cb]">Loading live counts…</p>
      ) : poll ? (
        <p className="mb-3 text-[11px] leading-[1.7] text-[#a8b7cb]">
          {LA28_OPTION_LABELS.map((label, i) => (
            <span key={label}>
              <b className="text-white">{LA28_OPTION_SHORT_LABELS[i]}</b> {countShown(i)} ·{" "}
              {formatShareOneDecimal(countShown(i), total)}%{i < LA28_OPTION_LABELS.length - 1 ? "  " : ""}
            </span>
          ))}
        </p>
      ) : (
        <p className="mb-3 text-[11px] text-[#a8b7cb]">Live counts are updating — try again shortly.</p>
      )}
      {/* v1.4.75 (B44): the LA28 poll is votable here — same two polls,
          same options, same voting interaction as the Fan Zone. Expand
          the card to vote; the results bars show the live counts. */}
      {open && poll && (
        <div className="mb-3 space-y-2">
          {LA28_OPTION_LABELS.map((label, i) => {
            const pct = shareOneDecimal(countShown(i), total);
            const isSelected = selected === i;
            return (
              <button
                key={label}
                type="button"
                disabled={hasVoted || voting}
                onClick={() => onSelect(i)}
                aria-pressed={isSelected}
                className={cn(
                  "relative w-full overflow-hidden rounded-lg border p-3 text-left transition",
                  isSelected
                    ? "border-[#f47735] bg-[#26384e]"
                    : "border-[#2b4568] bg-[#10223c] hover:border-[#f47735]",
                )}
              >
                <span className="relative z-[1] flex items-center justify-between gap-3">
                  <span className={cn("text-[14px] font-bold", (i === leader && total > 0) || isSelected ? "text-[#ff9a65]" : "text-white")}>
                    {label}{i === leader && total > 0 ? " ★" : ""}
                  </span>
                  <span className="shrink-0 text-[11px] text-[#a8b7cb]">{countShown(i)} votes · {pct.toFixed(1)}%</span>
                </span>
                <span className="mt-2 block h-1 overflow-hidden rounded-full bg-[#2b4261]">
                  <span className={cn("block h-full rounded-full transition-[width] duration-500", i === leader || isSelected ? "bg-[#f47735]" : "bg-[#a9b8cc]")} style={{ width: `${pct}%` }} />
                </span>
              </button>
            );
          })}
          <div className="flex flex-col items-start justify-between gap-3 border-t border-[#29415f] pt-3 sm:flex-row sm:items-center">
            <span className="text-[12px] text-[#9fb0c7]" role="status">
              {hasVoted
                ? "Vote recorded — thank you. The counts above include your vote."
                : "Select an option to cast your vote."}
            </span>
            <button
              type="button"
              disabled={selected < 0 || hasVoted || voting}
              onClick={onSubmit}
              className="rounded-[10px] bg-[#f47735] px-[17px] py-[10px] font-extrabold text-white hover:bg-[#ff8748] disabled:cursor-not-allowed disabled:opacity-45 max-sm:w-full"
            >
              Submit vote →
            </button>
          </div>
          <p className="pt-1 text-[11px] text-[#9fb0c7]">
            Also votable in the <a href="/fan-zone#live-polls" className="font-bold text-[#ff9a65] hover:underline">Fan Zone Live Polls ↗</a>.
          </p>
        </div>
      )}
      <p className="mb-3 text-[11px] text-[#9fb0c7]">{LA28_POLL.closeLine}</p>
      <div className="flex items-center justify-between text-[11px] text-[#a8b7cb]">
        <span>
          <strong className="text-white">{loading ? "…" : (Number(total ?? 0) || 0).toLocaleString("en-IN")}</strong> real votes
        </span>
        <button type="button" onClick={onToggle} className="bg-none p-0 font-extrabold text-[#ff9a65]" aria-expanded={open}>
          {open ? "Hide poll ↑" : "View poll ↗"}
        </button>
      </div>
    </article>
  );
}
