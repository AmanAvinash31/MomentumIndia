/**
 * Desk article images (v1.3.61). articleImage maps a story to a photo
 * from the site library by keyword in slug/title — the order of the
 * checks matters, because "archery" contains "archer" and "olympic"
 * sits inside "Youth Olympics". These expectations pin the 29 new
 * Desk stories plus the 8 previously seeded articles, so a future
 * keyword change cannot silently re-photo a story. v1.3.63 adds the
 * Lakshya Sen Kumamoto Masters final story (14 Nov 2026). v1.3.64 adds
 * the Bhullar Phoenix Invitational story (13 Nov 2026) and moves both
 * golf stories onto the golf photo (McIlroy, Players Championship 2014).
 * v1.3.65 adds the SAFF Championship semi-final and the
 * Syed Mushtaq Ali Trophy opening day (both 14 Nov 2026); neither
 * slug/title carries its sport's keyword, so "saff" maps to the
 * stadium photo and "mushtaq" to the cricket photo. v1.3.66 adds
 * the Under-19 Asia Cup final (14 Nov 2026); its slug/title carry
 * no "cricket", so "u19" maps to the cricket photo. v1.3.67 adds the
 * seven "missed" Desk stories (13–14 Nov 2026): Atiqa Mir and the
 * FMSCI Round 2 share the karting photo ("atiqa" /
 * "fmsci"), para swimming gets the Warrior Games swimming photo
 * ("para-swimming" — which also moves the earlier para swimming preview
 * off the generic crowd photo), snooker gets the table photo
 * ("snooker" / "ibsf"), Ladakh gets the marathon photo
 * ("ladakh" / "siachen"), Jasmine Shekar's WPGT win maps to the
 * golf photo ("jasmine" / "wpgt"), and the Indian Round
 * qualification golds map to the archery photo ("indian-round").
 * v1.3.72 adds the Lakshya Sen Kumamoto Masters title story
 * (15 Nov 2026), which maps to the badminton photo via the
 * "lakshya" keyword, same as the semi-final story.
 * v1.4.18 moves both Lakshya stories onto his own photo (Youth
 * Olympics final 2018, Sandro Halank, CC BY-SA) — the old mapping put
 * the women's photo (P. V. Sindhu) on both men's-singles stories.
 * v1.3.74 fixes the last twelve stories that still fell through to the
 * generic crowd shot (or the wrong photo): tennis (three Chennai Open
 * stories — "chennai-open" / "wta" / player names, not bare "chennai",
 * so the chess and table-tennis stories stay clear), chess (Chola
 * Open), kabaddi (PKL), cycling (Monduro / Tawang), triathlon (IRONMAN
 * Goa) and the medal-table explainer blog get real photos (Wikimedia
 * Commons); squash and table tennis share the badminton
 * photo; the Hangzhou 2022 benchmark story joins the Asian Games hub
 * image ("hangzhou"); and the Khelo India outlay story finally lands
 * on youth training — its "khelo" branch used to sit after the
 * "olympic" branch (which always fired first on that title) and
 * pointed at archery.
 * v1.4.7 replaces all eleven branded graphics with real photos from
 * Wikimedia Commons (per-story list in PATCH_NOTES.md); the keywords
 * are unchanged, only the image files.
 * v1.4.11 adds five Desk stories (15–16 Nov 2026): archery finals
 * ("archery"), Sayan Ghosh SMAT ("smat" — neither slug nor title
 * carries "cricket" or "mushtaq"), Chanmari–Dempo IFL
 * ("ifl"), the U20 women's rugby bronze ("rugby" — new branch, shares
 * the stadium photo, no rugby photo in the library) and the SAFF
 * final preview ("saff").
 */
import { describe, it, expect } from "vitest";
import { ARTICLES, articleImage } from "@/data";

