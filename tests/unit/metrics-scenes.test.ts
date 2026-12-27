import { describe, expect, it } from "vitest";
import type { Death } from "@/lib/metrics/deaths";
import type { GoldPoint } from "@/lib/metrics/gold";
import type { ObjectiveEvent } from "@/lib/metrics/objectives";
import { enemiesInvolved, replayScenes } from "@/lib/metrics/scenes";

const death = (sec: number, killer: string | null, assists: string[] = []): Death => ({
  timestamp: sec * 1000,
  position: null,
  killerChampion: killer,
  assistChampions: assists,
  lostAfter: [],
  alliesDown: [],
  ownSide: null,
  killerLead: null,
});
const taken = (sec: number, name: string, weight: number, takenBy: "ally" | "enemy" = "enemy"): ObjectiveEvent => ({
  timestamp: sec * 1000,
  takenBy,
  name,
  weight,
});
/** 분마다 팀 골드 차이 */
const gold = (...diffs: number[]): GoldPoint[] =>
  diffs.map((teamGoldDiff, minute) => ({ minute, teamGoldDiff, laneGoldDiff: null }));

describe("enemiesInvolved", () => {
  it("가해자 + 도움, 포탑 처형이면 0", () => {
    expect(enemiesInvolved(death(1, "Sivir"))).toBe(1);
    expect(enemiesInvolved(death(1, "Sivir", ["Nautilus", "Hecarim"]))).toBe(3);
    expect(enemiesInvolved(death(1, null))).toBe(0);
  });
});

describe("replayScenes", () => {
  it("1분 안에 이어진 데스·오브젝트·골드 손해를 한 장면으로 묶고 15초 앞부터 보게 한다", () => {
    const scenes = replayScenes(
      [death(683, "Sivir", ["Nautilus"])],
      [taken(700, "바람 용", 2)],
      gold(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -2000),
    );
    expect(scenes).toEqual([
      {
        start: 645_000,
        reasons: ["11:00~12:00 팀 골드 -2000", "내 데스 (Sivir 외 1명)", "상대가 바람 용 가져감"],
      },
    ]);
  });

  it("오브젝트는 한 줄로 모으고, 점수는 가장 큰 오브젝트 하나만 쳐 준다", () => {
    const deaths = [death(300, "Sivir", ["Nautilus"]), death(1500, "Sivir", ["Nautilus", "Hecarim"])];
    const objectives = [
      taken(320, "바다 용", 2),
      // 막판에 억제기·포탑이 줄줄이 깨져도 점수는 억제기(2.5) 하나만: 데스 2 + 2.5 = 4.5
      taken(1510, "봇 억제기", 2.5),
      taken(1520, "쌍둥이 포탑", 2),
      taken(1530, "쌍둥이 포탑", 2),
    ];
    expect(replayScenes(deaths, objectives, [], 2).map((s) => s.reasons)).toEqual([
      ["내 데스 (Sivir 외 1명)", "상대가 바다 용 가져감"],
      ["내 데스 (Sivir 외 2명)", "상대가 봇 억제기, 쌍둥이 포탑 ×2 가져감"],
    ]);
    // 라인전 데스(3) + 용(2) = 5가 막판 장면(4.5)보다 앞선다
    expect(replayScenes(deaths, objectives, [], 1).map((s) => s.start)).toEqual([285_000]);
  });

  it("함께 죽은 아군이 있으면 적고, 상대 1명에게 잡힌 데스의 가산점은 없다", () => {
    const together = { ...death(1500, "Darius"), alliesDown: ["FiddleSticks"] };
    const scenes = replayScenes([together, death(1800, "Jax")], [], [], 1);
    expect(scenes.map((s) => s.reasons)).toEqual([["내 데스 (Jax 1명에게)"]]);
    expect(replayScenes([together], [], [])[0].reasons).toEqual(["내 데스 (Darius 1명에게, FiddleSticks도 함께 죽음)"]);
  });

  it("1분 넘게 떨어진 일은 다른 장면이다", () => {
    expect(replayScenes([death(600, "Jax")], [taken(661, "바다 용", 2)], [])).toHaveLength(2);
  });

  it("계속 이어져도 한 장면은 2분까지", () => {
    const chain = [0, 50, 100, 150].map((sec) => taken(600 + sec, `포탑 ${sec}`, 1));
    expect(replayScenes([], chain, []).map((s) => s.reasons)).toEqual([
      ["상대가 포탑 0, 포탑 50, 포탑 100 가져감"],
      ["상대가 포탑 150 가져감"],
    ]);
  });

  it("우리가 가져간 오브젝트와 작은 골드 변화는 장면이 아니다", () => {
    expect(replayScenes([], [taken(600, "바론", 4, "ally")], gold(0, -1400, 500))).toEqual([]);
  });

  it("손해가 큰 장면 limit개를 골라 시간순으로 돌려준다", () => {
    const scenes = replayScenes(
      [death(1800, "Jax"), death(300, null)],
      [taken(1200, "바론", 4), taken(2400, "봇 1차 포탑", 1)],
      [],
      2,
    );
    // 점수: 바론 4, 5분 처형 데스 3(라인전), 30분 Jax 데스 3(1명에게), 포탑 1. 점수가 같으면 먼저 일어난 장면
    expect(scenes.map((s) => s.reasons)).toEqual([["내 데스 (포탑·미니언 등)"], ["상대가 바론 가져감"]]);
  });
});
