type TranslationLanguage = "en" | "hi";

function translatedText(payload: unknown): string {
  if (!Array.isArray(payload) || !Array.isArray(payload[0])) {
    throw new Error("Translation provider returned an invalid response.");
  }
  const text = payload[0]
    .map((segment: unknown) => Array.isArray(segment) && typeof segment[0] === "string" ? segment[0] : "")
    .join("");
  return text;
}

async function translateOne(text: string, target: TranslationLanguage): Promise<string> {
  const leading = text.match(/^\s*/)?.[0] ?? "";
  const trailing = text.match(/\s*$/)?.[0] ?? "";
  const content = text.slice(leading.length, text.length - trailing.length);
  if (!content) return text;

  const url = new URL("https://translate.googleapis.com/translate_a/single");
  url.searchParams.set("client", "gtx");
  url.searchParams.set("sl", "en");
  url.searchParams.set("tl", target);
  url.searchParams.set("dt", "t");
  url.searchParams.set("q", content);

  const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(`Translation provider returned ${response.status}.`);
  const translated = translatedText(await response.json());
  return `${leading}${translated || content}${trailing}`;
}

export async function translateEnglishTexts(
  texts: string[],
  target: TranslationLanguage,
): Promise<string[]> {
  if (target === "en") return texts;

  const translations: string[] = [];
  for (let offset = 0; offset < texts.length; offset += 4) {
    const batch = texts.slice(offset, offset + 4);
    translations.push(...await Promise.all(batch.map((text) => translateOne(text, target))));
  }
  return translations;
}
