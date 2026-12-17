import type { DatabaseSync } from "node:sqlite";
import type { RiotId } from "./config";
import { loadMyMatches } from "./matches";
import { buildWeeklySummary, listWeekKeys, parseWeekKey, type WeeklySummary } from "./weekly";

/** 주간 리포트에 쓰는 최대 경기 수 */
const WEEKLY_GAMES = 500;

export interface WeeklyPageData {
  week: WeeklySummary;
  /** 경기가 있는 주, 최근 주부터 */
  weekKeys: string[];
}

/**
 * 요청한 주(키가 없으면 경기가 있는 가장 최근 주)의 요약.
 * 키 형식이 틀렸거나 저장된 경기가 하나도 없으면 undefined.
 */
export function loadWeeklyData(db: DatabaseSync, riotId: RiotId, key?: string): WeeklyPageData | undefined {
  const matches = loadMyMatches(db, riotId, WEEKLY_GAMES);
  const weekKeys = listWeekKeys(matches);
  const start = parseWeekKey(key ?? weekKeys[0] ?? "");
  if (start === undefined) return undefined;
  return { week: buildWeeklySummary(matches, start), weekKeys };
}
