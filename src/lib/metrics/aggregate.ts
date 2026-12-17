import type { MatchMetrics } from "./index";

export interface AggregateStats {
  games: number;
  wins: number;
  winRate: number;
  avgKills: number;
  avgDeaths: number;
  avgAssists: number;
  /** (총 킬 + 총 어시) / 총 데스 */
  kda: number;
  csPerMin: number;
  visionPerMin: number;
  /** 라인 상대가 있던 판만의 평균. 그런 판이 없으면 null */
  csDiff10: number | null;
  goldDiff10: number | null;
}

const mean = (values: number[]) => (values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : 0);

/** 여러 판의 평균 지표. 빈 배열이면 games 0. */
export function aggregate(matches: MatchMetrics[]): AggregateStats {
  const sum = (pick: (m: MatchMetrics) => number) => matches.reduce((acc, m) => acc + pick(m), 0);
  const games = matches.length;
  const wins = matches.filter((m) => m.win).length;
  const lane10 = matches.flatMap((m) => (m.laneAt10 ? [m.laneAt10] : []));

  return {
    games,
    wins,
    winRate: games > 0 ? wins / games : 0,
    avgKills: mean(matches.map((m) => m.kills)),
    avgDeaths: mean(matches.map((m) => m.deaths)),
    avgAssists: mean(matches.map((m) => m.assists)),
    kda: (sum((m) => m.kills) + sum((m) => m.assists)) / Math.max(1, sum((m) => m.deaths)),
    csPerMin: mean(matches.map((m) => m.csPerMin)),
    visionPerMin: mean(matches.map((m) => m.visionPerMin)),
    csDiff10: lane10.length > 0 ? mean(lane10.map((d) => d.cs)) : null,
    goldDiff10: lane10.length > 0 ? mean(lane10.map((d) => d.gold)) : null,
  };
}

export interface GroupStats {
  key: string;
  stats: AggregateStats;
}

/** key별로 묶어 판 수가 많은 순으로. key가 null인 판은 뺀다. */
export function aggregateBy(matches: MatchMetrics[], key: (m: MatchMetrics) => string | null): GroupStats[] {
  const groups = new Map<string, MatchMetrics[]>();
  for (const m of matches) {
    const k = key(m);
    if (k !== null) groups.set(k, [...(groups.get(k) ?? []), m]);
  }
  return [...groups]
    .map(([k, list]) => ({ key: k, stats: aggregate(list) }))
    .sort((a, b) => b.stats.games - a.stats.games || b.stats.winRate - a.stats.winRate || a.key.localeCompare(b.key));
}
