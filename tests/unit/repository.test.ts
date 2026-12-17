import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { openDatabase } from "@/lib/db/database";
import { findAccount, getMatch, hasMatch, listMatchIds, saveAccount, saveMatch } from "@/lib/db/repository";
import { makeMatch } from "../fixtures/make-match";

describe("openDatabase", () => {
  it("파일 DB를 만들고, 다시 열어도 마이그레이션을 두 번 적용하지 않는다", () => {
    const dir = mkdtempSync(join(tmpdir(), "lolcoach-"));
    const path = join(dir, "nested", "test.db");
    try {
      const first = openDatabase(path);
      const { match, timeline } = makeMatch("KR_1");
      saveMatch(first, match, timeline);
      first.close();

      const second = openDatabase(path);
      expect(hasMatch(second, "KR_1")).toBe(true);
      expect(second.prepare("PRAGMA user_version").get()).toEqual({ user_version: 5 });
      second.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("계정", () => {
  it("Riot ID는 대소문자와 앞뒤 공백을 무시하고 찾는다", () => {
    const db = openDatabase(":memory:");
    saveAccount(db, { puuid: "p1", gameName: "Test Player One", tagLine: "KR1" });
    expect(findAccount(db, " test player one", "kr1 ")).toEqual({
      puuid: "p1",
      gameName: "Test Player One",
      tagLine: "KR1",
    });
    expect(findAccount(db, "other", "KR1")).toBeUndefined();
  });

  it("찾을 때 쓴 Riot ID로 저장하면 Riot 표기가 달라도 다시 찾는다", () => {
    const db = openDatabase(":memory:");
    saveAccount(db, { puuid: "p1", gameName: "Tester", tagLine: "KR1" }, { gameName: "tester ", tagLine: "kr1" });
    expect(findAccount(db, "TESTER", "KR1")?.gameName).toBe("Tester");
  });
});

describe("경기", () => {
  it("저장한 경기와 타임라인을 그대로 돌려준다", () => {
    const db = openDatabase(":memory:");
    const { match, timeline } = makeMatch("KR_1");
    expect(hasMatch(db, "KR_1")).toBe(false);
    saveMatch(db, match, timeline);
    expect(hasMatch(db, "KR_1")).toBe(true);
    expect(getMatch(db, "KR_1")).toEqual({ match, timeline });
    expect(getMatch(db, "KR_404")).toBeUndefined();
  });

  it("matchId가 다른 타임라인은 저장하지 않는다", () => {
    const db = openDatabase(":memory:");
    expect(() => saveMatch(db, makeMatch("KR_1").match, makeMatch("KR_2").timeline)).toThrow("matchId");
    expect(hasMatch(db, "KR_1")).toBe(false);
  });

  it("최근 경기부터 나열한다", () => {
    const db = openDatabase(":memory:");
    for (const [id, t] of [["KR_A", 100], ["KR_C", 300], ["KR_B", 200]] as const) {
      const { match, timeline } = makeMatch(id, t);
      saveMatch(db, match, timeline);
    }
    expect(listMatchIds(db)).toEqual(["KR_C", "KR_B", "KR_A"]);
    expect(listMatchIds(db, 2)).toEqual(["KR_C", "KR_B"]);
  });
});
