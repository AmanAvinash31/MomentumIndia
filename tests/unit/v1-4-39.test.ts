/**
 * v1.4.39 — one new Desk article seeded verbatim in content.json
 * (run-16 draft approved by Aman, 18 Nov 2026):
 * - India beat Pakistan 2-1 to win a record tenth SAFF Championship title
 *
 * What is pinned:
 * - The slug is present in content.json with the exact approved
 *   title / dek / body, dated 2026-11-17, group "asian" (the Desk
 *   sports-story convention), and paras that reproduce the body
 *   sentence-for-sentence (v1.4.11 pattern: body == paras.join(" ")).
 * - Spelling: the match-winner is "Sandip Mandi" (Olympics.com,
 *   Al Jazeera, TOI, Onmanorama, ANI team sheet, Times Now) — the
 *   PTI spelling "Nandi" appears nowhere in the draft.
 * - Image resolves through the existing `saff` branch — no new
 *   image files, no new branch: the slug carries "saff", so the
 *   football branch returns the stadium photo (the v1.4.11 fallback
 *   — no football image exists in the library). The same branch
 *   already serves the SAFF semi-final (14 Nov) and the SAFF final
 *   preview (16 Nov); all three share the stadium photo.
 * - The story lands in the Desk window on 17 Nov 2026 (last 7
 *   days, newest first) and is in the sitemap as /news/<slug>.
 * - No credit line on the card.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { ARTICLES, articleImage } from "@/data";
import { storyWindow } from "@/lib/news-window";
import { sitemapEntries } from "../../client/src/lib/seo";

const ROOT = path.resolve(__dirname, "../..");
const CONTENT = JSON.parse(
  fs.readFileSync(path.resolve(ROOT, "client/src/data/content.json"), "utf8"),
);

const SAFF = {
  slug: "india-beat-pakistan-saff-championship-final-2026",
  date: "2026-11-17",
  title: "India beat Pakistan 2-1 to win a record tenth SAFF Championship title",
  dek: "Sandip Mandi's 88th-minute header completed a dramatic comeback as India beat Pakistan 2-1 in Dhaka to win a record-extending tenth SAFF Championship title and a historic third crown in a row.",
  body: "India came from behind to beat Pakistan 2-1 in the SAFF Championship final at the National Stadium in Dhaka on Tuesday, clinching a record-extending tenth title. It was the first time India have won three successive SAFF Championship crowns, having also triumphed in 2021 and 2023. Pakistan, appearing in their first SAFF Championship final, took the lead in first-half stoppage time through Alamgir Ghazi, whose curling right-footed finish found the far corner after Junaid Shah's cross deflected into his path. India had struggled to settle in the opening half, with goalkeeper Arsh Anwer Shaikh producing a sharp reflex save to deny McKeal Abdullah's close-range acrobatic effort. With the senior side touring New Zealand, India fielded a young under-23 squad coached by Naushad Moosa and captained by Chinglensana Singh Konsham. The final turned in the 59th minute, when Junaid Shah was shown a straight red card after a VAR review of his studs-up challenge on Brison Fernandes. India equalised a minute later, Suhail Ahmad Bhat reacting quickest to side-foot home the loose ball after Macarton Nickson's first-time attempt had not come off cleanly. Nickson had been introduced at half-time for Manglenthang Kipgen, and the change brought greater urgency to India's attack. The Blue Tigers pressed for a winner against the ten men, with Brison Fernandes shooting over and Vishnu PV forcing Pakistan goalkeeper Yousuf Butt into a low save. The decisive goal arrived two minutes before the end of regulation time, when substitute Abdul Rabeeh's outswinging corner found Sandip Mandi, whose header bounced off the turf and over Butt into the top corner. Mandi was named player of the match for the late winner, which completed a double over Pakistan in the tournament after India's 3-2 win in the group-stage opener on 5 November. India had reached the final by beating Bhutan 2-1 in the semi-final, while Pakistan had eliminated hosts Bangladesh 1-0 to book their place in the showpiece.",
};

describe("v1.4.39 — SAFF Championship final seeded verbatim", () => {
  it("the SAFF final slug is seeded in content.json with exact title/dek/body, dated 2026-11-17", () => {
    const a = CONTENT.ARTICLES.find((x: any) => x.slug === SAFF.slug);
    expect(a, `seeded article missing: ${SAFF.slug}`).toBeDefined();
    expect(a.date).toBe("2026-11-17");
    expect(a.g).toBe("asian");
    expect(a.title).toBe(SAFF.title);
    expect(a.dek).toBe(SAFF.dek);
    expect(a.body).toBe(SAFF.body);
    // v1.4.11 pattern: paras carry the same sentences as the body —
    // no sentence dropped, none added.
    expect(a.paras.join(" ")).toBe(SAFF.body);
    expect(a.paras).toHaveLength(5);
    // No credit line on the card.
    expect(JSON.stringify(a).toLowerCase()).not.toContain("credit");
  });

  it("the match-winner is spelled Mandi, not Nandi", () => {
    const a = CONTENT.ARTICLES.find((x: any) => x.slug === SAFF.slug);
    const text = JSON.stringify(a);
    expect(text).toContain("Sandip Mandi");
    expect(text).not.toContain("Nandi");
    // The verified facts: 2-1, tenth title, three in a row, Ghazi's
    // opener, Junaid Shah's 59th-minute red, Bhat's equaliser, the
    // 88th-minute winner, the Bhutan semi-final and the Bangladesh win.
    for (const fact of [
      "beat Pakistan 2-1",
      "record-extending tenth title",
      "three successive SAFF Championship crowns",
      "Alamgir Ghazi",
      "Junaid Shah was shown a straight red card",
      "Suhail Ahmad Bhat",
      "Sandip Mandi, whose header bounced off the turf",
      "3-2 win in the group-stage opener on 5 November",
      "beating Bhutan 2-1 in the semi-final",
      "Pakistan had eliminated hosts Bangladesh 1-0",
    ]) {
      expect(a.body).toContain(fact);
    }
  });

  it("image resolves through the existing saff branch (no new image files, no new branch)", () => {
    const saff = ARTICLES.find((a) => a.slug === SAFF.slug)!;
    // The slug carries "saff" — the football branch matches the
    // tournament name (the same branch already serves the SAFF
    // semi-final and the final preview).
    expect((saff.slug + " " + saff.title).toLowerCase()).toContain("saff");
    expect(articleImage(saff)).toBe("/img/stadium.webp");
    expect(saff.img).toBe("/img/stadium.webp");
    expect(fs.existsSync(path.resolve(ROOT, "client/public/img/stadium.webp"))).toBe(true);
    // All three SAFF stories share the stadium photo — the v1.4.11
    // fallback, since no football image exists in the library.
    for (const slug of [
      "india-beat-bhutan-saff-championship-final-2026",
      "india-pakistan-saff-championship-final-preview-2026",
      SAFF.slug,
    ]) {
      const story = ARTICLES.find((a) => a.slug === slug)!;
      expect(story, `SAFF story missing: ${slug}`).toBeDefined();
      expect(articleImage(story)).toBe("/img/stadium.webp");
    }
  });

  it("the story is in the Desk window on 17 Nov 2026 and in the sitemap", () => {
    const today = new Date(2026, 10, 17, 12, 0, 0); // 17 Nov 2026, noon local
    expect(storyWindow(SAFF.date, today)).toBe("desk");
    const sitemap = new Map(sitemapEntries().map((e) => [e.path, e.lastmod]));
    expect(sitemap.get(`/news/${SAFF.slug}`)).toBe("2026-11-17");
  });
});
