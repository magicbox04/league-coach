import { describe, expect, it } from "vitest";
import { buildCoachingInput } from "@/lib/coach/input";
import { computeMatchMetrics } from "@/lib/metrics";
import { makeMatch } from "../fixtures/make-match";

describe("buildCoachingInput", () => {
  const { match, timeline } = makeMatch("KR_7000000001");
  const input = buildCoachingInput(computeMatchMetrics(match, timeline, "test-puuid-me"));

  it("요약 지표만 담는다", () => {
    expect(input).toMatchObject({
      champion: "Ahri",
      position: "미드",
      laneOpponent: "Syndra",
      result: "승리",
      queue: "솔로 랭크",
      durationMin: 25,
      kda: { kills: 5, deaths: 2, assists: 6, ratio: 5.5 },
      csPerMin: 8.4,
      visionPerMin: 1,
      laneDiffAt10: { cs: 10, gold: 500, xp: 300 },
      laneDiffAt15: { cs: 15, gold: 750, xp: 450 },
    });
  });

  it("골드 리드는 5분 단위와 마지막 시점만", () => {
    expect(input.goldLead.map((p) => p.minute)).toEqual([5, 10, 15, 20, 25]);
    expect(input.goldLead[1]).toEqual({ minute: 10, team: 500, lane: 500 });
  });

  it("데스는 시각·가해자·구역으로", () => {
    expect(input.deaths).toEqual([
      { time: "8:30", killer: "Syndra", assists: ["LeeSin"], zone: "미드 라인" },
      { time: "21:00", killer: "Caitlyn", assists: [], zone: "강" },
    ]);
  });

  it("원본 타임라인 프레임이나 puuid는 들어가지 않는다", () => {
    const text = JSON.stringify(input);
    expect(text).not.toContain("puuid");
    expect(text).not.toContain("participantFrames");
    expect(text.length).toBeLessThan(1500);
  });
});
