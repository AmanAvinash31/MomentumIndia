import { useEffect } from "react";

type Language = "en" | "hi";

const CACHE_PREFIX = "mi-translation-v1:";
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
  const response = await fetch("/api/translate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ texts, source: "en", target }),
  });
  if (!response.ok) throw new Error("Translation unavailable");
  const data = await response.json() as { translations?: string[] };
  if (!Array.isArray(data.translations)) throw new Error("Invalid translation response");
  return data.translations;
}

export function useAutomaticTranslation(language: Language) {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const root = document.querySelector<HTMLElement>("#root");
    if (!root) return;

    const originalNodes = new WeakMap<Text, string>();

    const restoreNode = (node: Text) => {
      const original = originalNodes.get(node);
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
      return;
    }

    let scheduled = 0;

    const processNodes = async () => {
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
          if (!originalNodes.has(textNode)) originalNodes.set(textNode, textNode.nodeValue ?? "");
          const original = originalNodes.get(textNode) ?? "";
          if (shouldTranslate(original)) {
            const cached = readCache(original, "hi");
            if (cached) textNode.nodeValue = cached;
            else pending.push(textNode);
          }
        }
        node = walker.nextNode();
      }

      const unique = Array.from(new Set(pending.map((node) => originalNodes.get(node) ?? "")));
      if (!unique.length) return;
      try {
        const translations = await translateTexts(unique.slice(0, 80), "hi");
        const bySource = new Map(unique.map((source, index) => [source, translations[index] ?? source]));
        for (const textNode of pending) {
          const original = originalNodes.get(textNode) ?? "";
          const translated = bySource.get(original) ?? original;
          textNode.nodeValue = translated;
          writeCache(original, "hi", translated);
        }
      } catch {
        // Keep the original English text when the free translation service is unavailable.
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
      window.clearTimeout(scheduled);
      observer.disconnect();
    };
  }, [language]);
}
