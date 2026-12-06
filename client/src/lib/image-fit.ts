/**
 * Card-image fit (v1.4.22) — the cut-photo fix.
 *
 * Why this exists: the news / Desk cards all used one fixed 16/9
 * `object-cover` frame. A portrait photo (0.67:1) in a 16/9 frame
 * shows only 37.5% of its width, so the frame sliced through the
 * subject — the cricket batter lost her helmet crown, her bat past
 * the right edge, the stumps, floodlight, legs and boots (repro,
 * 16 Nov 2026, v1.4.21 build). No 16/9 crop of a portrait photo
 * can keep its subject whole: the subjects span nearly the full
 * height AND most of the width (boxing glove to the right edge,
 * weightlifting barbell end to end, wrestling both athletes edge
 * to edge), so `object-position` cannot rescue it either.
 *
 * Fix: the frame takes the photo's own aspect. Portrait sources
 * get a 2/3 frame — the stock portraits are exactly 1024x1536
 * (0.67:1), so `object-cover` in a 2/3 frame shows them whole.
 * Landscape sources keep their 16/9 (news) / 16/10 (StoryCard)
 * frame, where the crop is ~16% and subjects stay whole.
 *
 * The set is closed and measured, not guessed: the Desk library
 * (client/src/data/index.ts DESK_LIBRARY_IMAGES) and articleImage()
 * only ever serve files from client/public/img, and every file's
 * dimensions were measured on 16 Nov 2026. Anything not on the
 * list (an unknown / external URL) keeps the old 16/9 frame —
 * no regression for images this helper has never seen.
 */

/** Portrait card photos, by file name. Measured 16 Nov 2026. */
export const PORTRAIT_CARD_IMAGES = new Set([
  // Stock portraits, all 1024x1536 (0.67:1) — the v1.4.7 real photos.
  "cricket.webp",
  "boxing.webp",
  "weightlifting.webp",
  "wrestling.webp",
  "badminton.webp",
  "celebration.webp",
  // Real athlete photos, all portrait (0.58–0.67:1).
  "real-neeraj-chopra.webp", // 2845x2998, near-square action shot; 2/3 frame is the lesser crop vs 16/9 (v1.4.82 verified replacement for the unconfirmed real-neeraj-action.webp)
  "real-poovamma-action.webp", // 2616x4063
  "real-pramod-bhagat.webp", // 192x287
  "real-sheetal-devi.webp", // 559x613 portrait (v1.4.82 verified PIB replacement; the old file was landscape)
  "real-sumit-antil.webp", // 688x1080 (v1.4.82 verified replacement for the unconfirmed real-sumit-javelin.webp)
  // Games hub posters, 896x1200 (0.75:1) — a 16/9 frame would show
  // only 42% of their width; a 2/3 frame shows 89%.
  "hub-asian-games-2026.webp",
  "hub-asian-para-games-2026.webp",
  "hub-glasgow-2026.webp",
  "hub-la28.webp",
]);

function baseName(src: string | undefined | null): string {
  if (!src) return "";
  const clean = src.split("?")[0].split("#")[0];
  return clean.slice(clean.lastIndexOf("/") + 1).toLowerCase();
}

/* ------------------------------------------------------------------ */
/* Right-sized WebP variants (v1.4.116, Lighthouse: oversized images). */
/* The variants were generated from the verified originals with PIL   */
/* (quality 82, Lanczos) — same photos, smaller files, never a swap.  */
/* Only widths smaller than the original exist; a file whose original */
/* is already small has no entry (or only the 144w avatar). The map   */
/* is the on-disk truth as generated on 25 Nov 2026: a width listed   */
/* here has a file client/public/img/<base>-<width>.webp.             */
/* ------------------------------------------------------------------ */

