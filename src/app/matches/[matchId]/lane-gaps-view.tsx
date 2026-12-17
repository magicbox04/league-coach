import { signed } from "@/lib/format";
import { FINAL_GAP_THRESHOLD, LANE_GAP_THRESHOLD, type LaneGaps, type VerdictLane } from "@/lib/metrics/lane-gaps";

export const LANE_SHORT: Record<VerdictLane, string> = { TOP: "탑", JUNGLE: "정글", MIDDLE: "미드", BOTTOM: "바텀" };
/** 주격 조사까지 붙인 이름 */
const LANE_SUBJECT: Record<VerdictLane, string> = { TOP: "탑이", JUNGLE: "정글이", MIDDLE: "미드가", BOTTOM: "바텀이" };

/** 라인전과 경기 끝, 두 시점의 라인별 골드 차이. 누구 책임인지는 정하지 않는다 */
export function LaneGapsView({ gaps, win }: { gaps: LaneGaps; win: boolean }) {
  const basis = gaps.basis === "final" ? "경기 끝" : `${gaps.basis}분`;
  const headline = (lane: LaneGaps["lanePhaseLane"]) =>
    lane === "NONE"
      ? `크게 ${win ? "앞선" : "밀린"} 라인 없음`
      : `${LANE_SUBJECT[lane]} 가장 크게 ${win ? "앞섬" : "밀림"}`;

  return (
    <div className="verdict" role="group" aria-label="라인별 차이">
      <div>
        <div className="muted small">라인전 ({basis} 골드)</div>
        <strong>{headline(gaps.lanePhaseLane)}</strong>
        <p>{gaps.lanes.map((l) => `${LANE_SHORT[l.lane]} ${signed(l.lanePhase)}`).join(" · ")}</p>
      </div>
      <div>
        <div className="muted small">경기 끝 (최종 골드)</div>
        <strong>{headline(gaps.finalLane)}</strong>
        <p>{gaps.lanes.map((l) => `${LANE_SHORT[l.lane]} ${signed(l.final)}`).join(" · ")}</p>
      </div>
    </div>
  );
}

export const LANE_GAPS_NOTE = `골드 차이는 우리 - 상대, 바텀은 원딜+서폿 합입니다. 라인전은 ${LANE_GAP_THRESHOLD}, 경기 끝은 ${FINAL_GAP_THRESHOLD} 골드 미만이면 크게 벌어지지 않았다고 봅니다. 라인전에 밀려도 후반에 강해지는 챔피언이 있어 두 시점을 함께 봅니다. 누구 책임이었는지는 조합·레벨·아이템·상성까지 보는 AI 코칭에 맡깁니다.`;
