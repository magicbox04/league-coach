import { describe, expect, it } from "vitest";
import { goldLeadSeries } from "@/lib/metrics/gold";
import { makeMatch } from "../fixtures/make-match";

const { match, timeline } = makeMatch("KR_7000000001");

describe("goldLeadSeries", () => {
  const series = goldLeadSeries(match, timeline, 3, 8);

  it("프레임마다 한 점", () => {
    expect(series).toHaveLength(26);
    expect(series[0]).toEqual({ minute: 0, teamGoldDiff: 0, laneGoldDiff: 0 });
  });

  it("팀 골드 차이와 라인 골드 차이", () => {
    // 팀: 나(400m) + 4×300m - 상대(350m) - 4×300m = 50m / 라인: 400m - 350m = 50m
    expect(series[10]).toEqual({ minute: 10, teamGoldDiff: 500, laneGoldDiff: 500 });
    expect(series[25]).toEqual({ minute: 25, teamGoldDiff: 1250, laneGoldDiff: 1250 });
  });

  it("상대 팀 시점에서는 부호가 반대", () => {
    expect(goldLeadSeries(match, timeline, 8, 3)[10].teamGoldDiff).toBe(-500);
  });

  it("라인 상대가 없으면 laneGoldDiff는 null", () => {
    expect(goldLeadSeries(match, timeline, 3)[10].laneGoldDiff).toBeNull();
  });
});
