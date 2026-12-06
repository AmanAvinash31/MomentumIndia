import { useState } from "react";
import { Link } from "wouter";
import { Container, PageHero } from "@/components/site";
import { F, field, Done, Err, SubmitBtn, useSubmit } from "@/pages/nation";
import { cn } from "@/lib/utils";

/* ===================================================== privacy policy (v1.4.15)
   Written from the site's actual practices only, as they exist in code:
   - cmp-banner.tsx: consent choice stored in the visitor's browser
   - lib/analytics.ts: GA4, consent-gated, anonymize_ip, property
     "Momentum India Website" (default ID G-SZCX58T0Z4)
   - /api/subscribe + /api/follow: email, topics/language, follows, WhatsApp
   - club / ground / gear / nation forms: the details typed into them
   - /api/vitals: anonymous load timings + path + user-agent, IP only
     for rate-limiting
   - map tiles: Esri + OpenStreetMap; fonts: self-hosted woff2
   - no email is sent by the site (no SMTP/mailer configured); no ads
   Deliberately NOT stated: a company/legal-entity name, a data-protection
   contact, or retention periods — none of those exists in the code. */

/* ===================================================== privacy policy */
export function PrivacyPolicy() {
  return (
    <>
      <PageHero kicker="About · Privacy" img="/img/stadium.webp" title="Privacy policy" dek="What we collect, why we collect it, and what we never do with it. Written in plain words, from what the site actually does." />
      <Container className="max-w-4xl py-12 md:py-16">
        <p className="text-sm text-muted-foreground">Last updated: 21 November 2026.</p>
        <div className="mt-6 space-y-8 text-lg leading-relaxed">
          <section>
            <h2 className="font-display text-2xl font-semibold">What we collect, and why</h2>
            <ul className="mt-3 list-disc space-y-2 pl-6 text-base">
              <li><b>Newsletter.</b> If you subscribe to the briefing, we store your email address, chosen topics and language on our server, only to send the newsletter.</li>
              <li><b>Follows.</b> If you follow athletes or sports, we store your email, what you follow and, if you choose WhatsApp alerts, your mobile number, only to send those alerts.</li>
              <li><b>Club, ground and gear listings.</b> The details you type into those forms — names, contact details and the listing itself. A club listing's contact name, phone and website are shown publicly only if you tick the consent box on the form.</li>
              <li><b>Grassroots forms.</b> Pledges, local-star nominations, sponsorship requests and offers, and community competitions collect the details you type in, including name, email and phone where the form asks for them.</li>
              <li><b>Corrections.</b> The page, the detail, an optional source, and your email address.</li>
              <li><b>Contact form.</b> Your name, email address and message. Stored on our server and read only by the site's administrators.</li>
              <li><b>Anonymous performance measurements.</b> Page-load timings (such as LCP and CLS), the page path, and your browser's user-agent string. No personal data and no cookies. Your IP address is used only to rate-limit these reports, and is not stored with them.</li>
            </ul>
          </section>
          <section>
            <h2 className="font-display text-2xl font-semibold">Cookies and your browser</h2>
            <p className="mt-3 text-base">We do not use tracking cookies. A few small choices are stored in your own browser, not on our server: whether you accepted analytics, your display theme, and your newsletter manage token. Clearing your browser data removes them.</p>
          </section>
          <section>
            <h2 className="font-display text-2xl font-semibold">Analytics</h2>
            <p className="mt-3 text-base">If you choose “Accept All” in the cookie banner, Google Analytics 4 loads and records anonymised page views (IP addresses are anonymised) for the property “Momentum India Website”. If you choose “Essential Only”, or have not chosen yet, no analytics script loads and nothing is sent.</p>
          </section>
          <section>
            <h2 className="font-display text-2xl font-semibold">Maps</h2>
            <p className="mt-3 text-base">The events and facilities maps load map tiles from Esri and OpenStreetMap. When your browser fetches a tile, that provider sees your IP address and browser details, as it does for any website you visit. Our fonts and photos are hosted on our own domain, so no font or image request goes to anyone else.</p>
          </section>
          <section>
            <h2 className="font-display text-2xl font-semibold">What we never do</h2>
            <p className="mt-3 text-base">We do not sell your personal data, and we do not share it with anyone except as described above (map tile providers, when you use a map). We show no advertising and run no advertising trackers.</p>
          </section>
          <section>
            <h2 className="font-display text-2xl font-semibold">How long we keep it</h2>
            <p className="mt-3 text-base">We keep your details only as long as needed for the purpose you gave them: your follow list stays until you unfollow, your newsletter subscription stays until you unsubscribe, and a listing stays until it is removed. Contact messages stay until an administrator deletes them.</p>
          </section>
          <section>
            <h2 className="font-display text-2xl font-semibold">Your choices</h2>
            <p className="mt-3 text-base">To unsubscribe from the newsletter, or to ask us to delete everything you have sent us, use the <Link href="/contact" className="font-bold text-primary hover:underline">contact form</Link>.</p>
          </section>
          <section>
            <h2 className="font-display text-2xl font-semibold">Under 18</h2>
            <p className="mt-3 text-base">If you are under 18, please ask a parent or guardian before sending us personal details.</p>
          </section>
          <section>
            <h2 className="font-display text-2xl font-semibold">Changes</h2>
            <p className="mt-3 text-base">If this policy changes, we will update this page. The short version lives on the <Link href="/about/legal" className="font-bold text-primary hover:underline">About page, under Privacy and terms</Link>.</p>
          </section>
        </div>
      </Container>
    </>
  );
}

