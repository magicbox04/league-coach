import { positionName, signed } from "@/lib/format";
import type { BotLaneAnalysis } from "@/lib/metrics";
import { GAP_THRESHOLD, type NumberVerdict } from "@/lib/metrics/verdict";
import { impactLabel, laneLabel } from "./verdict-labels";

const LANE_SHORT = { TOP: "탑", JUNGLE: "정글", MIDDLE: "미드", BOTTOM: "바텀" } as const;

/** 코드가 숫자로 내린 판정. AI 없이 바로 보인다. */
export function NumberVerdictView({
  v,
  win,
  botLane,
}: {
  v: NumberVerdict;
  win: boolean;
  botLane: BotLaneAnalysis | null;
}) {
  const basis = v.basis === "final" ? "최종" : `${v.basis}분`;
  const me = v.roles.find((r) => r.isMe)!;
  const toward = (g: number) => (win ? g : -g);
  const biggest = v.roles.reduce((a, b) => (toward(b.gold) > toward(a.gold) ? b : a));
  const bot = (p: "BOTTOM" | "UTILITY") => v.roles.find((r) => r.position === p)!.gold;

  const fault = botLane?.ally.fault;
  const myBot = me.position === "BOTTOM" || me.position === "UTILITY";
  const impactDetail =
    v.botLaneByFault && myBot && fault
      ? `바텀이 밀렸고, 라인전 책임 점수는 원딜 ${fault.adc.toFixed(1)} / 서폿 ${fault.support.toFixed(1)}입니다. (내 포지션 ${basis} 골드 ${signed(me.gold)})`
      : v.impact === "me"
      ? `내 포지션(${positionName(me.position)}) ${basis} 골드 ${signed(me.gold)}로, 5명 중 가장 크게 ${win ? "앞섰" : "밀렸"}습니다.`
      : v.impact === "team"
        ? `내 포지션은 ${basis} 골드 ${signed(me.gold)}로 ${win ? "밀렸지만 팀이 이겼" : "밀리지 않았는데 다른 포지션에서 밀렸"}습니다.`
        : `내 포지션 ${signed(me.gold)}, 가장 크게 벌어진 건 ${positionName(biggest.position)} ${signed(biggest.gold)}입니다.`;

  return (
    <div className="verdict" role="group" aria-label="숫자로 본 판정">
      <div>
        <div className="muted small">승패에 누가 더 영향을 줬나</div>
        <strong>{impactLabel(v.impact, win)}</strong>
        <p>{impactDetail}</p>
      </div>
      <div>
        <div className="muted small">
          승부를 가른 라인 ({basis} 골드 기준{v.botLaneByFault && ", 원딜/서폿은 라인전 책임 분석"})
        </div>
        <strong>{laneLabel(v.decisiveLane, v.botLaneGap)}</strong>
        <p>
          {v.lanes.map((l) => `${LANE_SHORT[l.lane]} ${signed(l.gold)}`).join(" · ")}
          <span className="muted">
            {" "}
            (원딜 {signed(bot("BOTTOM"))}, 서폿 {signed(bot("UTILITY"))})
          </span>
        </p>
      </div>
    </div>
  );
}

export const VERDICT_NOTE = `라인전 결과를 보려고 15분 골드 차이(우리 - 상대)로 판정합니다. ${GAP_THRESHOLD} 골드 미만이면 차이가 없다고 봅니다. 서폿은 골드를 적게 버는 포지션이라 골드만으로는 기여가 덜 드러날 수 있어요.`;
