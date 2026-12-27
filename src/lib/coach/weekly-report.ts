import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { getCoaching, getWeeklyReport, saveWeeklyReport, type StoredWeeklyReport } from "@/lib/db/repository";
import { positionName, shortDateTime } from "@/lib/format";
import type { MatchMetrics } from "@/lib/metrics";
import type { CsWindow } from "@/lib/metrics/bot-lane";
import { deathPatterns, deathTallies } from "@/lib/metrics/death-patterns";
import type { WeeklySummary } from "@/lib/weekly";
import { CoachingError, Point, requestStructured, type CoachClient } from "./coach";
import { summarizeAverage } from "./input";
import { isOutdated } from "./service";

/** 이보다 적은 판으로는 반복된 패턴을 볼 수 없어 리포트를 만들지 않는다 */
export const MIN_WEEKLY_GAMES = 3;

/** 프롬프트나 응답 형식을 바꾸면 올린다. 예전 버전 리포트는 다시 분석할 수 있다 */
export const WEEKLY_PROMPT_VERSION = 2;

export const WeeklyReportSchema = z.object({
  summary: z.string().describe("이번 주를 두세 문장으로 정리"),
  patterns: z.array(Point).describe("여러 판에 걸쳐 반복된 패턴 1~4개. 좋은 것과 나쁜 것을 모두 포함"),
  nextWeekFocus: Point.describe("다음 주에 집중할 것 딱 1가지"),
});

export type WeeklyReport = z.infer<typeof WeeklyReportSchema>;

export const WEEKLY_SYSTEM_PROMPT = `너는 리그 오브 레전드 개인 코치다. 사용자는 한 주 동안의 경기 요약 지표를 JSON으로 보낸다.

- 숫자는 코드로 이미 계산한 값이다. 다시 계산하거나 없는 숫자를 지어내지 말고, 주어진 값만 근거로 해석한다.
- csDiffAt10, goldDiffAt10은 (나 - 라인 상대) 평균이다. previousWeek가 null이면 지난주 경기가 없다는 뜻이다.
- games[].coachingFocus는 그 판의 AI 코칭이 제안한 "다음 판에 신경 쓸 것"이다 (코칭이 없거나 예전 기준으로 만든 것이면 null). 같은 제안이 반복되면 고쳐지지 않은 습관일 수 있다.
- 한 판짜리 일이 아니라 여러 판에 걸쳐 반복된 패턴을 찾는다. 판 수가 적으면 단정하지 말고 그렇다고 말한다. 뚜렷한 패턴이 적으면 억지로 채우지 않는다.
- deaths는 이번 주 데스를 상황별로 센 것이다. 항목마다 deaths(횟수)와 games(그런 데스가 나온 판 수)다. games가 1이면 반복된 패턴이 아니다. 항목끼리는 겹칠 수 있다.
  - similarKiller: 나보다 크게 앞서지 않은 상대에게 죽음. similarKillerOnEnemySide는 그중 상대 진영에서 죽은 것이다. 내 습관은 여기서 찾는다.
  - farAheadKiller: 골드 1500 이상이나 레벨 2 이상 앞선 상대에게 죽음. 이미 벌어진 성장 차이의 결과이니 내 실수나 습관으로 쓰지 않는다. 누가 그 상대를 키웠는지는 이 데이터로 알 수 없다.
  - withAlliesDown: 근처에서 아군도 함께 죽음. 이 데스를 "혼자 잡혔다"고 쓰지 않는다. 나머지 데스도 혼자였는지는 알 수 없다.
  - 데스 시각은 before10Min과 byPhase로만 말한다. 숫자가 0이거나 작은 구간을 고칠 점으로 쓰지 않는다.
- 원딜·서폿 판의 라인전 CS·골드 차이는 혼자가 아니라 바텀 듀오 2:2의 결과다. botLaneCs는 바텀으로 간 판의 라인전 원딜 CS 차이를 나눠 더한 것이다 (바텀 판이 없으면 null): together(원딜·서폿이 함께 있음), supportAway(서폿이 떨어져 있음), adcAway(원딜이 라인에 없음). supportAway 손해는 내 실수로 쓰지 않는다. 한두 판의 라인전 손해를 내 습관으로 쓰지 않고, 여러 판 평균이 previousWeek와 뚜렷하게 다를 때만 짚는다.
- 아이템 정보는 이 데이터에 없다. 치감이나 방어 아이템을 사라는 조언을 새로 만들지 않는다.
- 패배를 모두 내 탓으로 돌리지 않는다. 내가 바꿀 수 있는 것과 아닌 것을 나눠 쓴다.
- 다음 주에 집중할 것은 딱 1가지. 매 판 확인할 수 있는 구체적인 행동으로 쓴다. 이번 주 숫자에서 실제로 문제였던 것이어야 한다: 이미 잘 지킨 것을 목표로 내지 않는다.
- 한국어로 짧고 직설적으로 쓴다.`;