/* ===================================================== contact form (v1.4.15)
   A real form, not a mailto: link. POST /api/contact stores the message in
   the database; it appears in the admin panel's Contact messages view. No
   email is sent (no mailer is configured), so the success copy promises
   review, not a reply by a date. */
export function Contact() {
  const sub = useSubmit("/api/contact", "/api/contact");
  const blank = { name: "", email: "", message: "", website: "" };
  const [f, setF] = useState(blank);
  const [err, setErr] = useState<string | null>(null);
  const set = (k: keyof typeof blank) => (e: any) => setF({ ...f, [k]: e.target.value });
  return (
    <>
      <PageHero kicker="Get in touch" img="/img/crowd.webp" title="Contact us" dek="A wrong score, a missing event, a correction, or just feedback — tell us. We read every message." />
      <Container className="max-w-2xl py-12 md:py-16">
        <section className="rounded-xl border border-border bg-card p-5 md:p-8">
          {sub.isSuccess ? <Done title={`Message ${sub.data?.ref} received`} onReset={() => { sub.reset(); setF(blank); setErr(null); }}>Thank you. Your message is with us and will be reviewed. We reply by email if a reply is needed — we do not promise a date, but we read everything.</Done> : (
            <form noValidate onSubmit={e => {
              e.preventDefault();
              if (f.name.trim().length < 2) return setErr("Enter your name");
              if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) return setErr("Enter a valid email address, like name@example.com");
              if (f.message.trim().length < 10) return setErr("Tell us a little more — at least 10 characters");
              setErr(null);
              sub.mutate({ name: f.name.trim(), email: f.email.trim(), message: f.message.trim(), website: f.website });
            }}>
              <div className="grid gap-4">
                <F label="Your name"><input className={field} value={f.name} onChange={set("name")} data-testid="contact-name" autoComplete="name" /></F>
                <F label="Email"><input type="email" className={field} value={f.email} onChange={set("email")} data-testid="contact-email" autoComplete="email" /></F>
                <F label="Message"><textarea className={cn(field, "h-32 py-2")} value={f.message} onChange={set("message")} data-testid="contact-message" placeholder="What should we know?" /></F>
                {/* Honeypot: real visitors never fill this; bots that fill every field are turned away silently. */}
                <input type="text" name="website" value={f.website} onChange={set("website")} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
                <div className="space-y-2"><Err msg={err ?? sub.errorMsg} /><SubmitBtn busy={sub.isPending} testid="contact-submit">Send message</SubmitBtn></div>
                <p className="text-xs text-muted-foreground">We do not publish a contact email address — this form is the way to reach us. How we handle what you send: see the <Link href="/privacy" className="font-bold text-primary hover:underline">privacy policy</Link>.</p>
              </div>
            </form>
          )}
        </section>
      </Container>
    </>
  );
}
