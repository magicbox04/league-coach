import type { MatchDto, TimelineDto } from "@/lib/riot/types";

export interface GoldPoint {
  /** 경기 시간(분, 소수 첫째 자리) */
  minute: number;
  /** 우리 팀 골드 - 상대 팀 골드 */
  teamGoldDiff: number;
  /** 나 - 라인 상대. 상대가 없으면 null */
  laneGoldDiff: number | null;
}

/** 타임라인 프레임마다 골드 리드. */
export function goldLeadSeries(
  match: MatchDto,
  timeline: TimelineDto,
  meId: number,
  opponentId?: number,
): GoldPoint[] {
  const myTeam = match.info.participants.find((p) => p.participantId === meId)?.teamId;
  const teamOf = new Map(match.info.participants.map((p) => [p.participantId, p.teamId]));

  return timeline.info.frames.map((frame) => {
    let teamGoldDiff = 0;
    for (const pf of Object.values(frame.participantFrames)) {
      teamGoldDiff += teamOf.get(pf.participantId) === myTeam ? pf.totalGold : -pf.totalGold;
    }
    const mine = frame.participantFrames[meId];
    const theirs = opponentId === undefined ? undefined : frame.participantFrames[opponentId];
    return {
      minute: Math.round(frame.timestamp / 6_000) / 10,
      teamGoldDiff,
      laneGoldDiff: mine && theirs ? mine.totalGold - theirs.totalGold : null,
    };
  });
}
