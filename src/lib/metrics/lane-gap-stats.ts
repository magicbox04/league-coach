import type { MatchMetrics } from "./index";
import { laneGaps, type VerdictLane } from "./lane-gaps";

type LaneCounts = Record<VerdictLane | "NONE", number>;

export interface LaneGapSummary {
  /** 라인 비교가 나온 판 수 (포지션 없는 모드 제외) */
  games: number;
  /** 라인전에 결과 쪽으로 가장 크게 벌어진 라인 */
  lanePhase: LaneCounts;
  /** 경기 끝에 결과 쪽으로 가장 크게 벌어진 라인 */
  final: LaneCounts;
}

const empty = (): LaneCounts => ({ TOP: 0, JUNGLE: 0, MIDDLE: 0, BOTTOM: 0, NONE: 0 });

/** 여러 판의 라인별 차이를 센다. 승리와 패배는 나눠서 부르는 걸 전제로 한다. */
export function summarizeLaneGaps(matches: MatchMetrics[]): LaneGapSummary {
  const summary: LaneGapSummary = { games: 0, lanePhase: empty(), final: empty() };
  for (const m of matches) {
    const gaps = laneGaps(m.roles, m.win);
    if (!gaps) continue;
    summary.games++;
    summary.lanePhase[gaps.lanePhaseLane]++;
    summary.final[gaps.finalLane]++;
  }
  return summary;
}
