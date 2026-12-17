import { describe, expect, it } from "vitest";
import { computeMatchMetrics, type MatchMetrics } from "@/lib/metrics";
import { aggregate, aggregateBy } from "@/lib/metrics/aggregate";
import { makeMatch } from "../fixtures/make-match";

const { match, timeline } = makeMatch("KR_1");
const base = computeMatchMetrics(match, timeline, "test-puuid-me");

/** 픽스처 지표에서 일부만 바꾼 가짜 판 */
const game = (patch: Partial<MatchMetrics>): MatchMetrics => ({ ...base, ...patch });

describe("aggregate", () => {
  const games = [
    game({ win: true, kills: 5, deaths: 2, assists: 6, csPerMin: 8, visionPerMin: 1 }),
    game({ win: false, kills: 1, deaths: 6, assists: 2, csPerMin: 6, visionPerMin: 0.5, laneAt10: null }),
  ];

  it("판 수·승률·평균", () => {
    expect(aggregate(games)).toEqual({
      games: 2,
      wins: 1,
      winRate: 0.5,
      avgKills: 3,
      avgDeaths: 4,
      avgAssists: 4,
      kda: 14 / 8,
      csPerMin: 7,
      visionPerMin: 0.75,
      csDiff10: 10, // laneAt10이 있는 첫 판만
      goldDiff10: 500,
    });
  });

  it("빈 배열", () => {
    expect(aggregate([])).toMatchObject({ games: 0, winRate: 0, kda: 0, csDiff10: null });
  });
});

describe("aggregateBy", () => {
  it("챔피언별로 묶어 판 수가 많은 순으로", () => {
    const groups = aggregateBy(
      [game({ champion: "Ahri" }), game({ champion: "Orianna" }), game({ champion: "Ahri", win: false })],
      (m) => m.champion,
    );
    expect(groups.map((g) => [g.key, g.stats.games, g.stats.winRate])).toEqual([
      ["Ahri", 2, 0.5],
      ["Orianna", 1, 1],
    ]);
  });

  it("key가 null인 판은 뺀다", () => {
    const groups = aggregateBy([game({ opponentChampion: null }), game({})], (m) => m.opponentChampion);
    expect(groups).toHaveLength(1);
    expect(groups[0].key).toBe("Syndra");
  });
});