/** Variant widths that exist on disk, by original file name. */
const RESPONSIVE_VARIANTS: Record<string, number[]> = {
  "badminton-rally.webp": [400, 800, 1200],
  "badminton.webp": [400, 800],
  "boxing.webp": [400, 800],
  "celebration.webp": [400, 800],
  "cricket.webp": [400, 800],
  "crowd.webp": [400, 800, 1200],
  "golf-mcilroy-players-2014.webp": [400, 800, 1200],
  "hero-javelin.webp": [400, 800, 1200],
  "hockey.webp": [400, 800, 1200],
  "real-abhay-singh.webp": [144],
  "real-abhinav-bindra.webp": [144, 400, 800],
  "real-aditi-ashok.webp": [144, 400, 800, 1200],
  "real-aishwary-pratap-singh-tomar.webp": [144, 400, 800],
  "real-aman-sehrawat.webp": [144],
  "real-animesh-kujur.webp": [144],
  "real-ankita-bhakat.webp": [144, 400, 800],
  "real-antim.webp": [144, 400],
  "real-bajrang-punia.webp": [144, 400],
  "real-deepak-punia.webp": [144, 400],
  "real-dhiraj-bommadevara.webp": [144, 400, 800],
  "real-diksha-dagar.webp": [144, 400],
  "real-elavenil-valarivan.webp": [144, 400, 800, 1200],
  "real-esha-singh.webp": [144],
  "real-gagan-narang.webp": [144, 400, 800],
  "real-joshana-chinappa.webp": [144, 400, 800, 1200],
  "real-jyothi-surekha-vennam.webp": [144],
  "real-karnam-malleswari.webp": [144, 400],
  "real-leander-paes.webp": [144, 400, 800, 1200],
  "real-lovlina-borgohain.webp": [144],
  "real-mairaj-ahmad-khan.webp": [144, 400, 800, 1200],
  "real-manpreet-kaur.webp": [144, 400, 800, 1200],
  "real-manu-bhaker.webp": [144, 400, 800, 1200],
  "real-mary-kom.webp": [144, 400],
  "real-milkha-singh.webp": [144, 400],
  "real-mirabai-chanu.webp": [144, 400, 800, 1200],
  "real-nagoya-stadium.webp": [400, 800, 1200],
  "real-naorem-roshibina-devi.webp": [144, 400],
  "real-neeraj-chopra.webp": [144, 400, 800, 1200],
  "real-nethra-kumanan.webp": [144, 400, 800],
  "real-niraj-kumar.webp": [144, 400, 800],
  "real-norman-pritchard.webp": [144],
  "real-p-t-usha.webp": [144, 400],
  "real-parul-chaudhary.webp": [144, 400],
  "real-poovamma-raju-machettira.webp": [144, 400, 800],
  "real-pv-sindhu.webp": [144, 400, 800],
  "real-rajesh-ramesh.webp": [144, 400, 800, 1200],
  "real-rajyavardhan-singh-rathore.webp": [144, 400, 800],
  "real-ravi-kumar-dahiya.webp": [144],
  "real-relay-action.webp": [400, 800, 1200],
  "real-sahil-rajesh-jadhav.webp": [144, 400, 800],
  "real-saina-nehwal.webp": [144, 400, 800, 1200],
  "real-sakshi-malik.webp": [144],
  "real-sarvesh-anil-kushare.webp": [144, 400, 800],
  "real-shafali-verma.webp": [144, 400, 800],
  "real-sheetal-devi.webp": [144, 400],
  "real-sreeshankar.webp": [144, 400, 800],
  "real-srihari-nataraj.webp": [144, 400, 800],
  "real-sumit-antil.webp": [144, 400],
  "real-suruchi.webp": [144, 400, 800],
  "real-sushil-kumar.webp": [144, 400, 800],
  "real-swapnil-kusale.webp": [144],
  "real-tajinderpal-singh-toor.webp": [144, 400, 800, 1200],
  "real-tejaswin-shankar.webp": [144],
  "real-vijay-kumar.webp": [144, 400, 800, 1200],
  "real-vijender-singh.webp": [144, 400],
  "real-vishal-thennarasu-kayalvizhi.webp": [144, 400],
  "real-vithya-ramraj.webp": [144, 400],
  "real-women-s-cricket-t20-team.webp": [144, 400, 800, 1200],
  "real-women-s-hockey-team.webp": [144, 400, 800],
  "real-women-s-kabaddi-team.webp": [144, 400, 800, 1200],
  "real-yogeshwar-dutt.webp": [144, 400, 800, 1200],
  // v1.4.158: OVO Hydro, Glasgow at night (Wikimedia Commons, CC BY-SA
  // 2.0, Thomas Nugent, Sep 2026) — Glasgow 2026 hero. Only 800/1200w
  // variants exist on disk; no 400w.
  "ovo-hydro-glasgow.webp": [800, 1200],
  "relay.webp": [400, 800, 1200],
  "shooting.webp": [400, 800, 1200],
  "stadium.webp": [400, 800, 1200],
};

function variantSrcSet(src: string, widths: number[]): string | undefined {
  const clean = src.split("?")[0].split("#")[0];
  const slash = clean.lastIndexOf("/");
  const dir = slash >= 0 ? clean.slice(0, slash) : "";
  const file = slash >= 0 ? clean.slice(slash + 1) : clean;
  const stem = file.replace(/\.webp$/i, "");
  const have = (RESPONSIVE_VARIANTS[file.toLowerCase()] ?? []).filter((w) => widths.includes(w));
  if (have.length === 0) return undefined;
  return have.map((w) => `${dir}/${stem}-${w}.webp ${w}w`).join(", ");
}

/**
 * srcSet for card / profile / hero use (400/800/1200w). Undefined when
 * the file has no card-size variant — the original is already small, or
 * the file is not in the variant set. Callers keep the original as
 * `src` (the fallback) and pass the matching `sizes`.
 */
export function responsiveSrcSet(src: string | undefined | null): string | undefined {
  if (!src) return undefined;
  return variantSrcSet(src, [400, 800, 1200]);
}

/**
 * srcSet for the 72px legacy athlete avatars (144w = 2x DPR).
 * Undefined when the file has no 144w variant.
 */
export function avatarSrcSet(src: string | undefined | null): string | undefined {
  if (!src) return undefined;
  return variantSrcSet(src, [144]);
}

/** True when the card photo is a known portrait file. */
export function isPortraitCardImage(src: string | undefined | null): boolean {
  return PORTRAIT_CARD_IMAGES.has(baseName(src));
}

/**
 * Frame aspect for a news / Desk card (news.tsx Desk cards).
 * Portrait -> aspect-[2/3] (photo whole); anything else -> 16/9.
 */
export function newsCardAspectClass(src: string | undefined | null): string {
  return isPortraitCardImage(src) ? "aspect-[2/3]" : "aspect-[16/9]";
}

/**
 * Frame aspect for a StoryCard (news archive, article "Keep
 * reading", athlete / Games story grids). Portrait -> 2/3;
 * anything else -> the existing 16/10.
 */
export function storyCardAspectClass(src: string | undefined | null): string {
  return isPortraitCardImage(src) ? "aspect-[2/3]" : "aspect-[16/10]";
}

/**
 * Extra class for the homepage Desk rail's .desk-media (which is
 * 16/9 in mi-home-v18.css). Portrait -> the 2/3 modifier, which
 * the stylesheet defines next to .desk-media.
 */
export function deskMediaPortraitClass(src: string | undefined | null): string {
  return isPortraitCardImage(src) ? "desk-media--portrait" : "";
}

