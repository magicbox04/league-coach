import { describe, expect, it } from "vitest";
import { computeMatchMetrics, type MatchMetrics } from "@/lib/metrics";
import type { Death } from "@/lib/metrics/deaths";
import { deathPatterns, deathTallies } from "@/lib/metrics/death-patterns";
import { makeMatch } from "../fixtures/make-match";

const base = (() => {
  const { match, timeline } = makeMatch("KR_7000000001");
  return computeMatchMetrics(match, timeline, "test-puuid-me");
})();

const death = (min: number, enemies: number, position: Death["position"], lostAfter: string[] = []): Death => ({
  timestamp: min * 60_000,
  position,
  killerChampion: enemies > 0 ? "Zed" : null,
  assistChampions: Array.from({ length: Math.max(0, enemies - 1) }, () => "LeeSin"),
  lostAfter,
  alliesDown: [],
  ownSide: null,
  killerLead: null,
});

const game = (teamId: number, deaths: Death[]): MatchMetrics => ({ ...base, teamId, deathEvents: deaths });

describe("deathPatterns", () => {
  const patterns = deathPatterns([
    game(100, [death(5, 1, { x: 1000, y: 12000 }), death(18, 3, { x: 7400, y: 7400 }, ["바람 용"])]),
    game(200, [death(14, 2, { x: 1000, y: 12000 }), death(30, 0, null)]),
  ]);

  it("판 수와 데스 수", () => {
    expect(patterns.games).toBe(2);
    expect(patterns.deaths).toBe(4);
    expect(patterns.lostAfter).toBe(1);
  });

  it("시간대와 관여 인원별로 센다", () => {
    expect(patterns.byPhase.map((b) => b.count)).toEqual([2, 1, 1]);
    expect(patterns.byEnemies).toEqual([
      { label: "1명", count: 1 },
      { label: "2명", count: 1 },
      { label: "3명 이상", count: 1 },
      { label: "포탑·미니언 등", count: 1 },
    ]);
  });

  it("구역은 많은 순, 위치 없는 데스는 빼고", () => {
    expect(patterns.byZone).toEqual([
      { label: "탑 라인", count: 2 },
      { label: "미드 라인", count: 1 },
    ]);
  });

  it("레드 팀 판의 위치는 대각선으로 뒤집어 진영만 바꾸고 라인은 그대로 둔다", () => {
    expect(patterns.dots).toEqual([
      { x: 1000, y: 12000, phase: "lane" },
      { x: 7400, y: 7400, phase: "mid" },
      // 레드 판 탑 라인 데스는 뒤집어도 탑 라인 (왼쪽 위)
      { x: 2800, y: 13800, phase: "lane" },
    ]);
    // 레드 본진 근처 → 블루 본진 근처
    const red = deathPatterns([game(200, [death(20, 1, { x: 14000, y: 14000 })])]);
    expect(red.dots[0]).toMatchObject({ x: 800, y: 800 });
  });

  it("판이 없으면 모두 0", () => {
    const empty = deathPatterns([]);
    expect(empty.deaths).toBe(0);
    expect(empty.byZone).toEqual([]);
  });
});

describe("deathTallies", () => {
  it("죽인 상대의 성장 차이·진영·함께 죽은 아군별로 데스 수와 판 수를 센다", () => {
    const at = (min: number, patch: Partial<Death>): Death => ({ ...death(min, 1, null), ...patch });
    const tallies = deathTallies([
      game(100, [
        at(5, { killerLead: { gold: 1499, level: 1 }, ownSide: false }),
        at(18, { killerLead: { gold: 200, level: 2 }, ownSide: false, alliesDown: ["Lulu"] }),
        at(26, { killerLead: { gold: 1500, level: 0 }, ownSide: true, lostAfter: ["바론"] }),
      ]),
      game(100, [at(10, { killerLead: { gold: -300, level: 0 }, ownSide: true }), death(30, 0, null)]),
      game(100, []),
    ]);
    expect(tallies).toEqual({
      total: { deaths: 5, games: 2 },
      before10Min: { deaths: 1, games: 1 },
      similarKiller: { deaths: 2, games: 2 },
      similarKillerOnEnemySide: { deaths: 1, games: 1 },
      farAheadKiller: { deaths: 2, games: 1 },
      withAlliesDown: { deaths: 1, games: 1 },
      lostObjectiveAfter: { deaths: 1, games: 1 },
    });
  });
});
