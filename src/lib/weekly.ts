import type { MatchMetrics } from "./metrics";
import { aggregate, aggregateBy, type AggregateStats, type GroupStats } from "./metrics/aggregate";
import { mapZone } from "./metrics/zone";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;
/** 한국 시간은 UTC+9, 서머타임 없음 */
const KST_OFFSET = 9 * HOUR;

/** epoch ms가 속한 주의 시작(한국 시간 월요일 0시)을 epoch ms로. */
export function weekStartOf(epochMs: number): number {
  const kstDay = Math.floor((epochMs + KST_OFFSET) / DAY);
  // 1970-01-01은 목요일: (day + 3) % 7 = 월요일부터 지난 날 수
  const mondayDay = kstDay - ((kstDay + 3) % 7);
  return mondayDay * DAY - KST_OFFSET;
}

/** 주 시작 → "2025-12-01" (한국 시간 월요일 날짜) */
export function weekKey(weekStart: number): string {
  return new Date(weekStart + KST_OFFSET).toISOString().slice(0, 10);
}

/** "2025-12-01" → 주 시작 epoch ms. 형식이 틀리거나 월요일이 아니면 undefined. */
export function parseWeekKey(key: string): number | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return undefined;
  const start = Date.parse(`${key}T00:00:00+09:00`);
  return Number.isFinite(start) && weekStartOf(start) === start ? start : undefined;
}

export interface WeeklySummary {
  weekStart: number;
  weekKey: string;
  /** 그 주의 경기, 최신순 */
  matches: MatchMetrics[];
  stats: AggregateStats;
  previousWeek: AggregateStats;
  champions: GroupStats[];
  /** 데스가 많았던 구역 순 */
  deathZones: { zone: string; count: number }[];
}

const inWeek = (m: MatchMetrics, start: number) => m.gameCreation >= start && m.gameCreation < start + WEEK;

export function buildWeeklySummary(allMatches: MatchMetrics[], weekStart: number): WeeklySummary {
  const matches = allMatches
    .filter((m) => inWeek(m, weekStart))
    .sort((a, b) => b.gameCreation - a.gameCreation);

  const zoneCounts = new Map<string, number>();
  for (const m of matches) {
    for (const d of m.deathEvents) {
      if (!d.position) continue;
      const zone = mapZone(d.position, m.teamId);
      zoneCounts.set(zone, (zoneCounts.get(zone) ?? 0) + 1);
    }
  }

  return {
    weekStart,
    weekKey: weekKey(weekStart),
    matches,
    stats: aggregate(matches),
    previousWeek: aggregate(allMatches.filter((m) => inWeek(m, weekStart - WEEK))),
    champions: aggregateBy(matches, (m) => m.champion),
    deathZones: [...zoneCounts]
      .map(([zone, count]) => ({ zone, count }))
      .sort((a, b) => b.count - a.count || a.zone.localeCompare(b.zone)),
  };
}

/** 경기가 있는 주의 키, 최근 주부터. */
export function listWeekKeys(allMatches: MatchMetrics[]): string[] {
  const starts = new Set(allMatches.map((m) => weekStartOf(m.gameCreation)));
  return [...starts].sort((a, b) => b - a).map(weekKey);
}
