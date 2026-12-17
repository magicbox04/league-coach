import type { MatchDto, MatchParticipant, ParticipantFrame, TimelineDto } from "@/lib/riot/types";

/** 같은 포지션의 상대 팀 선수. 포지션이 없는 모드(칼바람 등)면 undefined. */
export function findLaneOpponent(match: MatchDto, me: MatchParticipant): MatchParticipant | undefined {
  if (!me.teamPosition) return undefined;
  return match.info.participants.find((p) => p.teamId !== me.teamId && p.teamPosition === me.teamPosition);
}

/** minute분 시점의 프레임. 경기가 그 전에 끝났으면 undefined. */
export function frameAt(timeline: TimelineDto, minute: number) {
  const frame = timeline.info.frames[minute];
  return frame && frame.timestamp >= minute * 60_000 ? frame : undefined;
}

export interface LaneDiff {
  minute: number;
  /** 모두 (나 - 상대) */
  cs: number;
  gold: number;
  xp: number;
}

const frameCs = (f: ParticipantFrame) => f.minionsKilled + f.jungleMinionsKilled;

export function laneDiffAt(timeline: TimelineDto, meId: number, opponentId: number, minute: number): LaneDiff | null {
  const frame = frameAt(timeline, minute);
  const mine = frame?.participantFrames[meId];
  const theirs = frame?.participantFrames[opponentId];
  if (!mine || !theirs) return null;
  return {
    minute,
    cs: frameCs(mine) - frameCs(theirs),
    gold: mine.totalGold - theirs.totalGold,
    xp: mine.xp - theirs.xp,
  };
}
