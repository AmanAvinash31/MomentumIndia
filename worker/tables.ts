import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AsianParaResults, type ParaResults } from "../client/src/components/asian-para";
import { ALL_TIME_TOTAL, MEDAL_COUNTS, PARA_COUNTS } from "../client/src/data/medals-canonical";
import { OPEN_FACILITIES } from "../client/src/data/rise";
import { ASIAN_PARA } from "../shared/search-policy";
import { escapeText as esc } from "./discovery";
import type { Env } from "./types";

function rows<T>(text?: string): T[] {
  try {
    const data = JSON.parse(text || "[]");
    return Array.isArray(data) ? data : [];
  } catch { return []; }
}

export async function paraResults(env: Env): Promise<ParaResults> {
  const record = await env.DB.prepare(
    "SELECT table_json, top_athletes_json FROM paralympic_telemetry WHERE id=? AND year=2026",
  ).bind("asian-para-games-2026").first<{ table_json: string; top_athletes_json: string }>();
  return { table: rows(record?.table_json), topAthletes: rows(record?.top_athletes_json) };
}

function table(caption: string, columns: string[], values: (string | number)[][]) {
  return '<div style="overflow:auto"><table><caption>' + esc(caption) + '</caption><thead><tr>' +
    columns.map(v => '<th scope="col">' + esc(v) + '</th>').join("") + '</tr></thead><tbody>' +
    values.map(row => '<tr>' + row.map(v => '<td style="padding:.25rem .6rem">' + esc(String(v)) + '</td>').join("") +
    '</tr>').join("") + '</tbody></table></div>';
}

export function primaryTable(path: string, data?: unknown) {
  if (path === ASIAN_PARA) {
    return renderToStaticMarkup(createElement(AsianParaResults, { results: (data as { results?: ParaResults })?.results }));
  }
  if (path === "/medals" || path === "/legacy" || path === "/para") {
    const para = path === "/para";
    const totals = para ? PARA_COUNTS.map(x => ({ games: x.edition, split: x.split })) :
      [...Object.values(MEDAL_COUNTS), { games: "All three Games", split: ALL_TIME_TOTAL }];
    return table(para ? "India at the Asian Para Games" : "India’s all-time medal record",
      ["Games", "Gold", "Silver", "Bronze", "Total"],
      totals.map(({ games, split: s }) => [games, s.gold, s.silver, s.bronze, s.total]));
  }
  if (path === "/facilities") {
    const states = new Map<string, [number, number]>();
    let ncoe = 0;
    let stc = 0;
    let ext = 0;
    let academies = 0;
    for (const f of OPEN_FACILITIES) {
      const counts = states.get(f.state) ?? [0, 0];
      counts[f.kind === "sai" ? 0 : 1]++;
      states.set(f.state, counts);
      if (f.kind === "sai") {
        if (f.type === "NCOE") ncoe++;
        else if (f.type === "STC") stc++;
        else ext++;
      } else {
        academies++;
      }
    }
    const sortedStates = [...states].sort(([a], [b]) => a.localeCompare(b));
    const summary = '<p>' + esc(
      `${OPEN_FACILITIES.length} accredited facilities across ${sortedStates.length} states and union territories: ${ncoe} National Centres of Excellence (NCOE), ${stc} SAI Training Centres (STC), ${ext} SAI extension centres, and ${academies} Khelo India accredited academies.`
    ) + '</p>';
    return summary + table("Open training facilities by state and union territory", ["State or UT", "SAI centres", "Khelo India academies"],
      sortedStates.map(([state, counts]) => [state, ...counts]));
  }
  return "";
}
