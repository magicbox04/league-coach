import { describe, expect, it } from "vitest";
import { POSITIONS, type RoleMatchup } from "@/lib/metrics/roles";
import { numberVerdict } from "@/lib/metrics/verdict";

type Gold = [number, number, number, number, number];

/** 탑·정글·미드·원딜·서폿의 15분 골드 차이로 비교 줄을 만든다 */
function roles(at15: Gold, mePosition: RoleMatchup["position"] = "BOTTOM", final?: Gold): RoleMatchup[] {
  return POSITIONS.map((position, i) => ({
    position,
    isMe: position === mePosition,
    ally: {} as RoleMatchup["ally"],
    enemy: {} as RoleMatchup["enemy"],
    at10: { minute: 10, cs: 0, gold: 0, xp: 0 },
    at15: { minute: 15, cs: 0, gold: at15[i], xp: 0 },
    goldDiff: final?.[i] ?? 0,
  }));
}

describe("numberVerdict", () => {
  it("진 판: 가장 크게 밀린 라인 (바텀은 원딜+서폿 합)", () => {
    const v = numberVerdict(roles([2314, -1900, 1731, -2439, -575]), false)!;
    expect(v.basis).toBe(15);
    expect(v.lanes).toEqual([
      { lane: "TOP", gold: 2314 },
      { lane: "JUNGLE", gold: -1900 },
      { lane: "MIDDLE", gold: 1731 },
      { lane: "BOTTOM", gold: -3014 },
    ]);
    expect(v.decisiveLane).toBe("BOTTOM");
    expect(v).not.toHaveProperty("botLaneGap");
    // 원딜인 내가 5명 중 가장 크게 밀렸다
    expect(v.impact).toBe("me");
  });

  it("원딜·서폿 각자는 작아도 합이 크면 바텀", () => {
    expect(numberVerdict(roles([-400, 0, 0, -300, -300]), false)!.decisiveLane).toBe("BOTTOM");
  });

  it("졌는데 내 라인은 앞섰으면 team, 조금 밀렸지만 더 밀린 라인이 있으면 both", () => {
    expect(numberVerdict(roles([-3000, 0, 0, 400, 0]), false)!.impact).toBe("team");
    expect(numberVerdict(roles([-3000, 0, 0, -600, 0]), false)!.impact).toBe("both");
    expect(numberVerdict(roles([-3000, 0, 0, -600, 0]), false)!.decisiveLane).toBe("TOP");
  });

  it("이긴 판은 가장 크게 앞선 라인과 이끈 사람", () => {
    const v = numberVerdict(roles([0, 0, 750, 0, 0], "MIDDLE"), true)!;
    expect([v.decisiveLane, v.impact]).toEqual(["MIDDLE", "me"]);
    // 이겼는데 나는 밀렸다 → 팀이 이끈 판
    expect(numberVerdict(roles([2000, 0, -300, 0, 0], "MIDDLE"), true)!.impact).toBe("team");
  });

  it("차이가 500 미만이면 NONE이고, 나도 가장 크게 벌어지지 않았으면 me가 아니다", () => {
    const v = numberVerdict(roles([100, -200, 300, 0, 0]), true)!;
    expect(v.decisiveLane).toBe("NONE");
    expect(v.impact).toBe("team");
  });

  it("15분 전에 끝난 판은 10분, 그것도 없으면 최종 골드", () => {
    const short = roles([0, 0, 0, 0, 0]).map((r) => ({ ...r, at15: null }));
    expect(numberVerdict(short, true)!.basis).toBe(10);
    const none = roles([0, 0, 0, 0, 0], "BOTTOM", [0, 0, 0, 900, 0]).map((r) => ({ ...r, at10: null, at15: null }));
    const v = numberVerdict(none, true)!;
    expect([v.basis, v.decisiveLane, v.impact]).toEqual(["final", "BOTTOM", "me"]);
  });

  it("포지션이 없는 모드면 null", () => {
    expect(numberVerdict([], true)).toBeNull();
  });
});
