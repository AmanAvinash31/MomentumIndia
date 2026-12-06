/**
 * v1.4.82 — verified athlete photos.
 * 60 of 141 athletes have a verified Wikimedia Commons / PIB photo
 * (~/workspace/athlete-photos/photo-map.md); the other 81 keep the generic
 * sport-image fallback. The Sindhu photo (badminton.webp) must never stand
 * in for another athlete, and hockey.webp never for a non-hockey athlete.
 *
 * v1.4.125: the Commons expansion grew the map to 1,111 keys (1,100
 * files). The 60 original slugs still map to their files; 5 of the 81
 * now have a photo (see the NONE test below).
 *
 * v1.4.164: the sunil-kumar alias (wrestler's site slug → his
 * roster-slug file) grew the map to 1,112 keys and a sixth of the 81
 * now has a photo. The v1.4.164 fix-up removed the nitesh alias
 * (the wrestler's slug showing the shuttler's photo), back to
 * 1,111 keys and 5 of the 81 with a photo.
 */
import fs from "node:fs";
import path from "node:path";
import { ATHLETE_PHOTOS, personalPhoto, mergeAthletes, type Person } from "@/data";

// The 60 slugs with a verified photo (photo-map.md, 22 Nov 2026).
const FOUND = ["abhay-singh", "abhinav-bindra", "aditi-ashok", "aishwary-pratap-singh-tomar", "aman-sehrawat", "animesh-kujur", "ankita-bhakat", "antim", "bajrang-punia", "deepak-punia", "dhiraj-bommadevara", "diksha-dagar", "elavenil-valarivan", "esha-singh", "gagan-narang", "joshana-chinappa", "jyothi-surekha-vennam", "karnam-malleswari", "leander-paes", "lovlina-borgohain", "mairaj-ahmad-khan", "manpreet-kaur", "manu-bhaker", "mary-kom", "milkha-singh", "mirabai-chanu", "naorem-roshibina-devi", "neeraj-chopra", "nethra-kumanan", "niraj-kumar", "norman-pritchard", "p-t-usha", "parul-chaudhary", "poovamma-raju-machettira", "pv-sindhu", "rajesh-ramesh", "rajyavardhan-singh-rathore", "ravi-kumar-dahiya", "sahil-rajesh-jadhav", "saina-nehwal", "sakshi-malik", "sarvesh-anil-kushare", "shafali-verma", "sheetal-devi", "sreeshankar", "srihari-nataraj", "sumit-antil", "suruchi", "sushil-kumar", "swapnil-kusale", "tajinderpal-singh-toor", "tejaswin-shankar", "vijay-kumar", "vijender-singh", "vishal-thennarasu-kayalvizhi", "vithya-ramraj", "women-s-cricket-t20-team", "women-s-hockey-team", "women-s-kabaddi-team", "yogeshwar-dutt"] as const;
// The 81 athletes with no verified free photo.
const NONE = ["aashima-ahlawat", "abinaya-rajarajan", "akash-yumnam", "aman", "anahat-singh", "anant-jeet-singh-naruka", "ancy-sojan-edappilly", "ankush", "arun", "ashi-chouksey", "baranica-elangovan", "bhavtegh-singh-gill", "bobby-kumar", "chikitha-taniparthi", "dharmveer-choudhary", "diya-parag-chitale", "ganesh-mani-ratnam-thirumuru", "gulveer-singh", "gurindervir-singh", "harita-bhadra", "harshita-tomar", "himanshu-dhillon", "indian-mens-hockey-team", "jay-kumar", "jay-meena", "kamaljeet", "kapil-pokhariya", "kd-jadhav", "kiran", "kirti-sharma", "kumkum-anil-mohod", "kushal-dalal", "kynan-darius-chenai", "lokhon-singh-elangbam", "maheshwari-chauhan", "malemnganba-singh-sorokhaibam", "manisha-keer", "manu-francis", "manu-thekkinalil-saji", "manush-utpalbhai-shah", "men-s-badminton-team", "men-s-cricket-t20-team", "men-s-hockey-team", "men-s-kabaddi-team", "narender", "neeraj-chauhan", "neeru-dhanda", "nitesh", "parinaaz-dhaliwal", "parth-rakesh-mane", "parveen", "pincky-balhara", "pooja", "prachi", "pranavi-sharath-urs", "prince-kurisinkal-noble", "prithika-pradeep", "priya", "raiza-dhillon", "ram-kumar-sharma", "rohit-yadav", "rudrankksh-balasaheb-patil", "salman-khan", "satnam-singh", "sawan-barwal", "seema", "shameena-riaz", "shital-verma", "sneha-sathyanarayana-shanuvalli", "sonam-uttam-maskar", "suchika-tariyal", "sujeet", "sunil-kumar", "suraj-kumar-chand", "tanvi-khanna", "tilottama-sen", "veer-manish-chotrani", "velavan-senthilkumar", "vidarsa-kochalumkal-vinod", "yashdeep-sanjay-bhoge", "yashvir-singh"] as const;

const imgPath = (f: string) => path.resolve(__dirname, "../../client/public/img", f);

