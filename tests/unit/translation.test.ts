import { afterEach, describe, expect, it, vi } from "vitest";
import { translateEnglishTexts } from "../../shared/translation";

afterEach(() => vi.unstubAllGlobals());

describe("English to Hindi translation", () => {
  it("translates text while preserving surrounding whitespace", async () => {
    const fetchMock = vi.fn(async () => new Response(
      JSON.stringify([[["नमस्ते", "Hello"]], null, "en"]),
      { status: 200, headers: { "Content-Type": "application/json" } },
    ));
    vi.stubGlobal("fetch", fetchMock);

    await expect(translateEnglishTexts(["  Hello  "], "hi")).resolves.toEqual(["  नमस्ते  "]);
    expect(String(fetchMock.mock.calls[0][0])).toContain("tl=hi");
  });

  it("surfaces provider errors instead of silently returning English", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("unavailable", { status: 429 })));

    await expect(translateEnglishTexts(["Hello"], "hi")).rejects.toThrow("returned 429");
  });

  it("keeps a source string when the provider has no translation segment", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(
      JSON.stringify([[], null, "en"]),
      { status: 200, headers: { "Content-Type": "application/json" } },
    )));

    await expect(translateEnglishTexts(["The"], "hi")).resolves.toEqual(["The"]);
  });
});
