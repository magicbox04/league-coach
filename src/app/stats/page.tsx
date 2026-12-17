import { ConfigError, loadRiotId } from "@/lib/config";
import { percent } from "@/lib/format";
import { loadMyMatches } from "@/lib/matches";
import { aggregate, aggregateBy } from "@/lib/metrics/aggregate";
import { deathPatterns } from "@/lib/metrics/death-patterns";
import { summarizeLaneGaps } from "@/lib/metrics/lane-gap-stats";
import { winLossComparison } from "@/lib/metrics/win-loss";
import { getDb } from "@/lib/server";
import { StatsTable } from "./stats-table";
import { DeathPatternsView } from "./death-patterns-view";
import { LaneGapStatsView } from "./lane-gap-stats-view";
import { WinLossTable } from "./win-loss-table";

export const dynamic = "force-dynamic";

/** 최근 이만큼의 판으로 통계를 낸다. */
const STATS_GAMES = 200;
/** 반복되는 실수는 지금 실력을 보도록 더 최근 판만 본다. */
const PATTERN_GAMES = 50;

export default function StatsPage() {
  let matches;
  try {
    matches = loadMyMatches(getDb(), loadRiotId(), STATS_GAMES);
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error;
    return (
      <main className="container">
        <h1>통계</h1>
        <p role="alert" className="error">
          {error.message}
        </p>
      </main>
    );
  }

  if (matches.length === 0) {
    return (
      <main className="container">
        <h1>통계</h1>
        <p className="empty">아직 저장된 경기가 없습니다.</p>
      </main>
    );
  }

  const all = aggregate(matches);
  // 포지션이 있는 판(협곡)만: 칼바람 데스는 패턴이 다르다
  const recent = matches.filter((m) => m.roles.length > 0).slice(0, PATTERN_GAMES);
  const winLoss = winLossComparison(recent);
  return (
    <main className="container">
      <h1>통계</h1>
      <p className="muted">
        최근 {all.games}판 · {all.wins}승 {all.games - all.wins}패 ({percent(all.winRate)}) · KDA {all.kda.toFixed(2)} ·
        CS/분 {all.csPerMin.toFixed(1)}
      </p>

      <section>
        <h2>반복되는 실수</h2>
        <p className="muted small">최근 협곡 {recent.length}판 기준입니다.</p>
        <h3>데스 패턴</h3>
        <DeathPatternsView patterns={deathPatterns(recent)} />
        <h3>
          이긴 판과 진 판 ({winLoss.wins}승 {winLoss.losses}패)
        </h3>
        <WinLossTable rows={winLoss.rows} />
        <p className="muted small">
          내가 조절할 수 있는 지표만 비교합니다. 빨간 차이가 큰 지표가 질 때 반복되는 부분입니다.
        </p>
      </section>

      <section>
        <h2>라인별 차이</h2>
        <LaneGapStatsView
          losses={summarizeLaneGaps(matches.filter((m) => !m.win))}
          wins={summarizeLaneGaps(matches.filter((m) => m.win))}
        />
      </section>

      <section>
        <h2>챔피언별</h2>
        <StatsTable label="챔피언" groups={aggregateBy(matches, (m) => m.champion)} />
      </section>

      <section>
        <h2>라인 상대별</h2>
        <StatsTable label="상대 챔피언" groups={aggregateBy(matches, (m) => m.opponentChampion)} />
      </section>
    </main>
  );
}
