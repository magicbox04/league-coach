import { describe, expect, it } from "vitest";
import { openDatabase } from "@/lib/db/database";
import { saveAccount, saveMatch } from "@/lib/db/repository";
import { loadMyAverage, loadMyMatch, loadMyMatches } from "@/lib/matches";
import account from "../fixtures/riot/account.json";
import { makeMatch } from "../fixtures/make-match";

const riotId = { gameName: account.gameName, tagLine: account.tagLine };

describe("loadMyMatches", () => {
  it("동기화 전이면 빈 배열", () => {
    expect(loadMyMatches(openDatabase(":memory:"), riotId)).toEqual([]);
  });

  it("최근 경기부터 내 지표를 돌려준다", () => {
    const db = openDatabase(":memory:");
    saveAccount(db, account);
    for (const [id, t] of [["KR_1", 100], ["KR_2", 200]] as const) {
      const { match, timeline } = makeMatch(id, t);
      saveMatch(db, match, timeline);
    }
    const matches = loadMyMatches(db, riotId);
    expect(matches.map((m) => m.matchId)).toEqual(["KR_2", "KR_1"]);
    expect(matches[0].champion).toBe("Ahri");
  });
});

describe("loadMyMatch", () => {
  it("저장된 경기의 내 지표, 없으면 undefined", () => {
    const db = openDatabase(":memory:");
    const { match, timeline } = makeMatch("KR_1");
    saveMatch(db, match, timeline);
    expect(loadMyMatch(db, riotId, "KR_1")).toBeUndefined(); // 계정 없음

    saveAccount(db, account);
    expect(loadMyMatch(db, riotId, "KR_1")?.opponentChampion).toBe("Syndra");
    expect(loadMyMatch(db, riotId, "KR_404")).toBeUndefined();
  });
});

describe("loadMyAverage", () => {
  it("3판 미만이면 평균을 내지 않는다", () => {
    const db = openDatabase(":memory:");
    saveAccount(db, account);
    for (const id of ["KR_1", "KR_2"]) {
      const { match, timeline } = makeMatch(id);
      saveMatch(db, match, timeline);
    }
    expect(loadMyAverage(db, riotId)).toBeUndefined();

    const { match, timeline } = makeMatch("KR_3");
    saveMatch(db, match, timeline);
    expect(loadMyAverage(db, riotId)).toMatchObject({ games: 3, kda: 5.5 });
  });
});
