import { minutesToClock, positionName, queueName } from "@/lib/format";
import type {
  BotLaneAnalysis,
  GoldPoint,
  LaneDiff,
  MatchMetrics,
  PlayerLine,
  RoleMatchup,
  TeamComp,
} from "@/lib/metrics";
import type { DuoReport } from "@/lib/metrics/bot-lane";
import type { AggregateStats } from "@/lib/metrics/aggregate";
import { mapZone } from "@/lib/metrics/zone";

const round = (value: number, digits: number) => Number(value.toFixed(digits));

const lane = (diff: LaneDiff | null) => diff && { cs: diff.cs, gold: diff.gold, xp: diff.xp };

/** 5분 단위와 마지막 시점만 남긴다. */
function sampleGoldLead(points: GoldPoint[]) {
  const last = points.at(-1);
  return points
    .filter((p) => (p.minute > 0 && Number.isInteger(p.minute / 5)) || p === last)
    .map((p) => ({ minute: p.minute, team: p.teamGoldDiff, lane: p.laneGoldDiff }));
}

const player = (p: PlayerLine) => ({
  champion: p.champion,
  kda: `${p.kills}/${p.deaths}/${p.assists}`,
  cs: p.cs,
  gold: p.gold,
  damageShare: round(p.damageShare, 2),
  killParticipation: round(p.killParticipation, 2),
  lateMinionShare: p.lateMinionShare === null ? null : round(p.lateMinionShare, 2),
  visionScore: p.visionScore,
  wardsPlaced: p.wardsPlaced,
  wardsKilled: p.wardsKilled,
  controlWards: p.controlWards,
  coreItems: p.coreItems.map((i) => (i.minute === null ? i.name : `${i.name} (${i.minute}분)`)),
});

const comp = (c: TeamComp) => ({
  champions: c.champions,
  damageMix: {
    physical: round(c.damageMix.physical, 2),
    magic: round(c.damageMix.magic, 2),
    true: round(c.damageMix.true, 2),
  },
  ccSeconds: c.ccSeconds,
  damageAbsorbed: c.damageAbsorbed,
});

/** 포지션별 우리 팀 대 상대 팀. 차이는 (우리 - 상대) */
function teamComparison(roles: RoleMatchup[]) {
  return roles.map((r) => ({
    position: positionName(r.position),
    isMe: r.isMe,
    ally: player(r.ally),
    enemy: player(r.enemy),
    diffAt10: lane(r.at10),
    diffAt15: lane(r.at15),
    finalGoldDiff: r.goldDiff,
    // 포지션마다 버는 골드가 달라 차이보다 비율이 비교하기 공정하다
    finalGoldRatio: r.enemy.gold > 0 ? round(r.ally.gold / r.enemy.gold, 2) : null,
  }));
}

/** 원딜 + 서폿 2:2 골드 차이 (우리 - 상대). 둘 중 하나라도 없으면 null */
export function botLaneGoldDiff(roles: RoleMatchup[]) {
  const adc = roles.find((r) => r.position === "BOTTOM");
  const sup = roles.find((r) => r.position === "UTILITY");
  if (!adc || !sup) return null;
  const sum = (a: LaneDiff | null, b: LaneDiff | null) => (a && b ? a.gold + b.gold : null);
  return { at10: sum(adc.at10, sup.at10), at15: sum(adc.at15, sup.at15), final: adc.goldDiff + sup.goldDiff };
}

const duo = (d: DuoReport) => ({
  adc: d.adc,
  support: d.support,
  deaths: d.deaths.map((x) => ({
    time: minutesToClock(x.timestamp / 60_000),
    victim: x.victim,
    firstDown: x.firstDown,
    killer: x.killer,
    levels: x.levels,
    coreItems: x.coreItems,
  })),
  adcCsDiff: d.adcCsDiff,
  // 분 구간 수와 그동안 벌어진 원딜 CS 차이. 서폿이 없던 구간은 시각도
  csSplit: {
    together: { minutes: d.csSplit.together.minutes.length, csDiff: d.csSplit.together.csDiff },
    supportAway: {
      minutes: d.csSplit.supportAway.minutes.length,
      csDiff: d.csSplit.supportAway.csDiff,
      at: d.csSplit.supportAway.minutes.map((m) => `${m - 1}~${m}분`),
    },
    adcAway: { minutes: d.csSplit.adcAway.minutes.length, csDiff: d.csSplit.adcAway.csDiff },
  },
  supportWardsPlaced: d.supportWardsPlaced,
  supportWardsKilled: d.supportWardsKilled,
});

const botLane = (b: BotLaneAnalysis | null) => b && { untilMin: b.untilMin, ally: duo(b.ally), enemy: duo(b.enemy) };

/**
 * Claude에 보낼 요약 지표. 원본 match/timeline JSON은 넣지 않는다.
 * 차이 값은 모두 (나 - 라인 상대), 골드 리드는 (우리 팀 - 상대 팀).
 * average가 있으면 최근 내 평균도 넣어 이 판이 평소와 어떻게 달랐는지 비교하게 한다.
 */
export function buildCoachingInput(m: MatchMetrics, average?: AggregateStats) {
  return {
    champion: m.champion,
    position: positionName(m.position),
    laneOpponent: m.opponentChampion,
    result: m.win ? "승리" : "패배",
    queue: queueName(m.queueId),
    durationMin: round(m.durationMin, 1),
    kda: { kills: m.kills, deaths: m.deaths, assists: m.assists, ratio: round(m.kda, 2) },
    csPerMin: round(m.csPerMin, 1),
    visionPerMin: round(m.visionPerMin, 2),
    laneDiffAt10: lane(m.laneAt10),
    laneDiffAt15: lane(m.laneAt15),
    goldLead: sampleGoldLead(m.goldLead),
    deaths: m.deathEvents.map((d) => ({
      time: minutesToClock(d.timestamp / 60_000),
      killer: d.killerChampion ?? "포탑·미니언 등",
      assists: d.assistChampions,
      zone: d.position ? mapZone(d.position, m.teamId) : null,
      lostAfter: d.lostAfter,
      side: d.ownSide === null ? null : d.ownSide ? "우리 진영" : "상대 진영",
      alliesDown: d.alliesDown,
      killerLead: d.killerLead,
    })),
    objectives: m.objectives.map((o) => ({
      time: minutesToClock(o.timestamp / 60_000),
      takenBy: o.takenBy === "ally" ? "우리" : "상대",
      name: o.name,
    })),
    teamComps: { ally: comp(m.comps.ally), enemy: comp(m.comps.enemy) },
    healing: m.healing,
    teamComparison: teamComparison(m.roles),
    botLaneGoldDiff: botLaneGoldDiff(m.roles),
    botLane: botLane(m.botLane),
    myRecentAverage: average ? summarizeAverage(average) : null,
  };
}

/** 코칭·리포트 프롬프트용으로 평균 지표를 반올림한다. */
export function summarizeAverage(a: AggregateStats) {
  const opt = (v: number | null, digits: number) => (v === null ? null : round(v, digits));
  return {
    games: a.games,
    winRate: round(a.winRate, 2),
    kda: round(a.kda, 2),
    deaths: round(a.avgDeaths, 1),
    csPerMin: round(a.csPerMin, 1),
    visionPerMin: round(a.visionPerMin, 2),
    csDiffAt10: opt(a.csDiff10, 1),
    goldDiffAt10: opt(a.goldDiff10, 0),
  };
}

export type CoachingInput = ReturnType<typeof buildCoachingInput>;
