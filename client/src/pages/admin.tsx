import { useCallback, useEffect, useRef, useState } from "react";
import { Download, Loader2, LogOut, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";
import { Container } from "@/components/site";
import { API_BASE } from "@/lib/queryClient";
import { DESK_LIBRARY_IMAGES } from "@/data";
import { resolveNewsMedia } from "@/lib/news-media";
import { NewsEditorialCard } from "@/components/events/sport-editorial-card";
import { cn } from "@/lib/utils";
import { CITY_TIER_OPTIONS, formatCityTierLabel } from "@shared/india-cities";

type Field = { name: string; label: string; type: "text" | "textarea" | "date" | "number" | "select" | "datetime"; options?: string[]; required?: boolean; hint?: string };
type Table = { key: string; label: string; statuses: string[]; total: number; pending: number; content?: boolean; create?: Field[] | null; edit?: Field[] | null };
type Row = Record<string, string | number | null>;

// The raw token stays in memory only; verified sessions persist across
// page refreshes via an HttpOnly server session cookie.
let memToken = "";
const load = () => memToken;
const save = (t: string) => { memToken = t; };
const SESSION_HINT_KEY = "mi_admin_authed";
const hasSessionHint = () => {
  try { return sessionStorage.getItem(SESSION_HINT_KEY) === "1"; } catch { return false; }
};
const setSessionHint = (on: boolean) => {
  try {
    if (on) sessionStorage.setItem(SESSION_HINT_KEY, "1");
    else sessionStorage.removeItem(SESSION_HINT_KEY);
  } catch {}
};

const PRIVATE = new Set(["email", "phone", "whatsapp"]);
const ACTION: Record<string, string> = { approved: "Approve and publish", rejected: "Reject", introduced: "Mark introduced", resolved: "Mark resolved", published: "Publish", hidden: "Hide", settled: "Mark settled", given: "Mark given", final: "Mark final", live: "Mark live", postponed: "Mark postponed", scheduled: "Mark scheduled", open: "Reopen" };
const STATUS_CLS: Record<string, string> = { published: "bg-indgreen/15 text-indgreen", settled: "bg-indgreen/15 text-indgreen", given: "bg-indgreen/15 text-indgreen", final: "bg-indgreen/15 text-indgreen", live: "bg-saffron/15 text-saffron", scheduled: "bg-muted", hidden: "bg-muted", postponed: "bg-muted", pending: "bg-saffron/15 text-saffron", open: "bg-saffron/15 text-saffron", approved: "bg-indgreen/15 text-indgreen", introduced: "bg-indgreen/15 text-indgreen", resolved: "bg-indgreen/15 text-indgreen", rejected: "bg-[hsl(2_75%_55%/.15)] text-[hsl(2_75%_55%)]" };

function formatRelativeAgo(iso: string | null | undefined): string {
  if (!iso) return "scheduled (every 6h)";
  const ms = Date.parse(iso.includes(" ") && !iso.includes("T") ? iso.replace(" ", "T") + "Z" : iso);
  if (Number.isNaN(ms)) return iso;
  const mins = Math.max(0, Math.round((Date.now() - ms) / 60_000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min${mins === 1 ? "" : "s"} ago`;
  const hrs = Math.round(mins / 60);
  return `${hrs} hr${hrs === 1 ? "" : "s"} ago`;
}

function AutoSyncBanner({ api, onSynced }: { api: (url: string, init?: RequestInit) => Promise<Response>; onSynced: () => void }) {
  const [sync, setSync] = useState<any>(null);
  const [running, setRunning] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const loadStatus = useCallback(() => {
    api("/api/events/sync/status")
      .then((r) => r.json())
      .then((j) => setSync(j.autoSync ?? null))
      .catch(() => {});
  }, [api]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const runNow = async () => {
    setRunning(true);
    setNote(null);
    try {
      const r = await api("/api/admin/events/auto-sync", { method: "POST" });
      const j = await r.json();
      const ev = j.eventsSync ?? {};
      const nw = j.newsFetch ?? {};
      setNote(`Sync complete: ${ev.statusUpdated ?? 0} status updated, ${ev.inserted ?? 0} new events, ${nw.draftsQueued ?? nw.inserted ?? 0} news drafts staged.`);
      loadStatus();
      onSynced();
    } catch (e: any) {
      setNote(e?.message ?? "Sync failed.");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="mb-6 flex flex-col gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 sm:flex-row sm:items-center sm:justify-between" data-testid="admin-autosync-banner">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-2 rounded-full bg-emerald-500 px-2.5 py-0.5 text-xs font-extrabold text-slate-950">
            <span className="h-2 w-2 rounded-full bg-slate-950 animate-pulse" aria-hidden="true" />
            Auto-Sync Active
          </span>
          <span className="text-sm font-bold text-foreground">
            Last updated {formatRelativeAgo(sync?.lastRunAt)} · Schedule {sync?.cronSchedule ?? "0 */6 * * *"}
          </span>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Events auto-rollover live status &amp; upsert directly without approval. News stays in Pending Desk drafts ({sync?.pendingDraftsCount ?? "—"} awaiting review).
        </p>
        {note && <p className="mt-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-300">{note}</p>}
      </div>
      <button
        type="button"
        onClick={runNow}
        disabled={running}
        data-testid="admin-run-sync-now"
        className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-60"
      >
        {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
        {running ? "Syncing…" : "Run Sync Now"}
      </button>
    </div>
  );
}

export default function AdminPage() {
  const [token, setToken] = useState(load);
  const [authed, setAuthed] = useState<boolean>(() => Boolean(load()));
  const [checkingSession, setCheckingSession] = useState<boolean>(() => !load() && hasSessionHint());
  const [signingIn, setSigningIn] = useState(false);
  const [input, setInput] = useState("");
  const [tables, setTables] = useState<Table[] | null>(null);
  const [active, setActive] = useState("submissions");
  const [filter, setFilter] = useState("pending");
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const clearAuth = useCallback(() => {
    save("");
    setToken("");
    setAuthed(false);
    setSessionHint(false);
    setTables(null);
    setRows([]);
  }, []);

  const api = useCallback(async (url: string, init: RequestInit = {}, t = token) => {
    const r = await fetch(`${API_BASE}${url}`, {
      ...init,
      credentials: "include",
      headers: {
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(t ? { Authorization: `Bearer ${t}` } : {}),
        ...(init.headers as Record<string, string> | undefined),
      },
    });
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw Object.assign(new Error(j.message ?? `Error ${r.status}`), { status: r.status, ...(Array.isArray(j.errors) ? { errors: j.errors } : {}) }); }
    return r;
  }, [token]);

  useEffect(() => {
    if (authed) {
      setCheckingSession(false);
      return;
    }
    let cancelled = false;
    fetch(`${API_BASE}/api/admin/session`, { credentials: "include" })
      .then(r => (r.ok ? r.json() : { authed: false }))
      .then(j => {
        if (cancelled) return;
        if (j?.authed || j?.authenticated) {
          setSessionHint(true);
          setAuthed(true);
        } else {
          setSessionHint(false);
        }
      })
      .catch(() => {
        if (!cancelled) setSessionHint(false);
      })
      .finally(() => {
        if (!cancelled) setCheckingSession(false);
      });
    return () => { cancelled = true; };
  }, [authed]);

  const refresh = useCallback(async (t = token) => {
    if (!authed) return;
    setBusy(true); setErr(null);
    try {
      const o = await (await api("/api/admin/overview", {}, t)).json();
      setTables(o.tables);
      const tb = (o.tables as Table[]).find(x => x.key === active);
      const st = tb?.statuses.length ? filter : "";
      const l = await (await api(`/api/admin/${active}${st && st !== "all" ? `?status=${st}` : ""}`, {}, t)).json();
      setRows(l.rows ?? []);
    } catch (e: any) {
      setErr(e.message);
      if (e.status === 401 || e.status === 429) {
        clearAuth();
      }
    } finally { setBusy(false); }
  }, [api, active, filter, token, authed, clearAuth]);

  useEffect(() => { if (authed) refresh(); }, [authed, refresh]);

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = input.trim();
    if (!t) {
      setErr("Enter the admin token.");
      return;
    }
    setSigningIn(true);
    setErr(null);
    try {
      const r = await fetch(`${API_BASE}/api/admin/login`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: t }),
      });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        throw new Error(j.message ?? `Error ${r.status}`);
      }
      save(t);
      setToken(t);
      setSessionHint(true);
      setAuthed(true);
      setInput("");
    } catch (e: any) {
      clearAuth();
      setErr(e?.message ?? "Sign in failed.");
    } finally {
      setSigningIn(false);
    }
  };

  const signOut = async () => {
    setErr(null);
    clearAuth();
    await fetch(`${API_BASE}/api/admin/logout`, { method: "POST", credentials: "include" }).catch(() => {});
  };

  const tb = tables?.find(t => t.key === active);
  const setStatus = async (id: number, status: string) => { await api(`/api/admin/${active}/${id}/status`, { method: "POST", body: JSON.stringify({ status }) }); refresh(); };
  const remove = async (id: number) => { if (!window.confirm("Delete this entry permanently?")) return; await api(`/api/admin/${active}/${id}`, { method: "DELETE" }); refresh(); };
  const download = async (url: string, name: string) => {
    try { const b = await (await api(url)).blob(); const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = name; a.click(); URL.revokeObjectURL(a.href); } catch (e: any) { setErr(e.message); }
  };

  if (checkingSession) return (
    <Container className="grid min-h-[60vh] place-items-center py-16">
      <div className="flex items-center gap-2 text-sm font-bold text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />Checking admin session…
      </div>
    </Container>
  );

  if (!authed) return (
    <Container className="grid min-h-[60vh] place-items-center py-16">
      <form className="w-full max-w-sm rounded-xl border border-border bg-card p-6" onSubmit={signIn}>
        <p className="flex items-center gap-2 font-display text-2xl font-semibold"><ShieldCheck className="h-5 w-5 text-primary" />Admin</p>
        <p className="mt-1 text-sm text-muted-foreground">Review submissions before they go public. Enter the ADMIN_TOKEN set on the server.</p>
        <input type="password" autoComplete="current-password" value={input} onChange={e => setInput(e.target.value)} placeholder="Admin token" data-testid="admin-token"
          className="mt-4 h-11 w-full rounded-md border border-input bg-background px-3 outline-none focus:ring-2 focus:ring-primary" />
        {err && <p role="alert" className="mt-2 text-sm font-bold text-[hsl(2_75%_55%)]">{err}</p>}
        <button disabled={signingIn} className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-primary font-bold text-primary-foreground disabled:opacity-60" data-testid="admin-login">
          {signingIn && <Loader2 className="h-4 w-4 animate-spin" />}
          {signingIn ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </Container>
  );

  return (
    <Container className="py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 font-display text-3xl font-semibold"><ShieldCheck className="h-6 w-6 text-primary" />Moderation</h1>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => refresh()} className="inline-flex h-9 items-center gap-2 rounded-full border border-border px-4 text-sm font-bold hover:bg-muted">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}Refresh</button>
          <button onClick={() => download("/api/admin-backup", `momentum-india-${new Date().toISOString().slice(0, 10)}.db`)} className="inline-flex h-9 items-center gap-2 rounded-full border border-border px-4 text-sm font-bold hover:bg-muted"><Download className="h-4 w-4" />Database backup</button>
          <button onClick={signOut} className="inline-flex h-9 items-center gap-2 rounded-full border border-border px-4 text-sm font-bold hover:bg-muted"><LogOut className="h-4 w-4" />Sign out</button>
        </div>
      </div>
      {err && <p role="alert" className="mb-4 rounded-md bg-[hsl(2_75%_55%/.1)] p-3 text-sm font-bold text-[hsl(2_75%_55%)]">{err}</p>}

      <AutoSyncBanner api={api} onSynced={() => refresh()} />

      {/* Momentum India Desk: feed items are draft material only. Nothing
          publishes without a written body and an explicit approval here. */}
      <DeskPanel api={api} />

      {/* Community Tier-2 / Tier-3 Event Submissions Queue */}
      <EventSubmissionsQueue api={api} onPromoted={() => refresh()} />

      {/* Events Watcher (v1.3.44): approval alerts + unconfirmed signals.
          Alerts never change the public page until an admin approves them. */}
      <EventAlertsPanel api={api} />

      {/* Add / remove events (v1.4.27): hand-added verified events and
          deletions, with an audit trail. IDs are assigned by the server. */}
      <SourceHealth api={api}/>
      <EventsAdminPanel api={api} />

      {/* Data quality (v1.4.141, Phase 1): enum violations, verification
          split, field coverage and coordinate coverage for the verified
          directory — computed live from the same 566 rows /events serves. */}
      <DataQualityPanel api={api} />

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {(tables ?? []).map(t => (
          <button key={t.key} onClick={() => { setActive(t.key); setFilter(t.statuses[0] ?? "all"); }} data-testid={`admin-tab-${t.key}`}
            className={cn("rounded-lg border p-3 text-left transition", active === t.key ? "border-primary bg-primary/10" : "border-border bg-card hover:border-foreground/40")}>
            <p className="text-sm font-bold leading-tight">{t.label}</p>
            <p className="mt-1 text-xs text-muted-foreground">{t.total} total{t.statuses.length && !t.content ? <> · <b className={t.pending ? "text-orange-700 dark:text-saffron" : ""}>{t.pending} to review</b></> : t.content ? <> · you add these</> : null}</p>
          </button>
        ))}
      </div>

      {tb && (
        <div className="mt-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1">
              {[...tb.statuses, "all"].filter((v, i, a) => a.indexOf(v) === i && (tb.statuses.length || v === "all")).map(s => (
                <button key={s} onClick={() => setFilter(s)} className={cn("rounded-full px-3 py-1.5 text-sm font-bold capitalize", filter === s || (!tb.statuses.length && s === "all") ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground")}>{s}</button>
              ))}
            </div>
            <button onClick={() => download(`/api/admin/export/${tb.key}`, `${tb.key}.csv`)} className="inline-flex h-9 items-center gap-2 rounded-full border border-border px-4 text-sm font-bold hover:bg-muted"><Download className="h-4 w-4" />Export CSV</button>
          </div>
          {tb.create && <CreateForm key={tb.key} fields={tb.create} onSave={async body => { await api(`/api/admin/${tb.key}`, { method: "POST", body: JSON.stringify(body) }); refresh(); }} />}
          {tb.key === "live_medals" && <FeedPanel api={api} />}
          {rows.length === 0 ? <div className="mi-empty" role="status"><p>Nothing here yet.</p><span className="mi-empty--sub">New submissions for this table will appear here for review.</span></div> : (
            <ul className="space-y-3">
              {rows.map(r => (
                <li key={String(r.id)} className="rounded-lg border border-border bg-card p-4" data-testid={`admin-row-${r.id}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-mono text-xs text-muted-foreground">#{r.id} · {String(r.created ?? "")}</p>
                    {r.status != null && <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold capitalize", STATUS_CLS[String(r.status)] ?? "bg-muted")}>{r.status}</span>}
                  </div>
                  <dl className="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                    {Object.entries(r).filter(([k]) => !["id", "created", "status"].includes(k)).map(([k, v]) => (
                      <div key={k} className={cn("min-w-0", String(v ?? "").length > 60 && "sm:col-span-2")}><dt className="inline font-bold capitalize">{k.replace(/_/g, " ")}: </dt><dd className={cn("inline break-words", PRIVATE.has(k) && "font-mono")}>{v == null || v === "" ? "—" : String(v)}</dd></div>
                    ))}
                  </dl>
                  {tb.edit && <EditRow fields={tb.edit} row={r} onSave={async body => { await api(`/api/admin/${tb.key}/${r.id}`, { method: "PATCH", body: JSON.stringify(body) }); refresh(); }} />}
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-border pt-3">
                    {tb.statuses.filter(s => s !== r.status).map(s => (
                      <button key={s} onClick={() => setStatus(Number(r.id), s)} data-testid={`admin-${s}-${r.id}`} className={cn("rounded-full px-3 py-1.5 text-sm font-bold", ["approved", "introduced", "resolved", "published", "settled", "given", "final"].includes(s) ? "bg-indgreen text-white" : "border border-border hover:bg-muted")}>{ACTION[s] ?? `Move back to ${s}`}</button>
                    ))}
                    <button onClick={() => remove(Number(r.id))} className="ml-auto inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-bold text-[hsl(2_75%_55%)] hover:bg-muted"><Trash2 className="h-4 w-4" />Delete</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Container>
  );
}

