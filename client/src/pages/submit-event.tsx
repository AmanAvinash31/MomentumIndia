import { useState } from "react";
import { Link } from "wouter";
import { CheckCircle2, Loader2, MapPin, Send, Trophy } from "lucide-react";
import { Container } from "@/components/site";
import { API_BASE } from "@/lib/queryClient";
import {
  CITY_TIER_OPTIONS,
  INDIA_STATES_AND_UTS,
  inferCityTier,
  inferDistrict,
} from "@shared/india-cities";

interface FormState {
  event_name: string;
  sport: string;
  discipline: string;
  competition_level: string;
  gender_category: string;
  age_category: string;
  start_date: string;
  end_date: string;
  registration_deadline: string;
  state_or_union_territory: string;
  city: string;
  district: string;
  city_tier: string;
  venue: string;
  venue_address: string;
  organizer: string;
  organizer_contact: string;
  watch_url: string;
  registration_url: string;
  official_event_url: string;
  prize_pool: string;
  price_or_registration_fee: string;
  eligibility: string;
  event_description: string;
  website: string; // honeypot
}

const INITIAL_FORM: FormState = {
  event_name: "",
  sport: "",
  discipline: "",
  competition_level: "District",
  gender_category: "Open",
  age_category: "Open",
  start_date: "",
  end_date: "",
  registration_deadline: "",
  state_or_union_territory: "Bihar",
  city: "",
  district: "",
  city_tier: "tier_3",
  venue: "",
  venue_address: "",
  organizer: "",
  organizer_contact: "",
  watch_url: "",
  registration_url: "",
  official_event_url: "",
  prize_pool: "",
  price_or_registration_fee: "",
  eligibility: "",
  event_description: "",
  website: "",
};

const QUICK_CITY_PRESETS = [
  { city: "Darbhanga", state: "Bihar", district: "Darbhanga", tier: "tier_3" },
  { city: "Kota", state: "Rajasthan", district: "Kota", tier: "tier_2" },
  { city: "Siliguri", state: "West Bengal", district: "Darjeeling", tier: "tier_3" },
  { city: "Hisar", state: "Haryana", district: "Hisar", tier: "tier_3" },
  { city: "Bilaspur", state: "Chhattisgarh", district: "Bilaspur", tier: "tier_3" },
  { city: "Kolhapur", state: "Maharashtra", district: "Kolhapur", tier: "tier_3" },
  { city: "Madurai", state: "Tamil Nadu", district: "Madurai", tier: "tier_2" },
  { city: "Kozhikode", state: "Kerala", district: "Kozhikode", tier: "tier_2" },
];

