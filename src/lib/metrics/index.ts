import type { ItemCatalog } from "@/lib/riot/items";
import type { MatchDto, TimelineDto } from "@/lib/riot/types";
import { findParticipant, gameMinutes, kda, perMinute, totalCs } from "./basic";
import { antiHealReport, type TeamHealing } from "./anti-heal";
import { teamComps, type TeamComp } from "./comp";
import { deathsOf, type Death } from "./deaths";
import { goldLeadSeries, type GoldPoint } from "./gold";
import { findLaneOpponent, laneDiffAt, type LaneDiff } from "./lane";
import { botLaneAnalysis, type BotLaneAnalysis } from "./bot-lane";
import { objectiveEvents, type ObjectiveEvent } from "./objectives";
import { roleMatchups, type PlayerLine, type RoleMatchup } from "./roles";
import { replayScenes, type ReplayScene } from "./scenes";

export type { BotLaneAnalysis, Death, GoldPoint, LaneDiff, ObjectiveEvent, PlayerLine, ReplayScene, RoleMatchup, TeamComp, TeamHealing };

export interface MatchMetrics {
  matchId: string;
  gameCreation: number;
  queueId: number;
  durationMin: number;
  champion: string;
  position: string;
  /** 100 = 블루, 200 = 레드 */
  teamId: number;
  win: boolean;
  kills: number;
  deaths: number;
  assists: number;
  kda: number;
  cs: number;
  csPerMin: number;
  visionScore: number;
  visionPerMin: number;
  opponentChampion: string | null;
  laneAt10: LaneDiff | null;
  laneAt15: LaneDiff | null;
  deathEvents: Death[];
  goldLead: GoldPoint[];
  /** 에픽 몬스터·포탑·억제기를 누가 언제 가져갔나 (시간순) */
  objectives: ObjectiveEvent[];
  /** 양 팀 조합 기록 (딜 구성·CC·버틴 피해) */
  comps: { ally: TeamComp; enemy: TeamComp };
  /** 양 팀 회복량과 치감 아이템 구매. 아이템 정보가 없으면 null */
  healing: { ally: TeamHealing; enemy: TeamHealing } | null;
  /** 리플레이에서 다시 볼, 손해가 컸던 장면 (시간순) */
  scenes: ReplayScene[];
  /** 포지션별 우리 팀 대 상대 팀. 포지션 없는 모드면 빈 배열 */
  roles: RoleMatchup[];
  /** 바텀 라인전 분석. 바텀이 없는 모드면 null */
  botLane: BotLaneAnalysis | null;
}

/** 한 경기에서 나(puuid)의 지표를 모두 계산한다. catalog가 있으면 코어 아이템도 넣는다. */
export function computeMatchMetrics(
  match: MatchDto,
  timeline: TimelineDto,
  puuid: string,
  catalog?: ItemCatalog,
): MatchMetrics {
  const me = findParticipant(match, puuid);
  const opponent = findLaneOpponent(match, me);
  const minutes = gameMinutes(match);
  const cs = totalCs(me);
  const laneAt = (minute: number) =>
    opponent ? laneDiffAt(timeline, me.participantId, opponent.participantId, minute) : null;
  const objectives = objectiveEvents(timeline, me.teamId);
  const deathEvents = deathsOf(match, timeline, me.participantId, objectives);
  const goldLead = goldLeadSeries(match, timeline, me.participantId, opponent?.participantId);

  return {
    matchId: match.metadata.matchId,
    gameCreation: match.info.gameCreation,
    queueId: match.info.queueId,
    durationMin: minutes,
    champion: me.championName,
    position: me.teamPosition,
    teamId: me.teamId,
    win: me.win,
    kills: me.kills,
    deaths: me.deaths,
    assists: me.assists,
    kda: kda(me),
    cs,
    csPerMin: perMinute(cs, minutes),
    visionScore: me.visionScore,
    visionPerMin: perMinute(me.visionScore, minutes),
    opponentChampion: opponent?.championName ?? null,
    laneAt10: laneAt(10),
    laneAt15: laneAt(15),
    deathEvents,
    goldLead,
    objectives,
    comps: teamComps(match, me),
    healing: antiHealReport(match, timeline, me, catalog),
    scenes: replayScenes(deathEvents, objectives, goldLead),
    roles: roleMatchups(match, timeline, me, catalog),
    botLane: botLaneAnalysis(match, timeline, me, catalog),
  };
}