function DeskPanel({ api }: { api: (url: string, init?: RequestInit) => Promise<Response> }) {
  const [drafts, setDrafts] = useState<any[]>([]);
  const [pending, setPending] = useState<any[]>([]);
  const [published, setPublished] = useState<any[]>([]);
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [customImageUrls, setCustomImageUrls] = useState<Record<string, string>>({});
  const [draftId, setDraftId] = useState<number | "">("");
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [dek, setDek] = useState("");
  const [body, setBody] = useState("");
  const [image, setImage] = useState("");
  const [imageType, setImageType] = useState<string>("");
  const [sourceName, setSourceName] = useState("");
  const [approved, setApproved] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [bulkMsg, setBulkMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [pullBusy, setPullBusy] = useState(false);
  const editorRef = useRef<HTMLDivElement>(null);

  const loadPending = useCallback(() => {
    api("/api/admin/desk-pending").then(r => r.json()).then(j => setPending(j.drafts ?? [])).catch(() => {});
    api("/api/admin/desk-drafts").then(r => r.json()).then(j => setDrafts(j.drafts ?? [])).catch(() => {});
    api("/api/admin/desk-published").then(r => r.json()).then(j => setPublished(j.articles ?? [])).catch(() => {});
  }, [api]);

  useEffect(() => {
    loadPending();
  }, [loadPending]);

  const fillDraftIntoEditor = (d: any) => {
    setDraftId(Number(d.id) || "");
    const t = String(d.title ?? "");
    setTitle(t);
    setSlug(
      String(d.slug || "") ||
      t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 120),
    );
    setDek(String(d.dek ?? d.summary ?? ""));
    let bodyText = String(d.body ?? "");
    if (!bodyText && d.paras) {
      try {
        const parsed = typeof d.paras === "string" ? JSON.parse(d.paras) : d.paras;
        if (Array.isArray(parsed)) bodyText = parsed.join("\n\n");
      } catch {}
    }
    setBody(bodyText);
    setImage(typeof d.image === "string" && (d.image.startsWith("/img/") || d.image.startsWith("https://")) ? d.image : "");
    setImageType(typeof d.image_type === "string" ? d.image_type : "");
    setSourceName(String(d.sources ?? d.source ?? ""));
    setMsg(null);
  };

  const pick = (id: number) => {
    const d = [...pending, ...drafts].find(x => Number(x.id) === id);
    if (!d) {
      setDraftId("");
      return;
    }
    fillDraftIntoEditor(d);
  };

  const quickEdit = (d: any) => {
    fillDraftIntoEditor(d);
    setApproved(true);
    editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const pullRssDrafts = async () => {
    setBulkMsg(null);
    setPullBusy(true);
    try {
      const r = await api("/api/admin/desk-refresh", { method: "POST" });
      const j = await r.json();
      setBulkMsg(`RSS sync checked ${j.checked ?? 0} feeds · staged ${j.inserted ?? 0} new pending drafts.`);
      loadPending();
    } catch (e: any) {
      setBulkMsg(e.message ?? "RSS refresh failed.");
    } finally {
      setPullBusy(false);
    }
  };

  const approveOne = async (d: any) => {
    const rawBody = String(d.body ?? "").trim();
    const lowerBody = rawBody.toLowerCase();
    if (
      String(d.reporting_mode ?? "") === "rss-draft" ||
      !rawBody ||
      lowerBody.includes("source draft wired from") ||
      lowerBody.includes("review facts and add desk reporting")
    ) {
      quickEdit(d);
      setMsg("RSS wire drafts cannot be published empty — replace placeholder text with original Desk reporting first.");
      return;
    }
    setBulkMsg(null);
    setBulkBusy(true);
    try {
      const r = await api("/api/admin/desk-publish", {
        method: "POST",
        body: JSON.stringify({
          id: d.id,
          slug: d.slug,
          title: d.title,
          dek: d.dek ?? "",
          body: d.body ?? "",
          image: d.image || undefined,
          source_name: d.sources ?? d.source ?? undefined,
          sport: d.sport ?? undefined,
          approved: true,
        }),
      });
      const j = await r.json();
      setBulkMsg(`Approved & published: /news/${j.slug ?? d.slug}`);
      loadPending();
    } catch (e: any) {
      setBulkMsg(e.message ?? "Approve failed.");
    } finally {
      setBulkBusy(false);
    }
  };

  const setArticleImage = async (d: any, nextImage: string | null, nextType: string) => {
    setBulkMsg(null);
    setBulkBusy(true);
    try {
      const r = await api("/api/admin/desk-article-action", {
        method: "POST",
        body: JSON.stringify({ id: d.id, slug: d.slug, action: "set-image", image: nextImage, image_type: nextType }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.message ?? "Could not update image");
      setBulkMsg(`Updated card media (${nextType}) for /news/${d.slug}`);
      loadPending();
    } catch (e: any) {
      setBulkMsg(e.message ?? "Image update failed.");
    } finally {
      setBulkBusy(false);
    }
  };

  const unpublishPublished = async (d: any) => {
    setBulkMsg(null);
    setBulkBusy(true);
    try {
      const r = await api("/api/admin/desk-article-action", {
        method: "POST",
        body: JSON.stringify({ id: d.id, slug: d.slug, action: "unpublish" }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.message ?? "Unpublish failed");
      setBulkMsg(`Unpublished /news/${d.slug} back to Pending Desk drafts.`);
      loadPending();
    } catch (e: any) {
      setBulkMsg(e.message ?? "Unpublish failed.");
    } finally {
      setBulkBusy(false);
    }
  };

  const deletePublished = async (d: any) => {
    setBulkMsg(null);
    setBulkBusy(true);
    try {
      const r = await api("/api/admin/desk-article-action", {
        method: "POST",
        body: JSON.stringify({ id: d.id, slug: d.slug, action: "delete" }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.message ?? "Delete failed");
      setBulkMsg(`Permanently deleted article /news/${d.slug}.`);
      loadPending();
    } catch (e: any) {
      setBulkMsg(e.message ?? "Delete failed.");
    } finally {
      setBulkBusy(false);
    }
  };

  const rejectOne = async (d: any) => {
    setBulkMsg(null);
    setBulkBusy(true);
    try {
      await api("/api/admin/desk-publish", {
        method: "POST",
        body: JSON.stringify({ id: d.id, slug: d.slug, action: "reject" }),
      });
      setBulkMsg(`Rejected draft: ${d.title}`);
      loadPending();
    } catch (e: any) {
      setBulkMsg(e.message ?? "Reject failed.");
    } finally {
      setBulkBusy(false);
    }
  };

  const toggleSelected = (slug: string) => setSelected(s => ({ ...s, [slug]: !s[slug] }));

  const publishSelected = async () => {
    const slugs = Object.keys(selected).filter(s => selected[s]);
    if (slugs.length === 0) { setBulkMsg("Tick at least one pending draft first."); return; }
    setBulkMsg(null);
    setBulkBusy(true);
    try {
      const r = await api("/api/admin/desk-publish-bulk", {
        method: "POST",
        body: JSON.stringify({ slugs, approved: true }),
      });
      const j = await r.json();
      const parts: string[] = [];
      if (j.published?.length) parts.push(`Published ${j.published.length}: ${j.published.join(", ")}`);
      if (j.rejected?.length) parts.push(`Held back ${j.rejected.length}: ${j.rejected.map((x: any) => `${x.slug} — ${x.reason}`).join("; ")}`);
      setBulkMsg(parts.join(" ") || "Nothing published.");
      setSelected({});
      loadPending();
    } catch (e: any) { setBulkMsg(e.message); } finally { setBulkBusy(false); }
  };

  const publish = async () => {
    setMsg(null);
    if (!body.trim() || !approved) { setMsg("Write a body and tick the approval box before publishing."); return; }
    setBusy(true);
    try {
      const r = await api("/api/admin/desk-publish", {
        method: "POST",
        body: JSON.stringify({
          id: draftId === "" ? undefined : draftId,
          draftId: draftId === "" ? undefined : draftId,
          title,
          slug,
          dek,
          body,
          image: imageType === "editorial" ? undefined : image || undefined,
          image_type: imageType || (image ? "photo" : undefined),
          source_name: sourceName || undefined,
          approved: true,
        }),
      });
      const j = await r.json();
      setMsg(`Published: /news/${j.slug}`);
      setDraftId(""); setTitle(""); setSlug(""); setDek(""); setBody(""); setApproved(false); setImage(""); setImageType(""); setSourceName("");
      loadPending();
    } catch (e: any) { setMsg(e.message); } finally { setBusy(false); }
  };

  return (
    <section className="mb-8 rounded-xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold">Momentum India Desk — draft inbox</h2>
          <p className="mt-1 text-sm text-muted-foreground">Automated RSS news arrives as pending drafts below and never goes live until reviewed. Quick-edit, approve &amp; publish, or reject in one click.</p>
        </div>
        <button
          type="button"
          onClick={pullRssDrafts}
          disabled={pullBusy}
          data-testid="desk-pull-rss"
          className="h-9 rounded-full border border-border bg-background px-4 text-xs font-bold hover:bg-muted disabled:opacity-60"
        >
          {pullBusy ? "Pulling RSS feeds…" : "Pull fresh RSS drafts"}
        </button>
      </div>

      {/* Pending Desk drafts pushed in for approval — bulk publish. */}
      <div className="mt-5 border-t border-border pt-4">
        <h3 className="text-sm font-bold">Pending Desk drafts ({pending.length})</h3>
        {pending.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No drafts awaiting approval. Click &ldquo;Pull fresh RSS drafts&rdquo; or write one below.</p>
        ) : (
          <>
            <ul className="mt-3 space-y-3">
              {pending.map(d => {
                const media = resolveNewsMedia(d);
                const key = String(d.id ?? d.slug);
                return (
                <li key={d.slug} data-testid={`pending-draft-${d.slug}`} className="flex flex-col gap-3 rounded-lg border border-border p-3">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <input type="checkbox" checked={!!selected[d.slug]} onChange={() => toggleSelected(d.slug)} data-testid={`pending-select-${d.slug}`} className="mt-1 h-4 w-4 shrink-0" aria-label={`Select ${d.title}`} />
                      <div className="h-16 w-28 shrink-0 overflow-hidden rounded-md bg-[#0A0F1D]">
                        {media.mode === "photo" && media.src ? (
                          <img src={media.src} alt="" loading="lazy" className="h-full w-full object-cover object-[50%_20%]" />
                        ) : (
                          <NewsEditorialCard categoryBadge={media.categoryBadge} sport={media.sport} compact />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                          {(Array.isArray(d.matchedTags) && d.matchedTags.length > 0 ? d.matchedTags : [d.sport]).filter(Boolean).map((tag: string) => (
                            <span key={tag} className="rounded bg-muted px-1.5 py-0.5 text-foreground">{tag}</span>
                          ))}
                          {(d.sources ?? d.source) && <span>{String(d.sources ?? d.source)}</span>}
                        </div>
                        <p className="mt-0.5 font-bold leading-snug">{d.title}</p>
                        <p className="mt-0.5 font-mono text-xs text-muted-foreground">/news/{d.slug}</p>
                        {d.dek && <p className="mt-1 text-sm text-muted-foreground line-clamp-2">{d.dek}</p>}
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => quickEdit(d)}
                        disabled={bulkBusy}
                        data-testid={`pending-edit-${d.slug}`}
                        className="h-8 rounded-full border border-border px-3 text-xs font-bold hover:bg-muted disabled:opacity-60"
                      >
                        Quick edit
                      </button>
                      <button
                        type="button"
                        onClick={() => approveOne(d)}
                        disabled={bulkBusy}
                        data-testid={`pending-approve-${d.slug}`}
                        className="h-8 rounded-full bg-indgreen px-3 text-xs font-bold text-white hover:brightness-110 disabled:opacity-60"
                      >
                        Approve &amp; Publish
                      </button>
                      <button
                        type="button"
                        onClick={() => rejectOne(d)}
                        disabled={bulkBusy}
                        data-testid={`pending-reject-${d.slug}`}
                        className="h-8 rounded-full border border-border px-3 text-xs font-bold text-[hsl(2_75%_55%)] hover:bg-muted disabled:opacity-60"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-2 text-[11px]">
                    <span className="font-bold text-muted-foreground">Image Control:</span>
                    {media.matchedAthletePhoto && (
                      <button type="button" onClick={() => setArticleImage(d, media.matchedAthletePhoto, "photo")} disabled={bulkBusy} className="rounded-full border border-sky-400/40 bg-sky-500/10 px-2.5 py-0.5 font-bold text-sky-400 hover:bg-sky-500/20">
                        Athlete: {media.matchedAthleteName}
                      </button>
                    )}
                    {media.sportPhoto && (
                      <button type="button" onClick={() => setArticleImage(d, media.sportPhoto, "photo")} disabled={bulkBusy} className="rounded-full border border-emerald-400/40 bg-emerald-500/10 px-2.5 py-0.5 font-bold text-emerald-400 hover:bg-emerald-500/20">
                        Sport: {media.sport}
                      </button>
                    )}
                    <button type="button" onClick={() => setArticleImage(d, null, "editorial")} disabled={bulkBusy} className="rounded-full border border-orange-400/40 bg-orange-500/10 px-2.5 py-0.5 font-bold text-orange-400 hover:bg-orange-500/20">
                      Editorial Card
                    </button>
                    <div className="flex items-center gap-1">
                      <input
                        type="url"
                        value={customImageUrls[key] ?? ""}
                        onChange={(e) => setCustomImageUrls(prev => ({ ...prev, [key]: e.target.value }))}
                        placeholder="Custom /img/ or https:// URL"
                        className="h-7 w-44 rounded-md border border-input bg-background px-2 text-xs"
                      />
                      <button type="button" onClick={() => { const u = (customImageUrls[key] ?? "").trim(); if (u) setArticleImage(d, u, "photo"); }} disabled={bulkBusy} className="h-7 rounded-md border border-border px-2 font-bold hover:bg-muted">
                        Set URL
                      </button>
                    </div>
                  </div>
                </li>
                );
              })}
            </ul>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button onClick={publishSelected} disabled={bulkBusy} data-testid="bulk-publish" className="h-10 rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground disabled:opacity-60">Publish selected</button>
              <button onClick={() => setSelected(Object.fromEntries(pending.map(d => [d.slug, true])))} className="text-sm font-bold text-primary hover:underline">Select all</button>
              <button onClick={() => setSelected({})} className="text-sm font-bold text-muted-foreground hover:underline">Clear</button>
            </div>
          </>
        )}
        {bulkMsg && <p className="mt-2 text-sm font-bold" data-testid="bulk-message">{bulkMsg}</p>}
      </div>

      {/* Published Articles Manager — 1-click Unpublish, Delete & Image Control */}
      <div className="mt-6 border-t border-border pt-4" data-testid="desk-published-manager">
        <h3 className="text-sm font-bold">Published Articles ({published.length})</h3>
        {published.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No live database articles published yet.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {published.map((d) => {
              const media = resolveNewsMedia(d);
              const key = `pub-${d.id ?? d.slug}`;
              return (
                <li key={key} className="flex flex-col gap-3 rounded-lg border border-border p-3">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                    <div className="h-16 w-28 shrink-0 overflow-hidden rounded-md bg-[#0A0F1D]">
                      {media.mode === "photo" && media.src ? (
                        <img src={media.src} alt="" loading="lazy" className="h-full w-full object-cover object-[50%_20%]" />
                      ) : (
                        <NewsEditorialCard categoryBadge={media.categoryBadge} sport={media.sport} compact />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold leading-snug">{d.title}</p>
                      <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                        /news/{d.slug} · {d.bodyLength ?? 0} chars
                      </p>
                      {d.dek && <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{d.dek}</p>}
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => unpublishPublished(d)}
                        disabled={bulkBusy}
                        className="h-8 rounded-full border border-border px-3 text-xs font-bold hover:bg-muted disabled:opacity-60"
                      >
                        Unpublish
                      </button>
                      <button
                        type="button"
                        onClick={() => deletePublished(d)}
                        disabled={bulkBusy}
                        className="inline-flex h-8 items-center gap-1 rounded-full border border-red-500/40 bg-red-500/10 px-3 text-xs font-bold text-red-400 hover:bg-red-500/20 disabled:opacity-60"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-2 text-[11px]">
                    <span className="font-bold text-muted-foreground">Image Control:</span>
                    {media.matchedAthletePhoto && (
                      <button type="button" onClick={() => setArticleImage(d, media.matchedAthletePhoto, "photo")} disabled={bulkBusy} className="rounded-full border border-sky-400/40 bg-sky-500/10 px-2.5 py-0.5 font-bold text-sky-400 hover:bg-sky-500/20">
                        Athlete: {media.matchedAthleteName}
                      </button>
                    )}
                    {media.sportPhoto && (
                      <button type="button" onClick={() => setArticleImage(d, media.sportPhoto, "photo")} disabled={bulkBusy} className="rounded-full border border-emerald-400/40 bg-emerald-500/10 px-2.5 py-0.5 font-bold text-emerald-400 hover:bg-emerald-500/20">
                        Sport: {media.sport}
                      </button>
                    )}
                    <button type="button" onClick={() => setArticleImage(d, null, "editorial")} disabled={bulkBusy} className="rounded-full border border-orange-400/40 bg-orange-500/10 px-2.5 py-0.5 font-bold text-orange-400 hover:bg-orange-500/20">
                      Editorial Card
                    </button>
                    <div className="flex items-center gap-1">
                      <input
                        type="url"
                        value={customImageUrls[key] ?? ""}
                        onChange={(e) => setCustomImageUrls(prev => ({ ...prev, [key]: e.target.value }))}
                        placeholder="Custom /img/ or https:// URL"
                        className="h-7 w-44 rounded-md border border-input bg-background px-2 text-xs"
                      />
                      <button type="button" onClick={() => { const u = (customImageUrls[key] ?? "").trim(); if (u) setArticleImage(d, u, "photo"); }} disabled={bulkBusy} className="h-7 rounded-md border border-border px-2 font-bold hover:bg-muted">
                        Set URL
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div ref={editorRef}>
        <label className="mt-5 block text-sm font-bold">Draft material
          <select className={inp} value={draftId} onChange={e => pick(Number(e.target.value))}>
            <option value="">Write a Desk article without a draft…</option>
            {[...pending, ...drafts.filter(x => !pending.some(p => p.id === x.id))].map(d => (
              <option key={d.id} value={d.id}>
                [{d.status ?? "draft"}] {d.sport ? `${d.sport} · ` : ""}{d.title}
              </option>
            ))}
          </select>
        </label>
      {draftId !== "" && drafts.find(x => x.id === draftId)?.summary && (
        <p className="mt-2 rounded-md bg-muted p-3 text-sm text-muted-foreground">Draft summary (do not copy): {drafts.find(x => x.id === draftId).summary}</p>
      )}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-bold">Title<input className={inp} value={title} onChange={e => setTitle(e.target.value)} /></label>
        <label className="text-sm font-bold">Slug<input className={inp} value={slug} onChange={e => setSlug(e.target.value)} /></label>
        <label className="text-sm font-bold sm:col-span-2">Dek / summary<textarea className={cn(inp, "h-20 py-2")} value={dek} onChange={e => setDek(e.target.value)} /></label>
        <label className="text-sm font-bold sm:col-span-2">Body — your own words<textarea className={cn(inp, "h-40 py-2")} value={body} onChange={e => setBody(e.target.value)} /></label>
        <label className="text-sm font-bold">Image — library, athlete match, editorial card, or custom URL
          <select className={inp} value={image} onChange={e => { setImage(e.target.value); setImageType(e.target.value ? "photo" : ""); }} data-testid="desk-image-picker">
            <option value="">Auto-resolve (Athlete → Governance Editorial → Sport)</option>
            {DESK_LIBRARY_IMAGES.map(img => <option key={img.value} value={img.value}>{img.label} ({img.value})</option>)}
          </select>
          <input
            type="text"
            className={cn(inp, "mt-2")}
            value={imageType === "editorial" ? "" : image}
            onChange={(e) => { setImage(e.target.value); setImageType(e.target.value ? "photo" : ""); }}
            placeholder="Or paste custom /img/... or https://... URL"
          />
        </label>
        <div className="flex flex-col justify-between gap-2">
          {(() => {
            const previewMedia = resolveNewsMedia({ title, slug, dek, body, image: image || null, image_type: imageType || null });
            return (
              <>
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {previewMedia.matchedAthletePhoto && (
                    <button type="button" onClick={() => { setImage(previewMedia.matchedAthletePhoto!); setImageType("photo"); }} className="rounded-full border border-sky-400/40 bg-sky-500/10 px-2.5 py-0.5 font-bold text-sky-400">
                      (a) {previewMedia.matchedAthleteName}
                    </button>
                  )}
                  {previewMedia.sportPhoto && (
                    <button type="button" onClick={() => { setImage(previewMedia.sportPhoto!); setImageType("photo"); }} className="rounded-full border border-emerald-400/40 bg-emerald-500/10 px-2.5 py-0.5 font-bold text-emerald-400">
                      (b) {previewMedia.sport}
                    </button>
                  )}
                  <button type="button" onClick={() => { setImage(""); setImageType("editorial"); }} className="rounded-full border border-orange-400/40 bg-orange-500/10 px-2.5 py-0.5 font-bold text-orange-400">
                    (c) Editorial Card
                  </button>
                </div>
                <div className="h-20 w-36 overflow-hidden rounded-md bg-[#0A0F1D]">
                  {previewMedia.mode === "photo" && previewMedia.src ? (
                    <img src={previewMedia.src} alt="Selected article preview" loading="lazy" className="h-full w-full object-cover object-[50%_20%]" />
                  ) : (
                    <NewsEditorialCard categoryBadge={previewMedia.categoryBadge} sport={previewMedia.sport} compact />
                  )}
                </div>
              </>
            );
          })()}
        </div>
        <label className="text-sm font-bold">Source publisher (plain text only)<input className={inp} value={sourceName} onChange={e => setSourceName(e.target.value)} /></label>
      </div>
      <label className="mt-3 flex items-center gap-2 text-sm font-bold">
        <input type="checkbox" checked={approved} onChange={e => setApproved(e.target.checked)} /> I approve this written body for publication
      </label>
      <button onClick={publish} disabled={busy} className="mt-4 h-10 rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground disabled:opacity-60">Publish to the Desk wire</button>
      {msg && <p className="mt-2 text-sm font-bold">{msg}</p>}
      </div>
    </section>
  );
}

const inp = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-primary";

/* ---------- Events Watcher alerts inbox (v1.3.44) ----------
   Dark, mobile-first inbox. One alert per card, old and new values stacked
   (no sideways scrolling), Approve/Dismiss reachable on a phone. Signals
   are a separate, quieter list: no badge, no approve button. */
const ALERT_TYPE_LABEL: Record<string, string> = {
  new_event: "New event", date_change: "Date change", venue_change: "Venue change",
  fee_change: "Fee change", postponement: "Postponement", cancellation: "Cancellation",
  removal: "Removal", source_dead: "Source dead",
};
const FIELD_LABEL: Record<string, string> = {
  start_date: "Start date", end_date: "End date", venue: "Venue", city: "City",
  state_or_union_territory: "State / UT", event_status: "Status",
  price_or_registration_fee: "Registration fee", registration_deadline: "Registration deadline",
  new_event: "New event",
};
const TYPE_CHIP: Record<string, string> = {
  new_event: "bg-sky-500/20 text-sky-300", date_change: "bg-amber-500/20 text-amber-300",
  venue_change: "bg-violet-500/20 text-violet-300", fee_change: "bg-emerald-500/20 text-emerald-300",
  postponement: "bg-orange-500/20 text-orange-300", cancellation: "bg-red-500/20 text-red-300",
  removal: "bg-red-500/20 text-red-300", source_dead: "bg-zinc-500/20 text-zinc-300",
};

function EventAlertsPanel({ api }: { api: (url: string, init?: RequestInit) => Promise<Response> }) {
  const [alerts, setAlerts] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [signals, setSignals] = useState<any[]>([]);
  const [degraded, setDegraded] = useState<any[]>([]);
  const [watcher, setWatcher] = useState<any>(null);
  const [audit, setAudit] = useState<any[]>([]);
  const [status, setStatus] = useState("pending");
  const [typeF, setTypeF] = useState("all");
  const [confF, setConfF] = useState("all");
  const [evF, setEvF] = useState("all");
  const [expanded, setExpanded] = useState<number | null>(null);
  const [selected, setSelected] = useState<Record<number, string[]>>({});
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<"alerts" | "signals" | "sources" | "audit">("alerts");

  const load = useCallback(async () => {
    try {
      const qs = new URLSearchParams({ status });
      if (typeF !== "all") qs.set("alert_type", typeF);
      if (confF !== "all") qs.set("confidence", confF);
      if (evF !== "all") qs.set("evidence_status", evF);
      const [a, c, s, h, w, au] = await Promise.all([
        api(`/api/admin/event-alerts?${qs}`).then(r => r.json()),
        api("/api/admin/event-alerts/count").then(r => r.json()),
        api("/api/admin/event-signals?status=open").then(r => r.json()),
        api("/api/admin/event-source-health?state=degraded").then(r => r.json()),
        api("/api/events/sync/status").then(r => r.json()),
        api("/api/admin/audit-logs?limit=100").then(r => r.json()),
      ]);
      setAlerts(a.alerts ?? []); setTotal(a.total ?? 0);
      setPendingCount(c.pending ?? 0);
      setSignals(s.signals ?? []);
      setDegraded(h.sources ?? []);
      setWatcher(w.watcher ?? null);
      setAudit((au.logs ?? []).filter((l: any) => String(l.action ?? "").includes("event_alert")));
    } catch { /* inbox stays empty rather than breaking the admin page */ }
  }, [api, status, typeF, confF, evF]);

  useEffect(() => { load(); }, [load]);

  const filterActive = typeF !== "all" || confF !== "all" || evF !== "all" || status !== "pending";
  const decide = async (id: number, kind: "approve" | "dismiss") => {
    setMsg(null); setBusy(true);
    try {
      const body: any = kind === "approve"
        ? { approved: true, ...(selected[id]?.length ? { fields: selected[id] } : {}), ...(note ? { note } : {}) }
        : { ...(note ? { note } : {}) };
      await api(`/api/admin/event-alerts/${id}/${kind}`, { method: "POST", body: JSON.stringify(body) });
      setMsg(kind === "approve" ? "Approved — the public event record was updated." : "Dismissed — no event record was changed.");
      setExpanded(null); setNote(""); setSelected({});
      load();
    } catch (e: any) { setMsg(e.message); } finally { setBusy(false); }
  };
  const runWatcher = async () => {
    setMsg(null); setBusy(true);
    try {
      const j = await (await api("/api/admin/event-watcher/run", { method: "POST" })).json();
      setMsg(`Watcher run finished: ${j.summary?.alertsCreated ?? 0} alerts created, ${j.summary?.signalsCreated ?? 0} signals, ${j.summary?.sourcesChecked ?? 0} sources checked.`);
      load();
    } catch (e: any) { setMsg(e.message); } finally { setBusy(false); }
  };
  const changesOf = (a: any): any[] => { try { return JSON.parse(a.changes_json || "[]"); } catch { return []; } };

  return (
    <section className="mb-8 rounded-xl bg-zinc-950 p-5 text-zinc-100" data-testid="event-alerts-inbox">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-xl font-semibold">Event alerts
          {pendingCount > 0 && <span className="rounded-full bg-red-500 px-2 py-0.5 text-xs font-bold text-white" data-testid="event-alerts-badge">{pendingCount} unread</span>}
        </h2>
        <button onClick={runWatcher} disabled={busy} className="h-9 rounded-full border border-zinc-700 px-4 text-sm font-bold hover:bg-zinc-800 disabled:opacity-60">Run watcher now</button>
      </div>
      <p className="mt-1 text-sm text-zinc-400">
        {filterActive
          ? `${total} of ${pendingCount} awaiting review`
          : `${pendingCount} awaiting review`}
        {watcher?.finishedAt ? <> · Last weekly run {new Date((Number(watcher.finishedAt) ?? 0) || 0).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST — {watcher.sourcesChecked} sources checked, {watcher.degradedSources?.length ?? 0} degraded, {watcher.alertsCreated} alerts, {watcher.signalsCreated} signals{watcher.alertsHeldOverCap ? `, ${watcher.alertsHeldOverCap} held over the per-run cap` : ""}{watcher.error ? ` · run error: ${watcher.error}` : ""}</>
          : " · The watcher runs every Monday at 06:00 IST."}
      </p>
      {msg && <p className="mt-2 text-sm font-bold text-emerald-300">{msg}</p>}

      <div className="mt-4 flex flex-wrap gap-1">
        {(["alerts", "signals", "sources", "audit"] as const).map(v => (
          <button key={v} onClick={() => setView(v)} className={cn("rounded-full px-3 py-1.5 text-sm font-bold capitalize", view === v ? "bg-zinc-100 text-zinc-950" : "text-zinc-400 hover:text-zinc-100")}>
            {v === "alerts" ? "Alerts" : v === "signals" ? `Unconfirmed signals (${signals.length})` : v === "sources" ? `Sources${degraded.length ? ` (${degraded.length} degraded)` : ""}` : "Audit trail"}
          </button>
        ))}
      </div>

      {view === "alerts" && (
        <>
          <div className="mt-3 flex flex-wrap gap-2">
            <select value={status} onChange={e => setStatus(e.target.value)} className="h-9 rounded-md border border-zinc-700 bg-zinc-900 px-2 text-sm" aria-label="Alert status">
              {["pending", "approved", "dismissed", "expired", "all"].map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <select value={typeF} onChange={e => setTypeF(e.target.value)} className="h-9 rounded-md border border-zinc-700 bg-zinc-900 px-2 text-sm" aria-label="Alert type">
              <option value="all">All types</option>
              {Object.entries(ALERT_TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <select value={confF} onChange={e => setConfF(e.target.value)} className="h-9 rounded-md border border-zinc-700 bg-zinc-900 px-2 text-sm" aria-label="Confidence">
              <option value="all">Any confidence</option>
              {["high", "medium", "low"].map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <select value={evF} onChange={e => setEvF(e.target.value)} className="h-9 rounded-md border border-zinc-700 bg-zinc-900 px-2 text-sm" aria-label="Evidence">
              <option value="all">Any evidence</option>
              <option value="CROSS-VERIFIED">CROSS-VERIFIED</option>
              <option value="CONFIRMED">CONFIRMED</option>
            </select>
            <button onClick={load} className="h-9 rounded-full border border-zinc-700 px-4 text-sm font-bold hover:bg-zinc-800">Refresh</button>
          </div>

          {alerts.length === 0 ? (
            <p className="mt-4 rounded-lg border border-dashed border-zinc-700 p-8 text-center text-zinc-400">No alerts here. The watcher only writes when a change is confirmed on re-fetch and corroborated — a quiet week is a quiet inbox.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {alerts.map(a => {
                const changes = changesOf(a);
                const open = expanded === a.id;
                const sel = selected[a.id] ?? changes.map((c: any) => c.field_name);
                return (
                  <li key={a.id} className="rounded-lg border border-zinc-800 bg-zinc-900 p-4" data-testid={`event-alert-${a.id}`}>
                    <button className="block w-full text-left" onClick={() => setExpanded(open ? null : a.id)}>
                      <span className="flex flex-wrap items-center gap-2">
                        <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold", TYPE_CHIP[a.alert_type] ?? "bg-zinc-500/20 text-zinc-300")}>{ALERT_TYPE_LABEL[a.alert_type] ?? a.alert_type}</span>
                        <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-xs font-bold text-zinc-300">{a.evidence_status ?? "—"}</span>
                        <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-xs font-bold text-zinc-300">{a.confidence} confidence</span>
                        {a.status !== "pending" && <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-xs font-bold capitalize text-zinc-300">{a.status}{a.reviewed_by ? ` · ${a.reviewed_by}` : ""}</span>}
                      </span>
                      <span className="mt-2 block font-bold leading-snug">{a.event_name ?? a.new_value ?? "New event"}</span>
                      <span className="mt-1 block text-sm text-zinc-400">{changes.length} field{changes.length === 1 ? "" : "s"} grouped · source checked {a.source_checked_at ? new Date((Number(a.source_checked_at) ?? 0) || 0).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : "—"} IST</span>
                    </button>
                    {open && (
                      <div className="mt-3 border-t border-zinc-800 pt-3">
                        <div className="space-y-3">
                          {changes.map((c: any, i: number) => (
                            <div key={i} className="rounded-md bg-zinc-950 p-3">
                              <div className="flex items-center gap-2">
                                {a.status === "pending" && changes.length > 1 && (
                                  <input type="checkbox" checked={sel.includes(c.field_name)} aria-label={`Approve ${FIELD_LABEL[c.field_name] ?? c.field_name}`}
                                    onChange={e => setSelected({ ...selected, [a.id]: e.target.checked ? [...sel, c.field_name] : sel.filter((f: string) => f !== c.field_name) })} />
                                )}
                                <p className="text-sm font-bold">{FIELD_LABEL[c.field_name] ?? c.field_name}</p>
                              </div>
                              <p className="mt-1 text-sm"><span className="text-zinc-500">Was: </span><span className="line-through decoration-red-400">{c.old_value ?? "—"}</span></p>
                              <p className="text-sm"><span className="text-zinc-500">Now: </span><span className="font-bold text-emerald-300">{c.new_value ?? "—"}</span></p>
                            </div>
                          ))}
                        </div>
                        {a.evidence && <p className="mt-3 text-sm text-zinc-400">{a.evidence}</p>}
                        <div className="mt-2 space-y-1 text-sm">
                          {a.source_url && <p>Official source: <a className="break-all text-sky-300 underline" href={a.source_url} target="_blank" rel="noreferrer">{a.source_url}</a></p>}
                          {a.corroborating_source_url && <p>Corroborating source: <a className="break-all text-sky-300 underline" href={a.corroborating_source_url} target="_blank" rel="noreferrer">{a.corroborating_source_url}</a></p>}
                          {a.confirmed_on_refetch_at && <p className="text-zinc-400">Confirmed on re-fetch: {new Date((Number(a.confirmed_on_refetch_at) ?? 0) || 0).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST</p>}
                          {a.audit_log_id && <p className="text-zinc-400">Audit log entry #{a.audit_log_id}{a.reviewed_at ? ` · reviewed ${new Date((Number(a.reviewed_at) ?? 0) || 0).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST` : ""}</p>}
                          {a.review_note && <p className="text-zinc-400">Review note: {a.review_note}</p>}
                        </div>
                        {a.status === "pending" && (
                          <>
                            <label className="mt-3 block text-sm font-bold text-zinc-300">Note (optional)
                              <input className="mt-1 h-10 w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 text-sm text-zinc-100 outline-none focus:ring-2 focus:ring-sky-400" value={note} onChange={e => setNote(e.target.value)} placeholder="Why you approved or dismissed this" />
                            </label>
                            <div className="mt-3 flex flex-wrap gap-2">
                              <button onClick={() => decide(a.id, "approve")} disabled={busy || sel.length === 0} className="h-10 rounded-full bg-emerald-500 px-5 text-sm font-bold text-zinc-950 disabled:opacity-60">
                                Approve{sel.length > 0 && sel.length < changes.length ? ` selected (${sel.length})` : ""}
                              </button>
                              <button onClick={() => decide(a.id, "dismiss")} disabled={busy} className="h-10 rounded-full border border-zinc-600 px-5 text-sm font-bold hover:bg-zinc-800 disabled:opacity-60">Dismiss</button>
                            </div>
                            {changes.length > 1 && <p className="mt-2 text-xs text-zinc-500">Tick individual fields to approve only some of them; the rest are recorded as dismissed so the watcher will not re-raise the same change.</p>}
                          </>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {view === "signals" && (
        <div className="mt-4">
          <p className="rounded-md bg-zinc-900 p-3 text-sm text-zinc-400">These are uncorroborated — a news mention, an encyclopaedia edit, a lone listing. They do not notify, do not add to the unread count, and cannot be approved. The watcher re-checks them every week; if a second source backs one up, it is promoted to an approval alert.</p>
          {signals.length === 0 ? <p className="mt-4 rounded-lg border border-dashed border-zinc-700 p-8 text-center text-zinc-400">No open signals.</p> : (
            <ul className="mt-4 space-y-3">
              {signals.map(s => (
                <li key={s.id} className="rounded-lg border border-zinc-800 bg-zinc-900 p-4 text-sm">
                  <p className="font-bold">{s.event_name ?? s.proposed_value ?? "Unmatched lead"}</p>
                  <p className="mt-1 text-zinc-400">{s.field_name ? `${FIELD_LABEL[s.field_name] ?? s.field_name}: ` : ""}{s.proposed_value ?? "—"}</p>
                  {s.evidence && <p className="mt-1 text-zinc-400">{s.evidence}</p>}
                  {s.source_url && <p className="mt-1"><a className="break-all text-sky-300 underline" href={s.source_url} target="_blank" rel="noreferrer">{s.source_url}</a></p>}
                  <p className="mt-1 text-xs text-zinc-500">Seen on {s.check_count} run{s.check_count === 1 ? "" : "s"} · first run {s.first_seen_run}, last run {s.last_seen_run} · expires after 4 runs unpromoted</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {view === "sources" && (
        <div className="mt-4">
          <p className="rounded-md bg-zinc-900 p-3 text-sm text-zinc-400">A source that fails three times in a row is marked degraded: the watcher stops alerting on it and stays quiet until a clean fetch — or a corrected link — recovers it. An empty or unreadable page is never treated as proof an event was removed.</p>
          {degraded.length === 0 ? <p className="mt-4 rounded-lg border border-dashed border-zinc-700 p-8 text-center text-zinc-400">No degraded sources. Sources that fail once or twice recover on their own; only repeated failures land here.</p> : (
            <ul className="mt-4 space-y-3">
              {degraded.map((d: any) => (
                <li key={d.source_url} className="rounded-lg border border-zinc-800 bg-zinc-900 p-4 text-sm">
                  <p className="break-all font-bold">{d.source_url}</p>
                  <p className="mt-1 text-zinc-400">{d.consecutive_failures} consecutive failures · last checked {d.last_checked_at ? new Date((Number(d.last_checked_at) ?? 0) || 0).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : "—"} IST</p>
                  {d.last_error && <p className="mt-1 text-zinc-500">{d.last_error}</p>}
                  <button onClick={async () => { await api(`/api/admin/event-source-health/${encodeURIComponent(d.source_url)}/clear`, { method: "POST" }); load(); }} className="mt-2 h-9 rounded-full border border-zinc-600 px-4 text-sm font-bold hover:bg-zinc-800">Mark link fixed — check again next run</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {view === "audit" && (
        <div className="mt-4">
          <p className="rounded-md bg-zinc-900 p-3 text-sm text-zinc-400">Every approval and dismissal is written to the audit log with who decided, when, and the old and new values. The full log is also available at /api/admin/audit-logs.</p>
          {audit.length === 0 ? <p className="mt-4 rounded-lg border border-dashed border-zinc-700 p-8 text-center text-zinc-400">No watcher decisions recorded yet.</p> : (
            <ul className="mt-4 space-y-2 text-sm">
              {audit.slice(0, 20).map((l: any) => (
                <li key={l.id} className="rounded-md bg-zinc-900 p-3">
                  <p><b>{l.action}</b> · {l.actor} · {l.created_at ? new Date((Number(l.created_at) ?? 0) || 0).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : ""} IST</p>
                  {l.details && <p className="mt-1 text-zinc-400">{l.details}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

/* ---------- Add / remove events (v1.4.27) ----------
   The form adds one verified event at a time; the server assigns the
   next free v- ID (never hand-typed) and only accepts CROSS-VERIFIED /
   CONFIRMED, so a hand-added row always renders on /events — the trap
   the 68 seed rows fall into (verified but no v- ID, so invisible in
   the directory) cannot be created here. Delete is two clicks and is
   written to the audit log with a snapshot of the deleted event. */
const EVENT_DEFAULTS: Record<string, string> = {
  verification_status: "CROSS-VERIFIED", date_status: "CONFIRMED", date_precision: "EXACT",
  event_status: "UPCOMING", follow_or_participate: "follow", competition_level: "National",
  international_or_domestic: "Domestic",
};

function EventsAdminPanel({ api }: { api: (url: string, init?: RequestInit) => Promise<Response> }) {
  const [meta, setMeta] = useState<{ sportCategories: string[]; states: string[]; nextEventId: string } | null>(null);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState<Record<string, string>>({ ...EVENT_DEFAULTS });
  const [para, setPara] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [fieldErrs, setFieldErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<any[]>([]);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [audit, setAudit] = useState<any[]>([]);

  const loadList = useCallback(async (search = q) => {
    try {
      const j = await (await api(`/api/admin/events${search ? `?search=${encodeURIComponent(search)}` : ""}`)).json();
      setRows(j.events ?? []);
    } catch { /* list stays as-is rather than breaking the panel */ }
  }, [api, q]);
  const loadAudit = useCallback(async () => {
    try {
      const j = await (await api("/api/admin/events/audit?limit=10")).json();
      setAudit(j.entries ?? j.rows ?? []);
    } catch { /* audit list stays empty rather than breaking the panel */ }
  }, [api]);

  useEffect(() => {
    api("/api/admin/events/meta").then(r => r.json()).then(setMeta).catch(() => {});
    loadList("");
    loadAudit();
  }, [api, loadList, loadAudit]);

  const set = (k: string, v: string) => setF(p => ({ ...p, [k]: v }));
  const fld = (k: string) => fieldErrs[k] ? <span className="mt-1 block text-xs font-bold text-[hsl(2_75%_55%)]">{fieldErrs[k]}</span> : null;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null); setErr(null); setFieldErrs({}); setBusy(true);
    const body: Record<string, unknown> = { ...f, para_sport: para };
    for (const k of Object.keys(body)) if (body[k] === "") delete body[k];
    try {
      const j = await (await api("/api/admin/events", { method: "POST", body: JSON.stringify(body) })).json();
      setMsg(`${j.message} `);
      setF({ ...EVENT_DEFAULTS }); setPara(false); setOpen(false);
      loadList(""); loadAudit();
      api("/api/admin/events/meta").then(r => r.json()).then(setMeta).catch(() => {});
    } catch (x: any) {
      // Validation errors come back as { message, errors: [{field, message}] },
      // attached to the thrown error by the api() helper above.
      setErr(x.message);
      if (Array.isArray((x as any).errors)) setFieldErrs(Object.fromEntries((x as any).errors.map((e: any) => [e.field, e.message])));
    } finally { setBusy(false); }
  };

  const remove = async (id: string) => {
    setMsg(null); setErr(null); setBusy(true);
    try {
      const j = await (await api(`/api/admin/events/${encodeURIComponent(id)}`, { method: "DELETE", body: JSON.stringify({ confirm: true }) })).json();
      setMsg(j.message);
      setConfirmId(null);
      loadList(""); loadAudit();
    } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };

  const addedId = msg?.match(/v-\d+/)?.[0];

  return (
    <section className="mb-8 rounded-xl border border-border bg-card p-5" data-testid="events-admin-panel">
      <h2 className="font-display text-xl font-semibold">Events — add &amp; remove</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Add one verified event at a time, or remove one that should not be listed. The server assigns the next ID{meta ? ` (next: ${meta.nextEventId})` : ""} — never hand-type one — and only verified events (CROSS-VERIFIED or CONFIRMED) can be added, so a new row appears on /events within seconds. Every add and delete is written to the audit log below. Only add events you have verified against a published source.
      </p>
      {msg && <p className="mt-2 text-sm font-bold" data-testid="events-admin-message">{msg}{addedId && <> <a className="text-primary underline" href={`/events/${addedId}`} target="_blank" rel="noreferrer">View it on /events/{addedId}</a></>}</p>}
      {err && <p role="alert" className="mt-2 text-sm font-bold text-[hsl(2_75%_55%)]">{err}</p>}

      {!open ? (
        <button onClick={() => setOpen(true)} className="mt-4 h-10 rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground" data-testid="event-add-open">Add event</button>
      ) : (
        <form className="mt-4 rounded-lg border border-primary/40 p-4" onSubmit={save}>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm"><span className="mb-1 block font-bold">Event name *</span><input className={inp} value={f.event_name ?? ""} onChange={e => set("event_name", e.target.value)} data-testid="event-add-name" />{fld("event_name")}</label>
            <label className="block text-sm"><span className="mb-1 block font-bold">Sport *</span><input className={inp} value={f.sport ?? ""} onChange={e => set("sport", e.target.value)} placeholder="e.g. Archery" data-testid="event-add-sport" />{fld("sport")}</label>
            <label className="block text-sm"><span className="mb-1 block font-bold">Sport category *</span><input className={inp} list="event-categories" value={f.sport_category ?? ""} onChange={e => set("sport_category", e.target.value)} placeholder="e.g. Olympic Sports" data-testid="event-add-category" />{fld("sport_category")}
              <datalist id="event-categories">{(meta?.sportCategories ?? []).map(c => <option key={c} value={c} />)}</datalist></label>
            <label className="block text-sm"><span className="mb-1 block font-bold">Verification status *</span>
              <select className={inp} value={f.verification_status} onChange={e => set("verification_status", e.target.value)} data-testid="event-add-verification">
                <option>CROSS-VERIFIED</option><option>CONFIRMED</option>
              </select><span className="mt-1 block text-xs text-muted-foreground">Only verified events appear on /events.</span>{fld("verification_status")}</label>
            <label className="block text-sm"><span className="mb-1 block font-bold">Start date *</span><input className={inp} type="date" value={f.start_date ?? ""} onChange={e => set("start_date", e.target.value)} data-testid="event-add-start" />{fld("start_date")}</label>
            <label className="block text-sm"><span className="mb-1 block font-bold">End date</span><input className={inp} type="date" value={f.end_date ?? ""} onChange={e => set("end_date", e.target.value)} data-testid="event-add-end" /><span className="mt-1 block text-xs text-muted-foreground">Leave blank for a one-day event — end defaults to start.</span>{fld("end_date")}</label>
            <label className="block text-sm"><span className="mb-1 block font-bold">State / UT</span><input className={inp} list="event-states" value={f.state_or_union_territory ?? ""} onChange={e => set("state_or_union_territory", e.target.value)} data-testid="event-add-state" /><span className="mt-1 block text-xs text-muted-foreground">Blank if not published — saved as “Multiple”.</span>
              <datalist id="event-states">{(meta?.states ?? []).map(s => <option key={s} value={s} />)}</datalist></label>
            <label className="block text-sm"><span className="mb-1 block font-bold">City</span><input className={inp} value={f.city ?? ""} onChange={e => set("city", e.target.value)} data-testid="event-add-city" /><span className="mt-1 block text-xs text-muted-foreground">Blank if not published — saved as “TBC”.</span></label>
            <label className="block text-sm"><span className="mb-1 block font-bold">District</span><input className={inp} value={f.district ?? ""} onChange={e => set("district", e.target.value)} placeholder="Auto-mapped if blank" /></label>
            <label className="block text-sm"><span className="mb-1 block font-bold">City Tier</span>
              <select className={inp} value={f.city_tier ?? ""} onChange={e => set("city_tier", e.target.value)}>
                <option value="">Auto-detect</option>
                {CITY_TIER_OPTIONS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select></label>
            <label className="block text-sm"><span className="mb-1 block font-bold">Venue</span><input className={inp} value={f.venue ?? ""} onChange={e => set("venue", e.target.value)} /></label>
            <label className="block text-sm"><span className="mb-1 block font-bold">Follow / Participate</span>
              <select className={inp} value={f.follow_or_participate} onChange={e => set("follow_or_participate", e.target.value)}>
                <option value="follow">Follow</option><option value="participate">Participate</option><option value="both">Both</option>
              </select><span className="mt-1 block text-xs text-muted-foreground">Participate offers “I’m going” while entries are open; Follow never does.</span></label>
            <label className="block text-sm"><span className="mb-1 block font-bold">Event status</span>
              <select className={inp} value={f.event_status} onChange={e => set("event_status", e.target.value)}>
                {["UPCOMING", "ONGOING", "COMPLETED", "POSTPONED", "CANCELLED"].map(s => <option key={s}>{s}</option>)}
              </select></label>
            <label className="block text-sm"><span className="mb-1 block font-bold">Date status</span>
              <select className={inp} value={f.date_status} onChange={e => set("date_status", e.target.value)}>
                {["CONFIRMED", "TENTATIVE", "TBA"].map(s => <option key={s}>{s}</option>)}
              </select></label>
            <label className="block text-sm"><span className="mb-1 block font-bold">Date precision</span>
              <select className={inp} value={f.date_precision} onChange={e => set("date_precision", e.target.value)}>
                {["EXACT", "APPROXIMATE", "MONTH", "TBA"].map(s => <option key={s}>{s}</option>)}
              </select></label>
            <label className="block text-sm"><span className="mb-1 block font-bold">Competition level</span>
              <select className={inp} value={f.competition_level} onChange={e => set("competition_level", e.target.value)}>
                {["International", "National", "Regional", "State", "District", "Zonal", "Mass-Participation"].map(s => <option key={s}>{s}</option>)}
              </select></label>
            <label className="block text-sm"><span className="mb-1 block font-bold">Gender</span>
              <select className={inp} value={f.gender_category ?? ""} onChange={e => set("gender_category", e.target.value)}>
                <option value="">Not specified</option>{["Open", "Men", "Women", "Mixed"].map(s => <option key={s}>{s}</option>)}
              </select></label>
            <label className="block text-sm"><span className="mb-1 block font-bold">Age category</span>
              <select className={inp} value={f.age_category ?? ""} onChange={e => set("age_category", e.target.value)}>
                <option value="">Not specified</option>{["Senior", "Junior", "Youth", "Sub-Junior", "Masters", "Open"].map(s => <option key={s}>{s}</option>)}
              </select></label>
            <label className="block text-sm"><span className="mb-1 block font-bold">Scope</span>
              <select className={inp} value={f.international_or_domestic} onChange={e => set("international_or_domestic", e.target.value)}>
                <option>Domestic</option><option>International</option>
              </select></label>
            <label className="block text-sm"><span className="mb-1 block font-bold">Source URL *</span><input className={inp} value={f.source_url ?? ""} onChange={e => set("source_url", e.target.value)} placeholder="https://…" data-testid="event-add-source" /><span className="mt-1 block text-xs text-muted-foreground">One published source proving the event — required.</span>{fld("source_url")}</label>
            <label className="block text-sm"><span className="mb-1 block font-bold">Watch Live / Stream URL</span><input className={inp} value={f.watch_url ?? ""} onChange={e => set("watch_url", e.target.value)} placeholder="https://…" /></label>
            <label className="block text-sm"><span className="mb-1 block font-bold">Official event URL</span><input className={inp} value={f.official_event_url ?? ""} onChange={e => set("official_event_url", e.target.value)} placeholder="https://…" /></label>
            <label className="block text-sm"><span className="mb-1 block font-bold">Registration URL</span><input className={inp} value={f.registration_url ?? ""} onChange={e => set("registration_url", e.target.value)} placeholder="https://…" /></label>
            <label className="block text-sm"><span className="mb-1 block font-bold">Registration deadline</span><input className={inp} type="date" value={f.registration_deadline ?? ""} onChange={e => set("registration_deadline", e.target.value)} />{fld("registration_deadline")}</label>
            <label className="block text-sm"><span className="mb-1 block font-bold">Prize pool</span><input className={inp} value={f.prize_pool ?? ""} onChange={e => set("prize_pool", e.target.value)} placeholder="e.g. ₹2,50,000" /></label>
            <label className="block text-sm"><span className="mb-1 block font-bold">Price / registration fee</span><input className={inp} value={f.price_or_registration_fee ?? ""} onChange={e => set("price_or_registration_fee", e.target.value)} placeholder="Only if published" /></label>
            <label className="block text-sm"><span className="mb-1 block font-bold">Eligibility</span><input className={inp} value={f.eligibility ?? ""} onChange={e => set("eligibility", e.target.value)} placeholder="e.g. U-19 district entries" /></label>
            <label className="block text-sm"><span className="mb-1 block font-bold">Organizer</span><input className={inp} value={f.organizer ?? ""} onChange={e => set("organizer", e.target.value)} /></label>
            <label className="block text-sm"><span className="mb-1 block font-bold">Governing federation</span><input className={inp} value={f.governing_federation ?? ""} onChange={e => set("governing_federation", e.target.value)} /></label>
            <label className="block text-sm sm:col-span-2"><span className="mb-1 block font-bold">Description</span><textarea className={cn(inp, "h-20 py-2")} value={f.event_description ?? ""} onChange={e => set("event_description", e.target.value)} /></label>
            <label className="block text-sm"><span className="mb-1 block font-bold">Latitude</span><input className={inp} type="number" step="any" value={f.latitude ?? ""} onChange={e => set("latitude", e.target.value)} /><span className="mt-1 block text-xs text-muted-foreground">Blank — saved as 0, never guessed.</span>{fld("latitude")}</label>
            <label className="block text-sm"><span className="mb-1 block font-bold">Longitude</span><input className={inp} type="number" step="any" value={f.longitude ?? ""} onChange={e => set("longitude", e.target.value)} /><span className="mt-1 block text-xs text-muted-foreground">Blank — saved as 0, never guessed.</span>{fld("longitude")}</label>
            <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" checked={para} onChange={e => setPara(e.target.checked)} className="h-4 w-4" /> Para sport</label>
          </div>
          <div className="mt-4 flex gap-2">
            <button disabled={busy} className="h-10 rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground disabled:opacity-60" data-testid="event-add-save">{busy ? "Saving…" : "Add event"}</button>
            <button type="button" onClick={() => setOpen(false)} className="h-10 rounded-full border border-border px-5 text-sm font-bold">Cancel</button>
          </div>
        </form>
      )}

      <div className="mt-6 border-t border-border pt-4">
        <h3 className="text-sm font-bold">Remove an event</h3>
        <p className="mt-1 text-sm text-muted-foreground">Any event can be removed — imported, hand-added, or one of the original seed rows. Deleting removes its /events page (404) and its follow/going counts, and writes an audit record below. Imported rows return if an import script is re-run; seed rows return on the next server sync; only hand-added rows are gone for good.</p>
        <form className="mt-3 flex gap-2" onSubmit={e => { e.preventDefault(); loadList(q); }}>
          <input className={inp} value={q} onChange={e => setQ(e.target.value)} placeholder="Search by name, sport, city or ID…" data-testid="event-search" aria-label="Search events to remove" />
          <button className="h-10 shrink-0 rounded-full bg-foreground px-4 text-sm font-bold text-background" data-testid="event-search-go">Search</button>
        </form>
        {rows.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No events match.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {rows.map(r => (
              <li key={r.event_id} className="rounded-lg border border-border p-3 text-sm" data-testid={`event-row-${r.event_id}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold">{r.event_name} <span className="font-mono text-xs font-normal text-muted-foreground">{r.event_id} · {r.sport} · {r.city}, {r.state_or_union_territory} · {r.start_date}{r.end_date !== r.start_date ? ` – ${r.end_date}` : ""} · {r.verification_status} · {r.event_status}</span></p>
                  {confirmId !== r.event_id && <button onClick={() => setConfirmId(r.event_id)} className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-bold text-[hsl(2_75%_55%)] hover:bg-muted" data-testid={`event-delete-${r.event_id}`}><Trash2 className="h-4 w-4" />Delete</button>}
                </div>
                {/* Freshness badge (v1.4.141): when the record was last
                    verified, how many sources it carries, and whether an
                    official URL exists — the rubric behind its label. */}
                <p className="mt-1 text-xs text-muted-foreground" data-testid={`event-freshness-${r.event_id}`}>
                  Verified {String(r.last_verified_at ?? "").slice(0, 10) || "—"} · {sourceCount(r)} source{sourceCount(r) === 1 ? "" : "s"}{r.official_event_url ? " · Official URL" : " · No official URL"}
                </p>
                {confirmId === r.event_id && (
                  <div className="mt-2 rounded-md bg-[hsl(2_75%_55%/.08)] p-3" data-testid={`event-delete-confirm-${r.event_id}`}>
                    <p className="font-bold">Delete {r.event_id} — {r.event_name} permanently?</p>
                    <p className="mt-1 text-muted-foreground">Its /events/{r.event_id} page will return 404 and its follow/going counts go with it. This is recorded in the audit log{String(r.event_id).startsWith("v-") ? "" : " — this is an original seed row, so the next server sync will re-add it unless the seed is also fixed"}.</p>
                    <div className="mt-2 flex gap-2">
                      <button onClick={() => remove(r.event_id)} disabled={busy} className="h-9 rounded-full bg-[hsl(2_75%_55%)] px-4 text-sm font-bold text-white disabled:opacity-60" data-testid={`event-delete-confirm-yes-${r.event_id}`}>Delete permanently</button>
                      <button onClick={() => setConfirmId(null)} className="h-9 rounded-full border border-border px-4 text-sm font-bold">Cancel</button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-6 border-t border-border pt-4">
        <h3 className="text-sm font-bold">Recent adds &amp; deletes</h3>
        {audit.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Nothing added or deleted through this form yet.</p>
        ) : (
          <ul className="mt-2 space-y-2 text-sm" data-testid="event-audit-list">
            {audit.map(a => (
              <li key={a.id} className="rounded-md bg-muted/50 p-3">
                <p><b>{a.action === "delete_event" ? "Deleted" : "Added"}</b> · {a.snapshot?.event_id ?? "—"} · {String(a.snapshot?.event_name ?? "")} · {a.actor} · {a.created_at ? new Date((Number(a.created_at) ?? 0) || 0).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : ""} IST</p>
                {a.snapshot && <p className="mt-1 text-muted-foreground">{String(a.snapshot.sport ?? "")} · {String(a.snapshot.start_date ?? "")}{String(a.snapshot.end_date ?? "") !== String(a.snapshot.start_date ?? "") ? ` – ${String(a.snapshot.end_date ?? "")}` : ""} · {String(a.snapshot.city ?? "")}, {String(a.snapshot.state_or_union_territory ?? "")}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

/** Source count for the freshness badge: source_urls arrives as JSON text. */
function sourceCount(r: any): number {
  try {
    const parsed = typeof r.source_urls === "string" ? JSON.parse(r.source_urls || "[]") : r.source_urls;
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

/**
 * Data-quality dashboard (v1.4.141, Phase 1): the live picture for the
 * verified directory — enum violations (checked against the canonical
 * vocabulary), the verification split, field coverage, coordinate
 * coverage and the last-verified range. Admin-only: it renders inside
 * the token-gated AdminPage and reads the requireAdmin endpoint.
 */
function DataQualityPanel({ api }: { api: (url: string, init?: RequestInit) => Promise<Response> }) {
  const [dq, setDq] = useState<any | null>(null);
  useEffect(() => {
    api("/api/admin/data-quality").then(r => r.json()).then(setDq).catch(() => {});
  }, [api]);
  if (!dq) return null;
  const pct = (n: number) => (dq.total ? Math.round((n / dq.total) * 100) : 0);
  return (
    <section className="mb-8 rounded-xl border border-border bg-card p-5" data-testid="data-quality-panel">
      <h2 className="font-display text-xl font-semibold">Data quality — events directory</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Live from the verified directory ({dq.total} events). Enum violations are checked against the canonical vocabulary — zero means the data is clean. Verification follows the v1.4.141 rubric: CROSS-VERIFIED needs two independent sources AND an official URL.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-border p-3">
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Verification</p>
          <p className="mt-1 text-lg font-bold" data-testid="dq-verification">{dq.verification.crossVerified} CROSS-VERIFIED · {dq.verification.confirmed} CONFIRMED</p>
          <p className="text-xs text-muted-foreground">{dq.sources.oneSource} rows with fewer than 2 sources · {dq.sources.noOfficialUrl} without an official URL</p>
        </div>
        <div className="rounded-lg border border-border p-3">
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Enum violations</p>
          <p className="mt-1 text-lg font-bold" data-testid="dq-enum-violations">{dq.enumViolations}</p>
          <p className="text-xs text-muted-foreground">Values outside the canonical vocabulary</p>
        </div>
        <div className="rounded-lg border border-border p-3">
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Coordinates</p>
          <p className="mt-1 text-lg font-bold" data-testid="dq-coordinates">{dq.coordinates.withCoords} of {dq.total} have coordinates</p>
          <p className="text-xs text-muted-foreground">{dq.coordinates.venue} venue · {dq.coordinates.city} city-level · {dq.coordinates.none} none (see docs/data-quality-report.md)</p>
        </div>
        <div className="rounded-lg border border-border p-3">
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Last verified</p>
          <p className="mt-1 text-lg font-bold" data-testid="dq-last-verified">{String(dq.lastVerified.min ?? "").slice(0, 10) || "—"} – {String(dq.lastVerified.max ?? "").slice(0, 10) || "—"}</p>
          <p className="text-xs text-muted-foreground">Range across the directory</p>
        </div>
      </div>
      <div className="mt-4">
        <h3 className="text-sm font-bold">Field coverage</h3>
        <ul className="mt-2 grid gap-2 text-sm sm:grid-cols-2" data-testid="dq-field-coverage">
          {(dq.fieldCoverage ?? []).map((f: any) => (
            <li key={f.field} className="flex items-center justify-between gap-2 rounded-md bg-muted/50 px-3 py-2">
              <span className="font-bold">{String(f.field).replace(/_/g, " ")}</span>
              <span className="text-muted-foreground">{f.published} / {f.total} ({pct(f.published)}%)</span>
            </li>
          ))}
        </ul>
      </div>
      {(dq.enumViolationDetails ?? []).length > 0 && (
        <div className="mt-4">
          <h3 className="text-sm font-bold">Enum violations</h3>
          <ul className="mt-2 space-y-1 text-sm" data-testid="dq-enum-details">
            {dq.enumViolationDetails.map((d: any, i: number) => (
              <li key={i}>{d.field}: “{d.value}” × {d.count}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function Input({ f, value, onChange }: { f: Field; value: string; onChange: (v: string) => void }) {
  if (f.type === "select") return <select className={inp} value={value} onChange={e => onChange(e.target.value)}><option value="">Choose</option>{f.options!.map(o => <option key={o}>{o}</option>)}</select>;
  if (f.type === "textarea") return <textarea className={cn(inp, "h-24 py-2")} value={value} onChange={e => onChange(e.target.value)} />;
  return <input className={inp} type={f.type === "datetime" ? "datetime-local" : f.type} value={value} onChange={e => onChange(e.target.value)} />;
}
function CreateForm({ fields, onSave }: { fields: Field[]; onSave: (b: Record<string, string>) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState<Record<string, string>>({});
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!open) return <button onClick={() => setOpen(true)} className="mb-4 inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground" data-testid="admin-add">Add new entry</button>;
  return (
    <form className="mb-6 rounded-lg border border-primary/40 bg-card p-4" onSubmit={async e => {
      e.preventDefault(); setBusy(true); setErr(null);
      const body: Record<string, string> = { ...v };
      for (const f of fields) if (f.type === "datetime" && body[f.name]) body[f.name] = new Date(body[f.name]).toISOString();
      try { await onSave(body); setV({}); setOpen(false); } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
    }}>
      <div className="grid gap-3 sm:grid-cols-2">{fields.map(f => (
        <label key={f.name} className="block text-sm"><span className="mb-1 block font-bold">{f.label}{f.required && " *"}</span><Input f={f} value={v[f.name] ?? ""} onChange={x => setV({ ...v, [f.name]: x })} />{f.hint && <span className="mt-1 block text-xs text-muted-foreground">{f.hint}</span>}</label>
      ))}</div>
      {err && <p role="alert" className="mt-3 text-sm font-bold text-[hsl(2_75%_55%)]">{err}</p>}
      <div className="mt-4 flex gap-2"><button disabled={busy} className="h-10 rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground" data-testid="admin-create-save">{busy ? "Saving" : "Save"}</button><button type="button" onClick={() => setOpen(false)} className="h-10 rounded-full border border-border px-5 text-sm font-bold">Cancel</button></div>
    </form>
  );
}
function EditRow({ fields, row, onSave }: { fields: Field[]; row: Row; onSave: (b: Record<string, string>) => Promise<void> }) {
  const init = () => Object.fromEntries(fields.map(f => { const x = row[f.name]; return [f.name, x == null ? "" : f.type === "datetime" ? toLocal(String(x)) : String(x)]; }));
  const [v, setV] = useState<Record<string, string>>(init);
  const [err, setErr] = useState<string | null>(null);
  const opts = typeof row.options === "string" ? String(row.options).split("|").map(x => x.trim()) : null;
  return (
    <form className="mt-3 flex flex-wrap items-end gap-2 rounded-md bg-muted/50 p-3" onSubmit={async e => {
      e.preventDefault(); setErr(null);
      const body: Record<string, string> = {}; for (const f of fields) body[f.name] = f.type === "datetime" && v[f.name] ? new Date(v[f.name]).toISOString() : v[f.name];
      try { await onSave(body); } catch (x: any) { setErr(x.message); }
    }}>
      {fields.map(f => (
        <label key={f.name} className="block min-w-[9rem] flex-1 text-xs"><span className="mb-1 block font-bold">{f.label}</span>
          {f.name === "answer" && opts ? <select className={inp} value={v.answer} onChange={e => setV({ ...v, answer: e.target.value })} data-testid={`admin-answer-${row.id}`}><option value="">Not settled</option>{opts.map(o => <option key={o}>{o}</option>)}</select>
            : <Input f={f} value={v[f.name]} onChange={x => setV({ ...v, [f.name]: x })} />}</label>
      ))}
      <button className="h-10 rounded-full bg-foreground px-4 text-sm font-bold text-background" data-testid={`admin-edit-save-${row.id}`}>Save</button>
      {err && <p role="alert" className="w-full text-sm font-bold text-[hsl(2_75%_55%)]">{err}</p>}
    </form>
  );
}
const toLocal = (iso: string) => { const d = new Date(iso); if (isNaN(+d)) return ""; const z = new Date(d.getTime() - d.getTimezoneOffset() * 6e4); return z.toISOString().slice(0, 16); };
function FeedPanel({ api }: { api: (u: string, i?: RequestInit) => Promise<Response> }) {
  const [info, setInfo] = useState<{ url: string | null; log: { source: string; medals: number; fixtures: number; error: string | null; created: string }[] } | null>(null);
  useEffect(() => { api("/api/admin-feed").then(r => r.json()).then(setInfo).catch(() => {}); }, [api]);
  if (!info) return null;
  return (
    <div className="mb-4 rounded-lg border border-border bg-card p-4 text-sm">
      <p className="font-bold">Automatic results feed: {info.url ? "on" : "off"}</p>
      <p className="mt-1 text-muted-foreground">{info.url ? "The server checks RESULTS_FEED_URL on a timer and adds new medals and scores." : "Set RESULTS_FEED_URL on the server to pull results automatically, or POST them to /api/admin-ingest. See DEPLOY.md."}</p>
      {info.log.length > 0 && <ul className="mt-2 space-y-1 font-mono text-xs">{info.log.map((l, i) => <li key={i}>{l.created} · {l.source} · {l.error ? `error: ${l.error}` : `${l.medals} medals, ${l.fixtures} fixtures`}</li>)}</ul>}
    </div>
  );
}

function EventSubmissionsQueue({
  api,
  onPromoted,
}: {
  api: (url: string, init?: RequestInit) => Promise<Response>;
  onPromoted: () => void;
}) {
  const [statusFilter, setStatusFilter] = useState<"pending" | "approved" | "rejected" | "all">("pending");
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async (st = statusFilter) => {
    setLoading(true);
    setErr(null);
    try {
      const res = await api(`/api/admin/submissions?status=${st}`);
      const j = await res.json();
      setItems(j.rows ?? []);
    } catch (e: any) {
      setErr(e?.message || "Failed to load submissions.");
    } finally {
      setLoading(false);
    }
  }, [api, statusFilter]);

  useEffect(() => {
    load(statusFilter);
  }, [load, statusFilter]);

  const startEdit = (row: any) => {
    setEditingId(Number(row.id));
    setDraft({
      event_name: String(row.event_name ?? ""),
      sport: String(row.sport ?? ""),
      state_or_union_territory: String(row.state_or_union_territory ?? ""),
      city: String(row.city ?? ""),
      district: String(row.district ?? ""),
      city_tier: String(row.city_tier ?? "tier_3"),
      start_date: String(row.start_date ?? ""),
      end_date: String(row.end_date ?? ""),
      venue: String(row.venue ?? ""),
      organizer: String(row.organizer ?? ""),
      prize_pool: String(row.prize_pool ?? ""),
      price_or_registration_fee: String(row.price_or_registration_fee ?? ""),
      watch_url: String(row.watch_url ?? ""),
      registration_url: String(row.registration_url ?? ""),
      official_event_url: String(row.official_event_url ?? ""),
      eligibility: String(row.eligibility ?? ""),
      reviewer_notes: String(row.reviewer_notes ?? ""),
    });
  };

  const saveEdit = async (id: number) => {
    setBusyId(id);
    setErr(null);
    setNotice(null);
    try {
      await api(`/api/admin/submissions/${id}`, {
        method: "PATCH",
        body: JSON.stringify(draft),
      });
      setNotice(`Saved edits on submission #${id}.`);
      setEditingId(null);
      await load();
    } catch (e: any) {
      setErr(e?.message || "Save failed.");
    } finally {
      setBusyId(null);
    }
  };

  const approve = async (row: any) => {
    const id = Number(row.id);
    setBusyId(id);
    setErr(null);
    setNotice(null);
    try {
      const payload = editingId === id ? draft : {};
      const res = await api(`/api/admin/submissions/${id}/approve`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      const j = await res.json();
      setEditingId(null);
      setNotice(`Approved #${id} -> published as ${j.event_id} on /events.`);
      await load();
      onPromoted();
    } catch (e: any) {
      setErr(e?.message || "Approve failed.");
    } finally {
      setBusyId(null);
    }
  };

  const reject = async (id: number) => {
    setBusyId(id);
    setErr(null);
    setNotice(null);
    try {
      const notes = editingId === id ? draft.reviewer_notes : undefined;
      await api(`/api/admin/submissions/${id}/reject`, {
        method: "POST",
        body: JSON.stringify(notes ? { reviewer_notes: notes } : {}),
      });
      setEditingId(null);
      setNotice(`Rejected submission #${id}.`);
      await load();
      onPromoted();
    } catch (e: any) {
      setErr(e?.message || "Reject failed.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="mb-8 rounded-xl border border-border bg-card p-5" data-testid="submissions-queue-panel">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold">Community Event Submissions Queue</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Review local Tier-2, Tier-3 &amp; district tournament submissions from /submit-event. Approve in one click or Quick Edit before publishing to /events.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(["pending", "approved", "rejected", "all"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={cn(
                "rounded-full px-3 py-1.5 text-xs font-bold capitalize",
                statusFilter === st ? "bg-foreground text-background" : "border border-border text-muted-foreground hover:text-foreground",
              )}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {notice && <p className="mt-3 text-sm font-bold text-indgreen">{notice}</p>}
      {err && <p role="alert" className="mt-3 text-sm font-bold text-[hsl(2_75%_55%)]">{err}</p>}

      {loading ? (
        <p className="mt-4 text-sm text-muted-foreground">Loading submissions…</p>
      ) : items.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">No {statusFilter === "all" ? "" : statusFilter} tournament submissions right now.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {items.map((r) => {
            const id = Number(r.id);
            const isEditing = editingId === id;
            const busy = busyId === id;
            return (
              <li key={id} className="rounded-lg border border-border bg-background p-4" data-testid={`submission-row-${id}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold">{r.event_name}</span>
                    <span className="ml-2 text-xs text-muted-foreground">
                      #{id} · {r.sport} · {r.city}{r.district && r.district !== r.city ? ` (${r.district})` : ""}, {r.state_or_union_territory} · {formatCityTierLabel(r.city_tier) ?? r.city_tier}
                    </span>
                  </div>
                  <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-bold capitalize", STATUS_CLS[String(r.status)] ?? "bg-muted")}>
                    {r.status}
                  </span>
                </div>

                <dl className="mt-2 grid gap-x-6 gap-y-1 text-xs sm:grid-cols-2">
                  <div><dt className="inline font-bold">Dates: </dt><dd className="inline">{r.start_date || "TBA"}{r.end_date && r.end_date !== r.start_date ? ` – ${r.end_date}` : ""}</dd></div>
                  <div><dt className="inline font-bold">Organiser: </dt><dd className="inline">{r.organizer}{r.organizer_contact ? ` (${r.organizer_contact})` : ""}</dd></div>
                  {r.venue && <div><dt className="inline font-bold">Venue: </dt><dd className="inline">{r.venue}</dd></div>}
                  {r.prize_pool && <div><dt className="inline font-bold">Prize Pool: </dt><dd className="inline">{r.prize_pool}</dd></div>}
                  {r.price_or_registration_fee && <div><dt className="inline font-bold">Entry Fee: </dt><dd className="inline">{r.price_or_registration_fee}</dd></div>}
                  {r.eligibility && <div><dt className="inline font-bold">Eligibility: </dt><dd className="inline">{r.eligibility}</dd></div>}
                  {r.watch_url && <div className="sm:col-span-2"><dt className="inline font-bold">Watch URL: </dt><dd className="inline break-all underline">{r.watch_url}</dd></div>}
                  {r.registration_url && <div className="sm:col-span-2"><dt className="inline font-bold">Registration URL: </dt><dd className="inline break-all underline">{r.registration_url}</dd></div>}
                  {r.official_event_url && <div className="sm:col-span-2"><dt className="inline font-bold">Official URL: </dt><dd className="inline break-all underline">{r.official_event_url}</dd></div>}
                  {r.approved_event_id && (
                    <div className="sm:col-span-2">
                      <dt className="inline font-bold">Live Page: </dt>
                      <dd className="inline"><a href={`/events/${r.approved_event_id}`} target="_blank" rel="noreferrer" className="text-primary underline">/events/{r.approved_event_id}</a></dd>
                    </div>
                  )}
                </dl>

                {isEditing && (
                  <div className="mt-3 grid gap-2 rounded-md border border-border bg-card p-3 sm:grid-cols-3">
                    {(["event_name", "sport", "state_or_union_territory", "city", "district", "start_date", "end_date", "venue", "organizer", "prize_pool", "price_or_registration_fee", "watch_url", "registration_url", "eligibility", "reviewer_notes"] as const).map((k) => (
                      <label key={k} className="block text-xs">
                        <span className="mb-1 block font-bold capitalize">{k.replace(/_/g, " ")}</span>
                        <input
                          className={inp}
                          type={k === "start_date" || k === "end_date" ? "date" : "text"}
                          value={draft[k] ?? ""}
                          onChange={(e) => setDraft((p) => ({ ...p, [k]: e.target.value }))}
                        />
                      </label>
                    ))}
                    <label className="block text-xs">
                      <span className="mb-1 block font-bold">City tier</span>
                      <select
                        className={inp}
                        value={draft.city_tier ?? "tier_3"}
                        onChange={(e) => setDraft((p) => ({ ...p, city_tier: e.target.value }))}
                      >
                        {CITY_TIER_OPTIONS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                      </select>
                    </label>
                  </div>
                )}

                <div className="mt-3 flex flex-wrap gap-2 border-t border-border pt-3">
                  {r.status !== "approved" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => approve(r)}
                      data-testid={`submission-approve-${id}`}
                      className="rounded-full bg-indgreen px-3.5 py-1.5 text-xs font-bold text-white disabled:opacity-60"
                    >
                      {busy ? "Working…" : isEditing ? "Save & Approve" : "Approve & Publish"}
                    </button>
                  )}
                  {!isEditing ? (
                    <button
                      type="button"
                      onClick={() => startEdit(r)}
                      data-testid={`submission-quickedit-${id}`}
                      className="rounded-full border border-border px-3.5 py-1.5 text-xs font-bold hover:bg-muted"
                    >
                      Quick Edit
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => saveEdit(id)}
                        className="rounded-full bg-foreground px-3.5 py-1.5 text-xs font-bold text-background"
                      >
                        Save Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-full border border-border px-3.5 py-1.5 text-xs font-bold"
                      >
                        Cancel Edit
                      </button>
                    </>
                  )}
                  {r.status !== "rejected" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => reject(r.id)}
                      data-testid={`submission-reject-${id}`}
                      className="rounded-full border border-[hsl(2_75%_55%/.4)] px-3.5 py-1.5 text-xs font-bold text-[hsl(2_75%_55%)] hover:bg-muted disabled:opacity-60"
                    >
                      Reject
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function SourceHealth({api}:{api:(url:string)=>Promise<Response>}){
 const [data,setData]=useState<any>();
 const [error,setError]=useState(false);
 const load=()=>{setError(false);api("/api/admin/source-health").then(r=>{if(!r.ok)throw Error();return r.json()}).then(setData).catch(()=>setError(true))};
 return <details className="rounded-xl border p-4 my-4" onToggle={e=>{if(e.currentTarget.open&&!data)load()}}>
 <summary className="font-semibold cursor-pointer">Event source health {data&&(" · "+data.mapped+" / "+data.total+" mapped")}</summary>
 <button onClick={load} className="underline my-3">Refresh report</button>
 {error&&<p role="alert">Unable to load report</p>}
 {data&&<>
 {["providers","tiers"].map(k=><p className="mb-2" key={k}>{Object.entries(data[k]).map(([key,value])=>key+" "+value).join(" · ")}</p>)}
 {["missing","unlocated","stale","failing"].map(k=><details key={k}><summary className="cursor-pointer capitalize">{k} ({data[k].length})</summary>
 {data[k].map((row:any)=><p className="break-words text-xs" key={row.event_id||row}>{row.event_id?row.event_id+" · "+row.last_error:row}</p>)}</details>)}
 <div className="overflow-x-auto mt-4"><table className="text-xs whitespace-nowrap"><thead><tr>{Object.keys(data.runs[0]||{}).map(k=><th key={k} className="pr-3">{k.replaceAll("_"," ")}</th>)}</tr></thead>
 <tbody>{data.runs.map((run:any)=><tr key={run.id}>{Object.entries(run).map(([k,v])=><td key={k} className="pr-3">{String(v??"—")}</td>)}</tr>)}</tbody></table></div>
 </>}
 </details>
}
