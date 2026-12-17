import type { BotLaneAnalysis } from "./bot-lane";
import type { RoleMatchup } from "./roles";

/** 이 이상 벌어져야 "차이"로 본다 (골드) */
export const GAP_THRESHOLD = 500;

export type VerdictLane = "TOP" | "JUNGLE" | "MIDDLE" | "BOTTOM";

/** 코드가 숫자만으로 내린 판정. 골드 차이는 모두 (우리 - 상대) */
export interface NumberVerdict {
  /** 비교 시점: 15분, 15분 전에 끝났으면 10분, 그것도 없으면 경기 끝 */
  basis: 15 | 10 | "final";
  /** 포지션별 골드 차이 (선수 한 명씩) */
  roles: { position: RoleMatchup["position"]; isMe: boolean; gold: number }[];
  /** 탑·정글·미드·바텀(원딜+서폿) 골드 차이 */
  lanes: { lane: VerdictLane; gold: number }[];
  /** 결과 쪽으로 가장 크게 벌어진 라인. 진 판이면 가장 크게 밀린 라인. 차이가 작으면 NONE */
  decisiveLane: VerdictLane | "NONE";
  /**
   * 바텀이 승부를 갈랐을 때 원딜/서폿 중 어느 쪽 차이였나.
   * 진 판은 라인전 데스 순서·CS 손해로 본 책임(botLane.ally.blame), 아니면 골드 차이로 정한다.
   */
  botLaneGap: "ADC" | "SUPPORT" | "BOTH" | null;
  /** botLaneGap을 책임 분석으로 정했으면 true, 골드로 정했으면 false */
  botLaneByFault: boolean;
  /**
   * me: 내 포지션이 결과 쪽으로 가장 크게 벌어짐 (진 판이면 가장 크게 밀림)
   * team: 내 포지션은 결과와 반대 (졌는데 앞섰거나, 이겼는데 밀림)
   * both: 그 사이
   */
  impact: "me" | "team" | "both";
}

function pickBasis(roles: RoleMatchup[]): NumberVerdict["basis"] {
  if (roles.every((r) => r.at15)) return 15;
  if (roles.every((r) => r.at10)) return 10;
  return "final";
}

/**
 * 포지션별 비교로 누가 승패에 영향을 줬는지, 어느 라인 차이였는지 판정한다.
 * 라인전 결과를 보려고 15분 골드 차이를 쓴다. 포지션이 없는 모드면 null.
 */
export function numberVerdict(
  roles: RoleMatchup[],
  win: boolean,
  botLane?: BotLaneAnalysis | null,
): NumberVerdict | null {
  const me = roles.find((r) => r.isMe);
  if (roles.length !== 5 || !me) return null;

  const basis = pickBasis(roles);
  const goldOf = (r: RoleMatchup) => (basis === 15 ? r.at15!.gold : basis === 10 ? r.at10!.gold : r.goldDiff);
  const gold = (position: RoleMatchup["position"]) => goldOf(roles.find((r) => r.position === position)!);
  // 결과 쪽(이긴 판이면 +, 진 판이면 -)으로 벌어진 정도
  const toward = (g: number) => (win ? g : -g);

  const lanes: NumberVerdict["lanes"] = [
    { lane: "TOP", gold: gold("TOP") },
    { lane: "JUNGLE", gold: gold("JUNGLE") },
    { lane: "MIDDLE", gold: gold("MIDDLE") },
    { lane: "BOTTOM", gold: gold("BOTTOM") + gold("UTILITY") },
  ];
  const top = lanes.reduce((best, l) => (toward(l.gold) > toward(best.gold) ? l : best));
  const decisiveLane = toward(top.gold) >= GAP_THRESHOLD ? top.lane : "NONE";

  // 진 판에서 바텀이 밀렸으면, 원딜 골드가 밀렸어도 서폿이 먼저 죽어 생긴 차이일 수 있다
  const blame = !win && decisiveLane === "BOTTOM" ? botLane?.ally.blame : undefined;
  const botLaneByFault = blame !== undefined && blame !== "EVEN";
  let botLaneGap: NumberVerdict["botLaneGap"] = null;
  if (botLaneByFault) {
    botLaneGap = blame;
  } else if (decisiveLane === "BOTTOM") {
    const adc = Math.max(0, toward(gold("BOTTOM")));
    const sup = Math.max(0, toward(gold("UTILITY")));
    botLaneGap = Math.min(adc, sup) / (adc + sup) >= 0.35 ? "BOTH" : adc > sup ? "ADC" : "SUPPORT";
  }

  const mine = toward(goldOf(me));
  const biggest = Math.max(...roles.map((r) => toward(goldOf(r))));
  let impact: NumberVerdict["impact"] = mine >= GAP_THRESHOLD && mine === biggest ? "me" : mine <= 0 ? "team" : "both";
  // 내가 바텀이고 바텀 책임을 가렸으면 그걸 따른다
  const myBotRole = me.position === "BOTTOM" ? "ADC" : me.position === "UTILITY" ? "SUPPORT" : undefined;
  if (botLaneByFault && myBotRole) {
    impact = blame === myBotRole ? "me" : blame === "BOTH" ? "both" : "team";
  }

  return {
    basis,
    roles: roles.map((r) => ({ position: r.position, isMe: r.isMe, gold: goldOf(r) })),
    lanes,
    decisiveLane,
    botLaneGap,
    botLaneByFault,
    impact,
  };
}
