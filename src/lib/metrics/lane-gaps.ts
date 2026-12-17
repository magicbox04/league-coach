import type { RoleMatchup } from "./roles";

/** 라인전(15분) 골드가 이 이상 벌어져야 "차이"로 본다 */
export const LANE_GAP_THRESHOLD = 500;
/** 경기 끝 골드는 차이가 커지기 마련이라 기준을 높인다 */
export const FINAL_GAP_THRESHOLD = 1500;

export type VerdictLane = "TOP" | "JUNGLE" | "MIDDLE" | "BOTTOM";

/**
 * 라인별 골드 차이(우리 - 상대)를 라인전과 경기 끝 두 시점으로 정리한다.
 * 누구 책임인지는 정하지 않는다: 왕귀 챔피언처럼 라인전 손해가 예상된 경우가 있어서다.
 */
export interface LaneGaps {
  /** 라인전 비교 시점: 15분, 15분 전에 끝났으면 10분, 그것도 없으면 경기 끝 */
  basis: 15 | 10 | "final";
  /** 탑·정글·미드·바텀(원딜+서폿)의 라인전·경기 끝 골드 차이 */
  lanes: { lane: VerdictLane; lanePhase: number; final: number }[];
  /** 결과 쪽으로 가장 크게 벌어진 라인 (진 판이면 가장 크게 밀린 라인). 차이가 작으면 NONE */
  lanePhaseLane: VerdictLane | "NONE";
  finalLane: VerdictLane | "NONE";
}

function pickBasis(roles: RoleMatchup[]): LaneGaps["basis"] {
  if (roles.every((r) => r.at15)) return 15;
  if (roles.every((r) => r.at10)) return 10;
  return "final";
}

/** 포지션이 없는 모드면 null */
export function laneGaps(roles: RoleMatchup[], win: boolean): LaneGaps | null {
  if (roles.length !== 5) return null;
  const basis = pickBasis(roles);
  const byPosition = (position: RoleMatchup["position"]) => roles.find((r) => r.position === position)!;
  const lanePhaseOf = (r: RoleMatchup) => (basis === 15 ? r.at15!.gold : basis === 10 ? r.at10!.gold : r.goldDiff);
  const sum = (positions: RoleMatchup["position"][], of: (r: RoleMatchup) => number) =>
    positions.reduce((total, p) => total + of(byPosition(p)), 0);

  const groups: [VerdictLane, RoleMatchup["position"][]][] = [
    ["TOP", ["TOP"]],
    ["JUNGLE", ["JUNGLE"]],
    ["MIDDLE", ["MIDDLE"]],
    ["BOTTOM", ["BOTTOM", "UTILITY"]],
  ];
  const lanes = groups.map(([lane, positions]) => ({
    lane,
    lanePhase: sum(positions, lanePhaseOf),
    final: sum(positions, (r) => r.goldDiff),
  }));

  // 결과 쪽(이긴 판이면 +, 진 판이면 -)으로 가장 크게 벌어진 라인
  const toward = (g: number) => (win ? g : -g);
  const widest = (pick: (l: (typeof lanes)[number]) => number, threshold: number) => {
    const top = lanes.reduce((best, l) => (toward(pick(l)) > toward(pick(best)) ? l : best));
    return toward(pick(top)) >= threshold ? top.lane : "NONE";
  };

  return {
    basis,
    lanes,
    lanePhaseLane: widest((l) => l.lanePhase, LANE_GAP_THRESHOLD),
    finalLane: widest((l) => l.final, FINAL_GAP_THRESHOLD),
  };
}