/** 바텀으로 간 판들의 라인전 원딜 CS 차이를 구간별로 더한다. 바텀 판이 없으면 null */
function botLaneCs(matches: MatchMetrics[]) {
  const splits = matches.flatMap((m) =>
    m.botLane && (m.position === "BOTTOM" || m.position === "UTILITY") ? [m.botLane.ally.csSplit] : [],
  );
  if (splits.length === 0) return null;
  const sum = (windows: CsWindow[]) => ({
    minutes: windows.reduce((n, w) => n + w.minutes.length, 0),
    csDiff: windows.reduce((n, w) => n + w.csDiff, 0),
  });
  return {
    games: splits.length,
    together: sum(splits.map((s) => s.together)),
    supportAway: sum(splits.map((s) => s.supportAway)),
    adcAway: sum(splits.map((s) => s.adcAway)),
  };
}

/** 지금 기준으로 만든 코칭의 제안만. 예전 기준 코칭은 내 탓으로 기운 것이 섞여 있어 쓰지 않는다 */
function coachingFocus(db: DatabaseSync, matchId: string): string | null {
  const stored = getCoaching(db, matchId);
  return stored && !isOutdated(stored) ? stored.coaching.nextFocus.title : null;
}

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
    deaths: { ...deathTallies(week.matches), byPhase: deathPatterns(week.matches).byPhase },
    deathZones: week.deathZones,
    botLaneCs: botLaneCs(week.matches),
    games: week.matches.map((m) => ({
      date: shortDateTime(m.gameCreation),
      champion: m.champion,
      position: positionName(m.position),
      laneOpponent: m.opponentChampion,
      result: m.win ? "승리" : "패배",
      kda: `${m.kills}/${m.deaths}/${m.assists}`,
      csPerMin: Number(m.csPerMin.toFixed(1)),
      goldDiffAt10: m.laneAt10?.gold ?? null,
      coachingFocus: coachingFocus(db, m.matchId),
    })),
  };
}

/** 리포트를 만든 뒤 그 주에 경기가 더 들어왔는지. */
export function isStale(stored: StoredWeeklyReport, week: WeeklySummary): boolean {
  const current = week.matches.map((m) => m.matchId).sort();
  const reported = [...stored.matchIds].sort();
  return current.length !== reported.length || current.some((id, i) => id !== reported[i]);
}

/** 지금 프롬프트보다 예전 버전으로 만든 리포트인지 */
export const isOutdatedReport = (stored: StoredWeeklyReport) => stored.promptVersion < WEEKLY_PROMPT_VERSION;

const pending = new Map<number, Promise<StoredWeeklyReport>>();

/**
 * 저장된 리포트가 그 주 경기와 그대로 맞고 지금 프롬프트로 만든 것이면 다시 부르지 않는다.
 * 경기가 더 들어왔거나 예전 프롬프트로 만들었으면 새로 만든다 (사용자가 버튼으로 요청했을 때만 불린다).
 */
export function getOrCreateWeeklyReport(
  db: DatabaseSync,
  client: CoachClient,
  week: WeeklySummary,
  now = () => Date.now(),
): Promise<StoredWeeklyReport> {
  if (week.matches.length < MIN_WEEKLY_GAMES) {
    return Promise.reject(new CoachingError(`주간 리포트는 한 주에 ${MIN_WEEKLY_GAMES}판부터 만들 수 있습니다.`));
  }
  const stored = getWeeklyReport(db, week.weekStart);
  if (stored && !isStale(stored, week) && !isOutdatedReport(stored)) return Promise.resolve(stored);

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
        promptVersion: WEEKLY_PROMPT_VERSION,
      };
      saveWeeklyReport(db, week.weekStart, created);
      return created;
    })
    .finally(() => pending.delete(week.weekStart));
  pending.set(week.weekStart, request);
  return request;
}
