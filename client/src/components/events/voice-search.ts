/**
 * Voice search for the /events Momentum Intelligence search (v1.4.145).
 *
 * The Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`)
 * is supported in Chrome and on Android; Safari and Firefox do not
 * support it, so the mic button hides there (feature-detect, never a
 * dead button). In Chrome the audio is sent to Google's servers for
 * transcription — standard for the Web Speech API.
 *
 * The transcript fills the same search box and runs the same
 * relevance-ranked search — no change to the search logic, the query
 * parser, or the scoring. This module holds the browser-detection and
 * error copy plus the hook; it has no JSX so the pure parts are
 * unit-testable without a browser.
 */
import { useCallback, useRef, useState } from "react";

/** Minimal Web Speech API typings (not in every TS lib.dom target). */
export interface SpeechRecognitionResultLike {
  transcript: string;
  isFinal: boolean;
}

export interface SpeechRecognitionEventLike extends Event {
  results: ArrayLike<ArrayLike<SpeechRecognitionResultLike>>;
  resultIndex: number;
}

export interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
}

export interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

export function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** True only where the browser can do speech recognition (Chrome / Android). */
export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionConstructor() !== null;
}

/** Plain-language copy for a recognition error — the text search keeps working. */
export function voiceErrorMessage(code: string): string {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone access was blocked — allow the microphone and try again, or type your search.";
    case "no-speech":
      return "No speech heard — try again, or type your search.";
    case "audio-capture":
      return "No microphone found — type your search instead.";
    case "network":
      return "Speech recognition needs a connection — type your search instead.";
    default:
      return "Voice search didn't work this time — type your search instead.";
  }
}

export interface VoiceSearch {
  /** False where the browser has no speech recognition — the button hides. */
  supported: boolean;
  /** True from tap until the recogniser stops (listening indicator). */
  listening: boolean;
  /** Plain-language error after a failed attempt; null otherwise. */
  error: string | null;
  /** Start listening, or stop if already listening. */
  toggle: () => void;
}

/**
 * Owns one recognition session. The transcript goes to `onTranscript`
 * (the caller fills the search box); the hook never touches the
 * search logic itself.
 */
export function useVoiceSearch(onTranscript: (text: string) => void): VoiceSearch {
  const [supported] = useState(() => isSpeechRecognitionSupported());
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;

  const toggle = useCallback(() => {
    if (recognitionRef.current && listening) {
      try {
        recognitionRef.current.stop();
      } catch {
        /* Already stopped — onend clears the state. */
      }
      return;
    }
    const Ctor = getSpeechRecognitionConstructor();
    if (!Ctor) return;
    setError(null);
    const rec = new Ctor();
    recognitionRef.current = rec;
    rec.lang = "en-IN";
    rec.interimResults = false;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0]?.transcript ?? "")
        .join(" ")
        .trim();
      if (transcript) {
        setError(null);
        onTranscriptRef.current(transcript);
      }
    };
    rec.onerror = (event) => {
      setError(voiceErrorMessage(event.error));
      setListening(false);
    };
    rec.onend = () => setListening(false);
    try {
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  }, [listening]);

  return { supported, listening, error, toggle };
}
