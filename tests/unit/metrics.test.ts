import { describe, expect, it } from "vitest";
import { computeMatchMetrics } from "@/lib/metrics";
import { makeMatch } from "../fixtures/make-match";

const { match, timeline } = makeMatch("KR_7000000001");

describe("computeMatchMetrics", () => {
  it("픽스처 경기의 지표를 모두 계산한다", () => {
    const m = computeMatchMetrics(match, timeline, "test-puuid-me");
    expect(m).toMatchObject({
      matchId: "KR_7000000001",
      queueId: 420,
      durationMin: 25,
      champion: "Ahri",
      position: "MIDDLE",
      teamId: 100,
      win: true,
      kills: 5,
      deaths: 2,
      assists: 6,
      kda: 5.5,
      cs: 210,
      visionScore: 25,
      opponentChampion: "Syndra",
      laneAt10: { minute: 10, cs: 10, gold: 500, xp: 300 },
      laneAt15: { minute: 15, cs: 15, gold: 750, xp: 450 },
    });
    expect(m.csPerMin).toBeCloseTo(8.4);
    expect(m.visionPerMin).toBeCloseTo(1);
    expect(m.deathEvents).toHaveLength(2);
    expect(m.goldLead).toHaveLength(26);
  });

  it("라인 상대가 없으면 라인 지표는 null", () => {
    const aram = structuredClone(match);
    for (const p of aram.info.participants) p.teamPosition = "";
    const m = computeMatchMetrics(aram, timeline, "test-puuid-me");
    expect(m.opponentChampion).toBeNull();
    expect(m.laneAt10).toBeNull();
    expect(m.goldLead[10].laneGoldDiff).toBeNull();
  });
});
