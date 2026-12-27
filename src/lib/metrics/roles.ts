import type { ItemCatalog } from "@/lib/riot/items";
import type { MatchDto, MatchParticipant, TimelineDto } from "@/lib/riot/types";
import { totalCs } from "./basic";
import { coreItemHistory, finalCoreItems } from "./items";
import { frameAt, laneDiffAt, type LaneDiff } from "./lane";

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
  /** 경기 끝에 가지고 있던 코어 아이템과 완성 시각(분). 타임라인 기록이 없으면 minute은 null */
  coreItems: { name: string; minute: number | null }[];
  /** 15분 뒤 우리 팀이 먹은 라인 미니언 중 이 선수의 비중 (0~1). 15분 전에 끝난 판이면 null */
  lateMinionShare: number | null;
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

function coreItemsOf(p: MatchParticipant, timeline: TimelineDto, catalog?: ItemCatalog): PlayerLine["coreItems"] {
  const kept = coreItemHistory(timeline, p.participantId, catalog).filter((i) => i.removedAt === null);
  if (kept.length > 0) return kept.map((i) => ({ name: i.name, minute: Math.round(i.at / 60_000) }));
  return finalCoreItems(p, catalog).map((name) => ({ name, minute: null }));
}

/** 15분부터 마지막 기록까지 팀 라인 미니언을 누가 먹었나 */
function lateMinionShare(p: MatchParticipant, match: MatchDto, timeline: TimelineDto): number | null {
  const from = frameAt(timeline, 15);
  const to = timeline.info.frames.at(-1);
  if (!from || !to) return null;
  const taken = (id: number) =>
    (to.participantFrames[id]?.minionsKilled ?? 0) - (from.participantFrames[id]?.minionsKilled ?? 0);
  const team = match.info.participants
    .filter((q) => q.teamId === p.teamId)
    .reduce((sum, q) => sum + taken(q.participantId), 0);
  return team > 0 ? taken(p.participantId) / team : null;
}

function playerLine(
  p: MatchParticipant,
  match: MatchDto,
  team: { kills: number; damage: number },
  timeline: TimelineDto,
  catalog?: ItemCatalog,
): PlayerLine {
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
    coreItems: coreItemsOf(p, timeline, catalog),
    lateMinionShare: lateMinionShare(p, match, timeline),
  };
}

/**
 * 다섯 포지션마다 우리 팀(me의 팀)과 상대 팀 선수를 나란히 놓는다.
 * 한쪽이라도 그 포지션 선수가 없으면(칼바람 등 포지션 없는 모드) 그 포지션은 뺀다.
 */
export function roleMatchups(
  match: MatchDto,
  timeline: TimelineDto,
  me: MatchParticipant,
  catalog?: ItemCatalog,
): RoleMatchup[] {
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
        ally: playerLine(ally, match, allyTeam, timeline, catalog),
        enemy: playerLine(enemy, match, enemyTeam, timeline, catalog),
        at10: laneDiffAt(timeline, ally.participantId, enemy.participantId, 10),
        at15: laneDiffAt(timeline, ally.participantId, enemy.participantId, 15),
        goldDiff: ally.goldEarned - enemy.goldEarned,
      },
    ];
  });
}
