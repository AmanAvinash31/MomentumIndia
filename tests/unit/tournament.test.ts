import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  filters,
  profileKey,
  resultSlice,
  selectResults,
  tournamentUrl,
  youthGames,
  type ResultRow,
} from "../../shared/tournament";
import { tournamentRows } from "../../worker/tournament";
import type { Env } from "../../worker/types";

const result: ResultRow = {
  state: "Maharashtra",
  sport: "Athletics",
  event: 11,
  name: "1000 Mtr Run",
  gender: "M",
  medal: "gold",
  athlete: "Test Athlete",
  team: 0,
  date: null,
};
describe("tournament navigation", () => {
  it("maps event programme labels to official medal sports", () => {
    for (const [label, sport] of [
      ["Softball (Debut)", "Softball"],
      ["Kalarippayattu", "Kalaripayattu"],
      ["Kho Kho", "Kho-Kho"],
      ["Sailing (Demo)", "Sailing"],
    ]) {
      expect(tournamentUrl(youthGames, { sport: label })).toBe(
        tournamentUrl(youthGames, { sport }),
      );
    }
  });
  it("keeps all drilldowns on the edition route and preserves other facets when stepping back", () => {
    const href = tournamentUrl(youthGames, resultSlice(result));
    expect(href).toBe(
      "/khelo-india-medal-tally?edition=kiyg-2026&state=Maharashtra&sport=Athletics&event=11&medal=Gold&athlete=Test+Athlete",
    );
    const params = new URL(href, "https://themomentumindia.com").searchParams;
    const rows: ResultRow[] = [
      result,
      { ...result, medal: "silver" },
      { ...result, state: "Kerala" },
    ];
    expect(selectResults(rows, filters(params))).toEqual([result]);
    params.delete("medal");
    expect(selectResults(rows, filters(params))).toEqual(rows.slice(0, 2));
    expect(
      selectResults(rows, {
        event: "1000 mtr run",
        sport: "athletics",
        state: "kerala",
      }),
    ).toEqual(rows.slice(2));
  });
  it("only associates a unique multi-part name in the same sport", async () => {
    expect(profileKey("Test", "Athletics")).toBe("");
    const index = {
      [profileKey("Test Athlete", "Athletics")]: "test-athlete",
      [profileKey("Shared Name", "Athletics")]: "",
    };
    const env = {
      DB: {
        prepare: () => ({
          bind: () => ({
            first: async () => ({
              payload: JSON.stringify([
                result,
                { ...result, sport: "Boxing" },
                { ...result, athlete: "Shared Name" },
              ]),
            }),
          }),
        }),
      },
      ASSETS: { fetch: async () => Response.json(index) },
    } as unknown as Env;
    expect(
      (await tournamentRows(env, youthGames)).map((r) => r.profile),
    ).toEqual(["test-athlete", undefined, undefined]);
  });
  it("publishes the completed D1 sync and retains the last nonempty snapshot", () => {
    const db = new DatabaseSync(":memory:");
    try {
      db.exec(`CREATE TABLE worker_snapshots(dataset TEXT,part INTEGER,revision INTEGER,payload TEXT,PRIMARY KEY(dataset,part));
 CREATE TABLE events_2026(event_id TEXT PRIMARY KEY,coverage_json TEXT,data_verified_at TEXT);
 INSERT INTO events_2026 VALUES('v-302',NULL,NULL);`);
      for (const name of [
        "0014_khelo_india_medal_tally",
        "0015_tournament_results",
      ])
        db.exec(readFileSync("migrations/" + name + ".sql", "utf8"));
      db.exec(`INSERT INTO khelo_india_sync_meta VALUES('kiyg-2026','Youth','Telangana','December',1,1,1,0,0,1,NULL,'source','2026-12-20');
 INSERT INTO khelo_india_events VALUES(1,11,1,'athletics','Athletics',1,'maharashtra','Maharashtra','1000 Mtr Run','M','gold','individual','Test Athlete',NULL,NULL);`);
      const read = () =>
        db
          .prepare(
            "SELECT payload FROM worker_snapshots WHERE dataset='tournament:kiyg-2026'",
          )
          .get()?.payload;
      expect(read()).toBeUndefined();
      db.exec(
        "UPDATE events_2026 SET coverage_json='{}',data_verified_at='2026-12-20'",
      );
      expect(JSON.parse(String(read()))).toEqual([result]);
      db.exec(
        "DELETE FROM khelo_india_events; UPDATE events_2026 SET coverage_json='{}'",
      );
      expect(JSON.parse(String(read()))).toEqual([result]);
    } finally {
      db.close();
    }
  });
});