export default function SubmitEventPage() {
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<number | null>(null);

  const setField = (key: keyof FormState, value: string) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "city" && value.trim()) {
        const autoDist = inferDistrict(value, next.state_or_union_territory);
        const autoTier = inferCityTier(value, next.state_or_union_territory, "India");
        if (autoDist && (!prev.district || prev.district === inferDistrict(prev.city, prev.state_or_union_territory))) {
          next.district = autoDist;
        }
        if (autoTier) {
          next.city_tier = autoTier;
        }
      }
      return next;
    });
  };

  const applyPreset = (p: (typeof QUICK_CITY_PRESETS)[number]) => {
    setForm((prev) => ({
      ...prev,
      city: p.city,
      state_or_union_territory: p.state,
      district: p.district,
      city_tier: p.tier,
    }));
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError(null);
    setFieldErrors({});
    try {
      const payload: Record<string, string> = {};
      for (const [k, v] of Object.entries(form)) {
        if (v.trim()) payload[k] = v.trim();
      }
      const res = await fetch(`${API_BASE}/api/events/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSubmitError(json?.error || "Could not submit tournament. Please check your entries.");
        if (Array.isArray(json?.errors)) {
          setFieldErrors(
            Object.fromEntries(json.errors.map((err: { field: string; message: string }) => [err.field, err.message])),
          );
        }
        return;
      }
      setSubmittedId(Number(json?.id ?? 0));
      setForm(INITIAL_FORM);
    } catch {
      setSubmitError("Network error while sending submission. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    "mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground focus:border-primary focus:outline-none";
  const errMsg = (k: string) =>
    fieldErrors[k] ? <span className="mt-1 block text-xs font-semibold text-destructive">{fieldErrors[k]}</span> : null;

  return (
    <Container className="py-10 sm:py-14">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
            <MapPin className="h-3.5 w-3.5 text-saffron" /> Pan-India Community Directory
          </div>
          <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">
            Submit an Indian Sports Event
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">
            Organising a district league, state championship, school tournament, marathon, or local knockout in any Tier-2, Tier-3, or rural town? Submit verified event links, entry fees, prize pool, and venue details. Approved listings go live across all 36 States &amp; UTs.
          </p>
        </div>

        {submittedId !== null && (
          <div
            className="mb-8 rounded-2xl border border-indgreen/40 bg-indgreen/10 p-5"
            role="status"
            data-testid="submit-event-success"
          >
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-indgreen" />
              <div>
                <h2 className="text-base font-bold">
                  Submission #{submittedId} received in moderation queue
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Our verification desk reviews local &amp; national submissions before publishing them into the main directory.
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <Link href="/events" className="rounded-full bg-foreground px-4 py-2 text-xs font-bold text-background">
                    Back to Events Directory
                  </Link>
                  <button
                    type="button"
                    className="rounded-full border border-border px-4 py-2 text-xs font-bold"
                    onClick={() => setSubmittedId(null)}
                  >
                    Submit another event
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        <form onSubmit={onSubmit} className="space-y-6 rounded-2xl border border-border bg-card p-5 sm:p-7" noValidate>
          {submitError && (
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive" role="alert">
              {submitError}
            </div>
          )}

          {/* Hidden honeypot */}
          <div className="hidden" aria-hidden="true">
            <label>Website<input tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => setField("website", e.target.value)} /></label>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Quick-fill city presets</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {QUICK_CITY_PRESETS.map((p) => (
                <button
                  key={p.city}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className="rounded-full border border-border bg-background px-3 py-1 text-xs font-semibold hover:border-foreground/50"
                >
                  {p.city}, {p.state}
                </button>
              ))}
            </div>
          </div>

          <section className="space-y-4">
            <h2 className="border-b border-border pb-2 text-base font-extrabold">1. Tournament Basics</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="text-xs font-bold">Event / Tournament Name *</span>
                <input
                  required
                  name="event_name"
                  placeholder="e.g. Mithila District U-19 Athletics Championship 2027"
                  value={form.event_name}
                  onChange={(e) => setField("event_name", e.target.value)}
                  className={inputCls}
                />
                {errMsg("event_name")}
              </label>

              <label className="block">
                <span className="text-xs font-bold">Sport *</span>
                <input
                  required
                  name="sport"
                  placeholder="e.g. Athletics, Kabaddi, Football, Chess"
                  value={form.sport}
                  onChange={(e) => setField("sport", e.target.value)}
                  className={inputCls}
                />
                {errMsg("sport")}
              </label>

              <label className="block">
                <span className="text-xs font-bold">Competition Level</span>
                <select
                  name="competition_level"
                  value={form.competition_level}
                  onChange={(e) => setField("competition_level", e.target.value)}
                  className={inputCls}
                >
                  <option value="District">District</option>
                  <option value="State">State</option>
                  <option value="Regional">Regional / Zonal</option>
                  <option value="National">National</option>
                  <option value="Mass-Participation">Open / Mass-Participation</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-bold">Start Date</span>
                <input type="date" name="start_date" value={form.start_date} onChange={(e) => setField("start_date", e.target.value)} className={inputCls} />
                {errMsg("start_date")}
              </label>

              <label className="block">
                <span className="text-xs font-bold">End Date</span>
                <input type="date" name="end_date" value={form.end_date} onChange={(e) => setField("end_date", e.target.value)} className={inputCls} />
                {errMsg("end_date")}
              </label>
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="border-b border-border pb-2 text-base font-extrabold">2. City, District &amp; Venue</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-bold">State / Union Territory *</span>
                <select
                  required
                  name="state_or_union_territory"
                  value={form.state_or_union_territory}
                  onChange={(e) => setField("state_or_union_territory", e.target.value)}
                  className={inputCls}
                >
                  {INDIA_STATES_AND_UTS.map((s) => (
                    <option key={s.name} value={s.name}>{s.name} ({s.kind})</option>
                  ))}
                </select>
                {errMsg("state_or_union_territory")}
              </label>

              <label className="block">
                <span className="text-xs font-bold">City / Town *</span>
                <input
                  required
                  name="city"
                  placeholder="e.g. Darbhanga, Kota, Siliguri"
                  value={form.city}
                  onChange={(e) => setField("city", e.target.value)}
                  className={inputCls}
                />
                {errMsg("city")}
              </label>

              <label className="block">
                <span className="text-xs font-bold">District</span>
                <input
                  name="district"
                  placeholder="Auto-filled or enter district"
                  value={form.district}
                  onChange={(e) => setField("district", e.target.value)}
                  className={inputCls}
                />
              </label>

              <label className="block">
                <span className="text-xs font-bold">City Tier</span>
                <select name="city_tier" value={form.city_tier} onChange={(e) => setField("city_tier", e.target.value)} className={inputCls}>
                  {CITY_TIER_OPTIONS.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-bold">Stadium / Ground / Venue Name</span>
                <input
                  name="venue"
                  placeholder="e.g. Nehru Stadium, Raj Maidan"
                  value={form.venue}
                  onChange={(e) => setField("venue", e.target.value)}
                  className={inputCls}
                />
              </label>

              <label className="block">
                <span className="text-xs font-bold">Venue Address / Landmark</span>
                <input
                  name="venue_address"
                  placeholder="Street, pin code, or Google Maps landmark"
                  value={form.venue_address}
                  onChange={(e) => setField("venue_address", e.target.value)}
                  className={inputCls}
                />
              </label>
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="flex items-center gap-2 border-b border-border pb-2 text-base font-extrabold">
              <Trophy className="h-4 w-4 text-saffron" /> 3. Prize Pool, Fees, Watch &amp; Registration
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-bold">Organiser / Club / Association *</span>
                <input
                  required
                  name="organizer"
                  placeholder="e.g. District Sports Association"
                  value={form.organizer}
                  onChange={(e) => setField("organizer", e.target.value)}
                  className={inputCls}
                />
                {errMsg("organizer")}
              </label>

              <label className="block">
                <span className="text-xs font-bold">Organiser Contact (Phone / Email, private to desk)</span>
                <input
                  name="organizer_contact"
                  placeholder="For verification only"
                  value={form.organizer_contact}
                  onChange={(e) => setField("organizer_contact", e.target.value)}
                  className={inputCls}
                />
              </label>

              <label className="block">
                <span className="text-xs font-bold">Prize Pool</span>
                <input
                  name="prize_pool"
                  placeholder="e.g. ₹2,50,000 (leave blank if none/unknown)"
                  value={form.prize_pool}
                  onChange={(e) => setField("prize_pool", e.target.value)}
                  className={inputCls}
                />
              </label>

              <label className="block">
                <span className="text-xs font-bold">Entry / Registration Fee</span>
                <input
                  name="price_or_registration_fee"
                  placeholder="e.g. Free or ₹500 per player"
                  value={form.price_or_registration_fee}
                  onChange={(e) => setField("price_or_registration_fee", e.target.value)}
                  className={inputCls}
                />
              </label>

              <label className="block">
                <span className="text-xs font-bold">Registration Deadline</span>
                <input type="date" name="registration_deadline" value={form.registration_deadline} onChange={(e) => setField("registration_deadline", e.target.value)} className={inputCls} />
                {errMsg("registration_deadline")}
              </label>

              <label className="block">
                <span className="text-xs font-bold">Eligibility / Age &amp; Category</span>
                <input
                  name="eligibility"
                  placeholder="e.g. U-19 district residents, Aadhaar/DOB certificate"
                  value={form.eligibility}
                  onChange={(e) => setField("eligibility", e.target.value)}
                  className={inputCls}
                />
              </label>

              <label className="block">
                <span className="text-xs font-bold">Watch Live / Stream URL</span>
                <input
                  type="url"
                  name="watch_url"
                  placeholder="https://youtube.com/... or broadcast page"
                  value={form.watch_url}
                  onChange={(e) => setField("watch_url", e.target.value)}
                  className={inputCls}
                />
                {errMsg("watch_url")}
              </label>

              <label className="block">
                <span className="text-xs font-bold">Registration / Entry Form URL</span>
                <input
                  type="url"
                  name="registration_url"
                  placeholder="https://..."
                  value={form.registration_url}
                  onChange={(e) => setField("registration_url", e.target.value)}
                  className={inputCls}
                />
                {errMsg("registration_url")}
              </label>

              <label className="block sm:col-span-2">
                <span className="text-xs font-bold">Official Circular / Notice / Website URL</span>
                <input
                  type="url"
                  name="official_event_url"
                  placeholder="https://..."
                  value={form.official_event_url}
                  onChange={(e) => setField("official_event_url", e.target.value)}
                  className={inputCls}
                />
                {errMsg("official_event_url")}
              </label>

              <label className="block sm:col-span-2">
                <span className="text-xs font-bold">Event Summary &amp; Notes</span>
                <textarea
                  name="event_description"
                  rows={3}
                  placeholder="Reporting time, categories, rules, or spectator details"
                  value={form.event_description}
                  onChange={(e) => setField("event_description", e.target.value)}
                  className={inputCls}
                />
              </label>
            </div>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <p className="text-xs text-muted-foreground">
              Only verified URLs and factual details are published. Unknown fields stay blank.
            </p>
            <button
              type="submit"
              disabled={submitting}
              data-testid="submit-event-button"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-saffron px-6 text-sm font-black text-black transition hover:brightness-105 disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Submit for Verification
            </button>
          </div>
        </form>
      </div>
    </Container>
  );
}
