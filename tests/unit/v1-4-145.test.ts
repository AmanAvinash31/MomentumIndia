/**
 * Patch v1.4.145 (on v1.4.144) — two items:
 * (A) voice search on the /events Momentum Intelligence search
 * (approved by Aman 29 Nov 2026); (B) remove the weekly-set
 * mechanics section from the /faq page (Aman, 30 Nov ~06:50 SGT).
 *
 * Numbering: there is no v1.4.143 — the reservation lapsed when the
 * SEO patch took 144 first (see PATCH_NOTES.md §144.14). This patch
 * builds on the 144 tree and takes 145.
 *
 * Voice search: the mic button lives in the search row, feature-detects
 * the Web Speech API (Chrome/Android only — Safari/Firefox hide the
 * button), and the transcript fills the same search box and runs the
 * same relevance-ranked search. No change to the search logic, the
 * query parser, or the scoring. Live speech was NOT tested end-to-end
 * in the sandbox (headless Chromium has no mic) — the button, the
 * listening-state wiring, and the transcript-to-search plumbing are
 * verified here and in the rendered checks.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { seoFor } from "../../client/src/lib/seo";
import {
  getSpeechRecognitionConstructor,
  isSpeechRecognitionSupported,
  voiceErrorMessage,
} from "../../client/src/components/events/voice-search";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const NOTES = () => read("PATCH_NOTES.md");
const EVENTS = () => read("client/src/pages/events.tsx");
const VOICE = () => read("client/src/components/events/voice-search.ts");
const EVENTS_CSS = () => read("client/src/pages/events-hub.css");
const EXPLORE = () => read("client/src/pages/explore.tsx");

describe("v1.4.145 — PATCH_NOTES stays cumulative + numbering", () => {
  it("keeps the v1.4.145 header in history (v1.4.146 is now on top)", () => {
    const notes = NOTES();
    expect(notes).toContain("# PATCH NOTES — v1.4.145 (on v1.4.144)");
    expect(notes).toContain("# PATCH NOTES — v1.4.144 (on v1.4.142)");
    expect(notes).toContain("# PATCH NOTES — v1.4.142 (on v1.4.141)");
  });

  it("records that there is no v1.4.143", () => {
    const notes = NOTES();
    expect(notes).toContain("v1.4.143");
    expect(notes).toContain("no v1.4.143");
  });
});

describe("v1.4.145 — voice search on /events (Scope A)", () => {
  it("adds a mic button inside the Momentum Intelligence search row", () => {
    const src = EVENTS();
    expect(src).toContain('data-testid="hub-voice-search"');
    expect(src).toContain("eh-micbtn");
    expect(src).toContain("Search by voice");
    expect(src).toContain("Stop voice search");
    expect(src).toContain("aria-pressed={voice.listening}");
    // The button sits in the same form row as the text input and the
    // submit — it does not restyle the row.
    expect(src).toContain('data-testid="hub-search"');
    expect(src).toContain('<button type="submit">Search ↗</button>');
  });

  it("feature-detects speech recognition and hides the button where unsupported", () => {
    const helper = VOICE();
    expect(helper).toContain("SpeechRecognition");
    expect(helper).toContain("webkitSpeechRecognition");
    expect(helper).toContain("isSpeechRecognitionSupported");
    const src = EVENTS();
    expect(src).toContain("voice.supported &&");
  });

  it("uses Indian English and fills the same search box on transcript", () => {
    const helper = VOICE();
    expect(helper).toContain('rec.lang = "en-IN"');
    expect(helper).toContain("onTranscript");
    const src = EVENTS();
    expect(src).toContain("useVoiceSearch((text) => {");
    expect(src).toContain("setQuery(text);");
    // Same as the submit: scroll to the results after the transcript.
    expect(src).toContain('document.getElementById("eh-results")?.scrollIntoView({ behavior: "smooth", block: "start" });');
  });

  it("shows a listening state and plain-language errors (text search keeps working)", () => {
    const src = EVENTS();
    expect(src).toContain("eh-voice-status");
    expect(src).toContain("Listening… speak now");
    expect(src).toContain("voice.listening || voice.error");
    expect(src).toContain('role="status"');
    expect(VOICE()).toContain("voiceErrorMessage");
  });

  it("does not change the search logic, parser, or scoring", () => {
    const src = EVENTS();
    expect(src).toContain("parseHubQuery(query, vocab)");
    expect(src).toContain("combineHubFilters(parsedQuery, manualFilters)");
    expect(src).toContain("resolveHubSort(query, explicitSort)");
  });

  it("maps recognition errors to plain language", () => {
    expect(voiceErrorMessage("not-allowed")).toContain("Microphone access was blocked");
    expect(voiceErrorMessage("service-not-allowed")).toContain("Microphone access was blocked");
    expect(voiceErrorMessage("no-speech")).toContain("No speech heard");
    expect(voiceErrorMessage("audio-capture")).toContain("No microphone found");
    expect(voiceErrorMessage("network")).toContain("needs a connection");
    expect(voiceErrorMessage("aborted")).toContain("type your search instead");
  });

  it("reports unsupported where there is no window (node test env)", () => {
    expect(getSpeechRecognitionConstructor()).toBeNull();
    expect(isSpeechRecognitionSupported()).toBe(false);
  });

  it("styles the mic button as glass (not the gold submit) with a listening pulse", () => {
    const css = EVENTS_CSS();
    expect(css).toContain(".eh-searchrow button.eh-micbtn");
    expect(css).toContain("rgba(255, 255, 255, 0.07)");
    expect(css).toContain(".eh-micbtn-listening");
    expect(css).toContain("@keyframes eh-mic-pulse");
    expect(css).toContain(".eh-voice-status");
  });
});

describe("v1.4.145 — /faq mechanics section removed (Scope B)", () => {
  it("removes the whole section, the code sample, and the section id", () => {
    const src = EXPLORE();
    expect(src).not.toContain("How this works");
    expect(src).not.toContain("qa-how");
    expect(src).not.toContain("codeSample");
    expect(src).not.toContain("qa-code");
    expect(src).not.toContain("The whole page runs off one weekly set");
    expect(src).not.toContain("Nothing is edited in place");
  });

  it("keeps the rest of the page: questions, pagination, About, week label, body class", () => {
    const src = EXPLORE();
    expect(src).toContain("This week's 50");
    expect(src).toContain("qa-pager");
    expect(src).toContain("About Momentum India");
    expect(src).toContain("The standing questions about the site itself");
    expect(src).toContain("activeWeekLabel");
    expect(src).toContain("activePerPage");
    expect(src).toContain('document.body.classList.add("faq-page")');
    expect(src).toContain("All answers are written by the");
  });

  it("keeps the FAQPage JSON-LD on /faq", () => {
    const s = seoFor("/faq");
    const faq = (s.jsonld ?? []).filter(
      (j) => (j as Record<string, unknown>)["@type"] === "FAQPage",
    );
    expect(faq).toHaveLength(1);
  });
});
