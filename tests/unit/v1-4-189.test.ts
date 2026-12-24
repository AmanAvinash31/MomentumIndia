import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(__dirname, "..", "..");
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");

const NOTES = () => read("PATCH_NOTES.md");

describe("v1.4.189 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.189 header and keeps the history", () => {
    const notes = NOTES();
    expect(notes).toContain("# PATCH_NOTES — v1.4.189 (on v1.4.182)"); // v1.4.190 prepends its own header; the 189 header stays in history.
    expect(notes).toContain("# PATCH_NOTES — v1.4.188 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.187 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.186 (on v1.4.182)");
    expect(notes).toContain("## §189.0 What changed (summary)");
    expect(notes).toContain("## §189.1 What changed (files)");
    expect(notes).toContain("## §189.2 Tests");
    expect(notes).toContain("## §189.3 Verification");
    expect(notes).toContain("## §189.4 Held");
    expect(notes).toContain("## §189.5 Dataset-validation fixes");
  });
});

describe("v1.4.189 — holds are honoured in the tree", () => {
  it("homepage hero copy is the original, not a rebuild (H1)", () => {
    const hero = read("client/src/components/home-f1.tsx");
    expect(hero).toContain("India&apos;s next sporting era");
  });

  it("never publishes the refuted 187 para total (H15)", () => {
    const plus = read("client/src/pages/plus.tsx");
    expect(plus).not.toContain("187 para");
    expect(plus).not.toContain("187 medals");
  });

  it("never uses the invented 5 Dec 2026 verified date (H16)", () => {
    // /medals is removed outright; its successor /legacy must not carry
    // the invented verified date either.
    expect(existsSync(join(ROOT, "client/src/pages/medals.tsx"))).toBe(false);
    const legacy = read("client/src/pages/legacy-hub.tsx") + read("client/src/pages/legacy-hub-body.ts") + read("client/src/pages/legacy-hub-runtime.ts");
    expect(legacy).not.toContain("Verified 5 Dec 2026");
    expect(legacy).not.toContain("5 December 2026");
  });
});
