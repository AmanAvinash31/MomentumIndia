import { describe, it, expect } from "vitest";
import { extractLiteralScore, cleanText, formatISTDate, LISTED_SPORTS, SPORT_SEARCH_TERMS, classifySport, resolveResultSport } from "../../server/sports-agent";
import { coerce } from "../../server/routes-live";
import { Limit } from "../../server/routes-agent";
import { z } from "zod";

describe("LISTED_SPORTS extended list (v1.4.0: big missing sports)", () => {
  const added = [
    "Chess", "Basketball", "Volleyball", "Handball", "Rugby", "Netball",
    "Taekwondo", "Gymnastics", "Motorsport", "Triathlon", "Esports",
    "Baseball", "Karate", "Powerlifting", "Bodybuilding", "Skateboarding",
    "Surfing", "Ice Hockey", "Kickboxing", "Muaythai",
    "Fencing", "Kho Kho", "Billiards and Snooker", "Sport Climbing",
    "Pickleball", "Softball", "Roller Sports", "Pencak Silat", "Water Polo",
  ];
  const excludedNiche = [
    "Gilli-Danda", "Gatka", "Mallakhamb", "Thang-Ta", "Kalaripayattu",
    "Woodball", "Tug of War", "Arm Wrestling", "Bridge", "Yoga",
    "Multi-sport", "Running", "Para-sports", "Open-water swimming",
    "Canoeing and Kayaking",
  ];

  it("covers 55 sports: the original 26 plus the 29 big missing ones", () => {
    expect(LISTED_SPORTS).toHaveLength(55);
    expect(new Set(LISTED_SPORTS).size).toBe(55);
    for (const sport of added) expect(LISTED_SPORTS).toContain(sport);
  });

  it("keeps the existing label spellings (Sepaktakraw, Kho Kho) with no duplicates", () => {
    expect(LISTED_SPORTS).toContain("Sepaktakraw");
    expect(LISTED_SPORTS).not.toContain("Sepak Takraw");
    expect(LISTED_SPORTS).toContain("Kho Kho");
  });

  it("leaves out the niche/indigenous sports and umbrella labels", () => {
    for (const sport of excludedNiche) expect(LISTED_SPORTS).not.toContain(sport);
  });

  it("has a search term for every listed sport", () => {
    for (const sport of LISTED_SPORTS) {
      expect(SPORT_SEARCH_TERMS[sport]).toBeTruthy();
    }
  });
});

describe("classifySport for the added sports", () => {
  it.each([
    ["India beat Korea 3-1 in ice hockey final", "Ice Hockey"],
    ["Indian triathlete wins Ironman 70.3", "Triathlon"],
    ["Triathlon: Indian wins despite marathon leg", "Triathlon"],
    ["India kickboxer beats Thai champion", "Kickboxing"],
    ["Muaythai: Indian wins gold at Asian championship", "Muaythai"],
    ["Praggnanandhaa wins chess title", "Chess"],
    ["India beat Pakistan in basketball qualifier", "Basketball"],
    ["Indian volleyball team wins Asian championship", "Volleyball"],
    ["Indian taekwondo athlete wins gold", "Taekwondo"],
    ["Dipa Karmakar gymnastics gold", "Gymnastics"],
    ["Indian driver wins Formula 1 support race", "Motorsport"],
    ["Indian esports team wins BGMI title", "Esports"],
    ["India baseball team wins", "Baseball"],
    ["Indian karate athlete wins gold", "Karate"],
    ["Indian powerlifter wins world title", "Powerlifting"],
    ["Indian bodybuilder wins Mr Asia", "Bodybuilding"],
    ["Indian skateboarder wins street gold", "Skateboarding"],
    ["Indian surfer wins Asian surfing title", "Surfing"],
    ["Bhavani Devi wins fencing gold", "Fencing"],
    ["India win Kho Kho World Cup final", "Kho Kho"],
    ["Pankaj Advani wins snooker title", "Billiards and Snooker"],
    ["Indian wins sport climbing gold", "Sport Climbing"],
    ["India pickleball team wins", "Pickleball"],
    ["India softball team wins national title", "Softball"],
    ["Anirudhan Vinod wins roller skating gold", "Roller Sports"],
    ["India win pencak silat gold at Khelo India", "Pencak Silat"],
    ["India water polo team wins", "Water Polo"],
  ])("classifies %s as %s", (headline, sport) => {
    expect(classifySport(headline)).toBe(sport);
  });

  it("does not mislabel bare 'climbing' or bare 'skating' metaphors", () => {
    expect(classifySport("India climbing the rankings after series win")).toBe("General");
    expect(classifySport("Indian figure skater wins national title")).toBe("General");
  });

  it("resolves results to the queried new sport from the story text", () => {
    expect(resolveResultSport("Ice Hockey", "India beat Korea 3-1 in the ice hockey final")).toBe("Ice Hockey");
    expect(resolveResultSport("Chess", "Gukesh beats Carlsen in chess thriller")).toBe("Chess");
  });
});

