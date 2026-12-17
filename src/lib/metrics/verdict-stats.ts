import type { DuoReport } from "./bot-lane";
import type { MatchMetrics } from "./index";
import { numberVerdict, type NumberVerdict, type VerdictLane } from "./verdict";

type Counts<K extends string> = Record<K, number>;

export interface VerdictSummary {
  /** 판정이 나온 판 수 (포지션 없는 모드 제외) */
  games: number;
  impact: Counts<NumberVerdict["impact"]>;
  decisiveLane: Counts<VerdictLane | "NONE">;
  /** 바텀이 승부를 가른 판에서 원딜/서폿 중 어느 쪽 차이였나 */
  botLaneGap: Counts<NonNullable<NumberVerdict["botLaneGap"]>>;
  /** 내가 원딜·서폿이었던 판 수와 그 판들의 우리 바텀 라인전 책임 */
  myBotGames: number;
  myBotLaneBlame: Counts<DuoReport["blame"]>;
}

/** 여러 판의 숫자 판정을 센다. 승리와 패배는 나눠서 부르는 걸 전제로 한다. */
export function summarizeVerdicts(matches: MatchMetrics[]): VerdictSummary {
  const summary: VerdictSummary = {
    games: 0,
    impact: { me: 0, team: 0, both: 0 },
    decisiveLane: { TOP: 0, JUNGLE: 0, MIDDLE: 0, BOTTOM: 0, NONE: 0 },
    botLaneGap: { ADC: 0, SUPPORT: 0, BOTH: 0 },
    myBotGames: 0,
    myBotLaneBlame: { ADC: 0, SUPPORT: 0, BOTH: 0, EVEN: 0 },
  };
  for (const m of matches) {
    const v = numberVerdict(m.roles, m.win, m.botLane);
    if (!v) continue;
    summary.games++;
    summary.impact[v.impact]++;
    summary.decisiveLane[v.decisiveLane]++;
    if (v.botLaneGap) summary.botLaneGap[v.botLaneGap]++;
    if (m.botLane && (m.position === "BOTTOM" || m.position === "UTILITY")) {
      summary.myBotGames++;
      summary.myBotLaneBlame[m.botLane.ally.blame]++;
    }
  }
  return summary;
}
