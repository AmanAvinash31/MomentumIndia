import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { ArrowRight, Radio } from "lucide-react";
import { LiveBoard, type Calendar } from "@/components/events/coverage";
import { fanQuestion, type CoveredEvent } from "@shared/coverage";
import { todayIst, formatIstDate } from "@shared/time-ist";
import { readSsrData } from "@/lib/seo";
import { getVisitorId } from "@/lib/visitor-id";
import { useUserHub } from "@/lib/user-hub";

const LazyLiveRadarMap = lazy(() => import("@/components/events/live-radar-map"));

export function useCalendar() {
  return useQuery<Calendar>({
    queryKey: ["/api/live"],
    initialData: () => {
      const data = readSsrData<{ kind: string; calendar: Calendar }>();
      return data?.kind === "live" ? data.calendar : undefined;
    },
    staleTime: 20000,
    refetchInterval: 60000,
  });
}

type Tally = { counts: number[]; choice: string | null };

export function FanPoll({ event }: { event: CoveredEvent }) {
  const { question, options } = fanQuestion(event);
  const [visitor] = useState(() => getVisitorId() || crypto.randomUUID());
  const endpoint = "/api/fan-vote/" + encodeURIComponent(event.event_id);
  const key = [endpoint, visitor];
  const client = useQueryClient();

  async function request(choice?: string): Promise<Tally> {
    const res = await fetch(endpoint, {
      method: "POST",
      body: JSON.stringify({ visitor, choice }),
      headers: { "Content-Type": "application/json" },
    });
    if (!res.ok) throw new Error("Could not load poll");
    return res.json();
  }

  const { data, isError } = useQuery({ queryKey: key, queryFn: () => request(), refetchInterval: 15000, retry: 1 });
  const vote = useMutation({ mutationFn: request, onSuccess: (t) => client.setQueryData(key, t) });
  const total = data?.counts.reduce((a, b) => a + b, 0) || 0;

  return (
    <div className="mi-poll">
      <p>{event.event_name}</p>
      <h3>{question}</h3>
      {options.map((name, i) => {
        const percent = data && total ? Math.round((100 * data.counts[i]) / total) : 0;
        return (
          <button
            key={name}
            disabled={vote.isPending}
            aria-pressed={data?.choice === name}
            onClick={() => vote.mutate(name)}
          >
            <i style={{ width: percent + "%" }} />
            <span>{data?.choice === name ? "✓ " : ""}{name}</span>
            <b>{percent}%</b>
          </button>
        );
      })}
      <small aria-live="polite">
        {isError || vote.isError
          ? "Poll unavailable. Try again."
          : !data
            ? "Loading votes…"
            : total + " fan vote" + (total === 1 ? "" : "s") + (data.choice ? " · Your pick is saved" : " · Tap to vote")}
      </small>
    </div>
  );
}

export default function LiveHub() {
  const { data, isError, refetch } = useCalendar();
  const [now, setNow] = useState(Date.now);
  const [id, pick] = useState("");
  const [mounted, setMounted] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const { trackedEvents: tracked, toggleTrackEvent: track } = useUserHub();

  useEffect(() => {
    setMounted(true);
    const t = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(t);
  }, []);

  const today = todayIst(new Date(now));
  const selected = data?.events.find((e) => e.event_id === id);

  useEffect(() => {
    if (selected) dialog.current?.showModal();
  }, [id, !!selected]);

  const scrollToEventCard = useCallback((eventId: string) => {
    const el = document.querySelector<HTMLElement>(`[data-live-event-id="${eventId.replace(/"/g, "")}"]`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.add("mi-card-flash");
    setTimeout(() => el.classList.remove("mi-card-flash"), 2200);
  }, []);

  return (
    <div className="mi-live-page">
      <header>
        <div className="mi-live-hdr-row">
          <div>
            <p>● {formatIstDate(today)} · India Standard Time</p>
            <h1>
              Live &amp; Trending Now <span>Mission-control radar, live scorecards &amp; IST schedule</span>
            </h1>
          </div>
          <Link href="/match-centre" className="mi-live-mc-cta" data-testid="live-match-centre-cta">
            <Radio className="h-4 w-4" aria-hidden="true" />
            <span>Open Match Centre · Live Spider &amp; Scoreboard</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </header>

      {data && (
        <section className="mi-live-radar-hero" aria-label="Mission-Control Live Radar">
          {mounted ? (
            <Suspense fallback={<div className="mi-live-radar-skeleton">Loading live India radar…</div>}>
              <LazyLiveRadarMap
                events={data.events}
                today={today}
                mode="full"
                onSelectEventCard={scrollToEventCard}
              />
            </Suspense>
          ) : (
            <div className="mi-live-radar-skeleton">Initializing Mission-Control Live Radar…</div>
          )}
        </section>
      )}

      {data ? (
        <LiveBoard calendar={{ ...data, today }} controls={{ now, tracked, track, pick }} />
      ) : isError ? (
        <button onClick={() => refetch()}>Retry calendar</button>
      ) : (
        <p>Loading live events…</p>
      )}

      {selected && (
        <dialog className="mi-poll-dialog" ref={dialog} onClose={() => pick("")}>
          <form method="dialog">
            <button aria-label="Close fan poll">✕</button>
          </form>
          <FanPoll key={id} event={selected} />
          <a href="/funzone">All Funzone games →</a>
        </dialog>
      )}
    </div>
  );
}