const EXPECTED: Record<string, string> = {
  // --- 29 new Desk stories (v1.3.61) ---
  "india-japan-asian-champions-trophy-final-sixth-title": "/img/hockey.webp",
  "maaya-rajeshwaran-chennai-open-quarter-final": "/img/tennis-montevideo-2021.webp",
  "india-beat-new-zealand-2nd-odi-four-runs-cricket": "/img/cricket.webp",
  "adkar-bhosale-first-all-indian-pair-wta-doubles-final": "/img/tennis-montevideo-2021.webp",
  "linette-beats-tjen-chennai-open-singles-final": "/img/tennis-montevideo-2021.webp",
  "rain-washes-out-third-odi-hamilton-cricket": "/img/cricket.webp",
  "monduro-6-0-flags-off-tawang-25-riders": "/img/cycling-mtb-alpine.webp",
  "senior-national-archery-championships-shillong-compound-events": "/img/archery.webp",
  "national-para-swimming-championships-bhopal-racing-begins": "/img/swimming-warrior-games-2017.webp", // v1.4.7: "para-swimming" now maps to the real swimming photo (Warrior Games 2017) instead of the generic crowd photo
  "henry-six-wickets-new-zealand-244-run-win-cricket": "/img/cricket.webp",
  "india-issf-world-championships-2026-13-medals-three-olympic-quotas": "/img/shooting.webp",
  "manu-bhaker-esha-singh-divya-25m-pistol-team-gold-issf-worlds": "/img/shooting.webp",
  "india-dakar-youth-olympics-2026-10-medals": "/img/celebration.webp",
  "india-boxing-golden-double-dakar-youth-olympics": "/img/boxing.webp",
  "india-lose-5-0-new-zealand-football-friendly-auckland": "/img/stadium.webp",
  "pranesh-wins-chola-chess-open-chennai": "/img/chess-olympiad-2026.webp",
  "east-bengal-beat-gokulam-kerala-iwl-opener-fazila": "/img/stadium.webp",
  "shillong-lajong-beat-sreenidi-deccan-2-1-ifl": "/img/stadium.webp",
  "india-womens-hockey-squad-asian-champions-trophy-bhopal-2026": "/img/hockey.webp",
  "priyansh-parneet-top-compound-qualification-national-archery": "/img/archery.webp",
  "rishabh-pant-cleared-joins-india-test-squad-new-zealand-cricket": "/img/cricket.webp",
  "saptak-talwar-lone-indian-dp-world-tour-2027": "/img/golf-mcilroy-players-2014.webp",
  "pro-kabaddi-league-season-13-skip-2026": "/img/kabaddi-asian-games-2006.webp",
  "womens-under-23-t20-trophy-2026-squads-named-cricket": "/img/cricket.webp",
  "india-to-miss-sultan-azlan-shah-cup-2026-hockey": "/img/hockey.webp",
  "ranji-trophy-round-4-tripura-stun-saurashtra-cricket": "/img/cricket.webp",
  "bihar-win-senior-womens-t20-trophy-plate-final-cricket": "/img/cricket.webp",
  "velavan-senthilkumar-wins-czech-open-squash-title": "/img/badminton.webp",
  "manav-thakkar-wins-wtt-feeder-chennai-maiden-title": "/img/badminton.webp",
  // --- v1.3.63: Lakshya Sen, Kumamoto Masters final (14 Nov 2026) ---
  "lakshya-sen-kumamoto-masters-final-2026": "/img/lakshya-sen.webp",
  // --- v1.3.72: Lakshya Sen wins the Kumamoto Masters title (15 Nov 2026) ---
  "lakshya-sen-wins-kumamoto-masters-title-2026": "/img/lakshya-sen.webp",
  // --- v1.3.64: Gaganjeet Bhullar, Phoenix Invitational Hyderabad (13 Nov 2026) ---
  "bhullar-wins-phoenix-invitational-hyderabad-playoff": "/img/golf-mcilroy-players-2014.webp",
  // --- v1.3.65: SAFF Championship semi-final + Syed Mushtaq Ali Trophy opening day (14 Nov 2026) ---
  "india-beat-bhutan-saff-championship-final-2026": "/img/stadium.webp",
  "syed-mushtaq-ali-trophy-opening-day-2026": "/img/cricket.webp",
  // --- v1.3.66: Under-19 Asia Cup final (14 Nov 2026) ---
  "india-beat-pakistan-u19-asia-cup-final-2026": "/img/cricket.webp",
  // --- v1.3.67: seven "missed" Desk stories (13–14 Nov 2026) ---
  "atiqa-mir-fia-girls-on-track-rising-stars-2026": "/img/karting-eastern-creek-2018.webp",
  "jasmine-shekar-wins-wpgt-jaipur-second-title-2026": "/img/golf-mcilroy-players-2014.webp",
  "pratibha-kandara-gursehaj-sandhu-indian-round-golds-shillong": "/img/archery.webp",
  "assam-sahana-begum-krishna-das-para-swimming-medals-bhopal": "/img/swimming-warrior-games-2017.webp",
  "six-indians-advance-ibsf-world-snooker-championships-indore": "/img/snooker-table-start.webp",
  "augustine-boby-beats-shetty-0032-fmsci-round-2-coimbatore": "/img/karting-eastern-creek-2018.webp",
  "ladakh-marathon-siachen-ultra-180km-announced": "/img/marathon-austin-2019.webp",
  // --- v1.4.11: five Desk stories (15–16 Nov 2026) ---
  "kumkum-chikitha-national-archery-finals-shillong-2026": "/img/archery.webp",
  "sayan-ghosh-4-28-karnataka-smat-2026": "/img/cricket.webp",
  "chanmari-beat-dempo-stoppage-time-winner-ifl-2026": "/img/stadium.webp",
  "india-u20-women-bronze-asia-rugby-sevens-2026": "/img/stadium.webp",
  "india-pakistan-saff-championship-final-preview-2026": "/img/stadium.webp",
  // --- v1.4.29: two Desk stories (16 Nov 2026) ---
  "patidar-135-madhya-pradesh-smat-round-2-2026": "/img/cricket.webp",
  "mahimkar-double-crown-maharashtra-open-badminton-2026": "/img/badminton.webp",
  // --- 8 previously seeded articles (unchanged by v1.3.61) ---
  "biten-singh-ironman-703-goa-course-record": "/img/triathlon-challenge-taiwan-2013.webp",
  "hangzhou-2022-historic-107-medals-benchmark": "/img/hub-asian-games-2026.webp",
  "khelo-india-2026-31-outlay": "/img/youth-training.webp", // v1.3.74: the "khelo" branch now sits before "olympic" and points at youth training, not archery (and not the javelin hero photo the "olympic" branch used to win with)
  "road-to-los-angeles-2028": "/img/hero-javelin.webp",
  "asian-para-games-2026-preview": "/img/hub-asian-para-games-2026.webp",
  "tactical-metamorphosis-indian-hockey": "/img/hockey.webp",
  "satwik-chirag-badminton-doubles-dynasty": "/img/badminton-rally.webp",
  "sheetal-devi-para-archery-phenomenon": "/img/real-sheetal-devi.webp",
  // --- blogs ---
  "how-to-read-a-medal-table": "/img/medals-1896-olympics.webp",
  "olympic-moments-that-shaped-indian-sport": "/img/real-neeraj-chopra.webp", // title names Neeraj, so the Neeraj branch wins over the Olympic branch (pre-existing behaviour, unchanged by v1.3.61; v1.4.82: verified replacement for the unconfirmed real-neeraj-action.webp)
};

