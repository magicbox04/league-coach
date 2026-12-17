import type { DatabaseSync } from "node:sqlite";
import { findAccount, hasMatch, saveAccount, saveMatch } from "@/lib/db/repository";
import type { RiotClient } from "@/lib/riot/client";

export type SyncClient = Pick<RiotClient, "getAccountByRiotId" | "getMatchIds" | "getMatch" | "getTimeline">;

export interface SyncOptions {
  gameName: string;
  tagLine: string;
  /** 한 번에 거슬러 올라갈 최대 경기 수. */
  maxMatches?: number;
  /** match-v5 ID 목록 한 페이지 크기 (Riot 최대 100). */
  pageSize?: number;
}

export interface SyncResult {
  puuid: string;
  newMatches: number;
}

/**
 * 새 경기만 받아 저장한다.
 * - 계정 puuid는 DB에 있으면 다시 부르지 않는다.
 * - ID 목록은 최신순이라, 이미 저장된 ID를 만나면 거기서 멈춘다.
 * - 오래된 경기부터 저장해서, 중간에 실패해도 다음 동기화에 빈 구간이 생기지 않는다.
 */
export async function syncMatches(db: DatabaseSync, client: SyncClient, options: SyncOptions): Promise<SyncResult> {
  const { gameName, tagLine, maxMatches = 100, pageSize = 100 } = options;

  let account = findAccount(db, gameName, tagLine);
  if (!account) {
    account = await client.getAccountByRiotId(gameName, tagLine);
    saveAccount(db, account, { gameName, tagLine });
  }

  const newIds = await collectNewMatchIds(db, client, account.puuid, maxMatches, pageSize);
  for (const matchId of newIds.toReversed()) {
    const match = await client.getMatch(matchId);
    const timeline = await client.getTimeline(matchId);
    saveMatch(db, match, timeline);
  }

  return { puuid: account.puuid, newMatches: newIds.length };
}

async function collectNewMatchIds(
  db: DatabaseSync,
  client: SyncClient,
  puuid: string,
  maxMatches: number,
  pageSize: number,
): Promise<string[]> {
  const newIds: string[] = [];
  for (let start = 0; start < maxMatches; start += pageSize) {
    const count = Math.min(pageSize, maxMatches - start);
    const ids = await client.getMatchIds(puuid, { start, count });
    const knownIndex = ids.findIndex((id) => hasMatch(db, id));
    if (knownIndex >= 0) {
      newIds.push(...ids.slice(0, knownIndex));
      break;
    }
    newIds.push(...ids);
    if (ids.length < count) break;
  }
  return newIds;
}
