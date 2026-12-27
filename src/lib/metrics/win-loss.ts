import { LANE_PHASE_MIN } from "./bot-lane";
import type { MatchMetrics } from "./index";
import { enemiesInvolved } from "./scenes";

export interface WinLossRow {
  label: string;
  /** 이긴 판 평균. 값이 있는 판이 없으면 null */
  wins: number | null;
  losses: number | null;
  digits: number;
  /** 클수록 좋은 지표인지 */
  higherIsBetter: boolean;
}

interface Metric {
  label: string;
  digits: number;
  higherIsBetter: boolean;
  /** 그 판에 값이 없으면 null (라인 상대가 없는 모드 등) */
  value: (m: MatchMetrics) => number | null;
}

const me = (m: MatchMetrics) => m.roles.find((r) => r.isMe)?.ally ?? null;
const lanePhaseMs = LANE_PHASE_MIN * 60_000;

/** 내가 조절할 수 있는 지표만 */
const METRICS: Metric[] = [
  { label: "10분 CS 차이", digits: 1, higherIsBetter: true, value: (m) => m.laneAt10?.cs ?? null },
  { label: "15분 골드 차이", digits: 0, higherIsBetter: true, value: (m) => m.laneAt15?.gold ?? null },
  {
    label: "라인전 데스 (15분 전)",
    digits: 1,
    higherIsBetter: false,
    value: (m) => m.deathEvents.filter((d) => d.timestamp < lanePhaseMs).length,
  },
  {
    label: "상대 1명에게 잡힌 데스",
    digits: 1,
    higherIsBetter: false,
    value: (m) => m.deathEvents.filter((d) => enemiesInvolved(d) === 1).length,
  },
  {
    label: "데스 뒤 오브젝트를 잃은 데스",
    digits: 1,
    higherIsBetter: false,
    value: (m) => m.deathEvents.filter((d) => d.lostAfter.length > 0).length,
  },
  { label: "분당 CS", digits: 1, higherIsBetter: true, value: (m) => m.csPerMin },
  { label: "분당 시야 점수", digits: 2, higherIsBetter: true, value: (m) => m.visionPerMin },
  { label: "딜 비중 (%)", digits: 0, higherIsBetter: true, value: (m) => (me(m) ? me(m)!.damageShare * 100 : null) },
  {
    label: "킬 관여 (%)",
    digits: 0,
    higherIsBetter: true,
    value: (m) => (me(m) ? me(m)!.killParticipation * 100 : null),
  },
];

function average(matches: MatchMetrics[], value: Metric["value"]): number | null {
  const values = matches.flatMap((m) => {
    const v = value(m);
    return v === null ? [] : [v];
  });
  return values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : null;
}

/** 이긴 판과 진 판의 내 지표 평균을 나란히. */
export function winLossComparison(matches: MatchMetrics[]): { wins: number; losses: number; rows: WinLossRow[] } {
  const won = matches.filter((m) => m.win);
  const lost = matches.filter((m) => !m.win);
  return {
    wins: won.length,
    losses: lost.length,
    rows: METRICS.map(({ label, digits, higherIsBetter, value }) => ({
      label,
      digits,
      higherIsBetter,
      wins: average(won, value),
      losses: average(lost, value),
    })),
  };
}