describe("articleImage mappings", () => {
  it("resolves every seeded article to its assigned library photo", () => {
    expect(Object.keys(EXPECTED).length).toBe(59);
    for (const [slug, img] of Object.entries(EXPECTED)) {
      const article = ARTICLES.find(a => a.slug === slug);
      expect(article, `seeded article missing: ${slug}`).toBeDefined();
      expect(articleImage(article)).toBe(img);
    }
  });

  it("keeps Sheetal Devi's photo on her own story (archery check comes after sheetal)", () => {
    const a = ARTICLES.find(x => x.slug === "sheetal-devi-para-archery-phenomenon")!;
    expect(articleImage(a)).toBe("/img/real-sheetal-devi.webp");
  });

  it("does not show the javelin hero photo for the Dakar Youth Olympics wrap", () => {
    const a = ARTICLES.find(x => x.slug === "india-dakar-youth-olympics-2026-10-medals")!;
    expect(articleImage(a)).toBe("/img/celebration.webp");
  });

  it("maps the ISSF wrap to shooting, not the Olympic hero photo", () => {
    const a = ARTICLES.find(x => x.slug === "india-issf-world-championships-2026-13-medals-three-olympic-quotas")!;
    expect(articleImage(a)).toBe("/img/shooting.webp");
  });

  it("maps the Khelo India outlay to youth training, not the javelin hero photo", () => {
    const a = ARTICLES.find(x => x.slug === "khelo-india-2026-31-outlay")!;
    expect(articleImage(a)).toBe("/img/youth-training.webp");
  });

  it("does not let 'chennai' alone trigger the tennis photo (chess and table tennis stay clear)", () => {
    expect(articleImage(ARTICLES.find(x => x.slug === "pranesh-wins-chola-chess-open-chennai")!)).toBe("/img/chess-olympiad-2026.webp");
    expect(articleImage(ARTICLES.find(x => x.slug === "manav-thakkar-wins-wtt-feeder-chennai-maiden-title")!)).toBe("/img/badminton.webp");
  });
});
