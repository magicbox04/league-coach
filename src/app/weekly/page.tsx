import Link from "next/link";
import { isOutdatedReport, isStale, MIN_WEEKLY_GAMES } from "@/lib/coach/weekly-report";
import { loadRiotId } from "@/lib/config";
import { getWeeklyReport } from "@/lib/db/repository";
import { percent, shortDateTime, signed } from "@/lib/format";
import { getDb } from "@/lib/server";
import { loadWeeklyData } from "@/lib/weekly-data";
import { AiRequestButton } from "../ai-request-button";
import { StatsTable } from "../stats/stats-table";
import { WeeklyReportView } from "./weekly-report-view";

export const dynamic = "force-dynamic";

export default async function WeeklyPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const { week: key } = await searchParams;
  const db = getDb();
  const data = loadWeeklyData(db, loadRiotId(), key);

  if (!data) {
    return (
      <main className="container">
        <h1>주간 리포트</h1>
        <p className="empty">{key ? "주를 찾을 수 없습니다." : "아직 저장된 경기가 없습니다."}</p>
      </main>
    );
  }

  const { week, weekKeys } = data;
  const index = weekKeys.indexOf(week.weekKey);
  const older = index >= 0 ? weekKeys[index + 1] : weekKeys.find((k) => k < week.weekKey);
  const newer = index > 0 ? weekKeys[index - 1] : undefined;
  const stored = getWeeklyReport(db, week.weekStart);
  const refreshReason =
    stored && isStale(stored, week)
      ? "리포트를 만든 뒤 이 주의 경기가 바뀌었습니다."
      : stored && isOutdatedReport(stored)
        ? "예전 판정 기준으로 만든 리포트입니다."
        : undefined;
  const { stats, previousWeek } = week;
  const prev = previousWeek.games > 0 ? previousWeek : undefined;

  return (
    <main className="container">
      <h1>주간 리포트</h1>
      <nav className="week-nav" aria-label="주 이동">
        {older ? <Link href={`/weekly?week=${older}`}>← {older} 주</Link> : <span />}
        <strong>{week.weekKey} 주</strong>
        {newer && <Link href={`/weekly?week=${newer}`}>{newer} 주 →</Link>}
      </nav>

      {stats.games === 0 ? (
        <p className="empty">이 주에는 경기가 없습니다.</p>
      ) : (
        <>
          <section className="stats" aria-label="이번 주 요약">
            <div className="stat">
              <div className="muted small">전적</div>
              <div className="stat-value">
                {stats.wins}승 {stats.games - stats.wins}패
              </div>
              <div className="muted small">승률 {percent(stats.winRate)}</div>
            </div>
            <WeekStat label="KDA" value={stats.kda} previous={prev?.kda} digits={2} />
            <WeekStat label="CS/분" value={stats.csPerMin} previous={prev?.csPerMin} digits={1} />
            <WeekStat label="시야/분" value={stats.visionPerMin} previous={prev?.visionPerMin} digits={2} />
          </section>
          {previousWeek.games > 0 && <p className="muted small">괄호 안은 지난주({previousWeek.games}판) 대비입니다.</p>}

          <section>
            <h2>AI 주간 리포트</h2>
            {stats.games < MIN_WEEKLY_GAMES ? (
              <p className="muted">
                {MIN_WEEKLY_GAMES}판부터 리포트를 받을 수 있습니다 (지금 {stats.games}판). 판이 너무 적으면 반복된 패턴을 볼 수
                없습니다.
              </p>
            ) : (
              <>
                {refreshReason && <p className="notice small">{refreshReason} 다시 분석할 수 있어요.</p>}
                {stored && <WeeklyReportView stored={stored} />}
                {(!stored || refreshReason) && (
                  <AiRequestButton
                    url={`/api/weekly/${week.weekKey}/report`}
                    label={stored ? "다시 분석" : "AI 주간 리포트 받기"}
                  />
                )}
              </>
            )}
          </section>

          <section>
            <h2>챔피언별</h2>
            <StatsTable label="챔피언" groups={week.champions} />
          </section>

          <section>
            <h2>데스가 많았던 곳</h2>
            {week.deathZones.length === 0 ? (
              <p className="muted">이번 주에는 데스가 없습니다.</p>
            ) : (
              <ol className="zone-list">
                {week.deathZones.map((z) => (
                  <li key={z.zone}>
                    {z.zone} <span className="muted">{z.count}회</span>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section>
            <h2>이번 주 경기</h2>
            <ul className="zone-list">
              {week.matches.map((m) => (
                <li key={m.matchId}>
                  <Link href={`/matches/${m.matchId}`}>{m.champion}</Link> {m.win ? "승" : "패"} · {m.kills}/
                  {m.deaths}/{m.assists} <span className="muted small">{shortDateTime(m.gameCreation)}</span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </main>
  );
}

/** 이번 주 값과, 지난주 경기가 있으면 지난주 대비 차이 */
function WeekStat({ label, value, previous, digits }: { label: string; value: number; previous?: number; digits: number }) {
  const diff = previous === undefined ? undefined : value - previous;
  return (
    <div className="stat">
      <div className="muted small">{label}</div>
      <div className="stat-value">
        {value.toFixed(digits)}{" "}
        {diff !== undefined && (
          <span className={`small ${diff > 0 ? "plus" : diff < 0 ? "minus" : "muted"}`}>({signed(diff, digits)})</span>
        )}
      </div>
    </div>
  );
}
