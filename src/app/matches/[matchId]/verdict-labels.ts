import type { ItemsVerdict, Verdict } from "@/lib/coach/coach";

/** 숫자 판정과 AI 판정이 함께 쓰는 이름 */
export const LANE_NAMES: Record<Verdict["decisiveLane"], string> = {
  TOP: "탑 차이",
  JUNGLE: "정글 차이",
  MIDDLE: "미드 차이",
  BOTTOM: "바텀 차이",
  NONE: "뚜렷한 라인 차이 없음",
};

export const BOT_GAP_NAMES: Record<NonNullable<Verdict["botLaneGap"]>, string> = {
  ADC: "원딜 차이",
  SUPPORT: "서폿 차이",
  BOTH: "원딜·서폿 둘 다",
};

export function laneLabel(lane: Verdict["decisiveLane"], botGap: Verdict["botLaneGap"]): string {
  return lane === "BOTTOM" && botGap ? `${LANE_NAMES.BOTTOM} (${BOT_GAP_NAMES[botGap]})` : LANE_NAMES[lane];
}

export const COMP_NAMES: Record<Verdict["compAdvantage"], string> = {
  ally: "우리 조합이 유리",
  enemy: "상대 조합이 유리",
  even: "조합 차이 없음",
  unclear: "판단하기 어려움",
};

export function antiHealLabel(needed: ItemsVerdict["antiHealNeeded"], by: string | null): string {
  if (needed === "no") return "치감 필요 없었음";
  if (needed === "unclear") return "판단하기 어려움";
  return by ? `치감 필요 (${by} 몫)` : "치감 필요";
}

export const BUILD_NAMES: Record<ItemsVerdict["myBuild"], string> = {
  good: "맞는 선택",
  okay: "무난함",
  poor: "아쉬움",
  unclear: "판단하기 어려움",
};

export function impactLabel(impact: Verdict["impact"], win: boolean): string {
  switch (impact) {
    case "me":
      return win ? "내가 이끈 판" : "내 몫이 컸던 패배";
    case "team":
      return win ? "팀이 이끈 판" : "팀원 몫이 컸던 패배";
    case "both":
      return "나와 팀 영향이 비슷";
    case "unclear":
      return "판단하기 어려움";
  }
}
