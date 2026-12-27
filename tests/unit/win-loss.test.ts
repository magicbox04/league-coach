import { describe, expect, it } from "vitest";
import { computeMatchMetrics, type MatchMetrics } from "@/lib/metrics";
import { winLossComparison } from "@/lib/metrics/win-loss";
import { makeMatch } from "../fixtures/make-match";

// 픽스처: Ahri 승, 10분 CS +10, 15분 골드 +750, 데스 8:30(2명)·21:00(1명), 딜 비중 33%
const base = (() => {
  const { match, timeline } = makeMatch("KR_7000000001");
  return computeMatchMetrics(match, timeline, "test-puuid-me");
})();

const row = (rows: ReturnType<typeof winLossComparison>["rows"], label: string) => rows.find((r) => r.label === label)!;

describe("winLossComparison", () => {
  const loss: MatchMetrics = {
    ...base,
    win: false,
    csPerMin: 6,
    laneAt10: null,
    deathEvents: base.deathEvents.map((d) => ({ ...d, timestamp: 60_000, lostAfter: ["바람 용"] })),
  };
  const result = winLossComparison([base, loss, { ...loss, csPerMin: 7 }]);

  it("이긴 판과 진 판 수", () => {
    expect(result).toMatchObject({ wins: 1, losses: 2 });
  });

  it("지표마다 이긴 판·진 판 평균", () => {
    expect(row(result.rows, "분당 CS")).toMatchObject({ wins: base.csPerMin, losses: 6.5, higherIsBetter: true });
    expect(row(result.rows, "라인전 데스 (15분 전)")).toMatchObject({ wins: 1, losses: 2, higherIsBetter: false });
    expect(row(result.rows, "상대 1명에게 잡힌 데스")).toMatchObject({ wins: 1, losses: 1 });
    expect(row(result.rows, "데스 뒤 오브젝트를 잃은 데스")).toMatchObject({ wins: 0, losses: 2 });
    expect(row(result.rows, "딜 비중 (%)").wins).toBeCloseTo(33, 0);
  });

  it("값이 없는 판은 평균에서 빼고, 하나도 없으면 null", () => {
    expect(row(result.rows, "10분 CS 차이")).toMatchObject({ wins: 10, losses: null });
  });
});
