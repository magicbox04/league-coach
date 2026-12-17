import type { MatchDto, MatchParticipant } from "@/lib/riot/types";

export function findParticipant(match: MatchDto, puuid: string): MatchParticipant {
  const participant = match.info.participants.find((p) => p.puuid === puuid);
  if (!participant) throw new Error(`경기 ${match.metadata.matchId}에 해당 플레이어가 없습니다.`);
  return participant;
}

/** (킬 + 어시스트) / 데스. 노데스면 데스를 1로 본다. */
export function kda({ kills, deaths, assists }: MatchParticipant): number {
  return (kills + assists) / Math.max(1, deaths);
}

/** 미니언 + 정글 몬스터. */
export function totalCs(p: MatchParticipant): number {
  return p.totalMinionsKilled + p.neutralMinionsKilled;
}

export function gameMinutes(match: MatchDto): number {
  return match.info.gameDuration / 60;
}

export function perMinute(value: number, minutes: number): number {
  return minutes > 0 ? value / minutes : 0;
}