describe("v1.4.82 athlete photos", () => {
  it("the original 60 slugs still map to /img/real-<slug>.webp (map now holds 1,111 keys)", () => {
    expect(Object.keys(ATHLETE_PHOTOS)).toHaveLength(1111);
    for (const slug of FOUND) {
      expect(ATHLETE_PHOTOS[slug]).toBe(`/img/real-${slug}.webp`);
    }
  });

  it("all 60 photo files exist on disk and are non-empty WebP", () => {
    for (const slug of FOUND) {
      const p = imgPath(`real-${slug}.webp`);
      expect(fs.existsSync(p)).toBe(true);
      const buf = fs.readFileSync(p);
      expect(buf.length).toBeGreaterThan(1000);
      // RIFF....WEBP magic
      expect(buf.subarray(0, 4).toString("latin1")).toBe("RIFF");
      expect(buf.subarray(8, 12).toString("latin1")).toBe("WEBP");
    }
  });

  it("the 81 athletes without a verified photo in v1.4.82: 5 now have one, 76 still do not", () => {
    // v1.4.125: the Commons expansion wired 4 of the 81 — Ancy Sojan
    // Edappilly and Kushal Dalal (roster slug == site slug) plus Diya
    // Parag Chitale and K. D. Jadhav (site-slug aliases to their
    // roster-slug files). v1.4.164: Sunil Kumar the wrestler (site
    // slug sunil-kumar) gained his roster-slug file the same way.
    // The v1.4.164 fix-up removed the sixth entry: "nitesh" here was
    // the wrestler's slug showing Kumar Nitesh's photo — the
    // shuttler's photo now resolves by his own slug 'kumar-nitesh'
    // and the wrestler has no verified photo. The other 76 keep the
    // generic sport-image fallback.
    const NOW_HAVE: Record<string, string> = {
      "ancy-sojan-edappilly": "/img/real-ancy-sojan-edappilly.webp",
      "kushal-dalal": "/img/real-kushal-dalal.webp",
      "diya-parag-chitale": "/img/real-diya-chitale.webp",
      "kd-jadhav": "/img/real-khashaba-dadasaheb-jadhav.webp",
      "sunil-kumar": "/img/real-sunil-kumar-wrestling.webp",
    };
    for (const slug of NONE) {
      const want = NOW_HAVE[slug];
      if (want) {
        expect(personalPhoto(slug)).toBe(want);
      } else {
        expect(personalPhoto(slug)).toBeNull();
        expect(ATHLETE_PHOTOS[slug]).toBeUndefined();
      }
    }
  });

  it("every merged athlete has an img, personal where one exists", () => {
    const merged = mergeAthletes([]);
    expect(merged.length).toBeGreaterThanOrEqual(138);
    for (const p of merged) {
      expect(typeof p.img).toBe("string");
      expect(p.img.startsWith("/img/")).toBe(true);
      if ((FOUND as readonly string[]).includes(p.slug)) {
        expect(p.img).toBe(`/img/real-${p.slug}.webp`);
      }
    }
  });

  it("no non-Sindhu athlete resolves to badminton.webp (the Sindhu photo)", () => {
    const merged = mergeAthletes([]);
    for (const p of merged) {
      if (p.img === "/img/badminton.webp") {
        expect(p.slug).toBe("pv-sindhu");
      }
    }
    // spot-check the known badminton players without a photo
    const bySlug = new Map(merged.map((p) => [p.slug, p]));
    for (const slug of ["kidambi-srikanth", "lakshya-sen", "satwiksairaj-rankireddy", "chirag-shetty"]) {
      const p = bySlug.get(slug);
      if (p) expect(p.img).toBe("/img/badminton-rally.webp");
    }
  });

  it("no non-hockey athlete resolves to hockey.webp", () => {
    const merged = mergeAthletes([]);
    for (const p of merged) {
      if (p.img === "/img/hockey.webp") {
        expect(p.sport.toLowerCase()).toContain("hockey");
      }
    }
  });

  it("database-only athletes pick up their personal photo (sheetal, sumit)", () => {
    const db = [
      { slug: "sheetal-devi", name: "Sheetal Devi", sport: "Archery", gender: "female", img: "/img/archery.webp", career: [], featured: false },
      { slug: "sumit-antil", name: "Sumit Antil", sport: "Athletics", gender: "male", img: "/img/relay.webp", career: [], featured: false },
      { slug: "indian-mens-hockey-team", name: "Indian Men's Hockey Team", sport: "Hockey", gender: "male", img: "/img/hockey.webp", career: [], featured: false },
    ] as unknown as Person[];
    const merged = mergeAthletes(db);
    const bySlug = new Map(merged.map((p) => [p.slug, p]));
    expect(bySlug.get("sheetal-devi")?.img).toBe("/img/real-sheetal-devi.webp");
    expect(bySlug.get("sumit-antil")?.img).toBe("/img/real-sumit-antil.webp");
    expect(bySlug.get("indian-mens-hockey-team")?.img).toBe("/img/hockey.webp");
  });
});
