import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { getCoaching, getWeeklyReport, saveWeeklyReport, type StoredWeeklyReport } from "@/lib/db/repository";
import { positionName, shortDateTime } from "@/lib/format";
import type { WeeklySummary } from "@/lib/weekly";
import { CoachingError, Point, requestStructured, type CoachClient } from "./coach";
import { summarizeAverage } from "./input";

export const WeeklyReportSchema = z.object({
  summary: z.string().describe("이번 주를 두세 문장으로 정리"),
  patterns: z.array(Point).describe("여러 판에 걸쳐 반복된 패턴 2~4개. 좋은 것과 나쁜 것을 모두 포함"),
  nextWeekFocus: Point.describe("다음 주에 집중할 것 딱 1가지"),
});

export type WeeklyReport = z.infer<typeof WeeklyReportSchema>;

export const WEEKLY_SYSTEM_PROMPT = `너는 리그 오브 레전드 개인 코치다. 사용자는 한 주 동안의 경기 요약 지표를 JSON으로 보낸다.

- 숫자는 코드로 이미 계산한 값이다. 다시 계산하거나 없는 숫자를 지어내지 말고, 주어진 값만 근거로 해석한다.
- csDiffAt10, goldDiffAt10은 (나 - 라인 상대) 평균이다. previousWeek가 null이면 지난주 경기가 없다는 뜻이다.
- games[].coachingFocus는 그 판의 AI 코칭이 제안한 "다음 판에 신경 쓸 것"이다 (없으면 null). 같은 제안이 반복되면 고쳐지지 않은 습관일 수 있다.
- 한 판짜리 일이 아니라 여러 판에 걸쳐 반복된 패턴을 찾는다. 판 수가 적으면 단정하지 말고 그렇다고 말한다.
- 다음 주에 집중할 것은 딱 1가지. 매 판 확인할 수 있는 구체적인 행동으로 쓴다.
- 한국어로 짧고 직설적으로 쓴다.`;

/** 주간 리포트 프롬프트 입력. 판별 원본 데이터 대신 판마다 한 줄 요약만 넣는다. */
export function buildWeeklyInput(db: DatabaseSync, week: WeeklySummary) {
  const { stats, previousWeek } = week;
  return {
    week: week.weekKey,
    record: `${stats.wins}승 ${stats.games - stats.wins}패`,
    thisWeek: summarizeAverage(stats),
    previousWeek: previousWeek.games > 0 ? summarizeAverage(previousWeek) : null,
    champions: week.champions.map((c) => ({
      champion: c.key,
      games: c.stats.games,
      wins: c.stats.wins,
      kda: Number(c.stats.kda.toFixed(2)),
    })),
    deathZones: week.deathZones,
    games: week.matches.map((m) => ({
      date: shortDateTime(m.gameCreation),
      champion: m.champion,
      position: positionName(m.position),
      laneOpponent: m.opponentChampion,
      result: m.win ? "승리" : "패배",
      kda: `${m.kills}/${m.deaths}/${m.assists}`,
      csPerMin: Number(m.csPerMin.toFixed(1)),
      goldDiffAt10: m.laneAt10?.gold ?? null,
      coachingFocus: getCoaching(db, m.matchId)?.coaching.nextFocus.title ?? null,
    })),
  };
}

/** 리포트를 만든 뒤 그 주에 경기가 더 들어왔는지. */
export function isStale(stored: StoredWeeklyReport, week: WeeklySummary): boolean {
  const current = week.matches.map((m) => m.matchId).sort();
  const reported = [...stored.matchIds].sort();
  return current.length !== reported.length || current.some((id, i) => id !== reported[i]);
}

const pending = new Map<number, Promise<StoredWeeklyReport>>();

/**
 * 저장된 리포트가 그 주 경기와 그대로 맞으면 다시 부르지 않는다.
 * 경기가 더 들어왔으면 새로 만든다 (사용자가 버튼으로 요청했을 때만 불린다).
 */
export function getOrCreateWeeklyReport(
  db: DatabaseSync,
  client: CoachClient,
  week: WeeklySummary,
  now = () => Date.now(),
): Promise<StoredWeeklyReport> {
  if (week.matches.length === 0) {
    return Promise.reject(new CoachingError("이 주에는 경기가 없습니다."));
  }
  const stored = getWeeklyReport(db, week.weekStart);
  if (stored && !isStale(stored, week)) return Promise.resolve(stored);

  const inFlight = pending.get(week.weekStart);
  if (inFlight) return inFlight;

  const request = requestStructured(client, {
    system: WEEKLY_SYSTEM_PROMPT,
    prompt: `${week.weekKey} 주의 경기 요약입니다.\n\n${JSON.stringify(buildWeeklyInput(db, week), null, 2)}`,
    schema: WeeklyReportSchema,
  })
    .then(({ data, model }) => {
      const created: StoredWeeklyReport = {
        report: data,
        model,
        createdAt: now(),
        matchIds: week.matches.map((m) => m.matchId),
      };
      saveWeeklyReport(db, week.weekStart, created);
      return created;
    })
    .finally(() => pending.delete(week.weekStart));
  pending.set(week.weekStart, request);
  return request;
}
