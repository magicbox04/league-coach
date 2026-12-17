import type { MatchMetrics } from "./index";
import { numberVerdict, type NumberVerdict, type VerdictLane } from "./verdict";

type Counts<K extends string> = Record<K, number>;

export interface VerdictSummary {
  /** 판정이 나온 판 수 (포지션 없는 모드 제외) */
  games: number;
  impact: Counts<NumberVerdict["impact"]>;
  decisiveLane: Counts<VerdictLane | "NONE">;
}

/** 여러 판의 숫자 판정을 센다. 승리와 패배는 나눠서 부르는 걸 전제로 한다. */
export function summarizeVerdicts(matches: MatchMetrics[]): VerdictSummary {
  const summary: VerdictSummary = {
    games: 0,
    impact: { me: 0, team: 0, both: 0 },
    decisiveLane: { TOP: 0, JUNGLE: 0, MIDDLE: 0, BOTTOM: 0, NONE: 0 },
  };
  for (const m of matches) {
    const v = numberVerdict(m.roles, m.win);
    if (!v) continue;
    summary.games++;
    summary.impact[v.impact]++;
    summary.decisiveLane[v.decisiveLane]++;
  }
  return summary;
}
