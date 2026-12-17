import { minutesToClock, positionName, queueName } from "@/lib/format";
import type { GoldPoint, LaneDiff, MatchMetrics } from "@/lib/metrics";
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
    })),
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
