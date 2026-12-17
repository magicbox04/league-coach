import type { MatchDto, MatchParticipant, TimelineDto } from "@/lib/riot/types";
import { totalCs } from "./basic";
import { laneDiffAt, type LaneDiff } from "./lane";

/** 포지션 순서: 탑, 정글, 미드, 원딜, 서폿 */
export const POSITIONS = ["TOP", "JUNGLE", "MIDDLE", "BOTTOM", "UTILITY"] as const;

/** 한 선수의 최종 지표 */
export interface PlayerLine {
  participantId: number;
  champion: string;
  kills: number;
  deaths: number;
  assists: number;
  cs: number;
  gold: number;
  damage: number;
  /** 팀 전체 챔피언 딜량 중 비중 (0~1) */
  damageShare: number;
  /** (킬 + 어시스트) / 팀 킬 (0~1). 팀 킬이 0이면 0 */
  killParticipation: number;
  visionScore: number;
  wardsPlaced: number;
  wardsKilled: number;
  controlWards: number;
}

/** 같은 포지션의 우리 팀과 상대 팀 선수 비교. 차이 값은 모두 (우리 - 상대) */
export interface RoleMatchup {
  position: (typeof POSITIONS)[number];
  isMe: boolean;
  ally: PlayerLine;
  enemy: PlayerLine;
  at10: LaneDiff | null;
  at15: LaneDiff | null;
  /** 최종 획득 골드 차이 */
  goldDiff: number;
}

function teamTotals(match: MatchDto, teamId: number) {
  const team = match.info.participants.filter((p) => p.teamId === teamId);
  return {
    kills: team.reduce((sum, p) => sum + p.kills, 0),
    damage: team.reduce((sum, p) => sum + p.totalDamageDealtToChampions, 0),
  };
}

function playerLine(p: MatchParticipant, team: { kills: number; damage: number }): PlayerLine {
  return {
    participantId: p.participantId,
    champion: p.championName,
    kills: p.kills,
    deaths: p.deaths,
    assists: p.assists,
    cs: totalCs(p),
    gold: p.goldEarned,
    damage: p.totalDamageDealtToChampions,
    damageShare: team.damage > 0 ? p.totalDamageDealtToChampions / team.damage : 0,
    killParticipation: team.kills > 0 ? (p.kills + p.assists) / team.kills : 0,
    visionScore: p.visionScore,
    wardsPlaced: p.wardsPlaced,
    wardsKilled: p.wardsKilled,
    controlWards: p.detectorWardsPlaced,
  };
}

/**
 * 다섯 포지션마다 우리 팀(me의 팀)과 상대 팀 선수를 나란히 놓는다.
 * 한쪽이라도 그 포지션 선수가 없으면(칼바람 등 포지션 없는 모드) 그 포지션은 뺀다.
 */
export function roleMatchups(match: MatchDto, timeline: TimelineDto, me: MatchParticipant): RoleMatchup[] {
  const players = match.info.participants;
  const allyTeam = teamTotals(match, me.teamId);
  const enemyTeamId = players.find((p) => p.teamId !== me.teamId)?.teamId;
  const enemyTeam = enemyTeamId === undefined ? allyTeam : teamTotals(match, enemyTeamId);

  return POSITIONS.flatMap((position) => {
    const ally = players.find((p) => p.teamId === me.teamId && p.teamPosition === position);
    const enemy = players.find((p) => p.teamId !== me.teamId && p.teamPosition === position);
    if (!ally || !enemy) return [];
    return [
      {
        position,
        isMe: ally.participantId === me.participantId,
        ally: playerLine(ally, allyTeam),
        enemy: playerLine(enemy, enemyTeam),
        at10: laneDiffAt(timeline, ally.participantId, enemy.participantId, 10),
        at15: laneDiffAt(timeline, ally.participantId, enemy.participantId, 15),
        goldDiff: ally.goldEarned - enemy.goldEarned,
      },
    ];
  });
}
