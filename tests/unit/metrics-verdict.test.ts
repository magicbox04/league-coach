import { describe, expect, it } from "vitest";
import type { BotLaneAnalysis, DuoReport } from "@/lib/metrics/bot-lane";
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

function botLane(blame: DuoReport["blame"]): BotLaneAnalysis {
  const duo = { blame } as DuoReport;
  return { untilMin: 15, ally: duo, enemy: duo };
}

describe("numberVerdict", () => {
  it("진 판: 가장 크게 밀린 라인, 바텀이면 원딜/서폿 중 큰 쪽", () => {
    const v = numberVerdict(roles([2314, -1900, 1731, -2439, -575]), false)!;
    expect(v.basis).toBe(15);
    expect(v.lanes).toEqual([
      { lane: "TOP", gold: 2314 },
      { lane: "JUNGLE", gold: -1900 },
      { lane: "MIDDLE", gold: 1731 },
      { lane: "BOTTOM", gold: -3014 },
    ]);
    expect(v.decisiveLane).toBe("BOTTOM");
    expect(v.botLaneGap).toBe("ADC");
    // 원딜인 내가 5명 중 가장 크게 밀렸다
    expect(v.impact).toBe("me");
  });

  it("바텀 두 명이 비슷하게 밀렸으면 BOTH, 서폿이 더 밀렸으면 SUPPORT", () => {
    expect(numberVerdict(roles([0, 0, 0, -800, -700]), false)!.botLaneGap).toBe("BOTH");
    expect(numberVerdict(roles([0, 0, 0, -100, -900]), false)!.botLaneGap).toBe("SUPPORT");
    // 원딜은 앞섰는데 서폿이 크게 밀림
    expect(numberVerdict(roles([0, 0, 0, 300, -1500]), false)!.botLaneGap).toBe("SUPPORT");
  });

  it("졌는데 내 라인은 앞섰으면 team, 조금 밀렸지만 더 밀린 라인이 있으면 both", () => {
    expect(numberVerdict(roles([-3000, 0, 0, 400, 0]), false)!.impact).toBe("team");
    expect(numberVerdict(roles([-3000, 0, 0, -600, 0]), false)!.impact).toBe("both");
    expect(numberVerdict(roles([-3000, 0, 0, -600, 0]), false)!.decisiveLane).toBe("TOP");
  });

  it("이긴 판은 가장 크게 앞선 라인과 이끈 사람", () => {
    const v = numberVerdict(roles([0, 0, 750, 0, 0], "MIDDLE"), true)!;
    expect([v.decisiveLane, v.botLaneGap, v.impact]).toEqual(["MIDDLE", null, "me"]);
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

  it("진 판의 바텀 차이는 골드보다 라인전 책임 분석을 따른다", () => {
    // 원딜 골드가 더 밀렸지만 서폿이 먼저 죽어 생긴 차이
    const v = numberVerdict(roles([0, 0, 0, -2000, -500]), false, botLane("SUPPORT"))!;
    expect([v.decisiveLane, v.botLaneGap, v.botLaneByFault]).toEqual(["BOTTOM", "SUPPORT", true]);
    // 원딜인 나는 골드로는 가장 크게 밀렸지만 서폿 몫이 컸다
    expect(v.impact).toBe("team");
    expect(numberVerdict(roles([0, 0, 0, -2000, -500]), false, botLane("BOTH"))!.impact).toBe("both");
    // 내가 서폿이고 서폿 책임이면 내 몫
    expect(numberVerdict(roles([0, 0, 0, -2000, -500], "UTILITY"), false, botLane("SUPPORT"))!.impact).toBe("me");
  });

  it("책임이 뚜렷하지 않거나 이긴 판이면 골드로 정한다", () => {
    const even = numberVerdict(roles([0, 0, 0, -2000, -500]), false, botLane("EVEN"))!;
    expect([even.botLaneGap, even.botLaneByFault, even.impact]).toEqual(["ADC", false, "me"]);
    const won = numberVerdict(roles([0, 0, 0, 2000, 500]), true, botLane("SUPPORT"))!;
    expect([won.botLaneGap, won.botLaneByFault]).toEqual(["ADC", false]);
    // 바텀이 승부를 가르지 않았으면 책임 분석은 쓰지 않는다
    const top = numberVerdict(roles([-3000, 0, 0, -600, 0]), false, botLane("SUPPORT"))!;
    expect([top.decisiveLane, top.botLaneGap, top.impact]).toEqual(["TOP", null, "both"]);
  });

  it("포지션이 없는 모드면 null", () => {
    expect(numberVerdict([], true)).toBeNull();
  });
});
