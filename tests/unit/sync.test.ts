import { describe, expect, it } from "vitest";
import { openDatabase } from "@/lib/db/database";
import { findAccount, listMatchIds, saveMatch } from "@/lib/db/repository";
import type { MatchIdsQuery } from "@/lib/riot/client";
import { syncMatches, type SyncClient } from "@/lib/sync";
import account from "../fixtures/riot/account.json";
import { makeMatch } from "../fixtures/make-match";

/** 최신순 matchId 목록을 가진 가짜 Riot 클라이언트. 호출을 기록한다. */
function fakeClient(allIds: string[], options: { failOn?: string } = {}) {
  const calls: string[] = [];
  // 목록 앞쪽(최신)일수록 시작 시각이 늦다.
  const creation = (id: string) => 1_000_000 - allIds.indexOf(id);
  const client: SyncClient = {
    async getAccountByRiotId() {
      calls.push("account");
      return account;
    },
    async getMatchIds(_puuid: string, { start = 0, count = 20 }: MatchIdsQuery = {}) {
      calls.push(`ids:${start}:${count}`);
      return allIds.slice(start, start + count);
    },
    async getMatch(id: string) {
      calls.push(`match:${id}`);
      if (id === options.failOn) throw new Error("네트워크 오류");
      return makeMatch(id, creation(id)).match;
    },
    async getTimeline(id: string) {
      calls.push(`timeline:${id}`);
      return makeMatch(id, creation(id)).timeline;
    },
  };
  return { client, calls };
}

const ids = (n: number) => Array.from({ length: n }, (_, i) => `KR_${n - i}`); // 최신순

describe("syncMatches", () => {
  it("처음에는 계정과 모든 경기를 받아 저장한다", async () => {
    const db = openDatabase(":memory:");
    const { client, calls } = fakeClient(ids(3));
    const result = await syncMatches(db, client, { gameName: "테스트 소환사", tagLine: "KR1" });

    expect(result).toEqual({ puuid: account.puuid, newMatches: 3 });
    expect(findAccount(db, "테스트 소환사", "KR1")?.puuid).toBe(account.puuid);
    expect(listMatchIds(db)).toEqual(["KR_3", "KR_2", "KR_1"]);
    // 오래된 경기부터 받는다.
    expect(calls.filter((c) => c.startsWith("match:"))).toEqual(["match:KR_1", "match:KR_2", "match:KR_3"]);
  });

  it("두 번째에는 계정을 다시 부르지 않고 새 경기만 받는다", async () => {
    const db = openDatabase(":memory:");
    await syncMatches(db, fakeClient(ids(3)).client, { gameName: "테스트 소환사", tagLine: "KR1" });

    const { client, calls } = fakeClient(ids(5));
    const result = await syncMatches(db, client, { gameName: "테스트 소환사", tagLine: "KR1" });

    expect(result.newMatches).toBe(2);
    expect(calls).not.toContain("account");
    expect(calls.filter((c) => c.startsWith("match:"))).toEqual(["match:KR_4", "match:KR_5"]);
  });

  it("새 경기가 없으면 ID 목록만 한 번 부른다", async () => {
    const db = openDatabase(":memory:");
    await syncMatches(db, fakeClient(ids(3)).client, { gameName: "a", tagLine: "b" });
    const { client, calls } = fakeClient(ids(3));
    expect((await syncMatches(db, client, { gameName: "a", tagLine: "b" })).newMatches).toBe(0);
    expect(calls).toEqual(["ids:0:100"]);
  });

  it("저장된 경기를 만날 때까지 여러 페이지를 넘긴다", async () => {
    const db = openDatabase(":memory:");
    const { match, timeline } = makeMatch("KR_1");
    saveMatch(db, match, timeline);
    const { client, calls } = fakeClient(ids(7));
    const result = await syncMatches(db, client, { gameName: "a", tagLine: "b", pageSize: 3 });

    expect(result.newMatches).toBe(6);
    expect(calls.filter((c) => c.startsWith("ids:"))).toEqual(["ids:0:3", "ids:3:3", "ids:6:3"]);
  });

  it("maxMatches보다 많이 거슬러 올라가지 않는다", async () => {
    const db = openDatabase(":memory:");
    const { client, calls } = fakeClient(ids(10));
    const result = await syncMatches(db, client, { gameName: "a", tagLine: "b", maxMatches: 4, pageSize: 3 });

    expect(result.newMatches).toBe(4);
    expect(calls.filter((c) => c.startsWith("ids:"))).toEqual(["ids:0:3", "ids:3:1"]);
    expect(listMatchIds(db)).toEqual(["KR_10", "KR_9", "KR_8", "KR_7"]);
  });

  it("중간에 실패해도 다음 동기화에서 빈 구간 없이 이어 받는다", async () => {
    const db = openDatabase(":memory:");
    const failing = fakeClient(ids(4), { failOn: "KR_3" });
    await expect(syncMatches(db, failing.client, { gameName: "a", tagLine: "b" })).rejects.toThrow("네트워크");
    expect(listMatchIds(db)).toEqual(["KR_2", "KR_1"]);

    const { client, calls } = fakeClient(ids(4));
    expect((await syncMatches(db, client, { gameName: "a", tagLine: "b" })).newMatches).toBe(2);
    expect(calls.filter((c) => c.startsWith("match:"))).toEqual(["match:KR_3", "match:KR_4"]);
    expect(listMatchIds(db)).toEqual(["KR_4", "KR_3", "KR_2", "KR_1"]);
  });
});
