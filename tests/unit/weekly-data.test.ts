import { describe, expect, it } from "vitest";
import { openDatabase } from "@/lib/db/database";
import { saveAccount, saveMatch } from "@/lib/db/repository";
import { loadWeeklyData } from "@/lib/weekly-data";
import { parseWeekKey } from "@/lib/weekly";
import { makeMatch } from "../fixtures/make-match";
import account from "../fixtures/riot/account.json";

const riotId = { gameName: account.gameName, tagLine: account.tagLine };

function setup() {
  const db = openDatabase(":memory:");
  saveAccount(db, account);
  for (const [id, key] of [["KR_1", "2025-12-01"], ["KR_2", "2025-11-24"]] as const) {
    const { match, timeline } = makeMatch(id, parseWeekKey(key)! + 3_600_000);
    saveMatch(db, match, timeline);
  }
  return db;
}

describe("loadWeeklyData", () => {
  it("주를 고르지 않으면 경기가 있는 가장 최근 주", () => {
    const data = loadWeeklyData(setup(), riotId);
    expect(data?.week.weekKey).toBe("2025-12-01");
    expect(data?.weekKeys).toEqual(["2025-12-01", "2025-11-24"]);
  });

  it("고른 주의 요약", () => {
    expect(loadWeeklyData(setup(), riotId, "2025-11-24")?.week.matches.map((m) => m.matchId)).toEqual(["KR_2"]);
  });

  it("잘못된 키나 경기가 없으면 undefined", () => {
    expect(loadWeeklyData(setup(), riotId, "2025-11-25")).toBeUndefined();
    expect(loadWeeklyData(openDatabase(":memory:"), riotId)).toBeUndefined();
  });
});
