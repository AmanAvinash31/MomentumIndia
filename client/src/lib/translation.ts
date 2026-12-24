import { useEffect, useRef, useState } from "react";

type Language = "en" | "hi";

const CACHE_PREFIX = "mi-translation-v2:";
const SKIPPED_TAGS = new Set(["SCRIPT", "STYLE", "TEXTAREA", "INPUT", "SELECT", "OPTION"]);

function cacheKey(source: string, target: Language) {
  return `${CACHE_PREFIX}${target}:${source}`;
}

function readCache(source: string, target: Language) {
  try {
    return localStorage.getItem(cacheKey(source, target));
  } catch {
    return null;
  }
}

function writeCache(source: string, target: Language, translated: string) {
  try {
    localStorage.setItem(cacheKey(source, target), translated);
  } catch {}
}

function shouldTranslate(text: string) {
  const clean = text.trim();
  if (!clean || clean.length < 2) return false;
  if (/^[\d\s\-+%:,.()/]+$/.test(clean)) return false;
  if (/^https?:\/\//.test(clean)) return false;
  if (/^[A-Z0-9_.-]+$/.test(clean) && clean.length < 12) return false;
  return /[A-Za-z]/.test(clean);
}

async function translateTexts(texts: string[], target: "hi" | "en") {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ texts, source: "en", target }),
      });
      if (!response.ok) throw new Error(`Translation request failed (${response.status}).`);
      const data = await response.json() as { translations?: string[] };
      if (!Array.isArray(data.translations) || data.translations.length !== texts.length) {
        throw new Error("Invalid translation response");
      }
      return data.translations;
    } catch (error) {
      lastError = error;
      if (attempt < 2) await new Promise((resolve) => window.setTimeout(resolve, 350 * (attempt + 1)));
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Translation request failed.");
}

export function useAutomaticTranslation(language: Language): boolean {
  const [unavailable, setUnavailable] = useState(false);
  const originalNodes = useRef(new WeakMap<Text, string>());

  useEffect(() => {
    if (typeof window === "undefined") return;

    const root = document.querySelector<HTMLElement>("#root");
    if (!root) return;

    const originals = originalNodes.current;
    let active = true;
    let processing = false;
    let processAgain = false;

    const restoreNode = (node: Text) => {
      const original = originals.get(node);
      if (original !== undefined) node.nodeValue = original;
    };

    const restoreAll = () => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const nodes: Text[] = [];
      let node = walker.nextNode();
      while (node) {
        nodes.push(node as Text);
        node = walker.nextNode();
      }
      nodes.forEach(restoreNode);
    };

    if (language === "en") {
      restoreAll();
      setUnavailable(false);
      return;
    }

    setUnavailable(false);
    let scheduled = 0;

    const processNodes = async () => {
      if (processing || !active) {
        processAgain = true;
        return;
      }
      processing = true;
      try {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        const pending: Text[] = [];
        let node = walker.nextNode();
        while (node) {
          const textNode = node as Text;
          const parent = textNode.parentElement;
          if (
            parent &&
            !SKIPPED_TAGS.has(parent.tagName) &&
            !parent.closest("[data-no-translate], [aria-hidden='true'], [contenteditable='true']")
          ) {
            if (!originals.has(textNode)) originals.set(textNode, textNode.nodeValue ?? "");
            const original = originals.get(textNode) ?? "";
            if (shouldTranslate(original)) {
              const cached = readCache(original, "hi");
              if (cached) {
                if (textNode.nodeValue !== cached) textNode.nodeValue = cached;
              } else {
                pending.push(textNode);
              }
            }
          }
          node = walker.nextNode();
        }

        const unique = Array.from(new Set(pending.map((textNode) => originals.get(textNode) ?? "")));
        for (let offset = 0; offset < unique.length; offset += 20) {
          if (!active) return;
          const batch = unique.slice(offset, offset + 20);
          try {
            const translations = await translateTexts(batch, "hi");
            if (!active) return;
            const bySource = new Map(batch.map((source, index) => [source, translations[index]]));
            for (const textNode of pending) {
              const original = originals.get(textNode) ?? "";
              const translated = bySource.get(original);
              if (translated !== undefined) {
                if (textNode.nodeValue !== translated) textNode.nodeValue = translated;
                writeCache(original, "hi", translated);
              }
            }
          } catch (error) {
            // Keep processing later chunks: a temporary provider failure must
            // not leave every page after the first header batch in English.
            console.error("Hindi translation batch failed; continuing.", error);
            setUnavailable(true);
          }
        }
      } finally {
        processing = false;
        if (processAgain && active) {
          processAgain = false;
          queueProcess();
        }
      }
    };

    const queueProcess = () => {
      window.clearTimeout(scheduled);
      scheduled = window.setTimeout(() => void processNodes(), 250);
    };

    queueProcess();
    const observer = new MutationObserver(queueProcess);
    observer.observe(root, { childList: true, characterData: true, subtree: true });
    return () => {
      active = false;
      window.clearTimeout(scheduled);
      observer.disconnect();
    };
  }, [language]);

  return unavailable;
}