describe("extractLiteralScore unit tests", () => {
  it("must NOT parse as scores: 21-19, 18-21, 21-18", () => {
    expect(extractLiteralScore("21-19, 18-21, 21-18")).toBeNull();
  });

  it("must NOT parse as scores: 2026-27", () => {
    expect(extractLiteralScore("ISL 2026-27 season kicks off")).toBeNull();
    expect(extractLiteralScore("2026-27")).toBeNull();
  });

  it("must NOT parse as scores: 24-year-old", () => {
    expect(extractLiteralScore("The 24-year-old athlete claimed victory")).toBeNull();
    expect(extractLiteralScore("24-year-old")).toBeNull();
  });

  it("must NOT parse as scores: 18-24 October", () => {
    expect(extractLiteralScore("Competition runs 18-24 October 2026")).toBeNull();
    expect(extractLiteralScore("18-24 October")).toBeNull();
  });

  it("must NOT parse as scores: 4/5 stars", () => {
    expect(extractLiteralScore("Rated 4/5 stars by reviewers")).toBeNull();
    expect(extractLiteralScore("4/5 stars")).toBeNull();
  });

  it("must parse valid cricket score: 115/4", () => {
    expect(extractLiteralScore("India were 115/4 at stumps")).toBe("115/4");
    expect(extractLiteralScore("115/4")).toBe("115/4");
  });

  it("parses cricket victory margins and single match scorelines", () => {
    expect(extractLiteralScore("India won by 6 wickets against Pakistan")).toBe("won by 6 wickets");
    expect(extractLiteralScore("Bengaluru FC beat FC Goa 3-1 in thrilling match")).toBe("3-1");
  });
});

describe("cleanText unit tests", () => {
  it("strips CDATA blocks cleanly", () => {
    expect(cleanText("<![CDATA[PV Sindhu wins opening round]]>")).toBe("PV Sindhu wins opening round");
  });

  it("strips HTML tags and decodes HTML entities", () => {
    const raw = "<p>India &amp; Japan <b>contest</b> final match &lt;Day 3&gt; &#39;live&#39;</p>";
    expect(cleanText(raw)).toBe("India & Japan contest final match <Day 3> 'live'");
  });

  it("normalizes and trims whitespace", () => {
    expect(cleanText("   Multiple    spaces   between   words   ")).toBe("Multiple spaces between words");
  });
});

describe("formatISTDate at midnight 00:00", () => {
  it("formats correctly across timezone boundary (18:30 UTC = 00:00 IST next day)", () => {
    // 2026-10-24 18:30:00 UTC is exactly 2026-10-25 00:00:00 IST
    const midnightUtc = new Date("2026-10-24T18:30:00.000Z");
    expect(formatISTDate(midnightUtc)).toBe("2026-10-25");

    // 2026-10-24 18:29:59 UTC is still 2026-10-24 in IST
    const justBefore = new Date("2026-10-24T18:29:59.000Z");
    expect(formatISTDate(justBefore)).toBe("2026-10-24");
  });
});

describe("coerce() validator tests", () => {
  const fields = [
    { name: "athlete", label: "Athlete", type: "text" as const, required: true, max: 50 },
    { name: "score", label: "Score", type: "number" as const, required: true },
    { name: "category", label: "Category", type: "select" as const, options: ["gold", "silver", "bronze"], required: true },
    { name: "event_date", label: "Event Date", type: "date" as const },
    { name: "event_time", label: "Event Time", type: "datetime" as const },
  ];

  it("coerces and validates valid body", () => {
    const body = {
      athlete: "Neeraj Chopra",
      score: "89",
      category: "gold",
      event_date: "2026-10-20",
      event_time: "2026-10-20T10:00:00Z",
    };
    const res = coerce(fields, body, false);
    expect(res.error).toBeUndefined();
    expect(res.row?.athlete).toBe("Neeraj Chopra");
    expect(res.row?.score).toBe(89);
    expect(res.row?.category).toBe("gold");
  });

  it("rejects missing required field in non-partial mode", () => {
    const body = { athlete: "Neeraj Chopra" };
    const res = coerce(fields, body, false);
    expect(res.error).toContain("required");
  });

  it("rejects non-numeric values for number fields", () => {
    const body = { athlete: "Neeraj", score: "not-a-number", category: "gold" };
    const res = coerce(fields, body, false);
    expect(res.error).toContain("must be a number");
  });

  it("rejects invalid select options", () => {
    const body = { athlete: "Neeraj", score: 89, category: "platinum" };
    const res = coerce(fields, body, false);
    expect(res.error).toContain("must be one of gold, silver, bronze");
  });
});

describe("Limit helper validator tests", () => {
  const newsLimit = Limit(50, 100);

  it("returns default when limit is invalid or omitted", () => {
    expect(newsLimit.parse(undefined)).toBe(50);
    expect(newsLimit.parse("abc")).toBe(50);
    expect(newsLimit.parse(-1)).toBe(1); // clamped to 1
  });

  it("clamps large values to max", () => {
    expect(newsLimit.parse("1000000000")).toBe(100);
    expect(newsLimit.parse(500)).toBe(100);
  });

  it("allows valid limits within bounds", () => {
    expect(newsLimit.parse("25")).toBe(25);
    expect(newsLimit.parse(75)).toBe(75);
  });
});
