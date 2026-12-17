import { describe, expect, it } from "vitest";
import { POSITIONS, type RoleMatchup } from "@/lib/metrics/roles";
import { laneGaps } from "@/lib/metrics/lane-gaps";

type Gold = [number, number, number, number, number];

/** 탑·정글·미드·원딜·서폿의 15분 골드 차이와 경기 끝 골드 차이로 비교 줄을 만든다 */
function roles(at15: Gold, final: Gold = [0, 0, 0, 0, 0]): RoleMatchup[] {
  return POSITIONS.map((position, i) => ({
    position,
    isMe: position === "BOTTOM",
    ally: {} as RoleMatchup["ally"],
    enemy: {} as RoleMatchup["enemy"],
    at10: { minute: 10, cs: 0, gold: 0, xp: 0 },
    at15: { minute: 15, cs: 0, gold: at15[i], xp: 0 },
    goldDiff: final[i],
  }));
}

describe("laneGaps", () => {
  it("라인별 라인전·경기 끝 골드 차이 (바텀은 원딜+서폿 합)", () => {
    const g = laneGaps(roles([2314, -1900, 1731, -2439, -575], [5665, -2775, 4354, -4496, -2941]), false)!;
    expect(g.basis).toBe(15);
    expect(g.lanes).toEqual([
      { lane: "TOP", lanePhase: 2314, final: 5665 },
      { lane: "JUNGLE", lanePhase: -1900, final: -2775 },
      { lane: "MIDDLE", lanePhase: 1731, final: 4354 },
      { lane: "BOTTOM", lanePhase: -3014, final: -7437 },
    ]);
    expect([g.lanePhaseLane, g.finalLane]).toEqual(["BOTTOM", "BOTTOM"]);
  });

  it("왕귀: 라인전에 가장 크게 밀린 라인과 경기 끝에 밀린 라인이 다를 수 있다", () => {
    // 탑이 라인전에 크게 밀렸지만 경기 끝엔 앞섰고, 진 건 정글 차이
    const g = laneGaps(roles([-2500, -300, 0, 0, 0], [1200, -4000, 0, 0, 0]), false)!;
    expect([g.lanePhaseLane, g.finalLane]).toEqual(["TOP", "JUNGLE"]);
  });

  it("이긴 판은 가장 크게 앞선 라인, 기준보다 작으면 NONE", () => {
    const g = laneGaps(roles([0, 0, 750, 0, 0], [0, 0, 1400, 0, 0]), true)!;
    expect([g.lanePhaseLane, g.finalLane]).toEqual(["MIDDLE", "NONE"]);
    expect(laneGaps(roles([100, -200, 300, 0, 0]), true)!.lanePhaseLane).toBe("NONE");
  });

  it("15분 전에 끝난 판은 10분, 그것도 없으면 경기 끝", () => {
    const short = roles([0, 0, 0, 0, 0]).map((r) => ({ ...r, at15: null }));
    expect(laneGaps(short, true)!.basis).toBe(10);
    const none = roles([0, 0, 0, 0, 0], [0, 0, 0, 900, 0]).map((r) => ({ ...r, at10: null, at15: null }));
    expect(laneGaps(none, true)).toMatchObject({ basis: "final", lanePhaseLane: "BOTTOM" });
  });

  it("포지션이 없는 모드면 null", () => {
    expect(laneGaps([], true)).toBeNull();
  });
});
