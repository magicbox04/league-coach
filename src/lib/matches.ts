import type { DatabaseSync } from "node:sqlite";
import type { RiotId } from "./config";
import { findAccount, getItemCatalog, getMatch, listMatchIds } from "./db/repository";
import { computeMatchMetrics, type MatchMetrics } from "./metrics";
import { aggregate, type AggregateStats } from "./metrics/aggregate";
import { patchOf, type ItemCatalog } from "./riot/items";

/** 패치별 아이템 정보를 DB에서 읽되, 같은 패치는 한 번만 읽는다 */
function catalogReader(db: DatabaseSync) {
  const cache = new Map<string, ItemCatalog | undefined>();
  return (gameVersion: string | undefined) => {
    if (!gameVersion) return undefined;
    const patch = patchOf(gameVersion);
    if (!cache.has(patch)) cache.set(patch, getItemCatalog(db, patch));
    return cache.get(patch);
  };
}

/** 이보다 적은 판으로는 평균을 보여 주지 않는다. */
export const MIN_GAMES_FOR_AVERAGE = 3;

/** 저장된 최근 경기의 내 지표. 아직 동기화 전이면 빈 배열. */
export function loadMyMatches(db: DatabaseSync, riotId: RiotId, limit = 20): MatchMetrics[] {
  const account = findAccount(db, riotId.gameName, riotId.tagLine);
  if (!account) return [];
  const catalogFor = catalogReader(db);
  return listMatchIds(db, limit).flatMap((matchId) => {
    const stored = getMatch(db, matchId);
    if (!stored) return [];
    const { match, timeline } = stored;
    return [computeMatchMetrics(match, timeline, account.puuid, catalogFor(match.info.gameVersion))];
  });
}

/** 저장된 한 경기의 내 지표. 경기나 계정이 없으면 undefined. */
export function loadMyMatch(db: DatabaseSync, riotId: RiotId, matchId: string): MatchMetrics | undefined {
  const account = findAccount(db, riotId.gameName, riotId.tagLine);
  const stored = getMatch(db, matchId);
  if (!account || !stored) return undefined;
  const catalog = catalogReader(db)(stored.match.info.gameVersion);
  return computeMatchMetrics(stored.match, stored.timeline, account.puuid, catalog);
}

/** 최근 limit판의 내 평균. 판 수가 MIN_GAMES_FOR_AVERAGE보다 적으면 undefined. */
export function loadMyAverage(db: DatabaseSync, riotId: RiotId, limit = 50): AggregateStats | undefined {
  const stats = aggregate(loadMyMatches(db, riotId, limit));
  return stats.games >= MIN_GAMES_FOR_AVERAGE ? stats : undefined;
}
